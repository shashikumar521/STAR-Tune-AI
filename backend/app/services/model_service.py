import logging
import re
import time
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeoutError
from typing import Optional

from app.core.config import settings
from app.schemas.responses import ModelStatusResponse, StarSections

logger = logging.getLogger(__name__)


def _detect_device() -> tuple[str, bool]:
    try:
        import torch

        if torch.cuda.is_available():
            return "cuda", True
        if getattr(torch.backends, "mps", None) and torch.backends.mps.is_available():
            return "mps", False
        return "cpu", False
    except Exception:
        return "cpu", False


def _clean_star_value(value: str) -> str:
    cleaned = re.sub(r"^\*+\s*", "", value.strip())
    cleaned = re.sub(r"\s*(?:#{1,4}\s*|\*+\s*|[-*]\s*\*{0,2})$", "", cleaned)
    return cleaned.strip()


def parse_star_sections(raw_text: str) -> StarSections:
    heading = r"(?:^|\n)\s*(?:#{1,4}\s*|[-*]\s*)?(?:\*\*)?{label}(?:\*\*)?\s*:\s*(?:\*\*)?\s*"
    next_h = r"(?=\n\s*(?:#{1,4}\s*|[-*]\s*)?(?:\*\*)?(?:{labels})(?:\*\*)?\s*:|$)"
    patterns = {
        "situation": heading.format(label="situation") + r"(.*?)" + next_h.format(labels="task|action|result"),
        "task": heading.format(label="task") + r"(.*?)" + next_h.format(labels="action|result"),
        "action": heading.format(label="action") + r"(.*?)" + next_h.format(labels="result"),
        "result": heading.format(label="result") + r"(.*?)$",
    }
    extracted: dict[str, str] = {}
    for key, pattern in patterns.items():
        match = re.search(pattern, raw_text, flags=re.IGNORECASE | re.DOTALL)
        extracted[key] = _clean_star_value(match.group(1)) if match else ""

    if not any(extracted.values()):
        extracted["situation"] = raw_text.strip()

    return StarSections(**extracted)


def count_star_sections(text: str) -> int:
    lowered = text.lower()
    return sum(1 for label in ("situation:", "task:", "action:", "result:") if label in lowered)


class ModelService:
    """Manages loading Qwen2.5-1.5B-Instruct and optional PEFT LoRA adapter cleanly."""

    def __init__(self) -> None:
        self._tokenizer = None
        self._base_model = None
        self._peft_model = None
        self._last_error: Optional[str] = None
        self._executor = ThreadPoolExecutor(max_workers=1)

    @property
    def adapter_available(self) -> bool:
        path = settings.resolved_adapter_path
        has_config = (path / "adapter_config.json").exists()
        has_weights = (path / "adapter_model.safetensors").exists() or (
            path / "adapter_model.bin"
        ).exists()
        return path.exists() and has_config and has_weights

    def get_status(self) -> ModelStatusResponse:
        device, cuda_available = _detect_device()
        return ModelStatusResponse(
            base_model=settings.base_model_name,
            base_model_loaded=self._base_model is not None,
            adapter_name=settings.adapter_name,
            adapter_path=str(settings.resolved_adapter_path),
            adapter_available=self.adapter_available,
            adapter_loaded=self._peft_model is not None,
            device=device,
            cuda_available=cuda_available,
            training_completed=self.adapter_available,
            last_error=self._last_error,
        )

    def load_base_model(self) -> None:
        if self._base_model is not None and self._tokenizer is not None:
            return

        import torch
        from transformers import AutoModelForCausalLM, AutoTokenizer

        device, cuda_available = _detect_device()
        logger.info("Loading base model %s on %s", settings.base_model_name, device)
        try:
            dtype = torch.float16 if cuda_available else torch.float32
            adapter_path = settings.resolved_adapter_path
            tokenizer_source = (
                str(adapter_path)
                if (adapter_path / "tokenizer.json").exists()
                and (adapter_path / "tokenizer_config.json").exists()
                else settings.base_model_name
            )
            self._tokenizer = AutoTokenizer.from_pretrained(tokenizer_source)
            self._base_model = AutoModelForCausalLM.from_pretrained(
                settings.base_model_name,
                torch_dtype=dtype,
                device_map="auto" if cuda_available else None,
            )
            if not cuda_available:
                self._base_model.to(device)
            self._base_model.eval()
            self._last_error = None
        except Exception as exc:
            self._last_error = f"Failed to load base model: {exc}"
            logger.exception(self._last_error)
            raise RuntimeError(self._last_error) from exc

    def load_lora_adapter(self) -> None:
        if not self.adapter_available:
            msg = (
                f"LoRA adapter not found at {settings.resolved_adapter_path}. "
                "Complete Colab fine-tuning and place adapter_config.json and adapter weights there."
            )
            self._last_error = msg
            raise FileNotFoundError(msg)

        if self._peft_model is not None:
            return

        self.load_base_model()
        from peft import PeftModel

        try:
            logger.info("Attaching LoRA adapter from %s", settings.resolved_adapter_path)
            self._peft_model = PeftModel.from_pretrained(
                self._base_model,
                str(settings.resolved_adapter_path),
            )
            self._peft_model.eval()
            self._last_error = None
        except Exception as exc:
            self._last_error = f"Failed to load LoRA adapter: {exc}"
            logger.exception(self._last_error)
            raise RuntimeError(self._last_error) from exc

    def _run_generation(self, model, prompt_text: str) -> tuple[str, int]:
        import torch

        assert self._tokenizer is not None
        messages = [
            {
                "role": "system",
                "content": (
                    "You are STAR-Tune AI, an interview preparation assistant. "
                    "When asked to answer in STAR format, use Situation:, Task:, Action:, and Result: headings."
                ),
            },
            {"role": "user", "content": prompt_text},
        ]
        formatted = self._tokenizer.apply_chat_template(
            messages,
            tokenize=False,
            add_generation_prompt=True,
        )
        inputs = self._tokenizer(formatted, return_tensors="pt").to(model.device)
        start = time.perf_counter()
        with torch.no_grad():
            output_ids = model.generate(
                **inputs,
                max_new_tokens=settings.max_new_tokens,
                temperature=settings.temperature,
                top_p=settings.top_p,
                do_sample=settings.temperature > 0,
                pad_token_id=self._tokenizer.eos_token_id,
            )
        generated_ids = output_ids[0][inputs.input_ids.shape[1] :]
        decoded = self._tokenizer.decode(generated_ids, skip_special_tokens=True).strip()
        latency_ms = int((time.perf_counter() - start) * 1000)
        return decoded, latency_ms

    def generate(self, prompt_text: str, use_fine_tuned: bool = True) -> tuple[str, str, int]:
        if use_fine_tuned:
            self.load_lora_adapter()
            model = self._peft_model
            model_label = f"{settings.base_model_name} + {settings.adapter_name}"
        else:
            self.load_base_model()
            model = self._base_model
            model_label = settings.base_model_name

        future = self._executor.submit(self._run_generation, model, prompt_text)
        try:
            text, latency_ms = future.result(timeout=settings.inference_timeout_seconds)
            return model_label, text, latency_ms
        except FuturesTimeoutError as exc:
            raise TimeoutError(
                f"Model inference exceeded {settings.inference_timeout_seconds}s timeout."
            ) from exc


model_service = ModelService()

from pathlib import Path

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import FileResponse

from app.core.config import settings
from app.schemas.requests import CompareRequest, GenerateRequest, GroqGenerateRequest
from app.schemas.responses import (
    CompareResponse,
    DatasetStatsResponse,
    GenerateResponse,
    GroqGenerateResponse,
    GroqTestResponse,
    HealthResponse,
    ModelInfoResponse,
    ModelStatusResponse,
    ProvidersStatusResponse,
    ProviderStatusItem,
    TrainingMetricsResponse,
    TrainingStatusResponse,
)
from app.services.comparison_service import run_comparison
from app.services.dataset_service import get_dataset_examples, get_dataset_stats
from app.services.groq_service import GroqServiceError, groq_service
from app.services.model_service import model_service, parse_star_sections
from app.services.training_service import get_training_metrics, get_training_status

router = APIRouter(prefix="/api")


def _build_providers_response(verify: bool = False) -> ProvidersStatusResponse:
    lora_status = model_service.get_status()
    custom_lora = ProviderStatusItem(
        provider="custom-lora",
        provider_name="Custom LoRA Fine-Tuned Model",
        model=(
            f"{lora_status.base_model} + {lora_status.adapter_name}"
            if lora_status.adapter_available
            else lora_status.base_model
        ),
        connected=lora_status.adapter_loaded or lora_status.adapter_available,
        available=lora_status.adapter_available,
        loaded=lora_status.adapter_loaded,
        model_type="Local / Self-Hosted PEFT LoRA Adapter",
        configured=bool(lora_status.base_model),
        training_completed=lora_status.training_completed,
        base_model=lora_status.base_model,
        adapter_path=lora_status.adapter_path,
        device=lora_status.device,
        error=(
            None
            if lora_status.adapter_available
            else "LoRA adapter weights not yet found at configured path."
        ),
    )
    return ProvidersStatusResponse(
        groq=groq_service.get_status(verify=verify),
        custom_lora=custom_lora,
    )


@router.get("/health", response_model=HealthResponse)
def health(verify: bool = Query(default=False)) -> HealthResponse:
    groq_status = groq_service.get_status(verify=verify)
    return HealthResponse(
        status="ok",
        service="star-tune-ai-fastapi",
        base_model=settings.base_model_name,
        adapter_available=model_service.adapter_available,
        groq_configured=groq_status.configured,
        groq_connected=groq_status.connected,
        groq_model=groq_service.model_id if groq_service.is_model_configured else None,
    )


@router.get("/providers/status", response_model=ProvidersStatusResponse)
def providers_status(verify: bool = Query(default=False)) -> ProvidersStatusResponse:
    return _build_providers_response(verify=verify)


@router.post("/groq/test", response_model=GroqTestResponse)
def groq_test() -> GroqTestResponse:
    providers = _build_providers_response(verify=True)
    groq_item = providers.groq
    return GroqTestResponse(
        success=groq_item.available,
        configured=groq_item.configured,
        connected=groq_item.connected,
        available=groq_item.available,
        model=groq_item.model,
        last_checked_at=groq_item.last_checked_at or "",
        error=groq_item.error,
        providers=providers,
    )


@router.get("/model/status", response_model=ModelStatusResponse)
def model_status() -> ModelStatusResponse:
    status = model_service.get_status()
    status.groq_configured = groq_service.is_configured
    status.groq_model = groq_service.model_id if groq_service.is_model_configured else None
    return status


@router.get("/model/info", response_model=ModelInfoResponse)
def model_info() -> ModelInfoResponse:
    return ModelInfoResponse(
        base_model=settings.base_model_name,
        family="Qwen2.5 (Alibaba Cloud)",
        parameters="1.54 Billion",
        purpose="Instruction following and general-purpose conversational reasoning",
        huggingface_url="https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct",
        lora_explanation=(
            "Low-Rank Adaptation (LoRA) freezes the pretrained weights and trains two compact "
            "low-rank decomposition matrices (A and B) inside attention layers. This reduces GPU "
            "VRAM usage so fine-tuning runs comfortably on Google Colab."
        ),
        architecture_flow=[
            "Original Base LLM (Qwen2.5-1.5B-Instruct)",
            "Trained LoRA Adapter (r=8, alpha=16)",
            "User Interview Prompt + Experience",
            "Fine-Tuned Model STAR Response",
        ],
        tech_stack=[
            "Python 3.11",
            "PyTorch",
            "Hugging Face Transformers",
            "PEFT (LoRA)",
            "TRL SFTTrainer",
            "Google Colab",
            "FastAPI",
            "Groq API (Optional Hosted Assistant)",
            "ChatML JSONL",
        ],
        limitations=[
            "A 1.5B-parameter model may hallucinate details not present in user notes.",
            "Fine-tuning shapes output structure and tone; factual accuracy always requires human review.",
            "Performance depends heavily on the diversity and quality of curated STAR JSONL records.",
            "Groq API is an external hosted model for optional general assistance and does not represent LoRA fine-tuning results.",
        ],
        documentation_links=[
            {"label": "Qwen2.5-1.5B-Instruct Model Card", "url": "https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct"},
            {"label": "Hugging Face PEFT Docs", "url": "https://huggingface.co/docs/peft/index"},
            {"label": "Hugging Face TRL SFTTrainer", "url": "https://huggingface.co/docs/trl/sft_trainer"},
            {"label": "Transformers Documentation", "url": "https://huggingface.co/docs/transformers/index"},
            {"label": "Groq API Documentation", "url": "https://console.groq.com/docs/overview"},
        ],
    )


@router.post("/generate", response_model=GenerateResponse)
def generate(req: GenerateRequest) -> GenerateResponse:
    prompt_lines = [
        f"Interview Question: {req.question.strip()}",
        f"Domain: {req.domain.strip()}",
        f"Style: {req.style}",
        f"Candidate Experience: {req.experience.strip()}",
    ]
    if req.context.strip():
        prompt_lines.append(f"Additional Context: {req.context.strip()}")
    prompt_lines.append(
        "Write a truthful interview answer using Situation:, Task:, Action:, and Result: sections."
    )

    try:
        model_label, raw_text, latency_ms = model_service.generate(
            "\n".join(prompt_lines),
            use_fine_tuned=(req.mode == "fine-tuned"),
        )
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except TimeoutError as exc:
        raise HTTPException(status_code=504, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    sections = parse_star_sections(raw_text)
    return GenerateResponse(
        success=True,
        provider="custom-lora" if req.mode == "fine-tuned" else "base-model",
        model=model_label,
        answer=sections,
        raw_text=raw_text,
        latency_ms=latency_ms,
        word_count=len(raw_text.split()),
    )


@router.post("/groq/generate", response_model=GroqGenerateResponse)
def groq_generate(req: GroqGenerateRequest) -> GroqGenerateResponse:
    try:
        return groq_service.generate(req)
    except GroqServiceError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail={"error": exc.message, "retryable": exc.retryable, "provider": "groq"},
        ) from exc


@router.post("/compare", response_model=CompareResponse)
def compare(req: CompareRequest) -> CompareResponse:
    """Official LoRA evaluation: identical prompts & decoding on Base Model vs Fine-Tuned Adapter."""
    try:
        return run_comparison(req)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except TimeoutError as exc:
        raise HTTPException(status_code=504, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.get("/dataset/stats", response_model=DatasetStatsResponse)
def dataset_stats() -> DatasetStatsResponse:
    return get_dataset_stats()


@router.get("/dataset/examples")
def dataset_examples(
    limit: int = Query(default=50, ge=1, le=200),
    split: str = Query(default="all", pattern="^(all|train|validation)$"),
) -> dict:
    return get_dataset_examples(limit=limit, split=split)


@router.get("/training/status", response_model=TrainingStatusResponse)
def training_status() -> TrainingStatusResponse:
    return get_training_status()


@router.get("/training/metrics", response_model=TrainingMetricsResponse)
def training_metrics() -> TrainingMetricsResponse:
    return get_training_metrics()


@router.get("/training/loss-curve")
def training_loss_curve() -> FileResponse:
    curve_path = settings.resolved_adapter_path / "loss_curve.png"
    if not curve_path.exists():
        raise HTTPException(status_code=404, detail="loss_curve.png not found in adapter directory.")
    return FileResponse(path=str(curve_path), media_type="image/png", filename="loss_curve.png")


@router.get("/adapter/comparison")
def adapter_comparison() -> dict:
    import json

    comp_path = settings.resolved_adapter_path / "before_after_comparison.json"
    if not comp_path.exists():
        return {"available": False, "source_file": None, "items": []}
    items = json.loads(comp_path.read_text(encoding="utf-8"))
    return {
        "available": isinstance(items, list) and len(items) > 0,
        "source_file": str(comp_path),
        "items": items if isinstance(items, list) else [],
    }


@router.get("/adapter/validation-report")
def adapter_validation_report() -> dict:
    import json

    report_path = settings.resolved_adapter_path / "validation_report.json"
    if not report_path.exists():
        return {"available": False, "source_file": None, "report": None}
    return {
        "available": True,
        "source_file": str(report_path),
        "report": json.loads(report_path.read_text(encoding="utf-8")),
    }


@router.get("/adapter/info")
def adapter_info() -> dict:
    import json

    adapter_dir = settings.resolved_adapter_path
    cfg_path = adapter_dir / "adapter_config.json"
    metrics_path = adapter_dir / "training_metrics.json"
    val_path = adapter_dir / "validation_report.json"
    files = (
        sorted(
            [{"name": p.name, "size_bytes": p.stat().st_size} for p in adapter_dir.iterdir() if p.is_file()],
            key=lambda x: x["name"],
        )
        if adapter_dir.exists()
        else []
    )
    return {
        "adapter_available": model_service.adapter_available,
        "config_available": cfg_path.exists(),
        "weights_available": (adapter_dir / "adapter_model.safetensors").exists()
        or (adapter_dir / "adapter_model.bin").exists(),
        "tokenizer_available": (adapter_dir / "tokenizer.json").exists(),
        "adapter_config": json.loads(cfg_path.read_text(encoding="utf-8")) if cfg_path.exists() else None,
        "training_metrics": json.loads(metrics_path.read_text(encoding="utf-8")) if metrics_path.exists() else None,
        "validation_report": json.loads(val_path.read_text(encoding="utf-8")) if val_path.exists() else None,
        "files": files,
    }


@router.get("/notebook/download")
def download_notebook() -> FileResponse:
    repo_root = Path(__file__).resolve().parents[3]
    nb_path = repo_root / "STAR_Tune_AI_LoRA_Training.ipynb"
    if not nb_path.exists():
        raise HTTPException(status_code=404, detail="Training notebook not found.")
    return FileResponse(
        path=str(nb_path),
        media_type="application/x-ipynb+json",
        filename="STAR_Tune_AI_LoRA_Training.ipynb",
    )

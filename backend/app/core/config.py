from pathlib import Path
from typing import Optional
from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(_BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    host: str = "0.0.0.0"
    port: int = 8000
    cors_origins: str = "http://localhost:3000,http://localhost:5173"

    # Official Groq API configuration (server-side only)
    groq_api_key: str = ""
    groq_model: str = ""
    groq_base_url: str = "https://api.groq.com/openai/v1"
    groq_timeout_seconds: int = 35
    groq_max_tokens: int = 1536

    # Hugging Face base model & fine-tuned LoRA adapter
    base_model_name: str = "Qwen/Qwen2.5-1.5B-Instruct"
    fine_tuned_model_path: str = "./adapter"
    lora_adapter_path: Optional[str] = None
    adapter_name: str = "star-tune-qwen2.5-1.5b-lora"
    load_models_on_startup: bool = False

    max_new_tokens: int = 384
    temperature: float = 0.4
    top_p: float = 0.9
    inference_timeout_seconds: int = 60

    dataset_dir: str = "../dataset"
    training_state_path: str = "./adapter/trainer_state.json"

    # Planned baseline LoRA configuration for documentation/status transparency
    planned_lora_rank: int = 8
    planned_lora_alpha: int = 16
    planned_lora_dropout: float = 0.05
    planned_learning_rate: float = 0.0002
    planned_epochs: int = 3
    planned_batch_size: str = "1-2 (GPU dependent)"
    planned_gradient_accumulation: int = 8
    planned_max_seq_length: int = 1024

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def effective_adapter_path(self) -> str:
        return (self.lora_adapter_path or self.fine_tuned_model_path).strip() or "./adapter"

    @property
    def resolved_adapter_path(self) -> Path:
        raw = Path(self.effective_adapter_path).expanduser()
        if raw.is_absolute():
            return raw.resolve()
        return (_BACKEND_DIR / raw).resolve()

    @property
    def resolved_dataset_dir(self) -> Path:
        raw = Path(self.dataset_dir).expanduser()
        if raw.is_absolute():
            return raw.resolve()
        return (_BACKEND_DIR / raw).resolve()

    @property
    def resolved_training_state_path(self) -> Path:
        raw = Path(self.training_state_path).expanduser()
        explicit = raw.resolve() if raw.is_absolute() else (_BACKEND_DIR / raw).resolve()
        if explicit.exists():
            return explicit
        fallback = self.resolved_adapter_path / "trainer_state.json"
        return fallback if fallback.exists() else explicit

    @property
    def groq_sdk_base_url(self) -> str:
        """The official Groq SDK appends /openai/v1/chat/completions to base_url."""
        cleaned = (self.groq_base_url or "https://api.groq.com/openai/v1").strip().rstrip("/")
        if cleaned.endswith("/openai/v1"):
            cleaned = cleaned[: -len("/openai/v1")]
        return cleaned or "https://api.groq.com"


settings = Settings()

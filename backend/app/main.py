import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router
from app.core.config import settings
from app.services.model_service import model_service

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s - %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if settings.load_models_on_startup:
        try:
            model_service.load_base_model()
            if model_service.adapter_available:
                model_service.load_lora_adapter()
        except Exception as exc:
            logger.warning("Startup model preload skipped due to error: %s", exc)
    yield


app = FastAPI(
    title="STAR-Tune AI API",
    description="FastAPI + Hugging Face PEFT backend for Qwen2.5-1.5B-Instruct LoRA STAR interview generation.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)

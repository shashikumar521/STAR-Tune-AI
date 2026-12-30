import json

from app.core.config import settings
from app.schemas.responses import (
    TrainingLogEntry,
    TrainingMetricsResponse,
    TrainingStatusResponse,
)
from app.services.model_service import model_service


def _planned_config() -> dict:
    return {
        "base_model": settings.base_model_name,
        "lora_rank": settings.planned_lora_rank,
        "lora_alpha": settings.planned_lora_alpha,
        "lora_dropout": settings.planned_lora_dropout,
        "learning_rate": settings.planned_learning_rate,
        "epochs": settings.planned_epochs,
        "batch_size": settings.planned_batch_size,
        "gradient_accumulation": settings.planned_gradient_accumulation,
        "max_seq_length": settings.planned_max_seq_length,
    }


def _read_trainer_state() -> tuple[list[TrainingLogEntry], dict | None]:
    state_path = settings.resolved_training_state_path
    if not state_path.exists():
        return [], None

    data = json.loads(state_path.read_text(encoding="utf-8"))
    log_history = data.get("log_history", [])
    by_step: dict[int, TrainingLogEntry] = {}

    for row in log_history:
        step = row.get("step")
        if not isinstance(step, int):
            continue
        prev = by_step.get(step)
        by_step[step] = TrainingLogEntry(
            step=step,
            epoch=float(row.get("epoch", prev.epoch if prev else 0.0)),
            loss=row.get("loss") if isinstance(row.get("loss"), (int, float)) else (prev.loss if prev else None),
            eval_loss=row.get("eval_loss")
            if isinstance(row.get("eval_loss"), (int, float))
            else (prev.eval_loss if prev else None),
            learning_rate=row.get("learning_rate")
            if isinstance(row.get("learning_rate"), (int, float))
            else (prev.learning_rate if prev else None),
        )

    points = sorted(by_step.values(), key=lambda p: p.step)
    completed_cfg = {
        "epochs": data.get("num_train_epochs"),
        "max_steps": data.get("max_steps"),
        "global_step": data.get("global_step"),
    }
    return points, completed_cfg


def get_training_status() -> TrainingStatusResponse:
    points, completed_cfg = _read_trainer_state()
    adapter_available = model_service.adapter_available
    completed = adapter_available and len(points) > 0

    final_train = next((p.loss for p in reversed(points) if p.loss is not None), None)
    final_eval = next((p.eval_loss for p in reversed(points) if p.eval_loss is not None), None)
    final_epoch = points[-1].epoch if points else None

    message = (
        "Training artifacts verified and loaded."
        if completed
        else "Training not completed yet. Run Colab SFTTrainer and export trainer_state.json plus adapter weights."
    )

    return TrainingStatusResponse(
        training_completed=completed,
        adapter_available=adapter_available,
        adapter_name=settings.adapter_name,
        adapter_path=str(settings.resolved_adapter_path),
        planned_config=_planned_config(),
        completed_config=completed_cfg if completed else None,
        final_train_loss=final_train,
        final_eval_loss=final_eval,
        completed_epochs=final_epoch,
        message=message,
    )


def get_training_metrics() -> TrainingMetricsResponse:
    state_path = settings.resolved_training_state_path
    points, _ = _read_trainer_state()
    if not points:
        return TrainingMetricsResponse(
            available=False,
            source_file=None,
            points=[],
            message="No trainer_state.json found. No fabricated loss curve is returned.",
        )

    return TrainingMetricsResponse(
        available=True,
        source_file=str(state_path),
        points=points,
        message=f"Loaded {len(points)} training log checkpoints from {state_path.name}.",
    )

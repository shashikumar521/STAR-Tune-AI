import hashlib
import json
import random
import re
from pathlib import Path
from typing import Any

from app.core.config import settings
from app.schemas.responses import DatasetStatsResponse, DatasetValidationSummary

ALLOWED_ROLES = {"system", "user", "assistant"}


def _normalize_text(text: str) -> str:
    return re.sub(r"\s+", " ", text.strip().lower())


def _has_star_labels(text: str) -> bool:
    lowered = text.lower()
    return all(label in lowered for label in ("situation:", "task:", "action:", "result:"))


def validate_jsonl_lines(
    raw_text: str,
    source_name: str = "dataset.jsonl",
    seen_hashes: set[str] | None = None,
) -> tuple[list[dict[str, Any]], DatasetValidationSummary]:
    """Validate JSONL strictly one JSON object per line, detecting blanks, errors, and duplicates."""
    records: list[dict[str, Any]] = []
    errors: list[str] = []
    local_seen = seen_hashes if seen_hashes is not None else set()

    total_lines = 0
    non_empty_lines = 0
    blank_lines = 0
    malformed_json = 0
    duplicate_records = 0
    missing_messages = 0
    invalid_roles = 0
    empty_instructions = 0
    empty_responses = 0
    star_formatted_records = 0

    for line_no, raw_line in enumerate(raw_text.splitlines(), start=1):
        total_lines += 1
        line = raw_line.strip()
        if not line:
            blank_lines += 1
            continue
        non_empty_lines += 1

        try:
            obj = json.loads(line)
        except json.JSONDecodeError as exc:
            malformed_json += 1
            errors.append(f"{source_name} line {line_no}: malformed JSON ({exc.msg})")
            continue

        if not isinstance(obj, dict):
            malformed_json += 1
            errors.append(f"{source_name} line {line_no}: expected a JSON object per line")
            continue

        messages = obj.get("messages")
        if not isinstance(messages, list) or len(messages) < 2:
            missing_messages += 1
            errors.append(f"{source_name} line {line_no}: missing valid messages[] array")
            continue

        row_invalid = False
        user_parts: list[str] = []
        assistant_parts: list[str] = []
        for msg in messages:
            if not isinstance(msg, dict):
                row_invalid = True
                invalid_roles += 1
                errors.append(f"{source_name} line {line_no}: message entry must be an object")
                continue
            role = msg.get("role")
            raw_content = msg.get("content")
            if role not in ALLOWED_ROLES:
                invalid_roles += 1
                row_invalid = True
                errors.append(f"{source_name} line {line_no}: invalid role '{role}'")
                continue
            if not isinstance(raw_content, str):
                row_invalid = True
                if role == "user":
                    empty_instructions += 1
                elif role == "assistant":
                    empty_responses += 1
                errors.append(f"{source_name} line {line_no}: non-text content for role '{role}'")
                continue
            content = raw_content.strip()
            if role == "user" and content:
                user_parts.append(content)
            elif role == "assistant" and content:
                assistant_parts.append(content)

        user_text = " ".join(user_parts).strip()
        assistant_text = " ".join(assistant_parts).strip()

        if not user_text:
            empty_instructions += 1
            row_invalid = True
            errors.append(f"{source_name} line {line_no}: empty user instruction")
        if not assistant_text:
            empty_responses += 1
            row_invalid = True
            errors.append(f"{source_name} line {line_no}: empty assistant response")

        if row_invalid:
            continue

        fingerprint = hashlib.sha256(
            f"{_normalize_text(user_text)}||{_normalize_text(assistant_text)}".encode("utf-8")
        ).hexdigest()
        if fingerprint in local_seen:
            duplicate_records += 1
            errors.append(f"{source_name} line {line_no}: duplicate example skipped")
            continue
        local_seen.add(fingerprint)

        if _has_star_labels(assistant_text):
            star_formatted_records += 1
        records.append(obj)

    invalid_records = non_empty_lines - len(records)
    summary = DatasetValidationSummary(
        total_lines=total_lines,
        non_empty_lines=non_empty_lines,
        blank_lines=blank_lines,
        valid_records=len(records),
        invalid_records=invalid_records,
        malformed_json=malformed_json,
        duplicate_records=duplicate_records,
        missing_messages=missing_messages,
        invalid_roles=invalid_roles,
        empty_instructions=empty_instructions,
        empty_responses=empty_responses,
        star_formatted_records=star_formatted_records,
        errors=errors[:50],
    )
    return records, summary


def _validate_jsonl_file(
    path: Path,
    seen_hashes: set[str] | None = None,
) -> tuple[list[dict[str, Any]], DatasetValidationSummary]:
    if not path.exists():
        return [], DatasetValidationSummary(
            total_lines=0,
            non_empty_lines=0,
            blank_lines=0,
            valid_records=0,
            invalid_records=0,
            malformed_json=0,
            duplicate_records=0,
            missing_messages=0,
            invalid_roles=0,
            empty_instructions=0,
            empty_responses=0,
            star_formatted_records=0,
            errors=[],
        )
    return validate_jsonl_lines(
        path.read_text(encoding="utf-8"),
        source_name=path.name,
        seen_hashes=seen_hashes,
    )


def split_without_leakage(
    records: list[dict[str, Any]],
    val_ratio: float = 0.2,
    seed: int = 42,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Group records by normalized user prompt so identical prompts never leak across splits."""
    groups: dict[str, list[dict[str, Any]]] = {}
    for rec in records:
        user_content = " ".join(
            m.get("content", "") for m in rec.get("messages", []) if m.get("role") == "user"
        )
        key = hashlib.sha256(_normalize_text(user_content).encode("utf-8")).hexdigest()
        groups.setdefault(key, []).append(rec)

    keys = list(groups.keys())
    rng = random.Random(seed)
    rng.shuffle(keys)

    val_target = max(1, int(round(len(records) * val_ratio))) if len(keys) >= 2 else 0
    val_records: list[dict[str, Any]] = []
    train_records: list[dict[str, Any]] = []

    for key in keys:
        bucket = groups[key]
        if len(val_records) < val_target and len(train_records) >= 1 or (
            val_target > 0 and len(val_records) + len(bucket) <= val_target
        ):
            val_records.extend(bucket)
        else:
            train_records.extend(bucket)

    return train_records, val_records


def _find_dataset_files(ds_dir: Path) -> tuple[Path | None, Path | None, Path | None]:
    train_path = ds_dir / "training_data.jsonl"
    val_path = ds_dir / "validation_data.jsonl"
    single_candidates = [
        ds_dir / "star_tune_ai_training_dataset.jsonl",
        ds_dir / "dataset.jsonl",
    ]
    single_path = next((p for p in single_candidates if p.exists()), None)
    return (
        train_path if train_path.exists() else None,
        val_path if val_path.exists() else None,
        single_path,
    )


def get_dataset_stats() -> DatasetStatsResponse:
    ds_dir = settings.resolved_dataset_dir
    train_path, val_path, single_path = _find_dataset_files(ds_dir)
    seen_hashes: set[str] = set()

    if train_path or val_path:
        empty_summary = DatasetValidationSummary()
        train_records, train_summary = _validate_jsonl_file(train_path, seen_hashes) if train_path else ([], empty_summary)
        val_records, val_summary = _validate_jsonl_file(val_path, seen_hashes) if val_path else ([], empty_summary)
        combined = DatasetValidationSummary(
            total_lines=train_summary.total_lines + val_summary.total_lines,
            non_empty_lines=train_summary.non_empty_lines + val_summary.non_empty_lines,
            blank_lines=train_summary.blank_lines + val_summary.blank_lines,
            valid_records=train_summary.valid_records + val_summary.valid_records,
            invalid_records=train_summary.invalid_records + val_summary.invalid_records,
            malformed_json=train_summary.malformed_json + val_summary.malformed_json,
            duplicate_records=train_summary.duplicate_records + val_summary.duplicate_records,
            missing_messages=train_summary.missing_messages + val_summary.missing_messages,
            invalid_roles=train_summary.invalid_roles + val_summary.invalid_roles,
            empty_instructions=train_summary.empty_instructions + val_summary.empty_instructions,
            empty_responses=train_summary.empty_responses + val_summary.empty_responses,
            star_formatted_records=train_summary.star_formatted_records + val_summary.star_formatted_records,
            errors=(train_summary.errors + val_summary.errors)[:50],
        )
        return DatasetStatsResponse(
            available=True,
            dataset_dir=str(ds_dir),
            training_file_exists=bool(train_path),
            validation_file_exists=bool(val_path),
            training_count=len(train_records),
            validation_count=len(val_records),
            total_count=len(train_records) + len(val_records),
            validation=combined,
        )

    if single_path:
        all_records, summary = _validate_jsonl_file(single_path, seen_hashes)
        train_split, val_split = split_without_leakage(all_records)
        return DatasetStatsResponse(
            available=True,
            dataset_dir=str(ds_dir),
            training_file_exists=True,
            validation_file_exists=False,
            training_count=len(train_split),
            validation_count=len(val_split),
            total_count=len(all_records),
            validation=summary,
        )

    return DatasetStatsResponse(
        available=False,
        dataset_dir=str(ds_dir),
        training_file_exists=False,
        validation_file_exists=False,
        training_count=0,
        validation_count=0,
        total_count=0,
        validation=None,
    )


def get_dataset_examples(limit: int = 50, split: str = "all") -> dict[str, Any]:
    ds_dir = settings.resolved_dataset_dir
    train_path, val_path, single_path = _find_dataset_files(ds_dir)
    examples: list[dict[str, Any]] = []
    seen_hashes: set[str] = set()

    if train_path or val_path:
        if split in ("all", "train") and train_path:
            train_records, _ = _validate_jsonl_file(train_path, seen_hashes)
            for idx, rec in enumerate(train_records):
                examples.append({"id": f"train-{idx}", "split": "train", **rec})
        if split in ("all", "validation") and val_path:
            val_records, _ = _validate_jsonl_file(val_path, seen_hashes)
            for idx, rec in enumerate(val_records):
                examples.append({"id": f"val-{idx}", "split": "validation", **rec})
    elif single_path:
        all_records, _ = _validate_jsonl_file(single_path, seen_hashes)
        train_records, val_records = split_without_leakage(all_records)
        if split in ("all", "train"):
            for idx, rec in enumerate(train_records):
                examples.append({"id": f"train-{idx}", "split": "train", **rec})
        if split in ("all", "validation"):
            for idx, rec in enumerate(val_records):
                examples.append({"id": f"val-{idx}", "split": "validation", **rec})

    return {"available": len(examples) > 0, "count": len(examples), "examples": examples[:limit]}

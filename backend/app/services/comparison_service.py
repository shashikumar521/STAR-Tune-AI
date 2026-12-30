from app.schemas.requests import CompareRequest
from app.schemas.responses import CompareResponse, ComparisonSide
from app.services.model_service import model_service


def _star_count(text: str) -> int:
    lowered = text.lower()
    return sum(1 for label in ("situation:", "task:", "action:", "result:") if label in lowered)


def run_comparison(req: CompareRequest) -> CompareResponse:
    prompt_parts = [
        f"Interview Question ({req.domain}): {req.question.strip()}",
    ]
    if req.experience.strip():
        prompt_parts.append(f"Candidate Experience: {req.experience.strip()}")
    prompt_parts.append("Provide a clear, truthful interview answer without inventing unsupported numbers.")
    shared_prompt = "\n".join(prompt_parts)

    base_name, base_text, base_ms = model_service.generate(shared_prompt, use_fine_tuned=False)
    ft_name, ft_text, ft_ms = model_service.generate(shared_prompt, use_fine_tuned=True)

    return CompareResponse(
        success=True,
        prompt=shared_prompt,
        base_model=ComparisonSide(
            model=base_name,
            answer=base_text,
            latency_ms=base_ms,
            word_count=len(base_text.split()),
            star_sections_detected=_star_count(base_text),
        ),
        fine_tuned_model=ComparisonSide(
            model=ft_name,
            answer=ft_text,
            latency_ms=ft_ms,
            word_count=len(ft_text.split()),
            star_sections_detected=_star_count(ft_text),
        ),
        notes=(
            "Both models received identical prompts and decoding settings. "
            "Evaluate structure, relevance, and factual accuracy side by side."
        ),
    )

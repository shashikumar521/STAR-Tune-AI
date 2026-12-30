import logging
import time
from datetime import datetime, timezone
from typing import Optional

from app.core.config import settings
from app.schemas.requests import GroqGenerateRequest
from app.schemas.responses import GroqGenerateResponse, ProviderStatusItem
from app.services.model_service import parse_star_sections

logger = logging.getLogger(__name__)

_PLACEHOLDER_KEYS = {"", "your_groq_api_key", "my_groq_api_key", "replace_me"}
_PLACEHOLDER_MODELS = {"", "your_supported_groq_model", "my_groq_model", "replace_me"}
_VERIFY_TTL_SECONDS = 60.0

_STYLE_GUIDANCE = {
    "Professional interview answer": (
        "Write in a crisp, polished first-person professional interview tone (~150-190 words total)."
    ),
    "professional": (
        "Write in a crisp, polished first-person professional interview tone (~150-190 words total)."
    ),
    "Concise answer": "Write tightly and concisely for a quick verbal response (~90-120 words total).",
    "concise": "Write tightly and concisely for a quick verbal response (~90-120 words total).",
    "Detailed answer": (
        "Include technical trade-offs, architecture specifics, and measurable impact (~220-270 words total)."
    ),
    "detailed": (
        "Include technical trade-offs, architecture specifics, and measurable impact (~220-270 words total)."
    ),
    "Beginner-friendly answer": (
        "Explain clearly with accessible terminology suitable for junior or intern technical interviews (~130-165 words total)."
    ),
    "beginner-friendly": (
        "Explain clearly with accessible terminology suitable for junior or intern technical interviews (~130-165 words total)."
    ),
}


class GroqServiceError(Exception):
    """Structured error carrying an appropriate HTTP status code and safe message."""

    def __init__(self, status_code: int, message: str, retryable: bool = False) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message
        self.retryable = retryable


class GroqService:
    """Server-side wrapper around the official Groq API (OpenAI-compatible chat completions)."""

    def __init__(self) -> None:
        self._client = None
        self._last_error: Optional[str] = None
        self._verified_connected: bool = False
        self._verified_available: bool = False
        self._last_checked_at: float = 0.0
        self._last_checked_iso: Optional[str] = None
        self._configured_key_snapshot: str = ""

    @property
    def api_key(self) -> str:
        return (settings.groq_api_key or "").strip()

    @property
    def model_id(self) -> str:
        return (settings.groq_model or "").strip()

    @property
    def is_key_configured(self) -> bool:
        return self.api_key.lower() not in _PLACEHOLDER_KEYS

    @property
    def is_model_configured(self) -> bool:
        return self.model_id.lower() not in _PLACEHOLDER_MODELS

    @property
    def is_configured(self) -> bool:
        return self.is_key_configured and self.is_model_configured

    def _get_client(self):
        if not self.is_key_configured:
            msg = (
                "GROQ_API_KEY is not configured on the server. "
                "Add a valid key to backend/.env before calling Groq."
            )
            self._last_error = msg
            self._verified_connected = False
            self._verified_available = False
            raise GroqServiceError(503, msg, retryable=False)

        if not self.is_model_configured:
            msg = (
                "GROQ_MODEL is not configured on the server. "
                "Set GROQ_MODEL to a supported model identifier in backend/.env."
            )
            self._last_error = msg
            self._verified_connected = False
            self._verified_available = False
            raise GroqServiceError(503, msg, retryable=False)

        try:
            from groq import Groq
        except ImportError as exc:
            msg = "The official 'groq' Python SDK is not installed. Run: pip install -r requirements.txt"
            self._last_error = msg
            self._verified_connected = False
            self._verified_available = False
            raise GroqServiceError(503, msg, retryable=False) from exc

        if self._client is None or self._configured_key_snapshot != self.api_key:
            self._client = Groq(
                api_key=self.api_key,
                base_url=settings.groq_sdk_base_url,
                timeout=float(settings.groq_timeout_seconds),
                max_retries=0,
            )
            self._configured_key_snapshot = self.api_key
        return self._client

    def verify_connection(self, force: bool = False) -> ProviderStatusItem:
        """Perform a real, lightweight models.list() check so Connected is never assumed."""
        if not self.is_key_configured:
            self._verified_connected = False
            self._verified_available = False
            self._last_error = "Missing GROQ_API_KEY on server."
            return self._build_status_item()

        if not self.is_model_configured:
            self._verified_connected = False
            self._verified_available = False
            self._last_error = "Missing GROQ_MODEL on server."
            return self._build_status_item()

        now = time.monotonic()
        if not force and self._last_checked_at and (now - self._last_checked_at) < _VERIFY_TTL_SECONDS:
            return self._build_status_item()

        try:
            from groq import APIConnectionError, APIStatusError, APITimeoutError, AuthenticationError, RateLimitError

            client = self._get_client()
            model_list = client.models.list()
            available_ids = [getattr(m, "id", "") for m in (getattr(model_list, "data", None) or [])]
            model_found = (len(available_ids) == 0) or (self.model_id in available_ids)
            self._verified_connected = True
            self._verified_available = model_found
            self._last_error = (
                None
                if model_found
                else f"Connected to Groq API, but GROQ_MODEL ('{self.model_id}') was not found in available models."
            )
        except GroqServiceError as exc:
            self._verified_connected = False
            self._verified_available = False
            self._last_error = exc.message
        except AuthenticationError:
            self._verified_connected = False
            self._verified_available = False
            self._last_error = "Groq API key was rejected (401). Verify GROQ_API_KEY in backend/.env."
        except RateLimitError:
            self._verified_connected = False
            self._verified_available = False
            self._last_error = "Groq API rate limit reached (429) during connection check."
        except APITimeoutError:
            self._verified_connected = False
            self._verified_available = False
            self._last_error = "Connection test to Groq API timed out."
        except APIConnectionError:
            self._verified_connected = False
            self._verified_available = False
            self._last_error = "Network error while contacting the official Groq API."
        except APIStatusError as exc:
            status = getattr(exc, "status_code", 502) or 502
            self._verified_connected = False
            self._verified_available = False
            self._last_error = f"Groq API returned HTTP {status} during connection check."
        except Exception as exc:
            self._verified_connected = False
            self._verified_available = False
            self._last_error = f"Unexpected error during Groq connection check ({type(exc).__name__})."

        self._last_checked_at = time.monotonic()
        self._last_checked_iso = datetime.now(timezone.utc).isoformat()
        return self._build_status_item()

    def _build_status_item(self) -> ProviderStatusItem:
        return ProviderStatusItem(
            provider="groq",
            provider_name="Groq API",
            model=self.model_id if self.is_model_configured else "Not configured",
            connected=self._verified_connected,
            available=self._verified_available,
            model_type="Hosted External LLM (General Assistance)",
            configured=self.is_configured,
            last_checked_at=self._last_checked_iso,
            error=self._last_error,
        )

    def get_status(self, verify: bool = False) -> ProviderStatusItem:
        if verify:
            return self.verify_connection(force=True)
        if not self.is_configured:
            return self.verify_connection(force=False)
        if not self._last_checked_at:
            return self.verify_connection(force=False)
        return self._build_status_item()

    def _build_messages(self, req: GroqGenerateRequest) -> tuple[str, str]:
        q_str = req.question.strip()
        p_str = req.user_prompt.strip()
        is_interview = bool(q_str)

        if not q_str and not p_str:
            raise GroqServiceError(
                400,
                "Please provide an interview question or user prompt.",
                retryable=False,
            )

        if is_interview:
            parts = [f"Interview Question: {q_str}"]
            if req.domain.strip():
                parts.append(f"Technical Domain: {req.domain.strip()}")
            if req.experience.strip():
                parts.append(f"Candidate Experience Notes: {req.experience.strip()}")
            if p_str and p_str != q_str:
                parts.append(f"Additional Request: {p_str}")
            if req.context.strip():
                parts.append(f"Additional Context: {req.context.strip()}")
            style_text = _STYLE_GUIDANCE.get(
                req.style.strip(),
                _STYLE_GUIDANCE["Professional interview answer"],
            )
            parts.append(style_text)
            parts.append(
                "Respond honestly using exactly these four plain labeled headings: "
                "Situation:, Task:, Action:, and Result:. "
                "Do not fabricate numbers or metrics missing from the candidate notes."
            )
            system_msg = (
                "You are an interview preparation assistant running on the hosted Groq API. "
                "Structure responses clearly with Situation:, Task:, Action:, and Result: labels. "
                "Never invent metrics or credentials not supplied by the user."
            )
            return system_msg, "\n".join(parts)

        parts = [p_str]
        if req.context.strip():
            parts.append(f"Additional Context: {req.context.strip()}")
        system_msg = (
            "You are a concise, accurate technical AI assistant running on the hosted Groq API. "
            "Provide clear, truthful explanations."
        )
        return system_msg, "\n".join(parts)

    def generate(self, req: GroqGenerateRequest) -> GroqGenerateResponse:
        from groq import (
            APIConnectionError,
            APIStatusError,
            APITimeoutError,
            AuthenticationError,
            RateLimitError,
        )

        client = self._get_client()
        system_message, user_message = self._build_messages(req)
        start = time.perf_counter()

        try:
            completion = client.chat.completions.create(
                model=self.model_id,
                messages=[
                    {"role": "system", "content": system_message},
                    {"role": "user", "content": user_message},
                ],
                temperature=settings.temperature,
                top_p=settings.top_p,
                max_tokens=settings.groq_max_tokens,
            )
            self._last_error = None
            self._verified_connected = True
            self._verified_available = True
            self._last_checked_at = time.monotonic()
            self._last_checked_iso = datetime.now(timezone.utc).isoformat()
        except AuthenticationError as exc:
            msg = "Groq API key was rejected (401). Verify GROQ_API_KEY in backend/.env."
            self._last_error = msg
            self._verified_connected = False
            self._verified_available = False
            logger.warning("Groq authentication failure")
            raise GroqServiceError(401, msg, retryable=False) from exc
        except RateLimitError as exc:
            msg = "Groq API rate limit reached (429). Wait briefly and retry your request."
            self._last_error = msg
            logger.warning("Groq rate limit hit")
            raise GroqServiceError(429, msg, retryable=True) from exc
        except APITimeoutError as exc:
            msg = (
                f"Groq API request timed out after {settings.groq_timeout_seconds}s. "
                "Please retry."
            )
            self._last_error = msg
            logger.warning("Groq API timeout")
            raise GroqServiceError(504, msg, retryable=True) from exc
        except APIConnectionError as exc:
            msg = "Network error while contacting the official Groq API. Check connectivity and retry."
            self._last_error = msg
            self._verified_connected = False
            self._verified_available = False
            logger.warning("Groq connection failure")
            raise GroqServiceError(503, msg, retryable=True) from exc
        except APIStatusError as exc:
            status = getattr(exc, "status_code", 502) or 502
            if status in (401, 403):
                msg = "Groq API credentials or model permissions were rejected. Verify GROQ_API_KEY and GROQ_MODEL."
                retryable = False
                self._verified_connected = False
                self._verified_available = False
            elif status == 404:
                msg = (
                    f"Configured GROQ_MODEL ('{self.model_id}') was not found or is unsupported by Groq API."
                )
                retryable = False
                self._verified_connected = True
                self._verified_available = False
            elif status == 429:
                msg = "Groq API rate limit reached (429). Please wait and retry."
                retryable = True
            else:
                msg = f"Groq API returned HTTP {status}. Please verify configuration or retry."
                retryable = status >= 500
            self._last_error = msg
            logger.warning("Groq API status error: %s", status)
            raise GroqServiceError(status, msg, retryable=retryable) from exc
        except Exception as exc:
            msg = "Unexpected server error while calling Groq API."
            self._last_error = msg
            logger.exception("Unexpected Groq error: %s", type(exc).__name__)
            raise GroqServiceError(502, msg, retryable=True) from exc

        choices = getattr(completion, "choices", None) or []
        raw_text = ""
        finish_reason = None
        if choices:
            finish_reason = getattr(choices[0], "finish_reason", None)
            if getattr(choices[0], "message", None):
                raw_text = (choices[0].message.content or "").strip()

        if not raw_text:
            if finish_reason == "length":
                raise GroqServiceError(
                    502,
                    "Groq model reached the token limit before producing a final answer. Increase GROQ_MAX_TOKENS or try a concise prompt.",
                    retryable=True,
                )
            raise GroqServiceError(
                502,
                "Groq API returned an empty completion. Please retry.",
                retryable=True,
            )

        latency_ms = int((time.perf_counter() - start) * 1000)
        resolved_model = getattr(completion, "model", None) or self.model_id
        sections = parse_star_sections(raw_text)

        return GroqGenerateResponse(
            success=True,
            provider="groq",
            model=resolved_model,
            response=raw_text,
            answer=sections,
            latency_ms=latency_ms,
            word_count=len(raw_text.split()),
        )


groq_service = GroqService()

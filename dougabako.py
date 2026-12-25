"""Hosted Dougabako client for Python 3.10+ (standard library only)."""
import http.client
import json
import os
import re
from typing import Any, Literal, TypedDict, cast

__all__ = ["inspect", "DougabakoError", "InspectionReport", "retime", "RetimeInput", "RetimeReport"]


class InspectionReport(TypedDict):
    ok: bool
    summary: dict[str, Any]
    issues: list[dict[str, Any]]
    truncated: bool
    remaining: int | None


class _RetimeRequired(TypedDict):
    subtitles: str
    offsetMs: int


class RetimeInput(_RetimeRequired, total=False):
    durationSec: float


class _RetimeSummary(TypedDict):
    format: Literal["srt", "vtt"]
    cues: int
    offsetMs: int


class RetimeReport(TypedDict):
    ok: Literal[True]
    subtitles: str
    summary: _RetimeSummary
    remaining: int | None


class DougabakoError(Exception):
    def __init__(self, code: str, status: int | None = None,
                 remaining: int | None = None) -> None:
        self.code = code
        self.status = status
        self.remaining = remaining
        super().__init__(code if status is None else f"{code} (HTTP {status})")


def inspect(data: dict[str, Any], *, language: Literal["en", "ja"] = "en") -> InspectionReport:
    """Call once. A report with ok=False is a successful check with findings."""
    report = _post("inspect", data, language)
    if not (isinstance(report.get("ok"), bool)
            and isinstance(report.get("issues"), list)
            and type(report["summary"].get("issueCount")) is int
            and report["summary"]["issueCount"] >= 0
            and isinstance(report.get("truncated"), bool)):
        raise DougabakoError("invalid_response", 200, report["remaining"])
    return cast(InspectionReport, report)


def retime(data: RetimeInput, *, language: Literal["en", "ja"] = "en") -> RetimeReport:
    """Return shifted SRT/WebVTT text. Positive offsets move captions later."""
    report = _post("retime", data, language)
    summary = report["summary"]
    if not (report.get("ok") is True and isinstance(report.get("subtitles"), str)
            and summary.get("format") in ("srt", "vtt")
            and type(summary.get("cues")) is int and summary["cues"] > 0
            and type(summary.get("offsetMs")) is int):
        raise DougabakoError("invalid_response", 200, report["remaining"])
    return cast(RetimeReport, report)


def _post(operation: Literal["inspect", "retime"], data: dict[str, Any] | RetimeInput,
          language: Literal["en", "ja"]) -> dict[str, Any]:
    key = os.getenv("DOUGABAKO_KEY", "")
    if not re.fullmatch(r"dgb_[a-f0-9]{64}", key):
        raise DougabakoError("invalid_key")
    if language not in ("en", "ja"):
        raise DougabakoError("invalid_language")
    if not isinstance(data, dict) or not data:
        raise DougabakoError("invalid_input")
    try:
        body = json.dumps(data, ensure_ascii=False, allow_nan=False,
                          separators=(",", ":")).encode("utf-8")
    except (TypeError, ValueError, RecursionError):
        raise DougabakoError("invalid_input") from None
    if len(body) > 128 * 1024:
        raise DougabakoError("payload_too_large")

    status = remaining = None
    try:
        # One direct HTTPS POST. No redirect handling or automatic retry.
        connection = http.client.HTTPSConnection("dougabako.com", timeout=15)
        try:
            connection.request("POST", "/api/v1/" + operation, body=body, headers={
                "Content-Type": "application/json",
                "Accept-Language": language,
                "X-Dougabako-Key": key,
            })
            response = connection.getresponse()
            status = response.status
            count = response.getheader("X-Inspection-Remaining", "")
            if re.fullmatch(r"[0-9]{1,9}", count):
                remaining = int(count)
            if status != 200:
                raise DougabakoError("http_error", status, remaining)
            report = json.loads(response.read())
        finally:
            connection.close()
    except TimeoutError:
        raise DougabakoError("timeout", status, remaining) from None
    except (OSError, http.client.HTTPException):
        raise DougabakoError("network_error", status, remaining) from None
    except (ValueError, RecursionError):
        raise DougabakoError("invalid_response", status, remaining) from None

    if not isinstance(report, dict) or not isinstance(report.get("summary"), dict):
        raise DougabakoError("invalid_response", status, remaining)
    report["remaining"] = remaining
    return report

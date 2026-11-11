"""Generate bounded report explanations from the existing calculated facts."""

from __future__ import annotations

import json
import math
import re
from time import monotonic
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen


PROMPT_VERSION = "al-explanations-1.0.0"
SECTIONS = ("affordability", "valuation", "marketResearcher", "underwritingStrategist")
TEXT_FIELDS = (*SECTIONS, "reasoningSummary")
MAX_RESPONSE_BYTES = 65536
SYSTEM_PROMPT = (
    "You explain an Agentic Lender coursework mortgage report. The supplied Python "
    "calculations, policy recommendation, conditions and evidence are authoritative. "
    "Return the requested JSON object. Copy the supplied decision exactly. Write one "
    "short sentence per explanation, at most 35 words each. Explain what the supplied "
    "results and risks mean for this case in plain English. Use qualitative explanations, leaving figures "
    "in the structured report. Use no digits in explanations. Focus on prototype "
    "checks and avoid claims of regulatory compliance, verified inputs or guaranteed approval. "
    "Avoid the words regulatory, compliant, verified, approved and guaranteed in the output. "
    "Use 'human review' or 'professional assessment' when describing the required checks. "
    "Treat assumed income and costs as assumptions. "
    "Treat listing-price estimates and green eligibility as provisional. Describe "
    "market evidence according to its supplied freshness status. A central bank "
    "rate is market context and does not establish mortgage-rate trends. Prototype "
    "checks are illustrative and require human underwriting review. Use only "
    "supplied facts. The affordability explanation must mention assumptions when present. "
    "The valuation explanation must mention the listing-price proxy and uncertainty. "
    "The market explanation must reflect the evidence status and absent mortgage trend research. "
    "The underwriting explanation must describe the supplied recommendation as provisional."
)


class OllamaError(RuntimeError):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code


def _reject_nonfinite(_value):
    raise ValueError("Nonfinite JSON value")


class OllamaClient:
    def __init__(self, url: str, model: str, timeout: float):
        parsed = urlsplit(url)
        if parsed.scheme not in {"http", "https"} or not parsed.hostname or parsed.query or parsed.fragment:
            raise ValueError("AI_OLLAMA_URL must be an HTTP base URL")
        if not isinstance(model, str) or not model.strip():
            raise ValueError("AI_OLLAMA_MODEL must be a model name")
        self.url = url.rstrip("/")
        self.model = model.strip()
        self.timeout = float(timeout)
        if not math.isfinite(self.timeout) or self.timeout <= 0:
            raise ValueError("AI_OLLAMA_TIMEOUT_SECONDS must be a finite positive number")

    def _request(self, path, payload=None, timeout=None):
        data = None if payload is None else json.dumps(payload, allow_nan=False).encode("utf-8")
        request = Request(self.url + path, data=data, headers={"Content-Type": "application/json"})
        try:
            with urlopen(request, timeout=timeout or self.timeout) as response:
                raw = response.read(MAX_RESPONSE_BYTES + 1)
            if len(raw) > MAX_RESPONSE_BYTES:
                raise ValueError("Response exceeds size limit")
            result = json.loads(raw, parse_constant=_reject_nonfinite)
            if not isinstance(result, dict):
                raise ValueError("Expected a JSON object")
            return result
        except HTTPError as exc:
            if exc.code == 404:
                raise OllamaError("ollama_model_missing", "The configured Ollama model is unavailable; pull it before retrying") from exc
            raise OllamaError("ollama_unavailable", "Ollama could not complete the request") from exc
        except (URLError, OSError, TimeoutError) as exc:
            raise OllamaError("ollama_unavailable", "Ollama is unreachable or timed out") from exc
        except (ValueError, UnicodeError) as exc:
            raise OllamaError("ollama_invalid_response", "Ollama returned an invalid JSON response") from exc

    def health(self):
        status = {"provider": "ollama", "model": self.model, "ready": False}
        try:
            result = self._request("/api/tags", timeout=min(self.timeout, 1))
            models = result.get("models")
            if not isinstance(models, list):
                raise OllamaError("ollama_invalid_response", "Ollama returned an invalid model inventory")
            if not any(isinstance(item, dict) and item.get("name") == self.model for item in models):
                raise OllamaError("ollama_model_missing", "The configured model has not been pulled")
            status["ready"] = True
        except OllamaError as exc:
            status.update(error=exc.code, reason=str(exc))
        return status

    def enrich_report(self, report):
        decision = report["committeeDecision"]["decision"]
        schema = {
            "type": "object",
            "properties": {key: {"type": "string", "minLength": 1, "maxLength": 700,
                                 "pattern": "^[A-Za-z ,.'()!?-]+$"} for key in TEXT_FIELDS},
            "required": [*TEXT_FIELDS, "decision"],
            "additionalProperties": False,
        }
        schema["properties"]["decision"] = {"type": "string", "enum": [decision]}
        affordability = report["agentReport"]["affordability"]
        valuation = report["agentReport"]["valuation"]
        market = report["agentReport"]["marketResearcher"]
        strategist = report["agentReport"]["underwritingStrategist"]
        outcome = {"Approve": "positive prototype recommendation",
                   "Conditionally_Approve": "conditional prototype recommendation",
                   "Decline": "negative prototype recommendation"}
        # Explicit sentences help the small model interpret checks without reversing boolean flags.
        facts = {
            "affordability": [
                outcome[affordability["recommendation"]],
                "The stressed budget has money remaining." if affordability["netDisposableSurplus"] >= 0 else "The stressed budget has a shortfall.",
                "Net income is assumed." if affordability["usesAssumedNetIncome"] else "Net income was supplied by the applicant.",
                "Living costs are assumed." if affordability["usesAssumedLivingCosts"] else "Living costs were supplied by the applicant.",
                "Prototype affordability risk flags are present." if affordability["riskFlags"] else "No prototype affordability risk flags were raised.",
            ],
            "valuation": [
                "The estimate is a historical listing-price proxy with uncertainty.",
                "An independent professional property assessment is required.",
                "The asking price exceeds the model estimate." if valuation["askingPrice"] > valuation["estimatedValue"] else "The asking price is at or below the model estimate.",
                outcome[valuation["recommendation"]] + " for collateral checks.",
            ],
            "marketResearcher": [
                "The dated ECB evidence is " + market["evidenceStatus"] + ".",
                "ECB evidence provides context. Mortgage APRs are illustrative.",
                "Mortgage benchmark trends have not been researched.",
            ],
            "underwritingStrategist": [
                outcome[strategist["recommendation"]] + "; human review is required.",
                "There is a purchase funding shortfall." if strategist["fundingGap"] > 0 else "There is no purchase funding shortfall.",
                "Green eligibility is provisional pending BER proof." if strategist["greenMortgageEligibleProvisional"] else "This BER does not qualify for the prototype green discount.",
                "The AI has applied no discount. APR figures are illustrative.",
            ],
            "committeeDecision": [
                "Copy this decision label exactly: " + decision,
                "Human review of income, liabilities, property value, market evidence and BER proof is required.",
                "Required follow-up categories: " + ", ".join(condition["type"] for condition in report["committeeDecision"]["conditions"]),
            ],
        }
        started = monotonic()
        result = self._request("/api/chat", {
            "model": self.model,
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": json.dumps({"facts": facts, "responseSchema": schema}, allow_nan=False)},
            ],
            "format": schema,
            "stream": False,
            "think": False,
            "keep_alive": "10m",
            "options": {"temperature": 0, "num_ctx": 4096, "num_predict": 600},
        })
        if not isinstance(result, dict):
            raise OllamaError("ollama_invalid_response", "Ollama did not return a JSON object")
        message = result.get("message")
        if (result.get("model") != self.model or result.get("done") is not True
                or result.get("done_reason") != "stop" or not isinstance(message, dict)
                or not isinstance(message.get("content"), str)):
            raise OllamaError("ollama_invalid_response", "Ollama did not return a complete response from the configured model")
        try:
            explanation = json.loads(message["content"], parse_constant=_reject_nonfinite)
        except (ValueError, UnicodeError) as exc:
            raise OllamaError("ollama_invalid_response", "Ollama explanations must be a JSON object") from exc
        if not isinstance(explanation, dict) or set(explanation) != {*TEXT_FIELDS, "decision"}:
            raise OllamaError("ollama_invalid_response", "Ollama explanations do not match the report schema")
        if explanation["decision"] != decision:
            raise OllamaError("ollama_invalid_response", "Ollama changed the supplied policy recommendation")
        for key in TEXT_FIELDS:
            text = explanation[key]
            if not isinstance(text, str) or not text.strip() or len(text) > 700 or len(text.split()) > 50:
                raise OllamaError("ollama_invalid_response", "Ollama returned an empty or overlong explanation")
            if (not re.fullmatch(r"[A-Za-z ,.'()!?-]+", text)
                    or re.search(r"\b(?:regulat\w*|complian\w*|verified|approved|guaranteed)\b", text, re.IGNORECASE)):
                raise OllamaError("ollama_invalid_response", "Ollama explanations contained figures or unsupported assurance language")
        # Merge only validated narrative fields. Metrics, decisions and conditions come from Python.
        for section in SECTIONS:
            field = "notes" if section == "underwritingStrategist" else "summary"
            report["agentReport"][section][field] = explanation[section].strip()
        report["committeeDecision"]["reasoningSummary"] = (
            explanation["reasoningSummary"].strip() + " Human underwriting review is required."
        )
        report["agentReport"]["generation"] = {
            "provider": "ollama", "model": self.model, "promptVersion": PROMPT_VERSION,
            "status": "completed", "generationTimeMs": round((monotonic() - started) * 1000),
        }
        report["workflowTrace"].append("ollamaExplanations")
        return report

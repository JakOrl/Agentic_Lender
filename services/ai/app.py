from __future__ import annotations

import hmac
import json
import math
import os
from copy import deepcopy
from functools import lru_cache
from pathlib import Path
from typing import Any

from flask import Flask, jsonify, request


SERVICE_VERSION = "0.2.0"
SCHEMA_VERSION = "1.0.0"
EXAMPLE_PATH = Path(__file__).resolve().parent / "examples" / "example_response.json"

try:
    from dotenv import load_dotenv
except ImportError:
    pass
else:
    load_dotenv(Path(__file__).resolve().parent / ".env", override=False)


@lru_cache(maxsize=1)
def _load_example() -> dict[str, Any]:
    """Load and minimally verify the committed response fixture once."""
    with EXAMPLE_PATH.open(encoding="utf-8") as stream:
        example = json.load(stream)

    required_keys = {
        "schemaVersion",
        "responseId",
        "generatedAt",
        "mode",
        "valuation",
        "agentReport",
        "committeeDecision",
        "disclaimer",
    }
    missing = required_keys - example.keys()
    if missing:
        raise RuntimeError(f"Example response is missing fields: {sorted(missing)}")
    if example["mode"] != "synthetic_fixture":
        raise RuntimeError("The foundation fixture must remain explicitly synthetic")
    if example["committeeDecision"].get("humanReviewRequired") is not True:
        raise RuntimeError("The AI response must require human underwriting review")
    return example


def create_app(config=None) -> Flask:
    app = Flask(__name__)
    app.json.sort_keys = False
    app.config.update(AI_MODE=os.environ.get("AI_MODE", "model"),
                      MODEL_PATH=os.environ.get("AI_MODEL_PATH", str(EXAMPLE_PATH.parent.parent / "models/service_model.joblib")),
                      ALLOW_FIXTURE_FALLBACK=os.environ.get("AI_ALLOW_FIXTURE_FALLBACK", "false").lower() == "true",
                      AI_LLM_PROVIDER=os.environ.get("AI_LLM_PROVIDER", "none"),
                      AI_OLLAMA_URL=os.environ.get("AI_OLLAMA_URL", "http://127.0.0.1:11434"),
                      AI_OLLAMA_MODEL=os.environ.get("AI_OLLAMA_MODEL", "qwen3:1.7b"),
                      AI_OLLAMA_TIMEOUT_SECONDS=os.environ.get("AI_OLLAMA_TIMEOUT_SECONDS", "20"),
                      AI_GEMINI_MODEL=os.environ.get("AI_GEMINI_MODEL", "gemini-3.5-flash-lite"),
                      AI_GROQ_MODEL=os.environ.get("AI_GROQ_MODEL", "openai/gpt-oss-20b"),
                      GEMINI_API_KEY=os.environ.get("GEMINI_API_KEY", os.environ.get("GOOGLE_API_KEY", "")),
                      GROQ_API_KEY=os.environ.get("GROQ_API_KEY", ""),
                      AI_WORKFLOW_TIMEOUT_SECONDS=os.environ.get("AI_WORKFLOW_TIMEOUT_SECONDS", "25"),
                      AI_ECB_EVIDENCE_PATH=os.environ.get("AI_ECB_EVIDENCE_PATH"),
                      AI_MORTGAGE_EVIDENCE_PATH=os.environ.get("AI_MORTGAGE_EVIDENCE_PATH"),
                      AI_SERVICE_TOKEN=os.environ.get("AI_SERVICE_TOKEN", ""),
                      AI_REQUIRE_SERVICE_TOKEN=os.environ.get("AI_REQUIRE_SERVICE_TOKEN", "false").lower() == "true",
                      MAX_CONTENT_LENGTH=65536)
    if config:
        app.config.update(config)
    service_token = app.config["AI_SERVICE_TOKEN"]
    if app.config["AI_REQUIRE_SERVICE_TOKEN"] and not service_token:
        raise ValueError("AI_SERVICE_TOKEN must be set when AI_REQUIRE_SERVICE_TOKEN=true")
    if app.config["AI_MODE"] not in {"model", "fixture"}:
        raise ValueError("AI_MODE must be model or fixture")
    if app.config["AI_LLM_PROVIDER"] not in {"none", "ollama", "gemini", "groq", "committee"}:
        raise ValueError("AI_LLM_PROVIDER must be none, ollama, gemini, groq or committee")
    workflow, workflow_failure = None, None
    if app.config["AI_LLM_PROVIDER"] in {"gemini", "groq", "committee"}:
        if app.config["AI_MODE"] != "model" or app.config["ALLOW_FIXTURE_FALLBACK"]:
            raise ValueError("Cloud workflows require AI_MODE=model and fixture fallback disabled")
        workflow_timeout = float(app.config["AI_WORKFLOW_TIMEOUT_SECONDS"])
        if not math.isfinite(workflow_timeout) or not 0 < workflow_timeout < 30:
            raise ValueError("AI_WORKFLOW_TIMEOUT_SECONDS must be positive and below Core's thirty-second limit")
        try:
            from agent_workflow import AgentWorkflow
            from market_research import MarketResearchTool
            from provider_client import JsonProvider
            providers = app.config.get("AI_PROVIDER_CLIENTS") or {
                "ollama": JsonProvider("ollama", model=app.config["AI_OLLAMA_MODEL"], ollama_url=app.config["AI_OLLAMA_URL"]),
                "gemini": JsonProvider("gemini", model=app.config["AI_GEMINI_MODEL"], api_key=app.config["GEMINI_API_KEY"]),
                "groq": JsonProvider("groq", model=app.config["AI_GROQ_MODEL"], api_key=app.config["GROQ_API_KEY"]),
            }
            research = app.config.get("AI_MARKET_RESEARCH_TOOL") or MarketResearchTool(
                app.config["AI_ECB_EVIDENCE_PATH"], app.config["AI_MORTGAGE_EVIDENCE_PATH"])
            selected = app.config["AI_LLM_PROVIDER"]
            workflow = AgentWorkflow(providers, research, workflow_timeout,
                                     provider_override=None if selected == "committee" else selected)
        except ImportError:
            workflow_failure = "Install requirements-agents.txt to enable the cloud and LangGraph workflow"
    ollama = None
    if app.config["AI_LLM_PROVIDER"] == "ollama":
        if app.config["AI_MODE"] != "model" or app.config["ALLOW_FIXTURE_FALLBACK"]:
            raise ValueError("Ollama requires AI_MODE=model and AI_ALLOW_FIXTURE_FALLBACK=false")
        from ollama_client import OllamaClient
        ollama = OllamaClient(app.config["AI_OLLAMA_URL"], app.config["AI_OLLAMA_MODEL"],
                              app.config["AI_OLLAMA_TIMEOUT_SECONDS"])
    valuer, failure, mode = None, None, "synthetic_fixture"
    if app.config["AI_MODE"] == "model":
        try:
            from service_model import ServiceValuer
            valuer = ServiceValuer(app.config["MODEL_PATH"])
            mode = "model_demo"
        except (ImportError, RuntimeError):
            failure = ("Service model unavailable; install requirements.txt with Python 3.11 "
                       "and check AI_MODEL_PATH (default: models/service_model.joblib)")
            mode = "synthetic_fixture" if app.config["ALLOW_FIXTURE_FALLBACK"] else "unavailable"
    app.extensions["ai_valuer"] = valuer
    app.extensions["ai_workflow"] = workflow

    @app.before_request
    def authenticate_core():
        if service_token and request.path in {"/valuate", "/stress-test"}:
            expected = f"Bearer {service_token}".encode("utf-8")
            supplied = request.headers.get("Authorization", "").encode("utf-8")
            if not hmac.compare_digest(supplied, expected):
                return jsonify(error="unauthorized", message="Valid Core service token required"), 401

    @app.errorhandler(413)
    def too_large(_error):
        return jsonify(error="request_too_large", message="Request exceeds 64 KiB"), 413

    @app.get("/health")
    def health() -> tuple[Any, int]:
        llm_status = ollama.health() if ollama else {"provider": "none", "ready": None}
        if workflow:
            llm_status = workflow.configuration()
            if "ollama" in workflow.assignment.values():
                from ollama_client import OllamaClient
                local_status = OllamaClient(app.config["AI_OLLAMA_URL"], app.config["AI_OLLAMA_MODEL"], 1).health()
                llm_status["localModel"] = local_status
                llm_status["ready"] = llm_status["ready"] and local_status["ready"]
            llm_status["cloudCheck"] = "configuration_only"
        if workflow_failure:
            llm_status = {"provider": app.config["AI_LLM_PROVIDER"], "ready": False, "reason": workflow_failure}
        unavailable = mode == "unavailable" or llm_status["ready"] is False
        return (
            jsonify(
                {
                    "service": "al-ai-engine",
                    "status": "unavailable" if unavailable else "ok",
                    "serviceVersion": SERVICE_VERSION,
                    "schemaVersion": SCHEMA_VERSION,
                    "mode": mode,
                    "configuredMode": app.config["AI_MODE"], "modelReady": valuer is not None,
                    "fallbackActive": failure is not None and mode == "synthetic_fixture", "reason": failure,
                    "llm": llm_status,
                }
            ),
            503 if unavailable else 200,
        )

    @app.post("/valuate")
    def valuate() -> tuple[Any, int]:
        if not request.is_json:
            return (
                jsonify(
                    {
                        "error": "unsupported_media_type",
                        "message": "Content-Type must be application/json.",
                    }
                ),
                415,
            )

        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return (
                jsonify(
                    {
                        "error": "invalid_request",
                        "message": "Request body must be a JSON object.",
                    }
                ),
                400,
            )

        if mode == "unavailable":
            return jsonify(error="model_unavailable", message=failure), 503
        if workflow_failure:
            return jsonify(error="workflow_unavailable", message=workflow_failure), 503
        if mode == "synthetic_fixture":
            body = deepcopy(_load_example())
            if failure:
                body["fallbackReason"] = failure
            return jsonify(body), 200
        from service_model import InvalidInput
        try:
            from committee import build_report
            report = build_report(payload, app.extensions["ai_valuer"])
            if workflow:
                from provider_client import ProviderError
                try:
                    report = workflow.run(report, payload)
                except ProviderError as exc:
                    app.logger.warning("AI workflow failed (%s, %s)", exc.provider, exc.code)
                    return jsonify(error=exc.code, provider=exc.provider, message=str(exc)), 503
            if ollama:
                from ollama_client import OllamaError
                try:
                    report = ollama.enrich_report(report)
                except OllamaError as exc:
                    app.logger.warning("Ollama report generation failed (%s)", exc.code)
                    return jsonify(error=exc.code, message=str(exc)), 503
            return jsonify(report), 200
        except InvalidInput as exc:
            return jsonify(error="invalid_contract_fields", message=str(exc)), 422
        except Exception:
            return jsonify(error="model_unavailable", message="No complete report produced; application must remain Applied"), 503

    @app.post("/stress-test")
    def stress_test() -> tuple[Any, int]:
        if not request.is_json:
            return jsonify(error="unsupported_media_type", message="Content-Type must be application/json."), 415
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return jsonify(error="invalid_request", message="Request body must be a JSON object."), 400
        if valuer is None:
            return jsonify(error="model_unavailable", message="Stress tests require the real model; no fixture fallback is used"), 503
        from service_model import InvalidInput
        try:
            from committee import build_stress_test
            return jsonify(build_stress_test(payload, app.extensions["ai_valuer"])), 200
        except InvalidInput as exc:
            return jsonify(error="invalid_contract_fields", message=str(exc)), 422
        except Exception:
            return jsonify(error="calculation_unavailable", message="No complete stress-test result produced"), 503

    return app


app = create_app()


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5001, debug=False)

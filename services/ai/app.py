from __future__ import annotations

import json
import os
from copy import deepcopy
from functools import lru_cache
from pathlib import Path
from typing import Any

from flask import Flask, jsonify, request


SERVICE_VERSION = "0.2.0"
SCHEMA_VERSION = "1.0.0"
EXAMPLE_PATH = Path(__file__).resolve().parent / "examples" / "example_response.json"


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
                      MAX_CONTENT_LENGTH=65536)
    if config:
        app.config.update(config)
    if app.config["AI_MODE"] not in {"model", "fixture"}:
        raise ValueError("AI_MODE must be model or fixture")
    valuer, failure, mode = None, None, "synthetic_fixture"
    if app.config["AI_MODE"] == "model":
        try:
            from service_model import ServiceValuer
            valuer = ServiceValuer(app.config["MODEL_PATH"])
            mode = "model_demo"
        except (ImportError, RuntimeError):
            failure = "Service model unavailable; install Week 1 dependencies and train the service model"
            mode = "synthetic_fixture" if app.config["ALLOW_FIXTURE_FALLBACK"] else "unavailable"
    app.extensions["ai_valuer"] = valuer

    @app.errorhandler(413)
    def too_large(_error):
        return jsonify(error="request_too_large", message="Request exceeds 64 KiB"), 413

    @app.get("/health")
    def health() -> tuple[Any, int]:
        return (
            jsonify(
                {
                    "service": "al-ai-engine",
                    "status": "unavailable" if mode == "unavailable" else "ok",
                    "serviceVersion": SERVICE_VERSION,
                    "schemaVersion": SCHEMA_VERSION,
                    "mode": mode,
                    "configuredMode": app.config["AI_MODE"], "modelReady": valuer is not None,
                    "fallbackActive": failure is not None and mode == "synthetic_fixture", "reason": failure,
                }
            ),
            503 if mode == "unavailable" else 200,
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
        if mode == "synthetic_fixture":
            body = deepcopy(_load_example())
            if failure:
                body["fallbackReason"] = failure
            return jsonify(body), 200
        from service_model import InvalidInput
        try:
            from committee import build_report
            return jsonify(build_report(payload, app.extensions["ai_valuer"])), 200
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

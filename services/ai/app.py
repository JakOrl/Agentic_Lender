"""Synthetic walking-skeleton API for the AL-AI Engine.

The foundation phase deliberately returns a reviewed fixture instead of
pretending that a trained AVM or live multi-LLM committee exists. AL-Core can
integrate against this stable contract while the real engine is developed.
"""

from __future__ import annotations

import json
from copy import deepcopy
from functools import lru_cache
from pathlib import Path
from typing import Any

from flask import Flask, jsonify, request


SERVICE_VERSION = "0.1.0"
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


def create_app() -> Flask:
    app = Flask(__name__)
    app.json.sort_keys = False

    @app.get("/health")
    def health() -> tuple[Any, int]:
        return (
            jsonify(
                {
                    "service": "al-ai-engine",
                    "status": "ok",
                    "serviceVersion": SERVICE_VERSION,
                    "schemaVersion": SCHEMA_VERSION,
                    "mode": "synthetic_fixture",
                }
            ),
            200,
        )

    @app.post("/valuate")
    def valuate() -> tuple[Any, int]:
        """Return the deterministic foundation fixture for any JSON object."""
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

        # A copy prevents a future handler or test from mutating the cached fixture.
        return jsonify(deepcopy(_load_example())), 200

    return app


app = create_app()


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5001, debug=False)


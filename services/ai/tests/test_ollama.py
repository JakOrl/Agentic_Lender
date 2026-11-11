import json
import sys
import unittest
from copy import deepcopy
from io import BytesIO
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError, URLError

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app import create_app
from committee import build_report
from ollama_client import MAX_RESPONSE_BYTES, OllamaClient, OllamaError
from service_model import ServiceValuer


def completion(decision="Approve"):
    explanations = {
        "affordability": "The supplied prototype checks pass, using assumed income and living costs.",
        "valuation": "The listing price estimate requires confirmation by a qualified valuer.",
        "marketResearcher": "Review the dated market evidence and its freshness before proceeding.",
        "underwritingStrategist": "The prototype recommendation remains subject to the listed verification conditions.",
        "reasoningSummary": "The supplied checks support progression subject to human verification.",
        "decision": decision,
    }
    return {"model": "qwen3:1.7b", "done": True, "done_reason": "stop",
            "message": {"content": json.dumps(explanations)}}


class OllamaTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.payload = json.loads((ROOT / "examples/example_request.json").read_text())
        cls.valuer = ServiceValuer(ROOT / "models/service_model.joblib")

    def setUp(self):
        self.client = OllamaClient("http://127.0.0.1:11434", "qwen3:1.7b", 20)
        self.report = build_report(self.payload, self.valuer)

    def test_enrichment_preserves_calculations_and_policy_for_every_outcome(self):
        for changes, decision in (({}, "Approve"), ({"deposit": 0}, "Conditionally_Approve"),
                                  ({"grossAnnualIncome": 30000}, "Decline")):
            payload = deepcopy(self.payload)
            payload["application"].update(changes)
            original = build_report(payload, self.valuer)
            with self.subTest(decision=decision), patch.object(self.client, "_request", return_value=completion(decision)):
                report = self.client.enrich_report(deepcopy(original))
                self.assertEqual(report["valuation"], original["valuation"])
                for section in ("affordability", "valuation", "marketResearcher", "underwritingStrategist"):
                    for key, value in original["agentReport"][section].items():
                        if key not in {"summary", "notes"}:
                            self.assertEqual(report["agentReport"][section][key], value)
                for key, value in original["committeeDecision"].items():
                    if key != "reasoningSummary":
                        self.assertEqual(report["committeeDecision"][key], value)
                self.assertEqual(report["committeeDecision"]["decision"], decision)
                self.assertTrue(report["committeeDecision"]["humanReviewRequired"])
                self.assertIn("Human underwriting review", report["committeeDecision"]["reasoningSummary"])
                self.assertEqual(report["agentReport"]["generation"]["model"], "qwen3:1.7b")

    def test_request_excludes_identity_and_uses_a_constrained_single_call(self):
        payload = deepcopy(self.payload)
        payload["application"].update(email="private@example.invalid", name="Private Borrower")
        report = build_report(payload, self.valuer)
        with patch.object(self.client, "_request", return_value=completion()) as send:
            self.client.enrich_report(report)
        send.assert_called_once()
        path, body = send.call_args.args
        self.assertEqual(path, "/api/chat")
        self.assertFalse(body["stream"])
        self.assertFalse(body["think"])
        self.assertEqual(body["format"]["properties"]["decision"]["enum"], ["Approve"])
        prompt = body["messages"][1]["content"]
        for private in ("Private Borrower", "private@example.invalid", payload["applicationId"], payload["property"]["propertyId"]):
            self.assertNotIn(private, prompt)

    def test_rejects_malformed_incomplete_and_wrong_model_responses_without_partial_edits(self):
        cases = [None, [], {"message": {}}, {**completion(), "model": "other"},
                 {**completion(), "done": False}, {**completion(), "done_reason": "length"},
                 {**completion(), "message": {"content": "{broken"}},
                 {**completion(), "message": {"content": "[]"}},
                 {**completion(), "message": {"content": "NaN"}}, completion("Decline")]
        for response in cases:
            original = deepcopy(self.report)
            with self.subTest(response=response), patch.object(self.client, "_request", return_value=response):
                with self.assertRaises(OllamaError):
                    self.client.enrich_report(self.report)
            self.assertEqual(self.report, original)

    def test_rejects_extra_fields_and_invalid_explanations(self):
        for change in ({"extra": "unexpected"}, {"affordability": None}, {"valuation": " "},
                       {"reasoningSummary": "x" * 701}, {"marketResearcher": "word " * 71},
                       {"affordability": "The loan meets regulatory limits."},
                       {"valuation": "The estimate is 999999."},
                       {"valuation": "The estimate is \u00b9\u00b2\u00b3."},
                       {"underwritingStrategist": "Your income is verified and the loan is approved."}):
            response = completion()
            explanation = json.loads(response["message"]["content"])
            explanation.update(change)
            response["message"]["content"] = json.dumps(explanation)
            with self.subTest(change=change), patch.object(self.client, "_request", return_value=response):
                with self.assertRaises(OllamaError):
                    self.client.enrich_report(self.report)

    def test_transport_validates_json_and_response_size(self):
        for raw in (b"[]", b"{bad", b'{"value":NaN}', b"x" * (MAX_RESPONSE_BYTES + 1)):
            with self.subTest(raw=raw[:25]), patch("ollama_client.urlopen", return_value=BytesIO(raw)):
                with self.assertRaises(OllamaError) as error:
                    self.client._request("/api/tags")
                self.assertEqual(error.exception.code, "ollama_invalid_response")
        with patch("ollama_client.urlopen", return_value=BytesIO(b'{"models":[]}')):
            self.assertEqual(self.client._request("/api/tags"), {"models": []})

    def test_transport_failures_are_explicit(self):
        for failure, code in ((TimeoutError(), "ollama_unavailable"),
                              (URLError("connection refused"), "ollama_unavailable"),
                              (HTTPError(self.client.url, 404, "missing", {}, None), "ollama_model_missing"),
                              (HTTPError(self.client.url, 500, "error", {}, None), "ollama_unavailable")):
            with self.subTest(code=code), patch("ollama_client.urlopen", side_effect=failure):
                with self.assertRaises(OllamaError) as error:
                    self.client._request("/api/chat", {})
                self.assertEqual(error.exception.code, code)

    def test_health_checks_model_inventory_without_inference(self):
        for inventory, ready in (({"models": [{"name": "qwen3:1.7b"}]}, True),
                                 ({"models": []}, False), ({"models": "invalid"}, False)):
            with self.subTest(inventory=inventory), patch.object(self.client, "_request", return_value=inventory) as send:
                self.assertEqual(self.client.health()["ready"], ready)
                send.assert_called_once_with("/api/tags", timeout=1)

    def test_configuration_rejects_invalid_settings(self):
        for setting in ("bad", "", "nan", "inf", "0", "-1"):
            with self.subTest(timeout=setting), self.assertRaises(ValueError):
                OllamaClient("http://127.0.0.1:11434", "qwen3:1.7b", setting)
        for url in ("file:///tmp", "host:11434", "http://localhost?x=1"):
            with self.subTest(url=url), self.assertRaises(ValueError):
                OllamaClient(url, "qwen3:1.7b", 20)
        for config in ({"AI_LLM_PROVIDER": "invalid"},
                       {"AI_MODE": "fixture", "AI_LLM_PROVIDER": "ollama"},
                       {"AI_LLM_PROVIDER": "ollama", "ALLOW_FIXTURE_FALLBACK": True}):
            with self.subTest(config=config), self.assertRaises(ValueError):
                create_app(config)

    def test_api_returns_qwen_explanations_and_persistable_generation_metadata(self):
        app = create_app({"AI_LLM_PROVIDER": "ollama"})
        with patch("ollama_client.OllamaClient._request", return_value=completion()):
            response = app.test_client().post("/valuate", json=self.payload)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["mode"], "model_demo")
        self.assertEqual(response.json["agentReport"]["generation"]["provider"], "ollama")
        self.assertIn("ollamaExplanations", response.json["workflowTrace"])

    def test_api_failure_has_no_partial_report_or_fixture_fallback(self):
        app = create_app({"AI_LLM_PROVIDER": "ollama"})
        for response in ({}, completion("Decline")):
            with self.subTest(response=response), patch("ollama_client.OllamaClient._request", return_value=response):
                result = app.test_client().post("/valuate", json=self.payload)
            self.assertEqual(result.status_code, 503)
            self.assertEqual(result.json["error"], "ollama_invalid_response")
            self.assertNotIn("agentReport", result.json)
        with patch("ollama_client.OllamaClient._request", side_effect=OllamaError("ollama_unavailable", "Stopped")):
            result = app.test_client().post("/valuate", json=self.payload)
            health = app.test_client().get("/health")
        self.assertEqual(result.status_code, 503)
        self.assertEqual(health.status_code, 503)
        self.assertTrue(health.json["modelReady"])
        self.assertFalse(health.json["llm"]["ready"])

    def test_invalid_input_is_rejected_before_generation_and_stress_test_stays_calculated(self):
        client = create_app({"AI_LLM_PROVIDER": "ollama"}).test_client()
        with patch("ollama_client.OllamaClient._request") as send:
            self.assertEqual(client.post("/valuate", json={}).status_code, 422)
            response = client.post("/stress-test", json={**self.payload, "scenarioApr": 6})
        send.assert_not_called()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["scenario"]["monthlyRepayment"], 1966.53)


if __name__ == "__main__":
    unittest.main()

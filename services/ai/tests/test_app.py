from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path


SERVICE_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SERVICE_ROOT))

from app import create_app  # noqa: E402


EXAMPLE_PATH = SERVICE_ROOT / "examples" / "example_response.json"


class AiEngineApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        application = create_app({"AI_MODE": "fixture"})
        application.config.update(TESTING=True)
        cls.client = application.test_client()

    def test_health_describes_synthetic_mode(self) -> None:
        response = self.client.get("/health")
        self.assertEqual(response.status_code, 200)
        body = response.get_json()
        self.assertEqual(body["status"], "ok")
        self.assertEqual(body["mode"], "synthetic_fixture")
        self.assertEqual(body["schemaVersion"], "1.0.0")

    def test_valuate_returns_core_compatible_fixture(self) -> None:
        response = self.client.post("/valuate", json={"requestId": "test"})
        self.assertEqual(response.status_code, 200)
        body = response.get_json()
        self.assertEqual(body["schemaVersion"], "1.0.0")
        self.assertEqual(body["mode"], "synthetic_fixture")
        self.assertEqual(
            set(body["agentReport"]),
            {
                "reportId",
                "applicationId",
                "affordability",
                "valuation",
                "marketResearcher",
                "underwritingStrategist",
                "createdAt",
            },
        )
        self.assertEqual(
            body["committeeDecision"]["decision"], "Conditionally_Approve"
        )
        self.assertTrue(body["committeeDecision"]["humanReviewRequired"])

    def test_conditions_are_structured_objects(self) -> None:
        body = self.client.post("/valuate", json={}).get_json()
        conditions = body["committeeDecision"]["conditions"]
        self.assertGreater(len(conditions), 0)
        for condition in conditions:
            self.assertEqual(set(condition), {"type", "description"})
            self.assertTrue(condition["type"])
            self.assertTrue(condition["description"])

    def test_valuate_rejects_non_json_payload(self) -> None:
        response = self.client.post("/valuate", data="not json", content_type="text/plain")
        self.assertEqual(response.status_code, 415)
        self.assertEqual(response.get_json()["error"], "unsupported_media_type")

    def test_valuate_rejects_non_object_json(self) -> None:
        response = self.client.post("/valuate", json=["not", "an", "object"])
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.get_json()["error"], "invalid_request")

    def test_hosted_service_requires_matching_token_for_both_posts(self) -> None:
        app = create_app({"AI_MODE": "fixture", "AI_SERVICE_TOKEN": "demo-token",
                          "AI_REQUIRE_SERVICE_TOKEN": True})
        client = app.test_client()
        self.assertEqual(client.get("/health").status_code, 200)
        for path, authenticated_status in (("/valuate", 200), ("/stress-test", 503)):
            with self.subTest(path=path):
                self.assertEqual(client.post(path, json={}).status_code, 401)
                self.assertEqual(client.post(path, json={}, headers={"Authorization": "Bearer wrong"}).status_code, 401)
                self.assertEqual(client.post(path, json={}, headers={"Authorization": "Bearer demo-token"}).status_code, authenticated_status)

    def test_hosted_service_refuses_to_start_without_token(self) -> None:
        with self.assertRaisesRegex(ValueError, "AI_SERVICE_TOKEN"):
            create_app({"AI_MODE": "fixture", "AI_SERVICE_TOKEN": "", "AI_REQUIRE_SERVICE_TOKEN": True})

    def test_fixture_has_consistent_valuation_math(self) -> None:
        with EXAMPLE_PATH.open(encoding="utf-8") as stream:
            body = json.load(stream)

        estimate = body["valuation"]["estimatedValue"]
        lower, upper = body["valuation"]["confidenceRange"]
        loan = 328000
        reported_ltv = body["agentReport"]["valuation"]["verifiedLtv"]

        self.assertLess(lower, estimate)
        self.assertLess(estimate, upper)
        self.assertAlmostEqual(reported_ltv, loan / estimate, places=2)
        self.assertIn(
            body["committeeDecision"]["decision"],
            {"Approve", "Conditionally_Approve", "Decline"},
        )


if __name__ == "__main__":
    unittest.main()

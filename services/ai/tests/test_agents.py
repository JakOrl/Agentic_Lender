import asyncio
from copy import deepcopy
import json
from pathlib import Path
import sys
from time import monotonic
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from agent_workflow import AgentWorkflow, ROLES
from app import create_app
from committee import build_report
from market_research import mortgage_report
from provider_client import DEFAULT_MODELS, JsonProvider, ProviderError
from service_model import ServiceValuer


class FakeProvider(JsonProvider):
    def __init__(self, name, calls, forced_decision=None, failure=None, delay=0):
        super().__init__(name, api_key="test-secret")
        self.calls, self.forced_decision, self.failure, self.delay = calls, forced_decision, failure, delay

    async def generate(self, messages, schema, deadline):
        context = json.loads(messages[1]["content"])
        role = context["role"]
        self.calls.append((self.name, role, context))
        if self.delay:
            await asyncio.sleep(self.delay)
        if self.failure:
            raise ProviderError(self.failure, self.name, "Simulated provider failure")
        facts = context["facts"]
        decision = self.forced_decision or facts.get("policyRecommendation", facts.get("recommendation", "Approve"))
        data = {"summary": "The supplied facts require human review of this coursework example.",
                "recommendation": decision, "concernIds": [], "evidenceIds": list(context["evidenceReferences"])}
        if role == "underwritingStrategist":
            data["conditionIds"] = []
        return {"data": data, "provider": self.name, "model": self.model,
                "generationTimeMs": 1, "inputTokens": 10, "outputTokens": 10}


class CachedResearch:
    def __init__(self, market):
        self.market = market

    async def research(self, deadline):
        return deepcopy(self.market)


class AgentWorkflowTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.payload = json.loads((ROOT / "examples/example_request.json").read_text())
        cls.valuer = ServiceValuer(ROOT / "models/service_model.joblib")

    def setUp(self):
        self.calls = []
        self.providers = {name: FakeProvider(name, self.calls) for name in DEFAULT_MODELS}
        self.report = build_report(self.payload, self.valuer)
        market = deepcopy(self.report["agentReport"]["marketResearcher"])
        market.update(mortgageBenchmark=mortgage_report(), researchStatus="complete", mortgageBenchmarkTrend="falling")
        self.research = CachedResearch(market)

    def workflow(self, **kwargs):
        return AgentWorkflow(self.providers, self.research, **kwargs)

    def test_real_graph_runs_three_roles_before_strategist_and_keeps_the_contract(self):
        original = deepcopy(self.report)
        result = self.workflow().run(self.report, self.payload)
        self.assertEqual(self.report, original)
        self.assertEqual(result["valuation"], original["valuation"])
        self.assertEqual([role for provider, role, context in self.calls][-1], "underwritingStrategist")
        self.assertEqual(set(role for provider, role, context in self.calls[:3]), set(ROLES[:3]))
        strategist = self.calls[-1][2]
        self.assertEqual(set(strategist["upstreamAnalyses"]), set(ROLES[:3]))
        self.assertIn("historical advertised-price proxy", json.dumps(strategist))
        self.assertIn("2024 advertised-price proxy", json.dumps(result["valuation"]))
        affordability = next(context["facts"] for provider, role, context in self.calls if role == "affordability")
        self.assertEqual(affordability["incomeCapCheck"], "Within the illustrative income cap")
        self.assertEqual(affordability["netIncomeBasis"], "Assumed; requires verification")
        self.assertNotIn("baseMonthlyRepayment", affordability)
        generation = result["agentReport"]["generation"]
        self.assertEqual(generation["framework"], "langgraph")
        self.assertEqual({role["provider"] for role in generation["roles"]}, {"ollama", "gemini", "groq"})
        self.assertTrue(result["committeeDecision"]["humanReviewRequired"])
        self.assertEqual(result["agentReport"]["creditMemo"]["policyRecommendation"], "Approve")
        self.assertEqual(result["agentReport"]["affordability"]["baseMonthlyRepayment"], 1565.92)
        self.assertFalse(result["agentReport"]["underwritingStrategist"]["greenDiscountApplied"])
        self.assertFalse(result["agentReport"]["affordability"]["regulatoryCheckPerformed"])
        for provider, role, context in self.calls:
            text = json.dumps(context)
            self.assertNotIn("2024 advertised-price proxy", text)
            self.assertNotIn(self.payload["applicationId"], text)
            self.assertNotIn(self.payload["property"]["propertyId"], text)

    def test_generated_prose_cannot_override_displayed_recommendations(self):
        original = self.providers["groq"].generate

        async def mismatched_summary(messages, schema, deadline):
            result = await original(messages, schema, deadline)
            if json.loads(messages[1]["content"])["role"] == "underwritingStrategist":
                result["data"]["summary"] = "The prototype indicates a conditional approval pending human review."
                result["data"]["concernIds"] = ["R0"]
            return result

        self.providers["groq"].generate = mismatched_summary
        result = self.workflow().run(self.report, self.payload)
        decision = result["committeeDecision"]
        memo = result["agentReport"]["creditMemo"]
        self.assertEqual(decision["decision"], "Approve")
        self.assertIn("recommendation is Approve.", decision["reasoningSummary"])
        self.assertNotIn("conditional approval", decision["reasoningSummary"])
        self.assertEqual(memo["executiveSummary"], decision["reasoningSummary"])
        self.assertIn("All four agents agree", memo["agreementSummary"])
        strategist = memo["roleAssessments"]["underwritingStrategist"]
        self.assertEqual(strategist["agreementSummary"], memo["agreementSummary"])
        self.assertNotIn("conditional approval", strategist["summary"])
        self.assertIn("agent recommendation is Approve.", strategist["summary"])
        self.assertIn(strategist["concerns"][0], strategist["summary"])
        self.assertEqual(result["agentReport"]["underwritingStrategist"]["notes"], decision["reasoningSummary"])
        self.assertTrue(decision["humanReviewRequired"])

    def test_policy_decline_cannot_be_upgraded_by_any_model(self):
        payload = deepcopy(self.payload)
        payload["application"]["grossAnnualIncome"] = 30000
        report = build_report(payload, self.valuer)
        self.providers = {name: FakeProvider(name, self.calls, forced_decision="Approve") for name in DEFAULT_MODELS}
        result = self.workflow().run(report, payload)
        self.assertEqual(result["committeeDecision"]["decision"], "Decline")
        self.assertEqual(result["agentReport"]["creditMemo"]["policyRecommendation"], "Decline")
        self.assertTrue(result["agentReport"]["creditMemo"]["disagreements"])
        self.assertIn("agents differ", result["agentReport"]["creditMemo"]["agreementSummary"])
        self.assertIn("recommendation is Decline.", result["committeeDecision"]["reasoningSummary"])
        self.assertIn("agent_disagreement", [condition["type"] for condition in result["committeeDecision"]["conditions"]])

    def test_all_three_policy_outcomes_and_single_provider_comparisons(self):
        for name in DEFAULT_MODELS:
            for changes, expected in (({}, "Approve"), ({"deposit": 0}, "Conditionally_Approve"), ({"grossAnnualIncome": 30000}, "Decline")):
                payload = deepcopy(self.payload)
                payload["application"].update(changes)
                report = build_report(payload, self.valuer)
                self.calls.clear()
                self.providers = {provider: FakeProvider(provider, self.calls, forced_decision=expected) for provider in DEFAULT_MODELS}
                with self.subTest(provider=name, decision=expected):
                    result = self.workflow(provider_override=name).run(report, payload)
                    self.assertEqual(result["committeeDecision"]["decision"], expected)
                    self.assertEqual({provider for provider, role, context in self.calls}, {name})
                    self.assertEqual(result["schemaVersion"], "1.0.0")
                    self.assertEqual(result["valuation"]["estimatedValue"], 386621.4)

    def test_missing_market_evidence_requires_an_explicit_condition(self):
        self.research.market["researchStatus"] = "partial"
        result = self.workflow().run(self.report, self.payload)
        self.assertEqual(result["committeeDecision"]["decision"], "Conditionally_Approve")
        self.assertIn("recommendation is Conditionally Approve.", result["committeeDecision"]["reasoningSummary"])
        self.assertIn("market evidence is incomplete", result["agentReport"]["creditMemo"]["agreementSummary"])
        self.assertIn("market_research_incomplete", [condition["type"] for condition in result["committeeDecision"]["conditions"]])

    def test_provider_failure_produces_no_result_and_leaves_the_original_report_intact(self):
        original = deepcopy(self.report)
        self.providers["gemini"].failure = "provider_rate_limited"
        with self.assertRaises(ProviderError) as error:
            self.workflow().run(self.report, self.payload)
        self.assertEqual(error.exception.code, "provider_rate_limited")
        self.assertEqual(self.report, original)
        self.assertNotIn("underwritingStrategist", [role for provider, role, context in self.calls])

    def test_deadline_cancels_the_workflow(self):
        self.providers["gemini"].delay = 1
        start = monotonic()
        with self.assertRaises(ProviderError) as error:
            self.workflow(timeout=0.02).run(self.report, self.payload)
        self.assertEqual(error.exception.code, "workflow_timeout")
        self.assertLess(monotonic() - start, 0.5)

    def test_unknown_citations_are_rejected(self):
        original = self.providers["groq"].generate
        async def invented_reference(*args):
            result = await original(*args)
            result["data"]["evidenceIds"] = ["INVENTED_SOURCE"]
            return result
        self.providers["groq"].generate = invented_reference
        with self.assertRaises(ProviderError) as error:
            self.workflow().run(self.report, self.payload)
        self.assertEqual(error.exception.code, "provider_invalid_response")

    def test_unknown_concerns_and_conditions_are_rejected(self):
        original = self.providers["groq"].generate
        for field in ("concernIds", "conditionIds"):
            async def invented_identifier(*args):
                result = await original(*args)
                result["data"][field] = ["INVENTED"]
                return result
            self.providers["groq"].generate = invented_identifier
            with self.subTest(field=field), self.assertRaises(ProviderError) as error:
                asyncio.run(self.workflow().analyse("underwritingStrategist", {"requiredConditions": []},
                    {}, monotonic() + 5))
            self.assertEqual(error.exception.code, "provider_invalid_response")

    def test_transient_or_invalid_output_has_one_bounded_retry_but_quota_does_not(self):
        original = self.providers["groq"].generate
        for code, expected_calls, succeeds in (("provider_invalid_response", 2, True),
                                              ("provider_unavailable", 2, True),
                                              ("provider_rate_limited", 1, False)):
            attempts = []
            async def initially_failed(*args):
                attempts.append(True)
                if len(attempts) == 1:
                    raise ProviderError(code, "groq", "Temporary failure")
                return await original(*args)
            self.providers["groq"].generate = initially_failed
            with self.subTest(code=code):
                coroutine = self.workflow().analyse("affordability", {}, {}, monotonic() + 5)
                if succeeds:
                    result = asyncio.run(coroutine)
                    self.assertEqual(result["attempts"], 2)
                else:
                    with self.assertRaises(ProviderError):
                        asyncio.run(coroutine)
                self.assertEqual(len(attempts), expected_calls)

    def test_api_success_and_failure_use_the_existing_endpoint(self):
        config = {"AI_LLM_PROVIDER": "committee", "AI_PROVIDER_CLIENTS": self.providers,
                  "AI_MARKET_RESEARCH_TOOL": self.research}
        client = create_app(config).test_client()
        result = client.post("/valuate", json=self.payload)
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json["agentReport"]["generation"]["provider"], "committee")
        self.providers["groq"].failure = "provider_rate_limited"
        result = client.post("/valuate", json=self.payload)
        self.assertEqual(result.status_code, 503)
        self.assertEqual(result.json["error"], "provider_rate_limited")
        self.assertNotIn("agentReport", result.json)
        self.assertNotIn("test-secret", result.get_data(as_text=True))

    def test_input_validation_and_stress_simulation_do_not_call_cloud_models(self):
        client = create_app({"AI_LLM_PROVIDER": "committee", "AI_PROVIDER_CLIENTS": self.providers,
                             "AI_MARKET_RESEARCH_TOOL": self.research}).test_client()
        self.assertEqual(client.post("/valuate", json={}).status_code, 422)
        response = client.post("/stress-test", json={**self.payload, "scenarioApr": 6})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["scenario"]["monthlyRepayment"], 1966.53)
        self.assertEqual(self.calls, [])

    def test_missing_keys_and_invalid_workflow_configuration(self):
        self.providers["gemini"].api_key = ""
        self.assertFalse(self.workflow().configuration()["ready"])
        with self.assertRaises(ProviderError) as error:
            self.workflow().run(self.report, self.payload)
        self.assertEqual(error.exception.code, "provider_unconfigured")
        self.assertEqual(self.calls, [])
        for timeout in (0, -1, 121, float("nan")):
            with self.subTest(timeout=timeout), self.assertRaises(ValueError):
                self.workflow(timeout=timeout)
        with self.assertRaises(ValueError):
            create_app({"AI_LLM_PROVIDER": "committee", "AI_WORKFLOW_TIMEOUT_SECONDS": 30})


if __name__ == "__main__":
    unittest.main()

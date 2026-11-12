import asyncio
import json
import sys
from pathlib import Path
from time import monotonic
import unittest

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from provider_client import DEFAULT_MODELS, MAX_RESPONSE_BYTES, JsonProvider, ProviderError


SCHEMA = {"type": "object", "properties": {"summary": {"type": "string"}},
          "required": ["summary"], "additionalProperties": False}
MESSAGES = [{"role": "system", "content": "Return the requested JSON."},
            {"role": "user", "content": "Explain the fictional case."}]


def response_body(name, data=None):
    text = json.dumps(data if data is not None else {"summary": "A fictional example requires human review."})
    if name == "ollama":
        return {"model": DEFAULT_MODELS[name], "message": {"content": text}, "done": True, "done_reason": "stop"}
    if name == "groq":
        return {"model": DEFAULT_MODELS[name], "choices": [{"finish_reason": "stop", "message": {"content": text}}],
                "usage": {"prompt_tokens": 12, "completion_tokens": 8}}
    return {"modelVersion": DEFAULT_MODELS[name], "candidates": [{"finishReason": "STOP",
            "content": {"parts": [{"text": "private thought", "thought": True}, {"text": text}]}}],
            "usageMetadata": {"promptTokenCount": 12, "candidatesTokenCount": 8}}


class ProviderTests(unittest.IsolatedAsyncioTestCase):
    async def test_all_transports_produce_the_same_validated_result(self):
        for name in DEFAULT_MODELS:
            requests = []
            def handler(request):
                requests.append(request)
                return httpx.Response(200, json=response_body(name))
            provider = JsonProvider(name, api_key="test-secret", transport=httpx.MockTransport(handler))
            result = await provider.generate(MESSAGES, SCHEMA, monotonic() + 2)
            self.assertEqual(result["data"], {"summary": "A fictional example requires human review."})
            self.assertEqual(result["provider"], name)
            self.assertEqual(result["model"], DEFAULT_MODELS[name])
            body = json.loads(requests[0].content)
            self.assertNotIn("test-secret", requests[0].url.query.decode())
            if name == "gemini":
                self.assertEqual(requests[0].headers["x-goog-api-key"], "test-secret")
                self.assertEqual(body["generationConfig"]["responseFormat"]["text"]["schema"], SCHEMA)
                self.assertEqual(body["generationConfig"]["thinkingConfig"]["thinkingLevel"], "minimal")
                self.assertEqual(result["inputTokens"], 12)
            elif name == "groq":
                self.assertEqual(requests[0].headers["authorization"], "Bearer test-secret")
                self.assertTrue(body["response_format"]["json_schema"]["strict"])
            else:
                self.assertFalse(body["think"])
                self.assertFalse(body["stream"])

    async def test_http_failures_are_clear_and_do_not_expose_secrets(self):
        for status, expected in ((401, "provider_authentication_failed"), (403, "provider_authentication_failed"),
                                 (404, "provider_model_missing"), (429, "provider_rate_limited"), (503, "provider_unavailable")):
            provider = JsonProvider("groq", api_key="test-secret", transport=httpx.MockTransport(
                lambda request: httpx.Response(status, json={"error": {"message": "test-secret"}})))
            with self.subTest(status=status), self.assertRaises(ProviderError) as error:
                await provider.generate(MESSAGES, SCHEMA, monotonic() + 2)
            self.assertEqual(error.exception.code, expected)
            self.assertNotIn("test-secret", str(error.exception))

    async def test_schema_and_completion_checks_reject_partial_or_unexpected_output(self):
        cases = [[], {}, {**response_body("groq"), "model": "other"},
                 response_body("groq", {"extra": "unexpected"}),
                 {**response_body("groq"), "choices": [{"finish_reason": "length", "message": {"content": "{}"}}]},
                 {**response_body("groq"), "choices": [{"finish_reason": "stop", "message": {"content": "{broken"}}]}]
        for body in cases:
            provider = JsonProvider("groq", api_key="test", transport=httpx.MockTransport(lambda request: httpx.Response(200, json=body)))
            with self.subTest(body=body), self.assertRaises(ProviderError) as error:
                await provider.generate(MESSAGES, SCHEMA, monotonic() + 2)
            self.assertEqual(error.exception.code, "provider_invalid_response")

    async def test_nonfinite_and_oversized_responses_are_rejected(self):
        for raw in (b'{"value":NaN}', b"x" * (MAX_RESPONSE_BYTES + 1)):
            provider = JsonProvider("groq", api_key="test", transport=httpx.MockTransport(lambda request: httpx.Response(200, content=raw)))
            with self.assertRaises(ProviderError) as error:
                await provider.generate(MESSAGES, SCHEMA, monotonic() + 2)
            self.assertEqual(error.exception.code, "provider_invalid_response")

    async def test_missing_key_and_expired_deadline_prevent_network_calls(self):
        def forbidden(request):
            raise AssertionError("Network call should not run")
        provider = JsonProvider("groq", transport=httpx.MockTransport(forbidden))
        with self.assertRaises(ProviderError) as error:
            await provider.generate(MESSAGES, SCHEMA, monotonic() + 2)
        self.assertEqual(error.exception.code, "provider_unconfigured")
        provider.api_key = "test"
        with self.assertRaises(ProviderError) as error:
            await provider.generate(MESSAGES, SCHEMA, monotonic() - 1)
        self.assertEqual(error.exception.code, "workflow_timeout")

    async def test_deadline_cancels_a_slow_provider(self):
        async def slow(request):
            await asyncio.sleep(1)
            return httpx.Response(200, json=response_body("groq"))
        provider = JsonProvider("groq", api_key="test", transport=httpx.MockTransport(slow))
        start = monotonic()
        with self.assertRaises(ProviderError) as error:
            await provider.generate(MESSAGES, SCHEMA, start + 0.02)
        self.assertEqual(error.exception.code, "workflow_timeout")
        self.assertLess(monotonic() - start, 0.5)

    async def test_connection_failure_is_redacted(self):
        def disconnected(request):
            raise httpx.ConnectError("secret from remote error", request=request)
        provider = JsonProvider("groq", api_key="test", transport=httpx.MockTransport(disconnected))
        with self.assertRaises(ProviderError) as error:
            await provider.generate(MESSAGES, SCHEMA, monotonic() + 2)
        self.assertEqual(error.exception.code, "provider_unavailable")
        self.assertNotIn("secret", str(error.exception))


if __name__ == "__main__":
    unittest.main()

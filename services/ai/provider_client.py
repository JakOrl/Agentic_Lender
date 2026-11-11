"""Bounded JSON calls to the three configured inference providers."""

from __future__ import annotations

import asyncio
import json
import math
from time import monotonic

import httpx
from jsonschema import Draft202012Validator, ValidationError


MAX_RESPONSE_BYTES = 262144
DEFAULT_MODELS = {"ollama": "qwen3:1.7b", "gemini": "gemini-3.5-flash-lite", "groq": "openai/gpt-oss-20b"}


class ProviderError(RuntimeError):
    def __init__(self, code, provider, message):
        super().__init__(message)
        self.code = code
        self.provider = provider


def _finite_json(value):
    raise ValueError("Nonfinite JSON value")


def parse_json(text):
    return json.loads(text, parse_constant=_finite_json)


class JsonProvider:
    def __init__(self, name, model=None, api_key="", ollama_url="http://127.0.0.1:11434", timeout=18, transport=None):
        if name not in DEFAULT_MODELS:
            raise ValueError("Unknown inference provider")
        self.name = name
        self.model = model or DEFAULT_MODELS[name]
        self.api_key = api_key or ""
        self.ollama_url = ollama_url.rstrip("/")
        self.timeout = float(timeout)
        self.transport = transport
        if not self.model.strip() or not math.isfinite(self.timeout) or self.timeout <= 0:
            raise ValueError("Provider model and positive finite timeout are required")

    @property
    def configured(self):
        return self.name == "ollama" or bool(self.api_key.strip())

    def request(self, messages, schema):
        if self.name == "ollama":
            return self.ollama_url + "/api/chat", {}, {
                "model": self.model, "messages": messages, "format": schema, "stream": False,
                "think": False, "keep_alive": "10m",
                "options": {"temperature": 0, "num_ctx": 4096, "num_predict": 512},
            }
        if self.name == "groq":
            return "https://api.groq.com/openai/v1/chat/completions", {"Authorization": "Bearer " + self.api_key}, {
                "model": self.model, "messages": messages, "temperature": 0,
                "max_completion_tokens": 1000, "reasoning_effort": "low",
                "response_format": {"type": "json_schema", "json_schema": {
                    "name": "agent_report", "strict": True, "schema": schema,
                }},
            }
        system = "\n".join(message["content"] for message in messages if message["role"] == "system")
        contents = [{"role": "model" if message["role"] == "assistant" else "user",
                     "parts": [{"text": message["content"]}]} for message in messages if message["role"] != "system"]
        return "https://generativelanguage.googleapis.com/v1beta/models/" + self.model + ":generateContent", {
            "x-goog-api-key": self.api_key,
        }, {"contents": contents, "systemInstruction": {"parts": [{"text": system}]},
            "generationConfig": {"maxOutputTokens": 1000,
                "thinkingConfig": {"thinkingLevel": "minimal" if "flash-lite" in self.model else "low"},
                "responseFormat": {"text": {"mimeType": "APPLICATION_JSON", "schema": schema}}}}

    def response(self, body):
        if self.name == "ollama":
            if body.get("model") != self.model or body.get("done") is not True or body.get("done_reason") != "stop":
                raise ValueError("Incomplete or unexpected model output")
            return body["message"]["content"], body["model"], body.get("prompt_eval_count", 0), body.get("eval_count", 0)
        if self.name == "groq":
            choice = body["choices"][0]
            if choice.get("finish_reason") != "stop" or body.get("model") != self.model:
                raise ValueError("Incomplete or unexpected model output")
            usage = body.get("usage", {})
            return choice["message"]["content"], body["model"], usage.get("prompt_tokens", 0), usage.get("completion_tokens", 0)
        candidate = body["candidates"][0]
        if candidate.get("finishReason") != "STOP":
            raise ValueError("Incomplete Gemini output")
        text = "".join(part.get("text", "") for part in candidate["content"]["parts"] if not part.get("thought"))
        usage = body.get("usageMetadata", {})
        return text, body.get("modelVersion", self.model), usage.get("promptTokenCount", 0), usage.get("candidatesTokenCount", 0)

    async def generate(self, messages, schema, deadline):
        if not self.configured:
            raise ProviderError("provider_unconfigured", self.name, "A local API key is required for " + self.name)
        remaining = deadline - monotonic()
        if remaining <= 0:
            raise ProviderError("workflow_timeout", self.name, "The AI workflow exceeded its deadline")
        url, headers, payload = self.request(messages, schema)
        started = monotonic()
        try:
            async with asyncio.timeout(min(self.timeout, remaining)):
                async with httpx.AsyncClient(transport=self.transport, timeout=min(self.timeout, remaining)) as client:
                    async with client.stream("POST", url, headers=headers, json=payload) as response:
                        if response.status_code == 429:
                            raise ProviderError("provider_rate_limited", self.name, "The free-tier quota was reached for " + self.name)
                        if response.status_code in {401, 403}:
                            raise ProviderError("provider_authentication_failed", self.name, "The API key or model access was rejected by " + self.name)
                        if response.status_code == 404:
                            raise ProviderError("provider_model_missing", self.name, "The configured model is unavailable on " + self.name)
                        if response.status_code == 400:
                            raise ProviderError("provider_invalid_response", self.name, "The provider rejected the requested report format or generated invalid output")
                        if not response.is_success:
                            raise ProviderError("provider_unavailable", self.name, "The provider could not complete the request")
                        raw = bytearray()
                        async for chunk in response.aiter_bytes():
                            raw.extend(chunk)
                            if len(raw) > MAX_RESPONSE_BYTES:
                                raise ValueError("Provider response exceeds size limit")
            body = parse_json(raw)
            if not isinstance(body, dict):
                raise ValueError("Provider response must be an object")
            text, model, input_tokens, output_tokens = self.response(body)
            if (not isinstance(model, str) or not model.strip()
                    or any(type(count) is not int or count < 0 for count in (input_tokens, output_tokens))):
                raise ValueError("Invalid model or token metadata")
            value = parse_json(text)
            Draft202012Validator(schema).validate(value)
            return {"data": value, "provider": self.name, "model": model,
                    "generationTimeMs": round((monotonic() - started) * 1000),
                    "inputTokens": input_tokens, "outputTokens": output_tokens}
        except ProviderError:
            raise
        except (TimeoutError, httpx.TimeoutException) as exc:
            raise ProviderError("workflow_timeout", self.name, "The AI provider exceeded the request deadline") from exc
        except httpx.HTTPError as exc:
            raise ProviderError("provider_unavailable", self.name, "The AI provider could not be reached") from exc
        except (ValueError, TypeError, KeyError, IndexError, AttributeError, RecursionError, ValidationError) as exc:
            raise ProviderError("provider_invalid_response", self.name, "The AI provider returned an invalid or incomplete report") from exc

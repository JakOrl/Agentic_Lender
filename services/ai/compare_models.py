"""Run the same fictional applications through individual models or the mixed committee."""

import argparse
from copy import deepcopy
import json
from pathlib import Path
import time

from dotenv import load_dotenv


ROOT = Path(__file__).resolve().parent
CASES = {"approve": {}, "conditional": {"deposit": 0}, "decline": {"grossAnnualIncome": 30000}}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--providers", nargs="+", choices=["committee", "ollama", "gemini", "groq"], default=["committee"])
    parser.add_argument("--cases", nargs="+", choices=list(CASES), default=["approve"])
    parser.add_argument("--env-file", type=Path, default=ROOT / ".env")
    parser.add_argument("--pause-seconds", type=float, default=30, help="Pause between cases to reduce free-tier quota pressure")
    parser.add_argument("--timeout-seconds", type=float, default=90,
                        help="Standalone comparison deadline, at most 120 seconds; does not change the API deadline")
    args = parser.parse_args()
    if not 0 <= args.pause_seconds <= 60:
        parser.error("--pause-seconds must be between zero and sixty")
    if not 0 < args.timeout_seconds <= 120:
        parser.error("--timeout-seconds must be positive and at most 120")
    load_dotenv(args.env_file, override=False)
    from app import create_app
    from agent_workflow import AgentWorkflow
    from committee import build_report
    from provider_client import ProviderError

    application = create_app({"AI_MODE": "model", "ALLOW_FIXTURE_FALLBACK": False, "AI_LLM_PROVIDER": "committee"})
    valuer = application.extensions["ai_valuer"]
    if valuer is None:
        print(json.dumps({"status": "failed", "error": "model_unavailable"}))
        return 1
    mixed = application.extensions["ai_workflow"]
    for provider in mixed.providers.values():
        provider.timeout = args.timeout_seconds
    failed = False
    original = json.loads((ROOT / "examples/example_request.json").read_text())
    remaining_runs = len(args.providers) * len(args.cases)
    for provider in args.providers:
        workflow = AgentWorkflow(mixed.providers, mixed.research, args.timeout_seconds,
                                 provider_override=None if provider == "committee" else provider)
        for case in args.cases:
            payload = deepcopy(original)
            payload["application"].update(CASES[case])
            started = time.monotonic()
            try:
                report = workflow.run(build_report(payload, valuer), payload)
                result = {"case": case, "provider": provider, "status": "completed", "report": report}
            except ProviderError as exc:
                failed = True
                result = {"case": case, "provider": provider, "status": "failed",
                          "error": exc.code, "failedProvider": exc.provider}
            result["elapsedSeconds"] = round(time.monotonic() - started, 3)
            print(json.dumps(result, allow_nan=False), flush=True)
            remaining_runs -= 1
            if remaining_runs:
                time.sleep(args.pause_seconds)
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())

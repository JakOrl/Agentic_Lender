"""Read cached ECB evidence; refresh it explicitly without sending application data."""

import argparse
import csv
from datetime import date, datetime, timezone
import io
import json
import math
import os
from pathlib import Path
import sys
import tempfile
from urllib.parse import urlencode
from urllib.request import Request, urlopen


SERIES_KEY = "FM.B.U2.EUR.4F.KR.MRR_FR.LEV"
SOURCE_NAME = "European Central Bank"
SOURCE_URL = f"https://data.ecb.europa.eu/data/datasets/FM/{SERIES_KEY}"
API_URL = "https://data-api.ecb.europa.eu/service/data/FM/B.U2.EUR.4F.KR.MRR_FR.LEV"
RATE_TYPE = "ECB main refinancing operations"
UNIT = "percent per annum"
MAX_AGE_DAYS = 7
MAX_DOWNLOAD_BYTES = 1000000
DEFAULT_PATH = Path(__file__).resolve().parent / "evidence/ecb_mro.json"
CONTEXT_FLAGS = [
    "ECB policy rate is market context; mortgage APRs remain illustrative",
    "Mortgage benchmark trend has not been researched",
]


def utc_today():
    return datetime.now(timezone.utc).date()


def data_url(day):
    return API_URL + "?" + urlencode({"format": "csvdata", "lastNObservations": 1,
                                      "endPeriod": day.isoformat()})


def _date(value):
    if not isinstance(value, str):
        raise ValueError("Evidence dates must be YYYY-MM-DD strings")
    parsed = date.fromisoformat(value)
    if parsed.isoformat() != value:
        raise ValueError("Evidence dates must use YYYY-MM-DD")
    return parsed


def validate_snapshot(record, today=None):
    today = today if today is not None else utc_today()
    if not isinstance(record, dict):
        raise ValueError("Evidence must be an object")
    expected = {"sourceName": SOURCE_NAME, "sourceUrl": SOURCE_URL,
                "seriesKey": SERIES_KEY, "rateType": RATE_TYPE, "unit": UNIT}
    if any(record.get(key) != value for key, value in expected.items()):
        raise ValueError("Evidence source, series or units do not match the ECB MRO series")
    rate = record.get("centralBankBaseRate")
    try:
        valid_rate = not isinstance(rate, bool) and isinstance(rate, (int, float)) and math.isfinite(rate)
    except OverflowError:
        valid_rate = False
    if not valid_rate:
        raise ValueError("Evidence rate must be a finite number")
    effective, retrieved = _date(record.get("effectiveDate")), _date(record.get("retrievedDate"))
    if effective > retrieved or retrieved > today:
        raise ValueError("Evidence dates are future-dated or out of order")
    if record.get("dataUrl") != data_url(retrieved):
        raise ValueError("Evidence download URL does not match the recorded source check")
    return {**expected, "centralBankBaseRate": float(rate), "effectiveDate": effective.isoformat(),
            "retrievedDate": retrieved.isoformat(), "dataUrl": record["dataUrl"]}


def market_evidence_report(path=None, today=None):
    today = today if today is not None else utc_today()
    path = Path(path) if path is not None else DEFAULT_PATH
    report = {"centralBankBaseRate": 0.0, "baseRateAvailable": False,
              "mortgageBenchmarkTrend": "not_researched", "sourceName": "", "sourceUrl": "",
              "dataUrl": "", "rateType": RATE_TYPE, "seriesKey": SERIES_KEY, "unit": UNIT,
              "effectiveDate": "", "retrievedDate": "", "evidenceAgeDays": None,
              "maxEvidenceAgeDays": MAX_AGE_DAYS, "usedForPricing": False,
              "recommendation": "Conditionally_Approve", "riskFlags": list(CONTEXT_FLAGS)}
    try:
        record = validate_snapshot(json.loads(path.read_text(encoding="utf-8")), today)
    except FileNotFoundError:
        report.update(evidenceStatus="missing", summary="Market evidence is missing; refresh the ECB snapshot")
    except (OSError, UnicodeError, ValueError, TypeError, RecursionError):
        report.update(evidenceStatus="invalid", summary="Market evidence is invalid; refresh the ECB snapshot")
    else:
        age = (today - _date(record["retrievedDate"])).days
        fresh = age <= MAX_AGE_DAYS
        report.update(record, evidenceAgeDays=age, baseRateAvailable=fresh,
                      evidenceStatus="fresh" if fresh else "stale")
        report["summary"] = (f"ECB MRO rate {record['centralBankBaseRate']:g}% effective "
                             f"{record['effectiveDate']}; source checked {record['retrievedDate']}")
        if not fresh:
            report["summary"] = "Out-of-date evidence: " + report["summary"] + "; refresh required"
    if report["evidenceStatus"] != "fresh":
        report["riskFlags"].insert(0, report["summary"])
    return report


def download_snapshot(today=None):
    today = today if today is not None else utc_today()
    request = Request(data_url(today), headers={"Accept": "text/csv", "User-Agent": "AgenticLender-AI06/1.0"})
    with urlopen(request, timeout=10) as response:
        raw = response.read(MAX_DOWNLOAD_BYTES + 1)
    return parse_download(raw, today)


def parse_download(raw, today=None):
    today = today if today is not None else utc_today()
    if len(raw) > MAX_DOWNLOAD_BYTES:
        raise ValueError("ECB response exceeds the download limit")
    rows = list(csv.DictReader(io.StringIO(raw.decode("utf-8-sig"))))
    if len(rows) != 1:
        raise ValueError("Expected one ECB observation")
    row = rows[0]
    if (row.get("KEY") != SERIES_KEY or row.get("UNIT") != "PCPA"
            or row.get("UNIT_MULT") != "0" or row.get("OBS_STATUS") != "A"):
        raise ValueError("ECB observation has an unexpected series, unit or status")
    if not isinstance(row.get("OBS_VALUE"), str):
        raise ValueError("ECB observation is missing its rate")
    record = {"sourceName": SOURCE_NAME, "sourceUrl": SOURCE_URL, "seriesKey": SERIES_KEY,
              "rateType": RATE_TYPE, "unit": UNIT, "dataUrl": data_url(today),
              "centralBankBaseRate": float(row.get("OBS_VALUE", "")),
              "effectiveDate": row.get("TIME_PERIOD"), "retrievedDate": today.isoformat()}
    return validate_snapshot(record, today)


def refresh_snapshot(path=None):
    path = Path(path) if path is not None else DEFAULT_PATH
    record = download_snapshot()
    path.parent.mkdir(parents=True, exist_ok=True)
    descriptor, temporary = tempfile.mkstemp(prefix=path.name + ".", suffix=".tmp", dir=path.parent)
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8") as stream:
            json.dump(record, stream, indent=2, allow_nan=False)
            stream.write("\n")
        os.replace(temporary, path)
    finally:
        Path(temporary).unlink(missing_ok=True)
    return record


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--refresh", action="store_true", help="Fetch and validate official ECB data before replacing the snapshot")
    parser.add_argument("--path", type=Path, default=DEFAULT_PATH, help="Snapshot file; defaults to evidence/ecb_mro.json")
    args = parser.parse_args()
    try:
        if args.refresh:
            refresh_snapshot(args.path)
    except (OSError, ValueError, UnicodeError, csv.Error) as exc:
        print(f"Refresh failed; existing snapshot kept: {exc}", file=sys.stderr)
        return 1
    report = market_evidence_report(args.path)
    print(json.dumps(report, indent=2, allow_nan=False))
    return 0 if report["evidenceStatus"] == "fresh" else 1


if __name__ == "__main__":
    raise SystemExit(main())

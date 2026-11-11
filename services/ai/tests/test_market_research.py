import asyncio
from copy import deepcopy
from datetime import date, datetime
from io import BytesIO
import json
from pathlib import Path
import sys
import tempfile
from time import monotonic
import unittest
from unittest.mock import patch

import httpx
from openpyxl import Workbook

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import market_evidence as ecb
from market_research import (CBI_DATA_URL, CBI_NAME, CBI_SERIES, CBI_SOURCE_URL,
    MarketResearchTool, mortgage_report, parse_mortgage_workbook, validate_mortgage_snapshot, write_snapshot)

TODAY = date(2026, 11, 11)


def mortgage_snapshot():
    return {"sourceName": CBI_NAME, "sourceUrl": CBI_SOURCE_URL, "dataUrl": CBI_DATA_URL,
            "seriesKey": CBI_SERIES, "unit": "percent per annum", "retrievedDate": TODAY.isoformat(),
            "observations": [{"period": "2026-08", "rate": 3.53}, {"period": "2026-09", "rate": 3.52}]}


def workbook_bytes(wrong_header=False):
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Table B.2.1 - Rates"
    for cell, value in {"C4": "Loans", "C5": "Households", "C6": "For house purchases",
                        "D8": "o/w new lending ex. renegotiations"}.items():
        sheet[cell] = value
    if wrong_header:
        sheet["D8"] = "Another series"
    sheet["B9"], sheet["D9"] = datetime(2026, 8, 31), 3.53
    sheet["B10"], sheet["D10"] = datetime(2026, 9, 30), 3.52
    raw = BytesIO()
    workbook.save(raw)
    workbook.close()
    return raw.getvalue()


class MortgageEvidenceTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.path = Path(self.temporary.name) / "mortgages.json"

    def test_workbook_reads_the_documented_series_and_consecutive_observations(self):
        self.assertEqual(parse_mortgage_workbook(workbook_bytes(), TODAY), mortgage_snapshot())
        with self.assertRaises(ValueError):
            parse_mortgage_workbook(workbook_bytes(wrong_header=True), TODAY)

    def test_series_units_dates_and_finite_rates_are_validated(self):
        changes = [("sourceUrl", "https://example.invalid"), ("seriesKey", "different"),
                   ("unit", "basis points"), ("retrievedDate", "2026-11-12")]
        for key, value in changes:
            record = mortgage_snapshot()
            record[key] = value
            with self.subTest(key=key), self.assertRaises(ValueError):
                validate_mortgage_snapshot(record, TODAY)
        for change in ({"period": "2026-07", "rate": 3.52}, {"period": "2026-12", "rate": 3.52},
                       {"period": "2026-09", "rate": float("nan")}, {"period": "2026-09", "rate": True}):
            record = mortgage_snapshot()
            record["observations"][1] = change
            with self.subTest(change=change), self.assertRaises(ValueError):
                validate_mortgage_snapshot(record, TODAY)

    def test_direction_is_derived_from_two_comparable_months(self):
        for rate, trend, change in ((3.52, "falling", -1), (3.53, "unchanged", 0), (3.54, "rising", 1)):
            record = mortgage_snapshot()
            record["observations"][1]["rate"] = rate
            write_snapshot(self.path, record)
            result = mortgage_report(self.path, TODAY)
            self.assertTrue(result["benchmarkAvailable"])
            self.assertEqual(result["trend"], trend)
            self.assertEqual(result["changeBasisPoints"], change)
            self.assertFalse(result["usedForPricing"])

    def test_missing_invalid_and_stale_evidence_are_explicit(self):
        self.assertEqual(mortgage_report(self.path, TODAY)["evidenceStatus"], "missing")
        self.path.write_text("{broken")
        self.assertEqual(mortgage_report(self.path, TODAY)["evidenceStatus"], "invalid")
        write_snapshot(self.path, mortgage_snapshot())
        result = mortgage_report(self.path, date(2026, 11, 19))
        self.assertEqual(result["evidenceStatus"], "stale")
        self.assertFalse(result["benchmarkAvailable"])
        self.assertEqual(result["retrievedDate"], "2026-11-11")
        old = mortgage_snapshot()
        old["observations"] = [{"period": "2026-01", "rate": 3.6}, {"period": "2026-02", "rate": 3.5}]
        write_snapshot(self.path, old)
        self.assertEqual(mortgage_report(self.path, TODAY)["evidenceStatus"], "stale")


class ResearchToolTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        root = Path(self.temporary.name)
        self.ecb_path, self.mortgage_path = root / "ecb.json", root / "mortgages.json"
        self.clock = patch("market_evidence.utc_today", return_value=TODAY)
        self.clock.start()
        self.addCleanup(self.clock.stop)

    def seed_ecb(self, retrieved="2026-11-11"):
        record = json.loads((ROOT / "evidence/ecb_mro.json").read_text())
        record.update(retrievedDate=retrieved, dataUrl=ecb.data_url(date.fromisoformat(retrieved)))
        write_snapshot(self.ecb_path, record)

    async def test_fresh_cache_avoids_network_calls(self):
        self.seed_ecb()
        write_snapshot(self.mortgage_path, mortgage_snapshot())
        def forbidden(request):
            raise AssertionError("Fresh evidence must be cached")
        tool = MarketResearchTool(self.ecb_path, self.mortgage_path, httpx.MockTransport(forbidden))
        result = await tool.research(monotonic() + 2)
        self.assertEqual(result["researchStatus"], "complete")
        self.assertEqual(result["mortgageBenchmarkTrend"], "falling")
        self.assertNotIn("Mortgage benchmark trend has not been researched", result["riskFlags"])

    async def test_missing_cache_fetches_both_official_sources(self):
        seen = []
        def handler(request):
            seen.append(str(request.url))
            if request.url.host == "data-api.ecb.europa.eu":
                csv = ("KEY,UNIT,UNIT_MULT,OBS_STATUS,OBS_VALUE,TIME_PERIOD\n"
                       + ecb.SERIES_KEY + ",PCPA,0,A,2.65,2026-09-16\n")
                return httpx.Response(200, text=csv)
            return httpx.Response(200, content=workbook_bytes())
        tool = MarketResearchTool(self.ecb_path, self.mortgage_path, httpx.MockTransport(handler))
        result = await tool.research(monotonic() + 2)
        self.assertEqual(len(seen), 2)
        self.assertEqual(result["researchStatus"], "complete")
        self.assertEqual(result["mortgageBenchmark"]["benchmarkRate"], 3.52)
        self.assertEqual(result["retrievedDate"], TODAY.isoformat())

    async def test_refresh_failure_retains_previous_bytes_and_dates(self):
        self.seed_ecb("2026-11-01")
        old = mortgage_snapshot()
        old["retrievedDate"] = "2026-11-01"
        write_snapshot(self.mortgage_path, old)
        before = [path.read_bytes() for path in (self.ecb_path, self.mortgage_path)]
        tool = MarketResearchTool(self.ecb_path, self.mortgage_path, httpx.MockTransport(lambda request: httpx.Response(503)))
        result = await tool.research(monotonic() + 2)
        self.assertEqual(result["researchStatus"], "partial")
        self.assertEqual(result["mortgageBenchmarkTrend"], "unavailable")
        self.assertEqual([path.read_bytes() for path in (self.ecb_path, self.mortgage_path)], before)
        self.assertEqual(result["retrievedDate"], "2026-11-01")

    async def test_invalid_downloads_cannot_create_fresh_evidence(self):
        tool = MarketResearchTool(self.ecb_path, self.mortgage_path, httpx.MockTransport(lambda request: httpx.Response(200, content=b"bad input")))
        result = await tool.research(monotonic() + 2)
        self.assertEqual(result["researchStatus"], "partial")
        self.assertFalse(result["baseRateAvailable"])
        self.assertFalse(result["mortgageBenchmark"]["benchmarkAvailable"])
        self.assertFalse(self.mortgage_path.exists())


if __name__ == "__main__":
    unittest.main()

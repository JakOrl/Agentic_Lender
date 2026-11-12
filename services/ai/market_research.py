"""Retrieve official policy-rate and Irish mortgage benchmark evidence."""

from __future__ import annotations

import asyncio
from datetime import date, datetime
from io import BytesIO
import json
import math
import os
from pathlib import Path
import tempfile
from time import monotonic
from zipfile import BadZipFile, ZipFile
from xml.etree.ElementTree import ParseError

import httpx

import market_evidence as ecb


CBI_SOURCE_URL = "https://www.centralbank.ie/statistics/data-and-analysis/credit-and-banking-statistics/retail-interest-rates"
CBI_DATA_URL = ("https://www.centralbank.ie/docs/default-source/statistics/data-and-analysis/credit-and-banking-statistics/"
                "retail-interest-rates/data/ie_table_b-2-1_retail_interest_rates_and_volumes_-_loans_and_deposits_new.xlsx")
CBI_SERIES = "Table B.2.1 - Rates / column D / new house-purchase lending excluding renegotiations"
CBI_NAME = "Central Bank of Ireland"
CBI_PATH = Path(__file__).resolve().parent / "evidence/irish_mortgage.json"
MAX_BYTES = 5000000


def write_snapshot(path, record):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    descriptor, temporary = tempfile.mkstemp(prefix=path.name + ".", suffix=".tmp", dir=path.parent)
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8") as stream:
            json.dump(record, stream, indent=2, allow_nan=False)
            stream.write("\n")
        os.replace(temporary, path)
    finally:
        Path(temporary).unlink(missing_ok=True)


def validate_mortgage_snapshot(record, today=None):
    today = today or ecb.utc_today()
    expected = {"sourceName": CBI_NAME, "sourceUrl": CBI_SOURCE_URL, "dataUrl": CBI_DATA_URL,
                "seriesKey": CBI_SERIES, "unit": "percent per annum"}
    if not isinstance(record, dict) or any(record.get(key) != value for key, value in expected.items()):
        raise ValueError("Mortgage evidence source, series or units do not match the official table")
    retrieved = ecb._date(record.get("retrievedDate"))
    observations = record.get("observations")
    if retrieved > today or not isinstance(observations, list) or len(observations) != 2:
        raise ValueError("Mortgage evidence requires two dated observations")
    periods = []
    clean = []
    for observation in observations:
        if not isinstance(observation, dict):
            raise ValueError("Invalid mortgage observation")
        period = observation.get("period")
        if not isinstance(period, str) or len(period) != 7:
            raise ValueError("Mortgage observation periods must use YYYY-MM")
        month = date.fromisoformat(period + "-01")
        rate = observation.get("rate")
        if (month.strftime("%Y-%m") != period or month > retrieved.replace(day=1)
                or isinstance(rate, bool) or not isinstance(rate, (int, float)) or not math.isfinite(rate)):
            raise ValueError("Invalid mortgage period or rate")
        periods.append(month.year * 12 + month.month)
        clean.append({"period": period, "rate": float(rate)})
    if periods[1] != periods[0] + 1:
        raise ValueError("Mortgage observations must be consecutive months in the same series")
    return {**expected, "retrievedDate": retrieved.isoformat(), "observations": clean}


def parse_mortgage_workbook(raw, today=None):
    from openpyxl import load_workbook
    today = today or ecb.utc_today()
    if len(raw) > MAX_BYTES:
        raise ValueError("Mortgage download exceeds its size limit")
    with ZipFile(BytesIO(raw)) as archive:
        if sum(item.file_size for item in archive.infolist()) > 20000000:
            raise ValueError("Mortgage workbook exceeds its expanded size limit")
    workbook = load_workbook(BytesIO(raw), read_only=True, data_only=True)
    try:
        sheet = workbook["Table B.2.1 - Rates"]
        if (sheet["C4"].value != "Loans" or sheet["C5"].value != "Households"
                or sheet["C6"].value != "For house purchases"
                or sheet["D8"].value != "o/w new lending ex. renegotiations"):
            raise ValueError("Mortgage workbook headers have changed")
        observations = {}
        for row in sheet.iter_rows(min_row=9, max_row=5000, max_col=4, values_only=True):
            period, rate = row[1], row[3]
            if not isinstance(period, (date, datetime)) or isinstance(rate, bool) or not isinstance(rate, (int, float)):
                continue
            month = period.strftime("%Y-%m")
            if month in observations and observations[month] != rate:
                raise ValueError("Conflicting mortgage observations")
            observations[month] = rate
        latest = sorted(observations)[-2:]
        record = {"sourceName": CBI_NAME, "sourceUrl": CBI_SOURCE_URL, "dataUrl": CBI_DATA_URL,
                  "seriesKey": CBI_SERIES, "unit": "percent per annum", "retrievedDate": today.isoformat(),
                  "observations": [{"period": period, "rate": observations[period]} for period in latest]}
        return validate_mortgage_snapshot(record, today)
    finally:
        workbook.close()


def mortgage_report(path=None, today=None):
    today = today or ecb.utc_today()
    result = {"sourceName": "", "sourceUrl": "", "dataUrl": "", "seriesKey": CBI_SERIES,
              "unit": "percent per annum", "retrievedDate": "", "observations": [],
              "benchmarkAvailable": False, "benchmarkRate": None, "trend": "unavailable",
              "changeBasisPoints": None, "evidenceAgeDays": None, "usedForPricing": False,
              "limitations": ["Weighted aggregate new lending excludes renegotiations; individual mortgage offers can differ",
                              "Published statistics can be revised; the latest two observations define only a monthly direction"]}
    try:
        record = validate_mortgage_snapshot(json.loads(Path(path or CBI_PATH).read_text(encoding="utf-8")), today)
    except FileNotFoundError:
        result.update(evidenceStatus="missing", riskFlags=["Irish mortgage benchmark evidence is missing"])
    except (OSError, ValueError, TypeError, OverflowError):
        result.update(evidenceStatus="invalid", riskFlags=["Irish mortgage benchmark evidence is invalid"])
    else:
        age = (today - date.fromisoformat(record["retrievedDate"])).days
        previous, current = record["observations"]
        reference_lag = (today - date.fromisoformat(current["period"] + "-01")).days
        fresh = age <= ecb.MAX_AGE_DAYS and reference_lag <= 100
        change = round((current["rate"] - previous["rate"]) * 100, 4)
        result.update(record, evidenceStatus="fresh" if fresh else "stale", benchmarkAvailable=fresh,
                      benchmarkRate=current["rate"], changeBasisPoints=change, evidenceAgeDays=age,
                      trend="rising" if change > 0 else "falling" if change < 0 else "unchanged",
                      riskFlags=[] if fresh else ["Irish mortgage benchmark evidence is stale; refresh or review the publication lag"])
    return result


class MarketResearchTool:
    def __init__(self, ecb_path=None, mortgage_path=None, transport=None):
        self.ecb_path = Path(ecb_path or ecb.DEFAULT_PATH)
        self.mortgage_path = Path(mortgage_path or CBI_PATH)
        self.transport = transport

    async def download(self, url, deadline):
        remaining = deadline - monotonic()
        if remaining <= 0:
            raise TimeoutError("Market research deadline exceeded")
        async with asyncio.timeout(min(8, remaining)):
            async with httpx.AsyncClient(transport=self.transport, timeout=min(8, remaining), follow_redirects=True) as client:
                async with client.stream("GET", url, headers={"User-Agent": "AgenticLender-MarketResearch/1.0"}) as response:
                    response.raise_for_status()
                    raw = bytearray()
                    async for chunk in response.aiter_bytes():
                        raw.extend(chunk)
                        if len(raw) > MAX_BYTES:
                            raise ValueError("Market evidence exceeds its size limit")
                    return bytes(raw)

    async def research(self, deadline):
        failures = []

        async def refresh_ecb():
            if ecb.market_evidence_report(self.ecb_path)["evidenceStatus"] != "fresh":
                try:
                    raw = await self.download(ecb.data_url(ecb.utc_today()), deadline)
                    record = ecb.parse_download(raw)
                    write_snapshot(self.ecb_path, record)
                except (OSError, ValueError, httpx.HTTPError, TimeoutError):
                    failures.append("ECB evidence refresh failed; retained the previous snapshot and its original date")

        async def refresh_mortgages():
            if mortgage_report(self.mortgage_path)["evidenceStatus"] != "fresh":
                try:
                    raw = await self.download(CBI_DATA_URL, deadline)
                    record = parse_mortgage_workbook(raw)
                    write_snapshot(self.mortgage_path, record)
                except (OSError, ValueError, KeyError, BadZipFile, ParseError, httpx.HTTPError, TimeoutError):
                    failures.append("Irish mortgage evidence refresh failed; retained the previous snapshot and its original date")

        await asyncio.gather(refresh_ecb(), refresh_mortgages())
        policy, mortgages = ecb.market_evidence_report(self.ecb_path), mortgage_report(self.mortgage_path)
        policy["riskFlags"] = [flag for flag in policy["riskFlags"] if flag != "Mortgage benchmark trend has not been researched"]
        policy["mortgageBenchmark"] = mortgages
        policy["mortgageBenchmarkTrend"] = mortgages["trend"] if mortgages["benchmarkAvailable"] else "unavailable"
        policy["researchStatus"] = "complete" if policy["baseRateAvailable"] and mortgages["benchmarkAvailable"] else "partial"
        policy["riskFlags"] += mortgages["riskFlags"] + failures
        policy["retrievalTool"] = "official_ecb_and_cbi"
        return policy

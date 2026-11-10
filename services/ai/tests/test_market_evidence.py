import contextlib
from copy import deepcopy
import csv
from datetime import date, timedelta
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
from urllib.error import URLError

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from app import create_app
import market_evidence as evidence


TODAY = date(2026, 11, 9)


def snapshot(retrieved=TODAY, **changes):
    record = {"centralBankBaseRate": 2.65, "sourceName": evidence.SOURCE_NAME,
              "sourceUrl": evidence.SOURCE_URL, "dataUrl": evidence.data_url(retrieved),
              "seriesKey": evidence.SERIES_KEY, "rateType": evidence.RATE_TYPE,
              "unit": evidence.UNIT, "effectiveDate": "2026-09-16",
              "retrievedDate": retrieved.isoformat()}
    record.update(changes)
    return record


def csv_response(**changes):
    row = {"KEY": evidence.SERIES_KEY, "UNIT": "PCPA", "UNIT_MULT": "0", "OBS_STATUS": "A",
           "TIME_PERIOD": "2026-09-16", "OBS_VALUE": "2.65"}
    row.update(changes)
    stream = io.StringIO()
    writer = csv.DictWriter(stream, fieldnames=list(row))
    writer.writeheader()
    writer.writerow(row)
    return stream.getvalue().encode()


class MarketEvidenceTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / "evidence.json"

    def write(self, record=None):
        self.path.write_text(json.dumps(snapshot() if record is None else record))

    def test_recent_check_is_fresh_even_when_rate_effective_date_is_old(self):
        self.write()
        report = evidence.market_evidence_report(self.path, TODAY)
        self.assertEqual(report["evidenceStatus"], "fresh")
        self.assertTrue(report["baseRateAvailable"])
        self.assertEqual(report["centralBankBaseRate"], 2.65)
        self.assertEqual(report["effectiveDate"], "2026-09-16")
        self.assertEqual(report["retrievedDate"], "2026-11-09")
        self.assertEqual(report["sourceUrl"], evidence.SOURCE_URL)
        self.assertEqual(report["evidenceAgeDays"], 0)
        self.assertFalse(report["usedForPricing"])
        self.assertEqual(report["mortgageBenchmarkTrend"], "not_researched")

    def test_bundled_snapshot_has_official_provenance_and_valid_dates(self):
        record = json.loads((ROOT / "evidence/ecb_mro.json").read_text())
        checked = evidence.validate_snapshot(record)
        self.assertEqual(checked["sourceUrl"], evidence.SOURCE_URL)
        self.assertEqual(checked["seriesKey"], evidence.SERIES_KEY)
        self.assertEqual(checked["unit"], "percent per annum")

    def test_seven_day_boundary_and_stale_provenance(self):
        self.write()
        fresh = evidence.market_evidence_report(self.path, TODAY + timedelta(days=7))
        stale = evidence.market_evidence_report(self.path, TODAY + timedelta(days=8))
        self.assertEqual(fresh["evidenceStatus"], "fresh")
        self.assertEqual(stale["evidenceStatus"], "stale")
        self.assertFalse(stale["baseRateAvailable"])
        self.assertEqual(stale["centralBankBaseRate"], 2.65)
        self.assertEqual(stale["sourceUrl"], evidence.SOURCE_URL)
        self.assertEqual(stale["retrievedDate"], "2026-11-09")
        self.assertEqual(stale["evidenceAgeDays"], 8)
        self.assertIn("Out-of-date", stale["summary"])
        self.assertIn(stale["summary"], stale["riskFlags"])

    def test_missing_evidence_is_unavailable_and_does_not_create_a_file(self):
        report = evidence.market_evidence_report(self.path, TODAY)
        self.assertEqual(report["evidenceStatus"], "missing")
        self.assertFalse(report["baseRateAvailable"])
        self.assertEqual(report["centralBankBaseRate"], 0.0)
        self.assertEqual(report["sourceUrl"], "")
        self.assertEqual(report["retrievedDate"], "")
        self.assertFalse(self.path.exists())
        self.assertIn(report["summary"], report["riskFlags"])

    def test_invalid_json_encoding_or_shape_is_reported_without_raising(self):
        for raw in (b"{", b"\xff", b"null", b"[]", b"true"):
            self.path.write_bytes(raw)
            with self.subTest(raw=raw):
                report = evidence.market_evidence_report(self.path, TODAY)
                self.assertEqual(report["evidenceStatus"], "invalid")
                self.assertFalse(report["baseRateAvailable"])
                self.assertEqual(report["sourceUrl"], "")

    def test_wrong_metadata_nonfinite_rates_and_bad_dates_are_invalid(self):
        cases = [{"sourceUrl": "https://example.invalid"}, {"seriesKey": "wrong"}, {"unit": "fraction"},
                 {"dataUrl": "https://example.invalid/data"}, {"centralBankBaseRate": True},
                 {"centralBankBaseRate": "2.65"}, {"centralBankBaseRate": None},
                 {"centralBankBaseRate": float("nan")}, {"centralBankBaseRate": float("inf")},
                 {"centralBankBaseRate": 10**400}, {"effectiveDate": "invalid"},
                 {"effectiveDate": "2026-11-10"}, {"effectiveDate": "20261109"},
                 {"retrievedDate": "2026-11-10"}, {"retrievedDate": None},
                 {"retrievedDate": "2026-09-01"}]
        for changes in cases:
            self.write(snapshot(**changes))
            with self.subTest(changes=changes):
                report = evidence.market_evidence_report(self.path, TODAY)
                self.assertEqual(report["evidenceStatus"], "invalid")
                self.assertFalse(report["baseRateAvailable"])
                self.assertEqual(report["centralBankBaseRate"], 0.0)

    def test_zero_and_negative_rates_are_distinct_from_missing_evidence(self):
        for rate in (0, -0.5):
            self.write(snapshot(centralBankBaseRate=rate))
            with self.subTest(rate=rate):
                report = evidence.market_evidence_report(self.path, TODAY)
                self.assertEqual(report["evidenceStatus"], "fresh")
                self.assertTrue(report["baseRateAvailable"])
                self.assertEqual(report["centralBankBaseRate"], rate)

    def test_reading_never_changes_retrieval_date_or_file(self):
        self.write(snapshot(privateExtra="do-not-echo"))
        original, modified = self.path.read_bytes(), self.path.stat().st_mtime_ns
        for day in (TODAY, TODAY + timedelta(days=1), TODAY + timedelta(days=8)):
            report = evidence.market_evidence_report(self.path, day)
            self.assertEqual(report["retrievedDate"], "2026-11-09")
            self.assertNotIn("do-not-echo", json.dumps(report))
        self.assertEqual(self.path.read_bytes(), original)
        self.assertEqual(self.path.stat().st_mtime_ns, modified)

    def test_official_csv_is_normalised_with_source_and_units(self):
        with patch.object(evidence, "urlopen", return_value=io.BytesIO(csv_response())) as opened:
            record = evidence.download_snapshot(TODAY)
        self.assertEqual(record, snapshot())
        request = opened.call_args.args[0]
        self.assertEqual(request.full_url, evidence.data_url(TODAY))
        self.assertEqual(opened.call_args.kwargs["timeout"], 10)

    def test_bad_publisher_responses_are_rejected(self):
        cases = [b"", b"<html>unavailable</html>", b"\xff", csv_response(KEY="wrong"),
                 csv_response(UNIT="EUR"), csv_response(UNIT_MULT="2"), csv_response(OBS_STATUS="E"),
                 csv_response(OBS_VALUE="NaN"), csv_response(OBS_VALUE="inf"), csv_response(OBS_VALUE=""),
                 csv_response(TIME_PERIOD="2026-11-10"), csv_response() + csv_response().splitlines(True)[1]]
        for raw in cases:
            with self.subTest(raw=raw), patch.object(evidence, "urlopen", return_value=io.BytesIO(raw)):
                with self.assertRaises((ValueError, UnicodeError)):
                    evidence.download_snapshot(TODAY)

    def test_download_size_is_bounded(self):
        with patch.object(evidence, "urlopen", return_value=io.BytesIO(b"x" * (evidence.MAX_DOWNLOAD_BYTES + 1))):
            with self.assertRaisesRegex(ValueError, "limit"):
                evidence.download_snapshot(TODAY)

    def test_successful_refresh_replaces_the_snapshot(self):
        self.write(snapshot(retrieved=TODAY - timedelta(days=8)))
        with patch.object(evidence, "utc_today", return_value=TODAY), \
                patch.object(evidence, "urlopen", return_value=io.BytesIO(csv_response())):
            evidence.refresh_snapshot(self.path)
        self.assertEqual(json.loads(self.path.read_text()), snapshot())
        self.assertEqual(list(self.path.parent.glob("*.tmp")), [])

    def test_network_failure_preserves_old_snapshot_and_its_age(self):
        self.write(snapshot(retrieved=TODAY - timedelta(days=8)))
        original = self.path.read_bytes()
        with patch.object(evidence, "urlopen", side_effect=URLError("offline")):
            with self.assertRaises(URLError):
                evidence.refresh_snapshot(self.path)
        self.assertEqual(self.path.read_bytes(), original)
        self.assertEqual(evidence.market_evidence_report(self.path, TODAY)["evidenceStatus"], "stale")

    def test_invalid_download_preserves_previous_snapshot(self):
        self.write()
        original = self.path.read_bytes()
        with patch.object(evidence, "utc_today", return_value=TODAY), \
                patch.object(evidence, "urlopen", return_value=io.BytesIO(csv_response(OBS_VALUE="NaN"))):
            with self.assertRaises(ValueError):
                evidence.refresh_snapshot(self.path)
        self.assertEqual(self.path.read_bytes(), original)

    def test_failed_replacement_preserves_previous_file_and_cleans_temp(self):
        self.write()
        original = self.path.read_bytes()
        with patch.object(evidence, "download_snapshot", return_value=snapshot()), \
                patch.object(evidence.os, "replace", side_effect=OSError("write failed")):
            with self.assertRaises(OSError):
                evidence.refresh_snapshot(self.path)
        self.assertEqual(self.path.read_bytes(), original)
        self.assertEqual(list(self.path.parent.glob("*.tmp")), [])

    def test_cli_reports_missing_and_failed_refresh_without_creating_data(self):
        for refresh in (False, True):
            args = ["market_evidence.py", "--path", str(self.path)] + (["--refresh"] if refresh else [])
            with self.subTest(refresh=refresh), patch.object(sys, "argv", args), \
                    patch.object(evidence, "urlopen", side_effect=URLError("offline")), \
                    contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
                self.assertEqual(evidence.main(), 1)
            self.assertFalse(self.path.exists())


class MarketEvidenceApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = create_app({"AI_MODE": "model", "ALLOW_FIXTURE_FALLBACK": False}).test_client()

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / "evidence.json"
        self.path.write_text(json.dumps(snapshot()))
        self.payload = json.loads((ROOT / "examples/example_request.json").read_text())
        for replacement in (patch.object(evidence, "DEFAULT_PATH", self.path),
                            patch.object(evidence, "utc_today", return_value=TODAY)):
            replacement.start()
            self.addCleanup(replacement.stop)

    def test_fresh_evidence_is_returned_without_outbound_requests_or_client_overrides(self):
        self.payload["marketResearcher"] = {"centralBankBaseRate": 99, "sourceUrl": "https://example.invalid"}
        original = deepcopy(self.payload)
        with patch("socket.socket.connect", side_effect=AssertionError("Unexpected network")), \
                patch.object(evidence, "urlopen", side_effect=AssertionError("Unexpected refresh")):
            response = self.client.post("/valuate", json=self.payload)
        self.assertEqual(response.status_code, 200)
        report = response.json["agentReport"]["marketResearcher"]
        self.assertEqual(report["evidenceStatus"], "fresh")
        self.assertEqual(report["centralBankBaseRate"], 2.65)
        self.assertTrue(report["baseRateAvailable"])
        self.assertEqual(report["effectiveDate"], "2026-09-16")
        self.assertEqual(report["retrievedDate"], "2026-11-09")
        self.assertEqual(report["sourceUrl"], evidence.SOURCE_URL)
        self.assertEqual(self.payload, original)

    def test_evidence_failures_remain_visible_without_changing_the_saved_calculation(self):
        baseline = self.client.post("/valuate", json=self.payload).json
        saved = deepcopy(baseline)
        for state in ("stale", "missing", "invalid"):
            if state == "stale":
                self.path.write_text(json.dumps(snapshot(retrieved=TODAY - timedelta(days=8))))
            elif state == "missing":
                self.path.unlink()
            else:
                self.path.write_text("invalid JSON")
            with self.subTest(state=state):
                response = self.client.post("/valuate", json=self.payload)
                self.assertEqual(response.status_code, 200)
                body = response.json
                market = body["agentReport"]["marketResearcher"]
                self.assertEqual(market["evidenceStatus"], state)
                self.assertFalse(market["baseRateAvailable"])
                self.assertIn(market["summary"], body["agentReport"]["underwritingStrategist"]["riskFlags"])
                self.assertEqual(body["agentReport"]["affordability"], baseline["agentReport"]["affordability"])
                for key in ("estimatedValue", "confidenceRange", "modelVersion", "verifiedLtv"):
                    self.assertEqual(body["valuation"][key], baseline["valuation"][key])
                self.assertEqual(body["committeeDecision"]["decision"], baseline["committeeDecision"]["decision"])
                self.assertTrue(body["committeeDecision"]["humanReviewRequired"])
                strategy = body["agentReport"]["underwritingStrategist"]
                self.assertEqual(strategy["baselineApr"], 4.0)
                self.assertEqual(strategy["illustrativeDiscountedApr"], 3.75)
                self.assertFalse(strategy["greenDiscountApplied"])
        self.assertEqual(saved, baseline)

    def test_requests_do_not_rewrite_the_snapshot(self):
        original, modified = self.path.read_bytes(), self.path.stat().st_mtime_ns
        for _ in range(2):
            self.assertEqual(self.client.post("/valuate", json=self.payload).status_code, 200)
        self.assertEqual(self.path.read_bytes(), original)
        self.assertEqual(self.path.stat().st_mtime_ns, modified)


if __name__ == "__main__":
    unittest.main()

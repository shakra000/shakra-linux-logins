"""Tests for logins.py. Run with: python3 tests/test_logins.py"""

import io
import json
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import logins  # noqa: E402

SAMPLE = """Dec 16 21:04:11 server sshd[2201]: Accepted password for majeda from 192.168.1.5 port 51234 ssh2
Dec 17 03:12:01 server sshd[3311]: Invalid user admin from 45.155.205.233 port 44122
Dec 17 03:12:01 server sshd[3311]: Failed password for invalid user admin from 45.155.205.233 port 44122 ssh2
Dec 17 03:14:22 server sshd[3320]: Failed password for root from 45.155.205.233 port 44210 ssh2
Dec 17 05:01:44 server sshd[3401]: Failed password for oracle from 103.75.190.4 port 2211 ssh2
Dec 17 08:01:12 server sshd[3520]: Accepted publickey for majeda from 192.168.1.5 port 55100 ssh2
not an sshd line at all
"""


class ParseTests(unittest.TestCase):
    def setUp(self):
        self.parsed = logins.parse_lines(SAMPLE.splitlines())

    def test_counts(self):
        self.assertEqual(self.parsed["lines"], 7)
        self.assertEqual(len(self.parsed["failures"]), 3)
        self.assertEqual(len(self.parsed["successes"]), 2)
        self.assertEqual(len(self.parsed["invalid"]), 1)

    def test_failure_details(self):
        first = self.parsed["failures"][0]
        self.assertEqual(first["user"], "admin")
        self.assertEqual(first["address"], "45.155.205.233")
        self.assertEqual(first["port"], 44122)
        self.assertEqual(first["stamp"], "17 Dec 03:12:01")

    def test_invalid_user_line_is_not_a_failure(self):
        users = [attempt["user"] for attempt in self.parsed["failures"]]
        self.assertEqual(users.count("admin"), 1)

    def test_success_methods(self):
        methods = [entry["method"] for entry in self.parsed["successes"]]
        self.assertEqual(methods, ["password", "publickey"])

    def test_other_lines_are_ignored(self):
        self.assertEqual(logins.parse_lines(["hello world"])["failures"], [])


class SummaryTests(unittest.TestCase):
    def setUp(self):
        self.summary = logins.summarise(logins.parse_lines(SAMPLE.splitlines()))

    def test_totals(self):
        self.assertEqual(self.summary["failed"], 3)
        self.assertEqual(self.summary["addresses"], 2)
        self.assertEqual(self.summary["successful"], 2)
        self.assertEqual(self.summary["invalid_user_lines"], 1)

    def test_worst_address_first(self):
        top = self.summary["top"][0]
        self.assertEqual(top["address"], "45.155.205.233")
        self.assertEqual(top["attempts"], 2)
        self.assertEqual(top["users"], ["admin", "root"])
        self.assertEqual(top["last"], "17 Dec 03:14:22")

    def test_top_limit(self):
        summary = logins.summarise(logins.parse_lines(SAMPLE.splitlines()), top=1)
        self.assertEqual(len(summary["top"]), 1)

    def test_users_ranked(self):
        self.assertEqual(self.summary["users"][0], ("admin", 1))

    def test_no_failures(self):
        summary = logins.summarise(logins.parse_lines(["Dec 16 21:04:11 server sshd[1]: Accepted password for majeda from 1.2.3.4 port 22 ssh2"]))
        self.assertEqual(summary["failed"], 0)
        self.assertEqual(summary["top"], [])


class CommandTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.path = Path(self.tmp.name) / "auth.log"
        self.path.write_text(SAMPLE, encoding="utf-8")

    def tearDown(self):
        self.tmp.cleanup()

    def run_main(self, argv):
        buffer = io.StringIO()
        with redirect_stdout(buffer):
            code = logins.main(argv)
        return code, buffer.getvalue()

    def test_report(self):
        code, output = self.run_main([str(self.path)])
        self.assertEqual(code, 0)
        self.assertIn("failed attempts     3 from 2 addresses", output)
        self.assertIn("45.155.205.233", output)

    def test_json(self):
        code, output = self.run_main([str(self.path), "--json"])
        data = json.loads(output)
        self.assertEqual(data["failed"], 3)
        self.assertEqual(data["top"][0]["address"], "45.155.205.233")

    def test_reads_standard_input(self):
        original = sys.stdin
        sys.stdin = io.StringIO(SAMPLE)
        try:
            code, output = self.run_main(["-", "--json"])
        finally:
            sys.stdin = original
        self.assertEqual(code, 0)
        self.assertEqual(json.loads(output)["failed"], 3)

    def test_missing_file(self):
        code, _ = self.run_main([str(Path(self.tmp.name) / "nope.log")])
        self.assertEqual(code, 2)


if __name__ == "__main__":
    unittest.main(verbosity=2)

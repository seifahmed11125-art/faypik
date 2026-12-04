import importlib.util
import io
import json
import subprocess
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[1]
FIXTURES = ROOT / "tests/fixtures/staging-preflight"
SPEC = importlib.util.spec_from_file_location(
    "staging_migration_preflight", ROOT / "scripts/staging-migration-preflight.py"
)
preflight = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(preflight)
FILENAMES = list(preflight.REVIEWED_MIGRATIONS)
REVIEWED_ROWS = [filename.removesuffix(".sql").split("_", 1) for filename in FILENAMES]


class DryRunPlanTests(unittest.TestCase):
    def test_actual_cli_stdout(self):
        # Unmodified stdout from CLI 3.5.0 using --remote, --skip-vault, --dry-run
        # and --output-format json against a read-only loopback protocol fixture.
        for state, pending in (("pending", FILENAMES), ("up-to-date", [])):
            with self.subTest(state=state):
                stdout = (FIXTURES / f"supabase-3.5.0-{state}.json").read_text()
                preflight.validate_dry_run_plan(stdout, pending)

    def test_target_metadata_is_optional(self):
        for state, pending in (("pending", FILENAMES), ("up-to-date", [])):
            with self.subTest(state=state):
                payload = json.loads((FIXTURES / f"supabase-3.5.0-{state}.json").read_text())
                payload.pop("target", None)
                preflight.validate_dry_run_plan(json.dumps(payload), pending)

    def test_rejects_invalid_or_unexpected_plans(self):
        original = json.loads((FIXTURES / "supabase-3.5.0-pending.json").read_text())
        for change in (
            {"dryRun": False},
            {"dryRun": 1},
            {"migrations": FILENAMES[::-1]},
            {"migrations": FILENAMES[:-1]},
            {"seeds": ["seed.sql"]},
            {"roles": ["roles.sql"]},
        ):
            with self.subTest(change=change):
                with self.assertRaises(preflight.PreflightError):
                    preflight.validate_dry_run_plan(json.dumps(original | change), FILENAMES)
        for stdout in ("invalid JSON", "[]", "{}"):
            with self.subTest(stdout=stdout):
                with self.assertRaises(preflight.PreflightError):
                    preflight.validate_dry_run_plan(stdout, FILENAMES)


class MigrationHistoryTests(unittest.TestCase):
    def pending_after_history(self, rows):
        output = json.dumps(["postgres", "postgres", "on"]) + "\n" + json.dumps(rows)
        with patch.object(preflight, "run_private", return_value=output), redirect_stdout(io.StringIO()):
            return preflight.verify_history({}, "postgres")

    def test_accepts_reviewed_prefix_with_legacy_null_name(self):
        self.assertEqual(
            self.pending_after_history([[REVIEWED_ROWS[0][0], None], REVIEWED_ROWS[1]]),
            FILENAMES[2:],
        )

    def test_accepts_empty_and_complete_legacy_history(self):
        self.assertEqual(self.pending_after_history([]), FILENAMES)
        self.assertEqual(self.pending_after_history([[version, None] for version, _ in REVIEWED_ROWS]), [])

    def test_rejects_unreviewed_versions_order_and_present_names(self):
        for rows in (
            [[REVIEWED_ROWS[0][0], "unexpected_name"]],
            [[REVIEWED_ROWS[1][0], None]],
            [["20261204000000", None]],
            [REVIEWED_ROWS[0], REVIEWED_ROWS[0]],
            [REVIEWED_ROWS[1], REVIEWED_ROWS[0]],
            REVIEWED_ROWS + [["20261204000000", None]],
        ):
            with self.subTest(rows=rows):
                with self.assertRaises(preflight.PreflightError):
                    self.pending_after_history(rows)


class PostgresDiagnosticTests(unittest.TestCase):
    def test_classifies_psql_connection_and_sql_failures(self):
        cases = (
            (2, 'server certificate for "other.invalid" does not match host name "pooler.invalid"', "tls-hostname"),
            (2, 'root certificate file "/missing/root.crt" does not exist', "tls-ca-file"),
            (2, 'could not load root certificate file "/invalid/root.crt"', "tls-ca-file"),
            (2, "SSL error: certificate verify failed", "tls-certificate"),
            (2, "server does not support SSL, but SSL was required", "tls-handshake"),
            (2, 'FATAL: password authentication failed for user "example"', "authentication"),
            (2, "fe_sendauth: no password supplied", "authentication-missing"),
            (2, "FATAL: Tenant or user not found", "pooler-routing"),
            (2, "FATAL: (ENOTFOUND) tenant/user example not found", "pooler-routing"),
            (2, "FATAL: no pg_hba.conf entry for host", "connection-policy"),
            (2, "timeout expired", "connection-timeout"),
            (2, "server closed the connection unexpectedly", "connection-transport"),
            (2, "SSL SYSCALL error: EOF detected", "connection-transport"),
            (2, "unrecognized connection detail", "connection-unknown"),
            (3, "psql:<stdin>:5: ERROR:  42501: permission denied for table history", "history-permission"),
            (3, "ERROR:  42P01: relation does not exist", "history-sql"),
            (3, "ERROR:  XX000: server mentioned certificate verify failed", "history-sql"),
            (1, "psql: error: could not open file", "client-error"),
        )
        for returncode, stderr, category in cases:
            with self.subTest(returncode=returncode, category=category):
                self.assertTrue(preflight.psql_failure_detail(returncode, stderr).startswith(f"{category}:"))

    def test_client_exit_discards_stdout_and_stderr(self):
        password = "fake-PG@word"
        uri = "postgresql://private_role:fake-PG%40word@private.invalid/postgres"
        stdout, stderr = io.StringIO(), io.StringIO()
        result = subprocess.CompletedProcess(
            ["psql"], 2, f"stdout {password}\n",
            f'FATAL: password authentication failed for user "private_role"\nDETAIL: {uri}\n'
            "::error::UNTRUSTED_OUTPUT\n",
        )
        with patch.object(preflight.subprocess, "run", return_value=result) as run:
            with redirect_stdout(stdout), redirect_stderr(stderr):
                with self.assertRaisesRegex(preflight.PreflightError, r"exit 2.*authentication:") as raised:
                    preflight.verify_history({"PGPASSWORD": password}, "private_role")

        message = str(raised.exception) + stdout.getvalue() + stderr.getvalue()
        for secret in (password, uri, "fake-PG%40word", "private_role", "UNTRUSTED_OUTPUT"):
            self.assertNotIn(secret, message)
        self.assertNotIn(password, run.call_args.args[0])
        self.assertEqual(run.call_args.kwargs["env"]["LC_ALL"], "C")

    def test_client_timeout_and_launch_errors_discard_exception_details(self):
        marker = "postgresql://private_role:fake-secret@private.invalid/postgres"
        for exception, message in (
            (subprocess.TimeoutExpired([marker], 60, output=marker, stderr=marker), "timed out"),
            (OSError(marker), "could not start"),
        ):
            with self.subTest(message=message):
                with patch.object(preflight.subprocess, "run", side_effect=exception):
                    with self.assertRaisesRegex(preflight.PreflightError, message) as raised:
                        preflight.verify_history({}, "example")
                self.assertNotIn(marker, str(raised.exception))
                self.assertTrue(raised.exception.__suppress_context__)

    def test_unexpected_success_output_is_not_logged(self):
        marker = "postgresql://private_role:fake-secret@private.invalid/postgres"
        result = subprocess.CompletedProcess(["psql"], 0, f"{marker}\n[]\n", "")
        with patch.object(preflight.subprocess, "run", return_value=result):
            with self.assertRaisesRegex(preflight.PreflightError, "invalid session or migration history") as raised:
                preflight.verify_history({}, "example")
        self.assertNotIn(marker, str(raised.exception))
        self.assertTrue(raised.exception.__suppress_context__)

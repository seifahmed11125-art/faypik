import importlib.util
import io
import json
import unittest
from contextlib import redirect_stdout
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

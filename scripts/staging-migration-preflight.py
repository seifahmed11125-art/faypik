"""Run the read-only Faypik v0.9.1 staging migration preflight."""

import hashlib
import json
import os
import re
import resource
import socket
import subprocess
from pathlib import Path
from urllib.parse import parse_qsl, unquote, urlencode


PROJECT = "faypik-staging"
PROJECT_REF = "fqtnogjbfuvktelmtfwj"
HOST = "aws-1-eu-central-1.pooler.supabase.com"
PORT = 5432
DATABASE = "postgres"
SECRET = "FAYPIK_STAGING_MIGRATION_DB_URL"
ROOT = Path(__file__).resolve().parents[1]
CLI = ROOT / "node_modules/.bin/supabase"
# Supabase's published PostgreSQL trust anchor, identical to the root in CLI 3.5.0.
SUPABASE_CA = str(ROOT / ".github/certs/supabase-prod-ca-2021.crt")

# SHA-256 of the reviewed files at checkpoint 011ccc562dc82d645cd582a309c90bb28c19f67e.
REVIEWED_MIGRATIONS = {
    "20261202000000_workspace_foundation.sql": "7c259688fe9287400a7443c0b5824e6ff7d938e406adf1d0cfd76263a554ba59",
    "20261202010000_generation_beta.sql": "825ab4205c005c4d2fd9cbd37c0d04052c53cad2e424c4f2338c0b1cb31c891f",
    "20261203000000_commercial.sql": "824f8ccb3db50f9307c9c29111a6a82b6c21889fde7cf6eb73363084a2b005ee",
    "20261203010000_creative_workspace.sql": "9d916cbfc9b3c3f31443c94fd106fcdab34d2bd0b23bc9070351a836fe58b9cd",
    "20261203020000_runtime_user_identities.sql": "435ca3439265490b3795081183cbdbf8f8f62bbd15594e3eef944a6b0289b118",
}

HISTORY_QUERY = r"""
BEGIN READ ONLY;
SELECT json_build_array(current_database(), current_user, current_setting('transaction_read_only'));
SELECT to_regclass('supabase_migrations.schema_migrations') IS NOT NULL AS has_history \gset
\if :has_history
SELECT COALESCE(json_agg(json_build_array(version, to_jsonb(history)->>'name') ORDER BY version), '[]'::json)
FROM supabase_migrations.schema_migrations AS history;
\else
SELECT '[]';
\endif
ROLLBACK;
"""


class PreflightError(Exception):
    """A failure safe to report in Actions logs."""


def validate_url(raw):
    # Match the exact route before decoding. Accept literal punctuation in the
    # password wherever it cannot change URL structure, then pass it via libpq env.
    authority = re.escape(f"{HOST}:{PORT}/{DATABASE}")
    match = re.fullmatch(rf"postgres(?:ql)?://([^:/@?#\s]+):([^/@?#\s]+)@{authority}(?:\?([^#\s]+))?", raw)
    if not match or re.search(r"%(?![a-fA-F0-9]{2})", raw):
        raise PreflightError("The staging URL is missing, malformed, or points to an unexpected endpoint.")
    try:
        username, password = (unquote(part, errors="strict") for part in match.groups()[:2])
        params = parse_qsl(match[3] or "", keep_blank_values=True, strict_parsing=True, errors="strict")
    except ValueError:
        raise PreflightError("The staging URL has invalid percent encoding or query parameters.") from None

    role, _, project_ref = username.rpartition(".")
    if not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", role) or project_ref != PROJECT_REF:
        raise PreflightError("The pooler username does not identify the expected staging project reference.")
    if not password or re.search(r"[\x00-\x1f\x7f]", password):
        raise PreflightError("The staging URL has an invalid password component.")
    options = dict(params)
    if (len(options) != len(params)
            or options.keys() - {"sslmode", "sslrootcert"}
            or options.get("sslmode", "verify-full") not in {"require", "verify-ca", "verify-full"}
            or options.get("sslrootcert", "system") != "system"):
        raise PreflightError("The staging URL has unsupported connection options.")
    return username, password, role


def verify_local_migrations():
    directory = ROOT / "supabase/migrations"
    files = sorted(directory.glob("*.sql"))
    if [path.name for path in files] != list(REVIEWED_MIGRATIONS):
        raise PreflightError("Local migration filenames or order differ from the five reviewed files.")
    for path in files:
        if path.is_symlink() or hashlib.sha256(path.read_bytes()).hexdigest() != REVIEWED_MIGRATIONS[path.name]:
            raise PreflightError(f"Reviewed migration checksum mismatch for {path.name}.")
        print(f"Reviewed migration verified: {path.name}", flush=True)


def verify_network():
    try:
        socket.getaddrinfo(HOST, PORT, type=socket.SOCK_STREAM)
    except socket.gaierror:
        raise PreflightError("DNS resolution of the staging session pooler failed.") from None
    print("Pooler DNS resolution succeeded.", flush=True)
    try:
        with socket.create_connection((HOST, PORT), timeout=5):
            pass
    except OSError:
        raise PreflightError("The staging pooler did not accept a TCP connection on port 5432.") from None
    print("Pooler TCP connection succeeded.", flush=True)


def run_private(args, env, operation, stdin=None):
    # Some client errors include connection parameters. Keep every byte of
    # subprocess output out of Actions logs and report only known messages.
    try:
        result = subprocess.run(
            args, cwd=ROOT, env=env, input=stdin, capture_output=True,
            encoding="utf-8", errors="replace", timeout=60, check=False,
        )
    except (OSError, subprocess.TimeoutExpired):
        raise PreflightError(f"{operation} could not start or timed out.") from None
    if result.returncode != 0:
        raise PreflightError(f"{operation} failed (exit {result.returncode}). Client output withheld.")
    return result.stdout


def verify_history(env, role):
    stdout = run_private(
        ["psql", "-X", "-qAt", "--no-password", "--set=ON_ERROR_STOP=1"],
        env, "PostgreSQL TLS, authentication, or history check", HISTORY_QUERY,
    )
    session, history = (json.loads(line) for line in stdout.splitlines())
    if session != [DATABASE, role, "on"]:
        raise PreflightError("The authenticated database, role, or read-only transaction did not match.")
    print("TLS certificate and pooler hostname validated; PostgreSQL authenticated to postgres.", flush=True)

    filenames = list(REVIEWED_MIGRATIONS)
    expected_history = [filename.removesuffix(".sql").split("_", 1) for filename in filenames]
    if (
        not isinstance(history, list)
        or len(history) > len(expected_history)
        or any(
            row not in ([version, name], [version, None])
            for row, (version, name) in zip(history, expected_history)
        )
    ):
        raise PreflightError("Remote migration versions or names differ from the reviewed sequence.")
    print(f"Migration history verified: {len(history)} of {len(filenames)} applied.", flush=True)
    for filename in filenames[:len(history)]:
        print(f"Already applied: {filename}", flush=True)
    return filenames[len(history):]


def validate_dry_run_plan(stdout, pending):
    try:
        result = json.loads(stdout)
    except json.JSONDecodeError:
        raise PreflightError("The CLI did not return a valid JSON dry-run plan.") from None
    if (
        not isinstance(result, dict)
        or result.get("dryRun") is not True
        or result.get("migrations") != pending
        or result.get("seeds") != []
        or result.get("roles") != []
    ):
        raise PreflightError("The CLI dry-run plan did not match the verified pending migrations.")


def verify_dry_run(env, pending):
    # CLI 3.5.0 accepts a password-free --remote URL plus PGUSER/PGPASSWORD.
    # Build the URL from the allowlisted target and force full TLS verification.
    query = urlencode({"sslmode": "verify-full", "sslrootcert": SUPABASE_CA, "connect_timeout": "10"})
    remote = f"postgresql://{HOST}:{PORT}/{DATABASE}?{query}"
    stdout = run_private(
        [str(CLI), "db", "push", f"--remote={remote}", "--skip-vault", "--dry-run", "--output-format", "json"],
        env, "Supabase migration dry-run",
    )
    validate_dry_run_plan(stdout, pending)
    print(f"Supabase CLI 3.5.0 dry-run succeeded: {len(pending)} pending.", flush=True)
    for filename in pending:
        print(f"Would apply: {filename}", flush=True)


def main():
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    username, password, role = validate_url(os.environ.pop(SECRET, ""))
    print(f"Staging target verified: {PROJECT} ({PROJECT_REF}), {HOST}:{PORT}/{DATABASE}.", flush=True)
    verify_local_migrations()
    verify_network()

    # Ignore inherited libpq settings such as PGHOSTADDR and PGSERVICE. The
    # original secret is removed before starting either database client.
    env = {name: value for name, value in os.environ.items() if not name.startswith("PG")}
    env.update(
        PGHOST=HOST, PGPORT=str(PORT), PGDATABASE=DATABASE, PGUSER=username, PGPASSWORD=password,
        PGSSLMODE="verify-full", PGSSLROOTCERT=SUPABASE_CA, PGGSSENCMODE="disable",
        PGCONNECT_TIMEOUT="10", SUPABASE_TELEMETRY_DISABLED="1",
    )
    pending = verify_history(env, role)
    verify_dry_run(env, pending)


if __name__ == "__main__":
    try:
        main()
    except PreflightError as error:
        raise SystemExit(str(error)) from None
    except Exception:
        raise SystemExit("Staging preflight failed while verifying local files or interpreting client output.") from None

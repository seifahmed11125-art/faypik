"""Preview or explicitly apply the nine reviewed Faypik staging migrations."""

import argparse

import hashlib
import json
import os
import re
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
    "20261210000000_filuma_plans.sql": "2615d88023b1f864a9812437d97e305fb9fa4eb30f4009bb22891ce6f49d3b9b",
    "20261215000000_brand_kits.sql": "c834014be7cbc86003174bb64ae334a3ea2db3d308c065b79d2c63698f8b2cad",
    "20261217000000_portrait_ratio.sql": "a1ca7c07a122be5d7b578338cc0a492f26d0efcf9667f14ff7c2608b945a5de1",
    "20261219000000_advanced_settings.sql": "33be171c72e92da8f4820a2b79a307ce1292581b14eb05c246deb761b98f4c09",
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


BASELINE_QUERY = """
BEGIN READ ONLY;
SELECT json_build_array(
    EXISTS (
        SELECT 1 FROM pg_catalog.pg_class c
        JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'v', 'm', 'f', 'S')
    ),
    EXISTS (SELECT 1 FROM pg_catalog.pg_namespace WHERE nspname = 'private'),
    EXISTS (
        SELECT 1 FROM storage.buckets
        WHERE id IN ('workspace-assets', 'generation-outputs')
    ),
    pg_catalog.to_regprocedure('public.ensure_personal_workspace()') IS NOT NULL
);
ROLLBACK;
"""

APPLIED_SCHEMA_QUERY = """
BEGIN READ ONLY;
SELECT json_build_array(
    (SELECT count(*) FROM pg_catalog.pg_class c
     JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname IN ('public', 'private') AND c.relkind = 'r'),
    (SELECT count(*) FROM pg_catalog.pg_class c
     JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname IN ('public', 'private') AND c.relkind = 'r' AND c.relrowsecurity),
    (SELECT count(*) FROM storage.buckets
     WHERE id IN ('workspace-assets', 'generation-outputs') AND public IS FALSE),
    pg_catalog.to_regclass('private.runtime_user_identities') IS NOT NULL
);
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
        raise PreflightError("Local migration filenames or order differ from the nine reviewed files.")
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


def psql_failure_detail(returncode, stderr):
    if returncode == 3:
        if re.search(r"(?m)^(?:psql:[^\n]*?: )?ERROR: +42501:", stderr):
            return "history-permission: the database role was denied access during the history check."
        return "history-sql: PostgreSQL rejected the read-only migration history script."
    if returncode != 2:
        return "client-error: psql failed while running the history check."

    # Connection diagnostics may include credentials and arbitrary server text.
    # Match known phrases privately and return only a fixed diagnostic.
    detail = stderr.lower()
    if "does not match host name" in detail or "hostname mismatch" in detail:
        return "tls-hostname: the pooler certificate did not match the expected hostname."
    if "root certificate file" in detail or "could not load root certificate" in detail:
        return "tls-ca-file: psql could not use the configured CA file."
    if "certificate verify failed" in detail or "certificate verification failed" in detail:
        return "tls-certificate: the pooler certificate chain failed verification."
    if "ssl error:" in detail or "server does not support ssl" in detail:
        return "tls-handshake: the verified TLS connection could not be established or maintained."
    if "tenant or user not found" in detail or re.search(r"\(enotfound\) +tenant/user .+ not found", detail):
        return "pooler-routing: the pooler could not resolve the staging tenant or database role."
    if "password authentication failed" in detail:
        return "authentication: PostgreSQL or the pooler reported password authentication failure."
    if "no password supplied" in detail:
        return "authentication-missing: psql reported that no password was supplied."
    if "no pg_hba.conf entry" in detail or "ip address not allowed" in detail:
        return "connection-policy: PostgreSQL or the pooler denied the connection by policy."
    if "timeout expired" in detail or "connection timed out" in detail:
        return "connection-timeout: the PostgreSQL connection timed out."
    if any(message in detail for message in (
        "server closed the connection unexpectedly", "connection reset by peer", "connection refused",
        "ssl syscall error:",
    )):
        return "connection-transport: the PostgreSQL connection was refused or interrupted."
    return "connection-unknown: psql could not establish or maintain a PostgreSQL connection."


def run_private(args, env, operation, stdin=None, failure_detail=None, timeout=60):
    # Some client errors include connection parameters. Keep every byte of
    # subprocess output out of Actions logs and report only known messages.
    try:
        result = subprocess.run(
            args, cwd=ROOT, env=env, input=stdin, capture_output=True,
            encoding="utf-8", errors="replace", timeout=timeout, check=False,
        )
    except subprocess.TimeoutExpired:
        raise PreflightError(f"{operation} timed out. Client output withheld.") from None
    except OSError:
        raise PreflightError(f"{operation} could not start. Client output withheld.") from None
    if result.returncode != 0:
        detail = f" {failure_detail(result.returncode, result.stderr)}" if failure_detail else ""
        raise PreflightError(
            f"{operation} failed (exit {result.returncode}).{detail} Client output withheld."
        )
    return result.stdout


def read_catalog(env, operation, query, failure_detail=None):
    return run_private(
        ["psql", "-X", "-qAt", "--no-password", "--set=ON_ERROR_STOP=1", "--set=VERBOSITY=verbose"],
        env | {"LC_ALL": "C"}, operation, query, failure_detail=failure_detail,
    )


def verify_history(env, role):
    stdout = read_catalog(
        env, "PostgreSQL read-only migration history check", HISTORY_QUERY, psql_failure_detail,
    )
    try:
        session_line, history_line = stdout.splitlines()
        session = json.loads(session_line)
        history = json.loads(history_line)
    except ValueError:
        raise PreflightError("psql returned an invalid session or migration history response.") from None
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


def migration_command():
    # CLI 3.5.0 accepts a password-free --remote URL plus PGUSER/PGPASSWORD.
    query = urlencode({"sslmode": "verify-full", "sslrootcert": SUPABASE_CA, "connect_timeout": "10"})
    remote = f"postgresql://{HOST}:{PORT}/{DATABASE}?{query}"
    return [str(CLI), "db", "push", f"--remote={remote}", "--skip-vault"]


def verify_dry_run(env, pending):
    stdout = run_private(
        migration_command() + ["--dry-run", "--output-format", "json"], env, "Supabase migration dry-run",
    )
    validate_dry_run_plan(stdout, pending)
    print(f"Supabase CLI 3.5.0 dry-run succeeded: {len(pending)} pending.", flush=True)
    for filename in pending:
        print(f"Would apply: {filename}", flush=True)


def verify_catalog(env, operation, query, expected, mismatch):
    stdout = read_catalog(env, operation, query)
    try:
        result = json.loads(stdout)
    except ValueError:
        raise PreflightError(f"{operation} returned an invalid result.") from None
    if result != expected:
        raise PreflightError(mismatch)


def apply_migrations(env, role, pending):
    if pending != list(REVIEWED_MIGRATIONS):
        raise PreflightError("Apply requires exactly nine pending migrations. Review the history before any retry.")

    verify_catalog(
        env, "Staging baseline check", BASELINE_QUERY, [False, False, False, False],
        "The staging schema or bucket baseline changed. No migration was applied by this run.",
    )
    print("Empty staging baseline verified. Applying the nine reviewed migrations.", flush=True)
    try:
        run_private(migration_command() + ["--yes"], env, "Supabase migration apply", timeout=240)
    except PreflightError as error:
        raise PreflightError(f"{error} Inspect schema and migration history before any retry.") from None

    if verify_history(env, role):
        raise PreflightError("Apply finished without recording all nine migrations. Inspect the staging history.")
    verify_dry_run(env, [])
    verify_catalog(
        env, "Applied staging schema check", APPLIED_SCHEMA_QUERY, [23, 23, 2, True],
        "The live staging schema differs from the expected tables, RLS, buckets or identity view.",
    )
    print("Verified nine applied migrations, 23 RLS-enabled tables and two private buckets.", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply-staging", action="store_true", help="Apply the reviewed initial migrations.")
    args = parser.parse_args()

    import resource

    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    username, password, role = validate_url(os.environ.pop(SECRET, ""))
    print(f"Staging target verified: {PROJECT} session pooler.", flush=True)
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
    if args.apply_staging:
        apply_migrations(env, role, pending)


if __name__ == "__main__":
    try:
        main()
    except PreflightError as error:
        raise SystemExit(str(error)) from None
    except Exception:
        raise SystemExit("Staging migration command stopped unexpectedly. Inspect the migration history before any apply retry.") from None

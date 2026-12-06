const stagingProject = "fqtnogjbfuvktelmtfwj";
const sessionPooler = "aws-1-eu-central-1.pooler.supabase.com";

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (
  process.env.FAYPIK_DEPLOYMENT_ENV !== "staging"
  || process.env.NEXT_PUBLIC_SUPABASE_URL !== `https://${stagingProject}.supabase.co`
  || process.env.FAYPIK_DATABASE_TLS !== "require"
  || process.env.NODE_TLS_REJECT_UNAUTHORIZED === "0"
) {
  fail("Faypik staging requires the staging Supabase project and verified database TLS.");
}

if (!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim()) {
  fail("Set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY for Faypik staging.");
}

const connectionString = process.env.FAYPIK_DATABASE_URL ?? "";
if (!connectionString.trim()) {
  fail("FAYPIK_DATABASE_URL [missing]: Add the staging runtime connection URL.");
}

const database = URL.parse(connectionString);
if (!database || !["postgres:", "postgresql:"].includes(database.protocol)) {
  fail("FAYPIK_DATABASE_URL [invalid-url]: Use a PostgreSQL connection URL.");
}
if (database.username !== `faypik_app_staging.${stagingProject}`) {
  fail("FAYPIK_DATABASE_URL [wrong-role]: Use the restricted faypik_app_staging login for this staging project.");
}
if (database.hostname !== sessionPooler || database.port !== "5432" || database.pathname !== "/postgres") {
  fail("FAYPIK_DATABASE_URL [wrong-endpoint]: Use the staging Session Pooler on port 5432 and the postgres database.");
}
if (/[?#]/.test(connectionString)) {
  fail("FAYPIK_DATABASE_URL [query-or-fragment]: Omit URL options and percent-encode reserved password characters.");
}
if (!database.password || /%(?![0-9a-f]{2})/i.test(database.password)) {
  fail("FAYPIK_DATABASE_URL [password-format]: Use the existing runtime password with valid percent encoding.");
}

const origin = URL.parse(process.env.FAYPIK_APP_ORIGIN ?? "");
if (!origin || origin.protocol !== "https:" || origin.origin !== process.env.FAYPIK_APP_ORIGIN) {
  fail("Faypik staging requires an HTTPS site origin without a path.");
}

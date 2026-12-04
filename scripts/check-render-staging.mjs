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
const database = URL.parse(connectionString);
if (
  !database
  || !["postgres:", "postgresql:"].includes(database.protocol)
  || database.username !== `faypik_app_staging.${stagingProject}`
  || !database.password
  || /%(?![0-9a-f]{2})/i.test(database.password)
  || database.hostname !== sessionPooler
  || database.port !== "5432"
  || database.pathname !== "/postgres"
  || /[?#]/.test(connectionString)
) {
  fail("FAYPIK_DATABASE_URL must use the restricted Faypik staging login and session pooler on port 5432, with no URL query or fragment.");
}

const origin = URL.parse(process.env.FAYPIK_APP_ORIGIN ?? "");
if (!origin || origin.protocol !== "https:" || origin.origin !== process.env.FAYPIK_APP_ORIGIN) {
  fail("Faypik staging requires an HTTPS site origin without a path.");
}

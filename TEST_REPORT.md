# Faypik v0.9 verification report

Verification date December 3, 2026. The live provider, real merchant checkout, public registration and production infrastructure were kept disabled. No charges were authorized or incurred by these checks.

| Check | Result |
| --- | --- |
| ESLint and TypeScript | Passed, including Next.js route type generation. |
| Optimized build | Passed with Next.js's webpack build option. Private preview HTML separately built with the repository's esbuild script. |
| Browser workspace regression | Six Chromium tests passed. Covered EN/AR directions across 360, 768 and 1440 pixel viewports, mobile navigation, draft editing, guest storage, core screens, and disabled provider behavior in the studio. |
| Real local Supabase Auth, PostgREST and Storage | One extended browser smoke test passed using a fresh loopback stack and Mailpit. Confirmed email, denied login before confirmation, signed in, updated profile, verified two-workspace isolation, uploaded private PNG/WebP, rejected invalid file type, downloaded and deleted owned storage, and denied non-staff admin access and foreign origin writes. |
| Creative and privacy flows | The smoke test renamed a cloud project, saved and reopened a private draft, persisted a favorite, downloaded scoped JSON, requested/withdrew deletion using current password, and checked cross-account export and write isolation. Permanent deletion of real accounts was outside the test. |
| Local generation | Five jobs completed using fixed sandbox media. Text image/video and three reference-based operations saved private outputs. Balance settled at 61 available and zero reserved from the 100-credit sandbox grant. |
| Queue, credits, provider contracts | Real PostgreSQL tests passed across concurrent reservations, competing workers, quote expiry, cancellation release, insufficient funds, single settlement, authenticated output signing and withholding on an ambiguous submission. Network-free checks asserted new request payloads, model pricing revisions, disablement and separate sandbox pricing. |
| Existing billing regression | Real PostgreSQL tests passed for callback signature integrity, amount mismatches, test/live separation, duplicate settlement, renewal, held and reversed states, and credit pack grants. Merchant responses were fixtures. |
| Dependency security | `npm audit --omit=dev --audit-level=high` reported zero known vulnerabilities in the production dependency set at verification time. |

During verification a test initially timed out on a cold dev render. The locator now waits for the accessible textbox. The isolated-stack harness first needed an explicit scratch database before boot. Both paths were re-run successfully. The smoke exercise uses a development server because paid generation is deliberately excluded and sandbox does not run under production Node mode.

## Staging security preparation from db827ce

| Check | Result |
| --- | --- |
| Lint, typecheck and webpack build | Passed. The first build ran out of disk space during concurrent Docker image pulls. The retry generated all 52 static pages. |
| Chromium workspace regression | Six tests passed with system Chromium, covering the same guest behavior, studio, mobile and bilingual workspace flows. |
| Billing and generation regressions | Both PostgreSQL integration suites passed in separate disposable databases. They covered HMAC fixtures, scope and idempotency, balance, sandbox workers, signed output fixtures and blocked browser access to the ledger. |
| Migration CLI and runtime role | Supabase CLI 3.5.0 applied the original four files and the identity-view migration in order on a disposable PostgreSQL 17 fixture. A non-superuser migration administrator with managed-style Auth grants applied the runtime SQL twice. The probe verified all five history rows, 22 RLS-enabled tables, two private buckets, identity-view ownership and select-only access, denial of raw Auth reads and denial of the asset workspace change. |
| Local Supabase services and browser smoke tests | Both Playwright tests passed against fresh PostgreSQL 17 with Supabase Auth, PostgREST, Storage and Mailpit, using an actual scoped runtime login. The default Docker stack failed at image extraction and container creation because its VFS driver exhausted disk space. The successful run used the local services individually with a loopback gateway and file storage. It exercised email confirmation, five sandbox jobs, private file access and cross-account denials. |
| Administration and direct API regression | Passed against the local Supabase services. Verified the view owner and ACL, denied anon, authenticated and service-role requests to the private API, denied direct Auth reads by the runtime, and tested workspace provisioning and cross-account project reads and writes. The admin route returned 404 for a non-staff account, 403 for staff at AAL1 and 200 after real TOTP verification at AAL2. |
| Staging connectivity | The authenticated read-only MCP handshake passed with TLS verification. Direct DNS resolution failed for the staging PostgreSQL host, so TLS on port 5432 could not be tested from this Cloud environment. |

For the full local security test, apply the five migrations and the runtime SQL to a disposable Supabase stack. Provision an unprivileged LOGIN that inherits `faypik_runtime` and start the app with that connection in `FAYPIK_DATABASE_URL`. Point `FAYPIK_TEST_ADMIN_DATABASE_URL` at the same local database with the fixture operator's credentials. Configure the local Supabase URL and public and service keys on the test runner. Set `FAYPIK_TEST_SUPABASE_SECURITY=true` and `FAYPIK_TEST_URL` to the loopback app origin, then run `npm test -- tests/supabase-security.spec.ts`. This covers the actual runtime login, view grants and direct PostgREST access, as well as non-staff, AAL1 staff and AAL2 staff responses from the admin route.

## Launch tests still open

- Funding, permissions, output evaluation and measured invoices from fal have not been verified. This includes verifying AuraSR/BiRefNet compute-second ceilings and encoded reference handling with the approved account.
- Real Paymob sandbox checkout, automatic renewal, failed card recovery, partial refund and chargeback handling remain unverified. No production payment credentials were used.
- Staging-specific privacy safeguards, operator completion of reviewed erasure, production-sized exports, file retention automation, vendor media storage/egress cost, and independent backup restore remain open.
- Production role probe after applying revised grants, admin MFA enrollment on the hosted environment, alerts, load and availability, an external security review and legal approval remain launch gates.

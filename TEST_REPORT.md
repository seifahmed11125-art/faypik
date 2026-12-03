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

## Launch tests still open

- Funding, permissions, output evaluation and measured invoices from fal have not been verified. This includes verifying AuraSR/BiRefNet compute-second ceilings and encoded reference handling with the approved account.
- Real Paymob sandbox checkout, automatic renewal, failed card recovery, partial refund and chargeback handling remain unverified. No production payment credentials were used.
- Staging-specific privacy safeguards, operator completion of reviewed erasure, production-sized exports, file retention automation, vendor media storage/egress cost, and independent backup restore remain open.
- Production role probe after applying revised grants, admin MFA enrollment on the hosted environment, alerts, load and availability, an external security review and legal approval remain launch gates.

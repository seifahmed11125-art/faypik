# V0.5 prototype verification

Browser: Chromium (Playwright), desktop 1440×1080 and mobile 390×844.
- PASS: faypik page title, navigation logo loads, logo returns to Explore.
- PASS: model search, model selection and non-billable request preview.
- PASS: pricing switch to EGP, in-session saved assets.
- PASS: mobile navigation and document horizontal overflow check.
- PASS: no desktop page-level JavaScript exceptions during the tested flow.

Limitation: local HTTP navigation was blocked by the execution environment. The HTML was tested via Playwright set_content; storage persistence across reloads, actual deployment performance, live provider APIs, checkout, and authentication were not verified. This is a static prototype, not a production backend.

## v0.7 sandbox verification — December 3, 2026

The Playwright smoke test ran against the actual Supabase Auth, PostgREST and Storage services with Mailpit and an isolated local PostgreSQL database. Both application migrations applied. The services ran on loopback using components from the official images.

- Account signup sent confirmation mail to Mailpit. Login before confirmation was rejected. After the confirmation link, sign-out and password sign-in worked.
- A verified workspace created a cloud project and ran one image and one video request through the real queue worker in sandbox mode. Both fixtures were stored and the balance settled at 76 available and 0 reserved credits.
- The owner downloaded both files via signed links. Anonymous access through the public storage path and access from a different signed-in workspace were denied.
- The media bytes came from test fixtures. Live provider dispatch and invoiced costs still need a funded staging key.

## v0.8 commercial foundation — December 3, 2026

- Next.js production build, TypeScript and ESLint passed. The npm production dependency audit reported zero known vulnerabilities.
- All six browser workspace tests passed on the production build. Responsive coverage includes 360, 768 and 1440 pixel viewports in English and Arabic, with account, billing, file and privacy routes included.
- The real local Supabase smoke test passed with confirmed email, verified login, profile updates, sandbox media jobs, private file upload and download, rejection of invalid image content, cross-workspace denial, denied non-staff access, and an origin check for account writes.
- Real PostgreSQL tests applied all migrations and passed concurrent generation reservation/settlement, payment-signature tampering, payment amount and environment mismatch, concurrent duplicate payment handling, credit pack and renewal grants, paid-through entitlements, reversal holds and test/live credit separation.
- The scoped SQL role was verified locally for catalogue reads and denied ledger modification. Render and GitHub YAML parsed. The production backup/restore workflow, live error sink, merchant test credentials, Paymob customer checkout and actual model charges remain to be exercised in approved staging.

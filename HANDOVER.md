# Filuma — HANDOVER

## Workers AI · private operator test · 14 December 2026

No real authentication or generation has been verified. No public endpoint, worker routing, credit changes, billing, signup or provider fallback. [FLUX.1 Schnell](https://developers.cloudflare.com/workers-ai/models/flux-1-schnell/) uses Cloudflare's REST API with a fixed still-life prompt and four steps. [Upstream model license](https://huggingface.co/black-forest-labs/FLUX.1-schnell) is Apache 2.0. Review hosting terms separately before product use.

1. Run `& 'C:\dev\filuma-review\scripts\setup-cloudflare.ps1'` in a private Windows PowerShell session. Use a scoped Workers AI token for just this account. Both inputs are masked. The script restricts the ignored plaintext .env.local to the current user and only appends missing entries. Never paste secrets in chat, arguments or logs.
2. From the checkout, run `.\node_modules\.bin\tsx.cmd scripts/check-cloudflare.ts` after building and staging. Then `.\node_modules\.bin\tsx.cmd scripts/cloudflare.ts verify` verifies [model list access](https://developers.cloudflare.com/api/ai/models/methods/list/) only. This does not prove write access, plan or quota.
3. Verify Workers Free on the same account in billing and record remaining neurons from the Workers AI dashboard. A free domain plan is insufficient. [Cloudflare pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) documents 10,000 free neurons per UTC day and billable overages on Workers Paid. Never run on Paid, unknown status, concurrent plan changes or uncertain usage.
4. The local CLI accepts one-image plus the observed plan name, remaining neurons and UTC observation timestamp ending in Z. These are operator attestations, not authenticated billing telemetry. Require a fresh observation under ten minutes in the same UTC day and at least 500 neurons as a conservative buffer. This is not a provider cost guarantee. At 4.8 neurons per 512 tile and 9.6 per step, a 1024 square would estimate 57.6 neurons. Confirm actual consumption in the dashboard afterwards.
5. An exclusive file in ignored .credentials/workers-ai records the single attempt across process restarts. Do not clear it to retry. All failures after reservation retain the lock, including [3036 free limit](https://developers.cloudflare.com/workers-ai/platform/errors/), HTTP 429 and unknown responses. Keep the JPEG private. The lock is local to this checkout. No distributed quota accounting or automatic plan verification is implemented. Keep public use blocked.

Mocked adapter and existing provider tests, masked append/repeat setup with dummy inputs, lint, typecheck, build and provider-off Playwright test passed. Synthetic markers were absent from changed files and client assets. Actual credentials and dashboard evidence pending.

## USD pricing and Egypt payment review · 14 December 2026

USD replaces independent regional prices for plans and packs. Both currencies appear in EN and AR. The [scenario table and payment roadmap](docs/financial-scenarios.md) supersede prior EGP assumptions. The CBE sell rate dated 10 December is a historical demonstration only. Local tests cover piastre rounding, stale and altered rates, quote expiry, underpayment, currency and product mismatch and replay. Pricing tests, eight Playwright cases, lint, typecheck and one production build passed.

No live FX ingestion, payment or renewal changes. The ten-minute lock is simulated in memory only. Block checkout until legacy offers are replaced, persistent quotes are reconciled against authenticated provider payments and merchant eligibility and method-specific terms are approved. No receipt-based activation. Preserve P0 controls, the paused 40-credit policy and existing generation estimates.

## Financial review · 14 December 2026

[Scenario results and endpoint evidence](docs/financial-scenarios.md) supersede older pricing and welcome proposals. Paid plans and payment settings are unchanged. The public calculator uses read-only server estimates. Dynamic settings cannot authorize generation. The existing Wan 81-frame estimate is 87 credits. Live revisions must cover the server cost floor and meet the existing ceiling. Unbounded compute stays blocked.

One 40-credit proposal replaces earlier trial amounts. The local SQL updates the free allowance only. No recurring entitlement, historical regrant or receipt reset. Eligibility and independent review remain mandatory. Trial limits are simulated only. Keep redemption disabled pending atomic usage reservations, verified frame billing and the $0.10 cap. Keep all P0 launch blocks below, including migration review. No external migration or paid activity.

Passed pricing and security suites, local migration fixtures, scenario simulation, lint, typecheck, production build and 10 targeted Playwright cases. Two calculator checks initially failed because the preview origin differed. The same build passed with FAYPIK_APP_ORIGIN matching http://127.0.0.1:3100. Do not relax origin checks.

## P0 · Authentication, anti-fraud and inference controls · 14 December 2026

**Release blocked.** Keep signup, live generation, payments, SMS, OAuth and referrals closed. No remote migration or provider configuration was performed. Development spend $0. The $50 validation ceiling is not spending authority. All prior instructions suggesting automatic welcome credits or open signup are superseded.

### Controls and configuration

- Auth now validates server-side mailbox syntax and IDN domains. Signup, promotions and paid inference screen 11,098 local domains including subdomains. [Pinned upstream](https://github.com/disposable-email-domains/disposable-email-domains/tree/b1f44bca6fa9770956651a68d6f55b8f05d1c45a) is CC0. Review upstream additions, removals, allowlist disputes and license monthly. Regenerate lib/server/disposable-domains.json from the newline list, record the revision and rerun tests. Keep login and recovery available to existing users on disputed domains. Only Gmail/Googlemail dots and suffixes are grouped for rate and promotion checks. Never merge accounts that way.
- Keep FAYPIK_SIGNUPS_CLOSED=true, both Supabase signup settings off and the database gate closed. The [Before User Created hook](https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook) must be registered as private.check_signup on every Auth instance. It denies non-email creation and requires a single-use, two-minute email-bound server permit. No UI signup action. Verify hook permissions, failure rollback and direct Auth denial on isolated staging before reopening. Never accept client metadata alone as approval.
- [Supabase Turnstile](https://supabase.com/docs/guides/auth/auth-captcha) handles server verification for password login, signup, recovery and password rechecks. The browser site key is public. Keep the secret only in Supabase Auth. The local CAPTCHA template is off and the app refuses these flows without the site key and FAYPIK_SUPABASE_CAPTCHA_VERIFIED=true. This operator attestation cannot detect configuration drift. Require live configuration checks for missing, invalid, expired and [replayed tokens](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/) before setting it. Never verify a token twice. Test the email confirmation and recovery templates, sender, HTTPS redirects, password reauthentication and session revocation with the actual Auth release. Recovery cookies are session-bound and one-use for ten minutes. Short-lived access tokens can survive logout until expiry.
- Persistent app counters cover signup, login, recovery, email verification, TOTP and redemption. Direct Auth requests also need [Supabase rate limits](https://supabase.com/docs/guides/auth/rate-limits), restricted origins and trusted edge throttling. Limit proxy forwarding to authenticated infrastructure. A shared device cookie or edge IP is only a review signal after six signup attempts in 15 minutes. IP processing is off unless FAYPIK_TRUST_CF_EDGE=true on a restricted origin. Random device cookie expires after a day. Purge old counter rows routinely even while billing workers are off. Review retention and lawful basis for keyed digests and audit records. Never infer fraud from a VPN, network or device alone.
- Keep a stable, random server-only FAYPIK_RISK_HMAC_KEY of at least 32 bytes. Plan dual-key backfill before rotation. Require verified email, enrolled [TOTP](https://supabase.com/docs/guides/auth/auth-mfa) before staff assignment, and AAL2 for admin reads and writes. Review lost-factor recovery with independent ownership evidence and dual control. Do not reset MFA via email alone. For [Google OAuth](https://supabase.com/docs/guides/auth/social-login/auth-google) require exact redirect allowlists, PKCE, state and verified provider identity. [Supabase automatic linking](https://supabase.com/docs/guides/auth/auth-identity-linking) needs takeover and changed-email tests before activation. Keep manual linking off.

### Promotions, finance and referrals

- Generation history no longer grants credits. Both promotional caps start at zero. Only an authenticated, eligible free workspace can explicitly claim via claim-welcome. A privileged reviewer outside the app must issue a short-lived approval bound to current verified mailbox and a stable independent subject digest. Never derive that subject solely from email, user ID or a shared device. Risk step-up remains blocked without independent phone verification and explicit FAYPIK_PHONE_REVIEW approval. No SMS client. Require a human appeal channel before launch. Review blocked domains, shared networks and identity corrections without resetting receipts or disclosing linked accounts.
- Transaction lock, unique subject, mailbox, account and workspace fingerprints, durable receipts, ledger and audit writes protect one-time claims, including the last available global credits. Receipts survive deletion. Outstanding legacy welcome records block new claims pending reconciliation. Reconstruct historical eligibility before enabling grants. Previously deleted identities and unrelated aliases cannot be recovered from missing records. False positives and multiple independent identities remain risks.
- Cloud spend requires settled live payment ledger backing. Promotional and unattributed funds remain locked. Mixed historical balances need review. Verify current prices and provider worst-case units, daily and monthly global and user limits in micro-USD, plan quotas, concurrency, holds, worker lease and account verification. Emergency stop by closing private.launch_gates.inference_open. Also keep FAYPIK_GENERATION_KILL_SWITCH=true and provider dispatch paused. Restart workers on environment changes. Already dispatched work can still incur cost. Preserve job history for the full budget window. Reconcile actual provider charges and disable automatic top-ups.
- No referral implementation was found. Reject unsolicited referral actions. Future design must bind distinct reviewed subjects, reject self and cyclic edges, flag concentrated networks, require independently confirmed subscription settlement and a configurable review interval, and enforce lifetime, campaign and daily caps. Use a unique reward per eligible payment and beneficiary. Never reward signup. Signed refunds, voids and chargebacks must freeze pending rewards or append idempotent linked ledger reversals and audit events. Review insufficient balances and disputes manually.

### Evidence and open gates

- npm run test:security runs fresh and populated upgrades on embedded PostgreSQL, checks 27 RLS tables, restricted runtime grants, mocked Supabase CAPTCHA rejection, limit windows, single-use registration, shared-device review, direct workspace RLS, unverified and admin restrictions, five concurrent claims, deletion and recreation, last-credit races, unsupported referral actions, funding reconciliation, budget and worker shutdown. Mock payment tests cover signature validation, refund classification, reversal hold and replay. No real chargeback delivery or referral payouts were tested.
- Local fixtures do not validate hosted Auth, real CAPTCHA, OAuth, TOTP enrollment, email delivery, review staffing or external fraud defenses. Keep staging preflight pinned to the prior reviewed set. The new 20261220000000_launch_guards.sql and runtime grants need independent review, manifest and schema-count approval before any external migration. Never bypass the mismatch.
- Lint, TypeScript, the production build and five targeted Playwright tests passed. The local generation API returned 503 as expected while disabled. English and Arabic account pages and free tools returned 200.


**Branch:** `filuma-development` · **PR:** #7 (open, not merged) · **Version:** 0.14.0
**Status:** stable checkpoint for a design-phase handoff. Backend and tests are green; remaining work is mostly visual redesign and unbuilt creative tools.

---

## 1) How to run

```bash
# Work from a local disk copy (UNC paths break esbuild postinstall)
cd C:\dev\faypik
npm ci

# Preview (never shares build output with tests)
NEXT_DIST_DIR=.next-dev npm run dev -- --hostname 127.0.0.1 --port 3000
# http://127.0.0.1:3000/en  ·  http://127.0.0.1:3000/ar

# Verification
npm run lint
npm run typecheck
npm run build            # uses .next
PLAYWRIGHT_CHROMIUM_EXECUTABLE="C:\Program Files\Google\Chrome\Application\chrome.exe" npx playwright test
npm run test:migrations  # embedded PostgreSQL, no Docker, no paid service
npm run test:provider    # provider payload contract, no network
npm run pricing:scenarios
python -m unittest discover -s tests -p "test_*.py"
```

Environment variables keep the legacy `FAYPIK_*` prefix on purpose so existing Render/GitHub/Supabase settings keep working. `.env.local` is git-ignored; never commit it.

---

## 2) Completed

**Brand**
- Full rename to Filuma across 46+ files, icon preserved, interim gradient wordmark (`BRAND_SYSTEM.md`).
- Public landing page at `/{locale}`, workspace at `/{locale}/explore`.

**Product surface**
- Landing: cinematic hero stage, creative gallery, compare slider, pricing teaser, FAQ, bilingual.
- Model Hub with availability gating (`available` vs `planned`), Smart Model Selector tied to a user credit budget.
- Brand Kit (Postgres `private.brand_kits` + local fallback, isolated per account), Campaign Generator with one independent draft per placement (incl. Instagram Portrait 1080×1350, 4:5 end-to-end).
- Prompt Library (12 free templates), Pricing page (5 plans, USD default / EGP regional), credit packs.
- Studio: always-visible preview workspace when generation is disabled; credit cost per model; brand-prompt injection; seed + negative prompt for supported models; three-variation queue.

**Backend**
- Quotes → reservation → atomic settlement, idempotency, leases, provider budgets, RLS, runtime-role grants for `brand_kits`.
- 9 migrations, all tested on a disposable PostgreSQL: fresh install and upgrade from the 5th migration, runtime-role isolation, free-credit duplicate protection, plan/pricing parity.
- Provider contract test for seed/negative fields.

**Verification (latest)**
```
lint ✅ · typecheck ✅ · build ✅ · Playwright 11 passed / 2 skipped (need local Supabase)
test:migrations ✅ · test:provider ✅ · Python 15 ✅
Lighthouse (indexing on): mobile 100/100/100/100 (LCP 1.52s, CLS 0) · desktop 100/100/100/100
```

---

## 3) Remaining

1. **Visual redesign** of Studio, Model Hub, Explore, Projects, Pricing at the same level as the landing (in progress; studio preview shell added).
2. **Batch**: currently "3 variations" = 3 independent priced runs; a true N-output batch needs quote/job schema work.
3. Unbuilt tools: image→video, generative fill, inpainting/outpainting, canvas, product photography, mockups, assistant, camera/lens presets.
4. Arabic typography engine (the strongest differentiator, high effort).
5. Video/motion assets for the landing (WebM/MP4 with posters) — no licensed footage yet; motion is CSS-only.
6. Backend persistence for campaign drafts (currently saved through studio drafts).

---

## 4) Known issues / constraints

- **No live provider or payments enabled.** `FAYPIK_GENERATION_MODE=off`, billing off, signups closed. Sandbox credits are separate from production credit prices.
- Preview must run from a local disk copy; `npm ci` fails over a UNC share.
- GitHub Actions is still `disabled_manually` (by owner request) and branch `main` is unprotected — do not merge PR #7 without review.
- Lighthouse was measured with indexing enabled locally; production still serves `noindex` until launch.
- EGP prices are regional targets, not FX conversions; reconfirm before publishing any "cheaper than X" claim.

---

### Deferred Studio issues

- Video duration pricing. Verify 5s and 10s estimates against the actual quote rules.
- Reference image persistence. Only the filename survives saving. Reopening a draft requires selecting the file again.
- Advanced settings transfer into live generation. Verify and wire seed, negative prompt and output count through the draft handoff before activation.

### Commercial and security checks still open

- Before paid activation, verify current endpoint rights, billing units, quote expiry, server-side per-model prices and rejection of missing prices. Check video duration and output count against actual charges.
- Exercise global and per-user spending caps, daily limits, concurrency, promotional credit abuse protection, duplicate submissions and failed-job refunds in staging. Require confirmation before expensive runs and keep automatic provider top-ups off.
- Recheck workspace isolation, private file access and deletion on shared devices. Canvas designs remain in the browser profile. Verify payment eligibility and signed settlement before checkout activation.
- Pricing, Smart Model Selector changes, AI tool discovery and model or licence reviews are separate milestones. No new inference model was verified in this UI pass.


## Milestone 2 · Pricing and Smart Model Selector · PR #8

- USD and EGP prices, billing and payment flags are unchanged. Both views share published Filuma credits per single-output job. Capacity assumes the entire selected balance and remains subject to daily limits and server quotes. Sandbox uses separate credits. No automated monthly balance reset or credit expiry was found. Confirm launch terms, entitlement expiry and refunds before sale.
- FREE covers local editing. FAST covers Schnell. BALANCED covers specialized jobs. PREMIUM examples remain planned without invented quotes. No new model integrations. A reference can only be dropped through explicit user choice.
- The current [Schnell](https://fal.ai/models/fal-ai/flux/schnell) and [Dev image editing](https://fal.ai/models/fal-ai/flux/dev/image-to-image) presets stay within one billed megapixel ($0.003 and $0.03 respectively). [Wan 2.2](https://fal.ai/models/fal-ai/wan/v2.2-a14b/text-to-video) lists $0.04/s at 480p. At 81 frames and 16 fps this implies $0.2025 before billing rounding. Verify invoiced units before enabling other durations. [BiRefNet](https://fal.ai/models/fal-ai/birefnet) and [AuraSR](https://fal.ai/models/fal-ai/aura-sr) need measured compute costs. Keep unverified live quotes blocked.
- $9 Lite sits below [Runway Standard](https://runway.com/pricing) at $15 monthly. Compare output costs before adjusting margins, since [Magnific](https://www.magnific.com/pricing) also offers annual credit pools. Credits are platform-specific.
- Before activation verify provider rights, server caps, concurrency, duplicate deductions, refunds, abuse controls and expensive job confirmation. Keep automatic top-ups off. Existing reference persistence, video duration and advanced settings handoff work remains deferred.
- Review captures in docs/review-pricing. Local production build, lint, typecheck and 8 targeted browser tests passed. Lighthouse 13.8.0 measured 100 on mobile pricing and 100 on desktop Model Hub in single local runs.


## Milestone 3 · Modern AI Tools and local candidates · PR #8

- The bilingual gallery at /en/tools separates browser editing, sandbox samples, estimated paid cloud costs and planned actions. The product card opens an editable Studio prompt. The free section is /en/tools?section=free.
- The Model Hub shortlist contains eight planned cloud endpoints. [Verification and launch sequence](docs/model-roadmap.md) covers the ten requested families, billing units, access uncertainty, licensing and browser requirements. Verify Kling account availability and all downstream rights before any integration.
- No weights, runtime, paid service, migration or pricing changes. No validated device minimums. Require opt-in, local-only processing, license notices, memory testing and no automatic paid fallback before local inference.
- Lint, typecheck, one production build and 7 targeted browser tests passed. Local Lighthouse mobile AI Tools scored 97 (LCP 2.6 s, CLS 0.057). Screenshots in docs/review-tools.


## 5) Key files

`app/[locale]/[[...slug]]/page.tsx` (landing + routes) · `components/landing.tsx` · `components/studio-preview.tsx` · `components/generation.tsx` · `lib/pricing.ts` · `lib/models.ts` · `lib/brand-kit.ts` · `lib/campaign.ts` · `lib/server/jobs.ts` · `lib/server/provider.ts` · `supabase/migrations/*` · `scripts/test-migrations.ts` · `MILESTONE_4_FILUMA.md` · `COMPETITORS.md` · `PRICING_PLAN.md`

Screenshots: `docs/review-v0.15/` and `docs/review-filuma/`.

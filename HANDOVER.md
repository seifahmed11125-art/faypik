# Filuma — HANDOVER

## Milestone 5C.2 · Image fidelity and interaction fixes · 16 December 2026

The viewer clips source and output independently and compares exact matching proportions only. Zoomed crops support explicit pan. The mobile result action stays above continuation controls. Changing transfer mode remounts the current tool to discard obsolete results. Scope and model gates unchanged.

22 distinct focused cases passed across local runs. Lint, typecheck, one production build and credential checks passed. See backups/unified-tools-5C2-review/review.zip for evidence and the cumulative 5C patch. Physical devices and live accounts remain untested.

## Milestone 5C.1 · Final tools refinement · 16 December 2026

Local review on 32f08cb. Larger image preview, clearer comparison and result actions, mobile sticky controls, expandable precise crop settings and explicit transfer expiry recovery. Released temporary bitmap and canvas buffers and cleared obsolete references. No new models, providers, persistence or activation. Default lint excludes the two local research directories. All 134 checked project JS/TS files remain covered.

14 focused Chrome tests passed across two runs, plus lint, typecheck, one build and credential checks. Scope tests use controlled identities. Review evidence and the cumulative patch are in backups/unified-tools-final-review. No commit or push.

## Milestone 5C · Unified creative tools · 15 December 2026

Local review only, based on 32f08cb. Open /en/tools?section=free. Dedicated crop, resize, compress, convert and loopback MODNet share a registry, viewport, settings and cancellable workflow. The AI upscaler stays unavailable. Existing sandbox samples are separate. No changes to model weights, worker integrity checks, commercial gates, backend or auth.

Tool handoff uses a verified browser scope and same-tab memory with four entries and five-minute expiry. History can restore source images within those limits. Reload or identity loss requires reselection. Canvas saves use the existing scoped store. No migration. Local files and same-origin scripts remain part of the browser trust boundary.

25 distinct focused Chrome tests passed including real WASM, PNG alpha, Canvas, RTL and mocked scope changes. Typecheck, one build and credential checks passed. Lint passed excluding local portrait and upscaler benchmark folders whose scripts break plain lint. Real Supabase smoke and physical device testing outstanding. See backups/unified-tools-review/report.md and review.zip for the file list, limitations, screenshots and recorded journey. Await independent review.

## Milestone 5A · Local portrait removal · 15 December 2026

See [setup, licensing, measurements and limitations](docs/modnet.md). Loopback-only Free Tools experiment, full-precision MODNet. The smaller model lost clothing and props. No binaries or portraits in Git. Public release remains blocked on conversion provenance, redistribution review and broader device and portrait testing.

Changed the tool gallery, portrait component and CSS, single-use public worker, worker CSP, setup script, ignore rules and Playwright coverage. No changes to accounts, payments, plans, grants or cloud inference. Local lint, typecheck, production build and all 16 Chrome cases across portrait, isolation, tools and Canvas passed with assets provisioned. Identity transitions use mocks. Real Supabase verification remains outstanding.

## Milestone 4B · Provider readiness and financial safety · 15 December 2026

**Local schema change.** Migration `20261223000000_provider_exposure.sql` was exercised only in disposable PostgreSQL. No remote changes. Before an authorized upgrade pause submissions, stop old workers, back up and reconcile outstanding jobs, apply the migration and switch API and workers together. Existing unversioned live quotes need fresh approval. The backfill conservatively marks historic claims, request IDs and ambiguous terminal jobs. Investigate legacy rows before reopening generation. Never clear an unknown liability merely because the request ID is missing.

**Exposure.** The generation worker atomically marks a live lease once before sending. The API accepts cancellation only while reserved and unclaimed. A user credit release is separate from provider liability. Unknown submission, review, unconfirmed failure and post-dispatch cancellation retain the ceiling across UTC periods. Global and workspace caps share the reservation lock. A higher reported cost raises exposure immediately. Final amounts count from confirmation time, which may conservatively extend a billing period. Unknown submissions are held for manual review, never automatically submitted again. Polling an existing request is distinct from a new submission. A retry after dispatch needs a confirmed zero net charge and a fresh quote and submission.

**Manual reconciliation.** Match the terminal job and provider request ID to the provider invoice or final refund record. Two distinct MFA-authorized admins must independently verify the same final net cost in integer micro-USD via the existing verify-cost action. Record zero only for documented non-billing or a completed full refund. A new proposal reopens the hold. Preserve the evidence for audit outside the app. This is manual attestation, with no automated invoice verification. The current admin view shows recent usage only. Jobs missing a provider ID or still in review need a separately authorized investigation and reconciliation process. Do not edit a job state to free budget. Before production, add durable evidence references, visibility of pending reviews and safe handling for missing IDs and statement corrections.

**Routing.** `lib/server/provider-route.ts` binds existing model IDs, exact adapter presets and endpoints to the server price revision. Estimates do not authorize dispatch. Only existing privately gated fal presets are eligible for the paid-worker path. Commercial authorization is false. Cloudflare remains separately operator-gated. No fallback, downgrade or new integration. Before adding a route require explicit commercial SaaS and redistribution rights, retention and deletion terms, exact version and settings, billing units and verified revision, worst-case cost, spending caps and signed-off operational controls. ImagineArt requires written developer licensing clarification on competitive use and redistribution. Pollinations and direct APIs remain unapproved. No consumer automation or unofficial endpoints.

**Local evidence.** `npm run test:security -- --generation` exercises two workspaces competing for one global slot, account caps, duplicate reserve and dispatch, pre-dispatch cancellation, an interrupted mock POST, historical cancellation, UTC carryover, independent cost correction, retry, disabled dispatch, paid quote parity, isolated billing and sandbox workers. Provider contract, pricing and mocked Cloudflare suites are separate. No real provider, payment or refund was tested. Real Supabase session expiry, refresh, account transitions and MFA still need staging verification.

## Milestone 4A · Account isolation and paid-plan parity · 15 December 2026

- `app/api/browser-scope/route.ts` and `lib/server/auth.ts` derive a non-secret partition from the verified Supabase user and personal workspace after assurance checks. No session cookie means guest. An unreadable or rejected session, unavailable identity endpoint or malformed response must never select an old browser partition. Keep the Supabase SSR cookie naming convention aligned with the endpoint. Server workspace authorization remains mandatory. The optional owner header rejects stale browser requests and never grants access.
- `components/browser-scope.tsx`, Shell, commerce and generation consumers remount on identity changes. Auth actions notify other tabs without sending session data. Private views recheck on focus, visibility and history restoration, plus every 30 seconds while visible. An external revocation may remain undetected until the next check. Background tabs can be suspended. Verification failure can discard unsaved edits. Account recovery and MFA remain reachable separately.
- `lib/local-store.ts`, `lib/design.ts`, `lib/raster.ts`, Brand Kit, cloud workspace, library, Studio, Canvas, image tools and campaign consumers use separate guest keys or scoped IndexedDB. Authenticated projects, favorites and brand settings use server records only. Authenticated brand images remain page previews. Campaign text transfers are owner-bound, in memory for at most a minute. Prompt templates are public static content. The sidebar preference is non-private.
- `lib/pricing.ts` and landing pricing now describe one paid model policy. The registry, supported preset validation and approved server price apply independently of paid tier. Daily and concurrent limits still come from entitlements. No provider capability, subscription, credit, promotion or checkout changes.

### Local data and recovery

No SQL or manual migration is needed. New storage starts empty. Keep legacy `filuma-canvas`, `filuma-projects-v1`, `filuma-brand-v1`, `filuma-saved` and `faypik-saved` untouched. No automatic assignment, import or deletion. For authorized recovery, preserve an offline profile backup first. On a private device the original owner can use an isolated offline copy of the prior build and profile to export only individually identified work. Require independent ownership evidence and explicit confirmation of the destination account and workspace before manually recreating a draft or importing a reviewed image. Do not copy whole databases, browser sessions or credentials into a new account. If ownership cannot be established leave the records quarantined. There is no bulk recovery UI.

Browser storage is unencrypted and readable by someone controlling the profile or same-origin code. Guests in the same browser profile share one guest area. Use separate OS/browser profiles on shared devices. Clearing browser storage can permanently remove local-only work. Clipboard and downloaded files are outside the app's control.

### Evidence and remaining gates

`tests/isolation.spec.ts` covers guest, legacy, two identities, workspace transitions, multi-tab login/logout, stale requests, failed verification, media cleanup and rejected scope. Existing workspace, identity and Studio fixtures now target the guest namespace. `tests/pricing.integration.ts` checks shared policy, balances, limits and pricing contracts. `tests/launch.integration.ts` compares the same approved mock FLUX quote under four subscription rows in disposable PostgreSQL and checks funding, anti-fraud and emergency controls. Browser identities and Cloudflare responses were mocked. Before launch validate real Supabase session expiry, refresh, MFA, multi-tab and recovery with independent test accounts. Workspace switching is simulated because the current resolver selects a personal workspace. No live inference or real payments.

Verification on the local production build passed 32 Playwright cases, lint, typecheck, pricing contracts and the embedded security and billing suite.

## Studio UX · Milestone 1 · 14 December 2026

Image and Video Studio share the existing draft composer, private Cloudflare panel and generation gates. Compact navigation defaults to Studio only and respects saved preferences. Search matches model, provider and capabilities in English or Arabic. Starters reuse the project’s artwork. History and reference blobs are session-only. The user-triggered pan is a local still preview.

Wan’s 5s 480p estimate retains the 81-frame preset. Other [Wan draft estimates](https://fal.ai/models/fal-ai/wan/v2.2-a14b/text-to-video/api) use the existing server simulator. Resolution persists in browser drafts. Advanced draft settings are not sent as custom provider parameters. The model browser limits comparison controls to rate-card choices, including quality and audio where supported. Planned settings cannot be submitted for inference.

The [benchmark directory](https://www.imagine.art/models) supplied 12 new disabled research entries. Its listings do not verify provider contracts or commercial rights. Keep paid model availability and generation quality consistent across plans. No Unlimited entitlement without financial approval. Existing plan prices, allocations, USD conversion, 40-credit promotion and P0 protections remain unchanged.

Passed lint, typecheck, one production build and 14 targeted Playwright tests (two discovery tests on the dev preview and twelve production regression cases). Desktop and mobile PNGs are stored locally in backups/studio-ux-review. No live generation or external deployment.

## Private Cloudflare Image Studio · 14 December 2026

**Disabled by default. No new live test is authorized.** The earlier private CLI test used the one-time quota exception and returned one 1024 × 1024 JPEG in 2.136 s with 172.8 reported neurons. Keep the local attempt lock. Neither that sample nor the published rate calculation establishes maximum consumption. The remaining account quota is unknown. No customer or promotional inference, signup, checkout, deployment or external migration was enabled.

### Operator controls

- The Image Studio reuses the FAST FLUX.1 Schnell selection and editable prompt. The operator action sends 1–1,800 characters and a server-issued permit ID only. The server fixes four steps and one text-only request. Other ratios, seeds, batches and references are excluded. The prior output was square. [Cloudflare’s schema](https://developers.cloudflare.com/workers-ai/models/flux-1-schnell/) does not promise adjustable dimensions. The existing local demo, drafts and normal credit estimates remain separate.
- The new flag FAYPIK_WORKERS_AI_OPERATOR defaults off. Eligibility requires closed signup, disabled billing, general generation mode off, independent live approval, explicit operator allowlist, verified personal workspace owner, admin with AAL2, an open inference gate and both emergency stops cleared. The operator path uses no user funds. The 40-credit grant and locked promotion policy remain unchanged. Keep all switches closed until a separate review.
- Local migration 20261222000000 and runtime-role.sql define two private RLS tables. No permit is seeded. The runtime cannot create or modify approvals. Separate trusted review must verify Workers Free, the exact account hash, operator, workspace, preset flux-schnell-4-v1, conservative whole-neuron upper bound (minimum reservation 500), remaining lower bound and maximum concurrent outside usage. Record a non-secret evidence reference. All consumers must be coordinated. If outside usage cannot be bounded, do not issue a permit. Never infer availability from empty analytics or missing values.
- One permit per dispatch, fresh for at most five minutes, never across a UTC day boundary. No starts in the last two minutes of a UTC day. Each subsequent observation must postdate the last completed request. Database locking serializes reservations across processes. The internal UTC-day cap is 8,000 neurons, retaining the full reservation or higher reported usage. The shared-account check also limits prior usage plus external reserve plus this ceiling to 8,000. One in flight, five submissions per operator per minute and existing workspace limits apply.
- No automatic retries or fallback. A crash, quota error, timeout, storage failure, missing telemetry or overrun blocks further dispatch pending independent reconciliation. Preserve the receipt and reconcile against provider evidence before marking reconciled. Do not refund unknown usage or delete rows. Successful JPEGs use the existing private workspace bucket, storage checks and authenticated short-lived download links. Refresh Private Files if the response is interrupted.
- [Workers Free limits](https://developers.cloudflare.com/workers-ai/platform/pricing/) and [provider errors](https://developers.cloudflare.com/workers-ai/platform/errors/) remain authoritative. The [upstream model card](https://huggingface.co/black-forest-labs/FLUX.1-schnell) allows commercial use under Apache 2.0. [Cloudflare service terms](https://www.cloudflare.com/service-specific-terms-developer-platform/) also apply third-party restrictions and assign responsibility for outputs. Before customer activation verify the actual account agreement, SaaS distribution rights, acceptable use, consent and [data handling](https://developers.cloudflare.com/workers-ai/platform/data-usage/). Customer use remains unapproved.

### Evidence

Mocked provider and private storage only. Embedded PostgreSQL tests covered runtime privilege denial, ownership, launch gates, stale and unknown usage, forged settings, one dispatch under concurrent submission, replay, exhausted quota, shared headroom, daily ceiling, private asset ownership and existing security and billing protections. No real operator session, cloud storage or provider request was used during this milestone.

The adapter contract, lint, typecheck, production build and five targeted Playwright cases passed. The browser mock verified the saved download byte for byte after switching to the existing private file link pattern. Secrets remain local. Use the existing masked scripts/setup-cloudflare.ps1 for future authorized setup only.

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

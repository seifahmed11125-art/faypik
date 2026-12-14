# Filuma — HANDOVER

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

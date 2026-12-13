# filuma — Creative workspace

**v0.10 (10 December 2026):** Start with [STATUS_AR.md](STATUS_AR.md) for the current state, the competitive gap and the roadmap. Naming options are in [NAMING.md](NAMING.md), and the USD-first pricing and high-quality model limits are in [PRICING_PLAN.md](PRICING_PLAN.md). This pass adds result previews in generation history, complete error messaging, and a correct content policy for signed output links. `lint`, `typecheck`, `build` and the browser suite pass; review captures are in `docs/review-2026-12-10/`.

**v0.9:** See the [audit](AUDIT.md), [deployment guide](DEPLOYMENT.md), [provider comparison](AI_PROVIDERS.md), [cost model](COST_MODEL.md) and [test report](TEST_REPORT.md).

**v0.7:** The [Generation beta guide](GENERATION.md) covers sandbox setup, cloud projects, server quotes, credit accounting and the worker.


The Next.js App Router app lives in `app/`, `components/` and `lib/`. The supplied `index.html` is still the original visual reference. The app uses the approved brand and artwork from the original archive, with separate EN and AR routes and directional layouts.

Run with Node 22 or newer.

```sh
npm ci
npm run dev
```

Visit `http://localhost:3000`. Explore the asset library and saved assets, create a project, browse the model catalogue, then review and save an image/video draft. Guest favorites and drafts stay on this browser. In configured, authenticated environments, favorites and cloud project drafts save to PostgreSQL. The Generate tab in each studio uses the sandbox or approved backend. Drafts record an optional filename only. Reference-based generation in AI Tools uploads separately to workspace-private storage. Model metadata stays in `model-catalog.json`. Paid offers come from the environment-scoped billing catalogue and stay hidden until configured. See [Pricing validation](PRICING.md) for the benchmark and allowance calculation.

```sh
npm run lint
npm run typecheck
npm run build
npx playwright install chromium
npm test
```

For an already installed Chromium, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to its executable path when running the tests. Tests start the production build on port 3100 unless `FAYPIK_TEST_URL` points to an existing server.

### Local database review

The migration in `supabase/migrations/` prepares confirmed-email workspace provisioning, membership-based project access, tenant-scoped asset metadata and a private image bucket. It is separate from the browser preview. To review it, run `supabase start` and `supabase db reset` in a disposable local Supabase CLI environment. The reset recreates the local database. Add the local connection values through `.env.local` when wiring the auth adapter. Verify email, provision a personal workspace with `ensure_personal_workspace()`, and use two users to verify cross-workspace reads and writes are denied. Implement signed uploads with ownership, size and file-type validation before granting access to objects. See the deployment guide for current account, billing, private file and authorization setup. [Supabase local development](https://supabase.com/docs/guides/local-development) · [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)

The default preview runs with generation disabled. Follow the Generation beta guide to exercise the no-charge local sandbox.

---

## Original Phase 0 handoff
This is a runnable, dependency-free, English-language interactive UI prototype plus commercial blueprint for Codex. No backend, authentication, AI calls, licensed stock API, live checkout or MCP server are connected. Prices are illustrative, artwork is original illustrative SVG, brand direction approved creatively; trademark and domain clearance outstanding.

Open index.html directly or run `python -m http.server 8000` inside this directory and visit `http://localhost:8000`. It can be previewed as a static site, but do not market it as a live commercial service. Favorites persist locally when browser storage is available; search/filter, navigation, model selection/request review, currency switch and responsive menu work without a backend.

## Start in Codex
Extract this directory, open it in Codex and use the prompt:

> Read AGENTS.md and MASTER_BLUEPRINT.md. Use index.html as the original visual reference. Implement Phase 1 only in a new Next.js App Router TypeScript app in this repository. Preserve the design system and improve accessibility and responsive details. Set up routes, fixtures, i18n architecture, test harness and local Supabase migration plan. Verify current official docs. No real payments, provider charges, remote resources or production deployment. Run and report tests and build. Stop at the review gate.

Next phases are described in the blueprint. Do not paste API keys into the repository or conversation. Use a private Git repository, separate staging and production, Vercel project environment variables, and approved merchant/provider accounts.

## V0.2
Open index.html locally. Visuals are embedded, no network needed. See VISUAL_UPGRADE.md and model-catalog.json for updated requirements.


## V0.3
Obsidian / ultraviolet visual refresh; see VISUAL_UPGRADE_V03.md. Historical visual iteration; the current approved brand is filuma. Open index.html locally. No live services.


V0.4: luminous design pass and featured model shortcuts. See VISUAL_UPGRADE_V04.md.

## v0.5 — filuma
Approved creative rebrand, self-contained HTML preview, extracted logo assets, brand guide and updated Codex handoff. See BRAND_SYSTEM.md. No legal clearance, live backend or paid integrations.

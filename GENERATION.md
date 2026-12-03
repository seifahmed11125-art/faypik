# Generation and reference workflows

In v0.9, **Image Studio** and **Video Studio** use the existing queue from their **Generate** views. Start a project there or in Projects. The original `/generate` link remains available for history and existing bookmarks. A reviewed draft can populate model input without putting the description in the address bar.

AI Tools opens BiRefNet background removal, AuraSR upscaling and FLUX image-to-image. Pick a single PNG of up to 1024 pixels per side and 2 MB and approve the stated input use. The app stores the file privately. A live worker sends it as bounded image data to the selected provider after queue confirmation. In sandbox the worker fetches the owned image for validation and returns a clearly labeled fixed output sample. Fill and extension are listed as planned.

Text-to-image supports one image at 768 × 768, 1024 × 576 or 576 × 1024. Text-to-video supports one 480p MP4 at 81 frames and 16 fps. See [AI providers](AI_PROVIDERS.md) for routes and rights and [cost model](COST_MODEL.md) for modeled exposure.

## Run the local sandbox

1. Install with `npm ci` and start a fresh local Supabase stack with `npx supabase start`. On a new stack the CLI applies the included migrations. Use `npx supabase migration up --local` to apply pending migrations to an existing local stack.
2. Copy `.env.example` to `.env.local`. Set `FAYPIK_GENERATION_MODE=sandbox` and populate the local Supabase values from `npx supabase status`. Keep the app origin on the same host and port used by the browser. Keep the service-role key and database URL server-side.
3. Run `npm run dev` and `npm run worker` in separate terminals. Open `http://localhost:3000/en/generate` and create an account. Open the confirmation email in the local mail catcher listed by `supabase status`.
4. Make a cloud project, fill a text prompt and review the offer before queuing. Each verified test workspace starts with 100 test credits. Local text image/video samples use 4/20 credits and reference-based samples use 2/5/8 credits respectively. Sandbox mode requires a development server. Successful sandbox jobs return fixed artwork fixtures. The sandbox makes zero calls to fal.

[Supabase local development](https://supabase.com/docs/guides/local-development) · [Supabase server auth](https://supabase.com/docs/guides/auth/server-side/creating-a-client)

## How jobs are accounted for

- Offers expire after five minutes and contain the model, parameters, price version and cost cap. Submission locks the workspace's balance and records the reservation with the queue job in the same transaction.
- The quote ID and per-workspace idempotency key prevent duplicate reservations. Available and reserved balances are separate. A claim has a lease and the worker uses a single terminal settlement per job.
- A request can be canceled while reserved. A definitive submission rejection releases the reservation. An interrupted submission or unconfirmed result enters review with credits held. Operators must verify acceptance, outcome and billing in the provider log before any manual resolution. Do not re-submit an ambiguous request.
- Results use a deterministic workspace/job object key in a private bucket. The API rechecks workspace ownership before granting a 90-second download URL. Unsigned provider result URLs are not shown to users.

## Private live smoke test

Live mode is off by default. Before activating it, confirm fal account access, geographic eligibility, each model's commercial terms and rights for Faypik's intended distribution. The listed endpoints and input shapes were reviewed against official documentation. Account entitlements, commercial permissions and invoiced costs require verification with the owner's chosen staging account. Fal's standard terms restrict reselling and using the service for third parties. Confirm a suitable agreement with fal before offering generation to external customers.

Use a separate staging Supabase project and provider key with a provider-side spending cap. Pin actual maximum costs per request and a daily upper budget in integer USD microdollars, configure the per-job credit amounts, and set the pricing verification timestamp after checking the official pricing API and applicable billing unit. Quotes fail after seven days without a refreshed verification. Provision and confirm the tester in the staging account dashboard. Set `FAYPIK_LIVE_USER_IDS` to the approved test user's Supabase ID. Create their workspace by signing in to the beta and have the operator grant a bounded amount of live credits in the database with a matching grant ledger transaction. The live flag and provider key are required on the worker and app process. Run a single image and a single clip with benign prompts, then compare the provider invoice and inspect stored outputs before changing offer allowances.

This release polls the provider queue and supports cancellation before dispatch. Webhooks, automated provider invoice reconciliation, moderation review operations, uploads for image-to-image, and payment are outside this staging milestone. For production, verify storage retention, test access revocation with real Supabase, add operator controls for review cases, and provision restricted server database roles.

[fal pricing API](https://fal.ai/docs/documentation/model-apis/pricing) · [fal terms](https://fal.ai/legal/terms-of-service) · [fal CDN and retention](https://fal.ai/docs/documentation/model-apis/fal-cdn)

## Repeat verification

Run `npm run lint`, `npm run typecheck`, `npm run build` and `npm test`. The database integration test expects an empty local PostgreSQL database named `faypik_phase2_test` or starting with that prefix. Set `FAYPIK_DATABASE_URL` to that disposable database and run `npm run test:generation`. It applies both migrations using minimal Supabase schema fixtures, verifies tenant access and accounting races, and runs two sandbox workers against a test storage endpoint. Run the full local Supabase smoke test above separately to verify real email delivery and signed object access.

### End-to-end Supabase smoke test

With the local sandbox app and worker running, point the Playwright test at the local app URL and the local Mailpit HTTP URL shown by `npx supabase status`.

```sh
FAYPIK_TEST_SUPABASE=true \
FAYPIK_TEST_URL=http://127.0.0.1:3000 \
FAYPIK_TEST_MAIL_ORIGIN=http://127.0.0.1:54324 \
npm test -- tests/supabase.smoke.spec.ts
```

Use loopback URLs and the sandbox database. The test creates two synthetic users with addresses under `example.test`. It confirms each through a captured email, signs the users in, queues both sample jobs, checks the final credit balance and verifies owner-only access to stored media. [Mailpit API](https://mailpit.axllent.org/docs/api-v1/)

### Initial live-test reference prices

The publicly listed rates checked on December 3, 2026 put the planned FLUX.1 Schnell image and approximately five-second Wan 2.2 480p clip at roughly $0.21 together before any account-specific billing or rounding. The approved limit is $0.30 total for one image and one clip. Reconfirm the rate and billing unit through the authenticated fal pricing API before dispatch. Use a funded test key bound as the server-side `FAL_KEY` secret. Stop after the two requests and reconcile their request IDs against usage. The budget covers model usage. An account top-up requires separate approval.

[FLUX published rate](https://fal.ai/learn/tools/flux-image-generation-api) · [Wan endpoint pricing](https://fal.ai/models/fal-ai/wan/v2.2-a14b/text-to-video) · [fal pricing and usage API](https://fal.ai/docs/documentation/model-apis/pricing)

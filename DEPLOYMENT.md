# Faypik v0.9 commercial deployment

Use separate staging and production credentials and projects. The owner-only Site is a browser review surface. The application, generation worker and billing reconciler run as Node services. No provider accounts, paid plans, production infrastructure or deployments are created by this repository.

## Accounts and monthly budget

| Service | Purpose | Starting estimate |
| --- | --- | --- |
| GitHub private repository | Source, branch protection and CI | $0 on a suitable GitHub Free account, with plan-specific Actions limits |
| Supabase Pro | Auth, PostgreSQL, private object storage and scheduled database backups | $25/month for the first project |
| Render web service and two background workers | Next.js plus durable generation and billing processing | $21/month at three $7 small instances. Allow about $39/month if the web service needs a $25 size |
| SMTP provider | Supabase login, signup and recovery emails | Budget $0–$20/month depending on sending volume and provider |
| Sentry and independently owned object storage | Redacted error ingestion and encrypted recovery snapshots | Budget $0–$15/month at low volume, excluding material egress and retained backup growth |
| Domain and transactional DNS | Branded HTTPS and authenticated mail | Budget $10–$30/year depending on registrar and extension |

**Planning total:** approximately **$46–$100/month** at initial low traffic, plus domain, AI, gateway fees, tax, and overages. Staging, a larger database, point-in-time recovery and more workers add costs. Confirm exact billing in your region. Load-test 512 MB instances before production. Render can scale the web and workers independently. Keep PostgreSQL and Node services in nearby regions and use the project's TLS-capable session pooler when needed. [Render pricing](https://render.com/pricing) · [Supabase pricing](https://supabase.com/pricing) · [Sentry pricing](https://sentry.io/pricing/) · [S3 pricing](https://aws.amazon.com/s3/pricing/)

**AI:** estimate from billable image/video units, not subscription revenue. Example before tax or overage: at the previously observed ~$0.003 per megapixel and $0.04 per 480p video second, 3,000 one-megapixel images and 500 five-second clips cost about $109/month in inference. Recheck both rates and provider billing units for your approved account before setting credit allowances. [FLUX pricing reference](https://fal.ai/learn/tools/flux-image-generation-api) · [Wan pricing](https://fal.ai/models/fal-ai/wan/v2.2-a14b/text-to-video) · [Generation guide](GENERATION.md)

**Payments:** use an Egyptian Paymob merchant for EGP checkout and a Paymob-approved card integration for international acceptance. Enable USD only if your merchant has settlement and integration approval for it. Paymob subscription availability, recurring/MOTO integration, eligible card brands and foreign-issued cards, settlement currency, tax handling and fees must be confirmed with Paymob for your merchant. Each configured offer chooses its own exact integration. Use cards for recurring payments. If your merchant approves a wallet integration, use it for non-recurring packs. Verify what any cross-border card payments cost before claiming a margin. [Paymob Intention API](https://developers.paymob.com/paymob-docs/developers/intention-apis/create-intention) · [Paymob subscription setup](https://developers.paymob.com/paymob-docs/developers/subscription/create-subscription-plan)

**Provider rights:** get the right contract for customer-facing use of generation models and licensed assets. Fal's standard terms restrict providing the service for third-party benefit. The concept library in this build uses approved Faypik artwork and has no third-party stock inventory. [fal terms](https://fal.ai/legal/terms-of-service)

## 1. Push the private source repository

The code includes GitHub Actions and a Render Blueprint. With a working GitHub connection and in the project directory, create a private repository in the selected owner account or attach an existing empty verified private remote.

```sh
git status
gh auth status
gh repo create YOUR_OWNER/faypik --private --source=. --remote=origin --push
```

When using an existing private repository, set its exact HTTPS URL as origin and push the intended branch. Confirm branch protection on main and require the CI workflow. The packaged Git bundle preserves the prepared commit. The sandbox's GitHub token was invalid, so there is no verified remote or remote GitHub action run yet.

## 2. Configure staging

1. Start a fresh local Supabase stack with `npx supabase start`. For the managed staging change, follow the reviewed procedure below after approval. Keep automatic Data API grants off, expose `public` for the provisioning RPC, and keep `private` outside the Data API.
2. Set the exact site origin and allowlist `<origin>/auth/confirm` in Supabase Auth. Enable email confirmation. Copy `supabase/templates/confirm.html` and `recovery.html` into the matching managed templates. Configure authenticated SMTP and verify SPF, DKIM and DMARC for the sending domain.
3. Once all five migrations are recorded, apply `supabase/ops/runtime-role.sql` as the staging database administrator. It provisions the NOLOGIN group and grants SELECT on the three-column identity view. Provision a separate unprivileged LOGIN that inherits only `faypik_runtime`. Set its password through a trusted operator session, for example using psql's interactive `\password faypik_app_staging`. Store its TLS connection string server-side as `FAYPIK_DATABASE_URL` and set `FAYPIK_DATABASE_TLS=require`. Verify effective role flags, ownership, identity-view read access, and denial of direct `auth.users` access before using the application.
4. Keep the asset buckets private. The worker and file API need a server-side Supabase service key. Review bucket limits, object access and retention. Private downloads receive short-lived bearer URLs, so previous links remain usable until expiration.
5. Sign up a staff member and confirm their email. Use SQL as operator to insert their confirmed Auth UUID into `private.staff(user_id, role)` with role `admin`. In **Account**, enroll TOTP and verify it. Reopen Account to verify subsequent sessions before using `/en/admin` or `/ar/admin`. A database migration identity is not the staff UI identity.
6. Configure no-charge sandbox jobs on a development process if testing local rendering. To test Paymob, use HTTPS staging, **Paymob-issued test keys and test integrations**, and an isolated staging database. Staging checkout calls the real merchant test API. A signed callback and an authenticated transaction read must agree before access is granted. Follow the checkpoint list below.

### Render web staging

Use [`render.staging.yaml`](render.staging.yaml) for the initial login and project-isolation tests. When the owner approves provisioning and public ingress, create a separate Render Blueprint connected only to `seifahmed11125-art/faypik`. Select `main` and enter `render.staging.yaml` in **Blueprint Path**. The plan must show one Free web service named `faypik-staging`. Review the workspace usage limits before syncing. The Render URL is internet-accessible, so use test accounts and test data. [Render Blueprint setup](https://render.com/docs/infrastructure-as-code) · [Free service limits](https://render.com/docs/free)

Enter the staging publishable key and the restricted `FAYPIK_DATABASE_URL` in Render. The URL must use the staging Session Pooler on port 5432 and the username `faypik_app_staging.fqtnogjbfuvktelmtfwj`. Percent-encode the password component. The Blueprint derives the HTTPS origin from the service's Render URL. In the staging Supabase Auth settings, set that origin as the Site URL, add its exact `/auth/confirm` URL to the allowlist, and keep public self-signups closed for the initial tests.

After deployment, require `/api/health` to return `{"status":"ok"}`, then verify confirmed-account login and cross-account project isolation with two approved test users. File-signing tests need the server-side staging Storage credential in a later step. Deploy the production Blueprint only under its separate release procedure.

### Apply staging migrations after approval

Use the pinned Supabase CLI 3.5.0 with the exact target `fqtnogjbfuvktelmtfwj`. Get the project-specific PostgreSQL host and username in the Supabase Connect panel. Use verified TLS on port 5432 via the direct connection or the exact session-pooler endpoint. Store the short-lived operator connection string as a secure runtime secret called `FAYPIK_STAGING_MIGRATION_DB_URL` in an approved executor with PostgreSQL network access. Keep the connection string out of terminal output, CI logs, configuration files and chat. The CLI accepts a PostgreSQL URL directly. The migration connection and application runtime connection have separate credentials.

Run the preview in an approved operator session, verify the target and all five versions, then repeat without `--dry-run` after the operator approves the change.

```sh
npx --no-install supabase db push --remote="$FAYPIK_STAGING_MIGRATION_DB_URL" --skip-vault --dry-run
```

The current Codex Cloud task reaches the existing read-only Supabase MCP server. Direct PostgreSQL name resolution failed for `db.fqtnogjbfuvktelmtfwj.supabase.co` in this task. Verify an approved PostgreSQL route from the chosen executor before binding migration credentials there. The read-only HTTP binding is `FAYPIK_STAGING_SUPABASE_ACCESS_TOKEN` with the current environment variable target `Enviromnet`. Keep that connection available for baseline and post-change inspection.

### Temporary MCP fallback for the five migrations

MCP `apply_migration` takes a name and SQL and assigns its own server version. **Stop before the first write unless a staging operator has verified an approved PostgreSQL connection and can reconcile the recorded versions in the same change window.** Approve the migration writes and the history reconciliation explicitly. Keep the original files and release tags. If a verified PostgreSQL route is already available, the CLI workflow above preserves the repository versions directly.

1. Start from the reviewed `v0.9.1` checkout. Resolve the project with `get_project_url` on the read-only MCP connection, then use `list_migrations` and `list_tables` to confirm the expected baseline of no app tables and no migration entries. Check for existing bucket IDs that would collide. Stop if staging differs. Record the commit, project reference, operator, baseline and the filename and SHA-256 of each approved SQL file in the deployment log.
2. When ready to execute, create a separate scoped Supabase PAT with the shortest available lifetime, limited to `faypik-staging` and **Migrations → Read and write**. Bind it as the HTTP Secret and environment variable `FAYPIK_STAGING_SUPABASE_MIGRATION_TOKEN`, restricted to `mcp.supabase.com`. Use a separate MCP connection at `https://mcp.supabase.com/mcp?project_ref=fqtnogjbfuvktelmtfwj&read_only=false&features=database`. Keep destructive SQL confirmations enabled and keep using the original read-only connection for all inspections.
3. Call `apply_migration` once per file, with the full filename stem as `name` and the unchanged SQL as `query`, in this order:

   1. `20261202000000_workspace_foundation.sql`
   2. `20261202010000_generation_beta.sql`
   3. `20261203000000_commercial.sql`
   4. `20261203010000_creative_workspace.sql`
   5. `20261203020000_runtime_user_identities.sql`

   After each call, verify exactly one new history entry through read-only MCP. Record the server version and name alongside the repository version and checksum, and advance only when the expected schema changes and the history entry agree. On timeout, partial execution or any discrepancy, stop and inspect the schema and the ledger before deciding whether any retry is safe.

4. With the five mappings preserved, revoke the temporary PAT in Supabase, remove its Codex Cloud HTTP binding and remove the write connection. Do this on failure as well as on completion. Verify the read-only connection still works.
5. Before a CLI push or application rollout, have the approved operator compare the stored statements and schema to the checked-out files. Keep a copy of the old history and the mapping in the deployment log. Use `supabase migration repair --remote="$FAYPIK_STAGING_MIGRATION_DB_URL" --status applied <local-version>` and the same command with `--status reverted <MCP-version>` for each verified mismatch. These commands adjust history only. Stop if any mapping cannot be proved or repaired. Verify that the ledger contains the five canonical versions and the CLI push preview is empty.
6. Apply `supabase/ops/runtime-role.sql` separately as the approved database administrator. Set up the restricted application LOGIN and check that it can read the view and cannot read `auth.users`. Verify 22 RLS-enabled tables, the three-column view and its owner, both private buckets, the RPC and membership boundaries, staff AAL2 access and cross-account denial with approved test identities. Keep live generation, payments and backup scheduling disabled.

[Supabase migration workflow](https://supabase.com/docs/guides/deployment/database-migrations) · [Scoped token permissions for MCP](https://supabase.com/docs/guides/platform/personal-access-tokens#mcp-tools) · [Supabase PostgreSQL connection options](https://supabase.com/docs/guides/database/connecting-to-postgres)

## 3. Configure plans, prices and limits

The migration seeds Free, Pro, and Premium policy rows. Free generation starts at zero credits. Update `private.commercial_plans` through the migration/operator connection for the agreed Free monthly grant, concurrent and daily job counts, and storage. Usage limits apply to live generation. Credits purchased or granted with a paid period roll over under this implementation, subject to approved terms. A canceled plan remains entitled through its verified paid-through date.

Register separately priced offers in `private.billing_offers`. Each offer includes `environment`, `kind`, `name`, integer `amount_minor`, `currency`, `credits` and exact `payment_method_id`. For a subscription additionally set `plan_id` (pro or premium), `period_days`, `provider_plan_id` and `renewal_method_id`. Begin disabled and enable only after verifying a matching price, period, currency, checkout integration and renewal integration on Paymob. Start with a 30-day recurring period only after the legal pages and Checkout display match that period. To change pricing, create a new offer and deactivate the old version. Existing orders preserve their original cost, credit and renewal terms. Use independent region prices based on measured margin.

No browser approves its own transactions. Settlement uses the server order ID or a verified provider reference, exact amount/currency, environment and integration ID. The backend binds renewal payments to the original provider subscription after authenticated lookup. The reconciler checks recent orders and recurring payments without issuing charges. Canceling uses the provider cancellation endpoint and only reports confirmation after the provider returns the canceled state. Refund requests can be handled in Paymob's merchant dashboard. A verified refund or void places the workspace on hold for a human to reconcile the benefits. Include chargeback and partial refund handling in the staging acceptance and support playbook. [Transaction callbacks](https://developers.paymob.com/paymob-docs/developers/webhook-callbacks-and-hmac/transaction-callbacks) · [Transaction inquiry](https://developers.paymob.com/paymob-docs/developers/transaction-inquiry-apis/by-transaction-id) · [Cancel subscription](https://developers.paymob.com/paymob-docs/developers/subscription/subscription-actions/cancel-subscription)

## 4. Set deployment variables

Use `.env.example` as the inventory. Enter secrets in the hosting dashboard. Preserve identical app/worker interpretation of flags across rolling deployments.

| Variables | Use |
| --- | --- |
| `FAYPIK_APP_ORIGIN`, `FAYPIK_DEPLOYMENT_ENV` | Exact HTTPS origin for browser writes, Paymob, auth redirects, canonical links and telemetry environment |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase endpoint and user-scoped publishable key |
| `SUPABASE_SERVICE_ROLE_KEY`, `FAYPIK_DATABASE_URL`, `FAYPIK_DATABASE_TLS=require` | Server-only private storage signing and scoped SQL connection |
| `FAYPIK_SIGNUPS_CLOSED`, `FAYPIK_PUBLIC_INDEXING` | Keep recruitment and search indexing off until release approval |
| `FAYPIK_BILLING_ENABLED`, `PAYMOB_ENVIRONMENT`, `FAYPIK_BILLING_LIVE_APPROVED`, `FAYPIK_CHECKOUT_PAUSED` | Test/live separation and independent checkout pause. To pause new sales while allowing cancellations and settlement, keep the provider transport enabled and pause checkout |
| `PAYMOB_SECRET_KEY`, `PAYMOB_PUBLIC_KEY`, `PAYMOB_API_KEY`, `PAYMOB_HMAC_SECRET` | Secret Key for Intentions, public key for hosted checkout, API Key for authenticated reconciliation and cancellation, signing secret for the transaction callback |
| `FAYPIK_COMMERCIAL_APPROVED`, `FAYPIK_GENERATION_MODE`, `FAYPIK_LIVE_APPROVED`, `FAYPIK_GENERATION_ACCESS`, `FAYPIK_LIVE_USER_IDS` | Keep paid service flags off initially. Launch internal generation with an approved user allowlist before making it available to all members |
| `FAL_KEY`, `FAYPIK_PRICE_VERIFIED_AT`, `FAYPIK_FLUX_MAX_MICROUSD`, `FAYPIK_WAN_MAX_MICROUSD`, `FAYPIK_FLUX_CREDITS`, `FAYPIK_WAN_CREDITS`, `FAYPIK_LIVE_DAILY_MAX_MICROUSD` | Server-side provider key, verified cost revision, upper price limits and global budget. Values are integer microdollars, so $1 is 1,000,000. Add a provider-side cap |
| `FAYPIK_SENTRY_DSN` | Optional server event sink, sent only with redacted error categories and event IDs |

## 5. Deploy, verify and operate

1. Review this Blueprint before syncing it. Provisioning the web service incurs charges. Use guarded manual deployment from a reviewed main commit. Set the health check to `/api/health`. Workers are provided as instructions in `render.yaml` so importing the initial Blueprint does not provision them. When approved, create the generation and billing workers with `npm ci --include=dev` then `npm run worker` and `npm run worker:billing`, respectively. They connect to the same stage database as the web service. [Render Blueprint reference](https://render.com/docs/blueprint-spec)
2. Configure Paymob transaction callbacks for both initial and recurring card integrations at `https://YOUR_ORIGIN/api/billing/paymob`. Use the correct environment. Supply the raw provider callback HMAC secret; redirect results are for customer navigation only. Exercise the [Paymob callback testing tool](https://developers.paymob.com/paymob-docs/developers/webhook-callbacks-and-hmac/webhook-testing-tool) and actual merchant sandbox. Confirm that your account accepts `subscription_plan_id` with Intention creation. If Paymob provisions a different contract, adapt and reverify the adapter before launch.
3. Run CI plus the real Supabase smoke test from `GENERATION.md`. On Paymob test accounts verify EGP and any approved international integration, signed callback tampering and replay, order and amount mismatches, webhook-loss polling, successful/failed auto-renewal, cancellation, duplicate order suppression, refund and chargeback workflows, access expiry and top-up balances. Do not approve commercial launch by replaying fixtures alone.
4. Validate provider request IDs, actual billed units and incurred costs for one approved image and one approved video. The worker captures billable units when fal returns them. Reconcile each provider request against reported usage; enter verified monetary costs under **Verify invoiced generation cost** in Administration after matching the provider request ID. Provider estimates in the dashboard are reserved ceilings, not invoiced values.
5. Configure error alerts, uptime, database CPU and worker liveness, and reconciliation queue age alerts with your monitoring provider. Test redacted events, cross-tenant files, two-factor admin access, credentials rotation, checkout pause, provider budget limits and database outages. Clear billing holds only after auditing the disputed transaction.
6. Enable managed daily PostgreSQL backups. The inactive backup workflow template adds an encrypted logical dump and copies both private buckets when separately installed and enabled. Use a separate private S3 recovery bucket with lifecycle retention and encrypt to an `age` public key whose private key stays with the operator. Scope source and destination credentials separately. Keep its enable variable off until storage and Actions cost are approved. Restore to a disposable isolated environment and validate files against the database before launch and after major migrations. Database-only snapshots omit stored object bytes. Recovery snapshots are taken sequentially; use a maintenance pause or object versioning if you need exact point-in-time coordination. [Supabase backups](https://supabase.com/docs/guides/platform/backups)
7. Finalize terms, privacy and refunds, publish merchant and support identity, version consent, and review tax/VAT, age restrictions and output licensing. Complete a restrictive penetration test and production-sized load/performance review. Get explicit approval for paid infrastructure, public access, production credentials and live charges. Open the smallest approved rollout first.

### Backup settings

The manual backup template is stored at `.github/workflow-templates/backups.yml`, outside GitHub Actions’ workflow directory. Install it and set `FAYPIK_BACKUPS_ENABLED=true` only after explicit approval of backup costs and credentials. In the protected `production-backup` GitHub environment, add `BACKUP_DATABASE_URL`, `SUPABASE_S3_ENDPOINT`, `SUPABASE_S3_ACCESS_KEY`, `SUPABASE_S3_SECRET_KEY`, `BACKUP_AWS_ACCESS_KEY_ID` and `BACKUP_AWS_SECRET_ACCESS_KEY` as secrets. Add `SUPABASE_S3_REGION`, `BACKUP_BUCKET`, `BACKUP_REGION` and `BACKUP_AGE_RECIPIENT` as variables. Use a usable scoped database connection to a staging restore first and a PostgreSQL client at least as new as the server. The included runner uses PostgreSQL 17. Enable monitoring and independently test access to the encrypted snapshots.

### Rollback and smoke checks

- Pause new checkouts and disable outbound inference dispatch while keeping verified settlement and subscription cancellation working when possible. Switch to the last approved Render deploy compatible with the database schema.
- Keep additive migrations available and restore only under a documented incident with recovery approval, because restoring the database alone can replay or miss payments. Reconcile all payments and outstanding provider jobs before restarting writes.
- No approval is needed to inspect the private browser review link. Deploying the commercial app, opening checkout and testing actual provider spend are separate explicit release steps.


## v0.9 release gates

- Apply the creative workspace migration and the following identity-view migration before reapplying `supabase/ops/runtime-role.sql`. Verify a real scoped runtime connection after updating grants and policies. Keep GitHub, Render, Supabase and vendor production credentials isolated from local and staging.
- Use the existing task-completion and provider reconciliation processes. Configure `FAYPIK_LIVE_DAILY_MAX_MICROUSD`, optional `FAYPIK_LIVE_MONTHLY_MAX_MICROUSD` and an independent fal-side control. Provision the vendor permission record before recording a price revision. In Administration enter the USD microdollar ceiling, customer credits and confirmed enablement. Seven-day expiry remains fail-closed. A disabled revision overrides old approval settings. Existing FLUX/Wan environment approvals remain a migration bridge. BiRefNet, AuraSR and FLUX edit require a database revision. `FAYPIK_PROVIDER_DISPATCH_PAUSED=true` stops new outbound dispatch and still allows tracking already-submitted jobs when live mode stays enabled. Roll flags to both web and workers, let in-flight requests reconcile, and verify with staging before relying on the pause.
- Site preview is review-only and uses no production backend. Use the local sandbox for media fixtures. For a controlled launch, confirm current [provider terms and pricing](AI_PROVIDERS.md), verify output safety, accepted limits, actual provider IDs/charges, and data transfer and retention terms. Record the expected allowlist and disable automatic provider refills.
- Pending account-level deletion requests are visible to an MFA-authenticated admin. Maintain a separate authorized ticket and verify associated Paymob orders and renewals; revoke access and reconcile in-flight jobs before any destructive work. Apply a signed retention policy, preserve required payment/tax records, purge private objects and applicable personal data, and verify backup expiry. Record fulfillment only after checking the result. Do not delete a Supabase identity directly while its workspace still owns objects or requires retained bookkeeping. The product captures requests and authenticated JSON exports. Automated erasure and a combined media archive still need implementation.
- Configure a retention schedule for generated media and backup snapshots. A user's explicit upload deletion denies new downloads before removing the object and permits recovery by retry. A reference in a reserved/submitting request is protected. For v0.8 saved output, reconcile the migration's conservative byte estimates against storage inventory. Check upload tombstones, rejected uploads and external provider retention.
- Configure Sentry and test real alerts for provider-budget, stale-price and job review events. Establish pricing review before the weekly deadline. Configure external uptime and worker heartbeat alerts. Test restoration from a database dump and private object copies. Managed database backups exclude file bodies.

### Accounts and credentials still needed

| Account | Needed before launch |
| --- | --- |
| GitHub | Owner-controlled private repository, scoped access and CI. Select a plan offering protected branches and private deployment environments if those controls are required. |
| Render and DNS | Approved hosting and worker budget, exact production HTTPS origin, domain ownership and DNS. |
| Supabase | Separate staging and production projects, publishable key and URL, server-side service key, TLS scoped SQL URL, auth redirects and templates. |
| SMTP | Verified sending domain, SMTP host/port/login/key, SPF/DKIM/DMARC and tested recovery/delivery. |
| Paymob Egypt | Approved merchant and settlement account, isolated test/live public/secret/API/HMAC credentials, integration IDs and recurring plan IDs. Verify domestic/cross-border terms, cancellations, refunds and disputes. |
| fal | Confirmed legal end-user usage for each model, server-side `FAL_KEY`, account limits, verified charges and authorized funding. |
| Monitoring and recovery | Sentry DSN if selected, alert recipients, backup destination/source credentials, and independent recovery encryption key. |

See [estimated costs and margins](COST_MODEL.md). No paid service or production activation forms part of this checkpoint.

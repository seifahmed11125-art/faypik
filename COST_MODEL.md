# Faypik v0.9 cost and credit planning

USD planning assumptions as of December 3, 2026. These are internal scenarios. Billing offers, provider dispatch, real customer checkout and production registration stay disabled.

## Operating costs

| Item | Monthly planning amount |
| --- | ---: |
| Supabase Pro for one production project | $25 |
| Render web service and two background workers | $21 with three small instances, or $39 with a larger web service |
| Transactional email | $0–$20 at low volume |
| Monitoring and independent backup storage | $0–$15 at low volume |
| Core subtotal | $46–$99, before staging, domain, traffic, AI, tax and payment fees |

A second environment, protected GitHub features, extra database capacity, bandwidth, media retention and backup size add cost. Confirm amounts before activation. [Supabase](https://supabase.com/pricing) · [Render](https://render.com/pricing) · [Resend](https://resend.com/pricing) · [Sentry](https://sentry.io/pricing/) · [S3](https://aws.amazon.com/s3/pricing/)

| Workload | Provider planning inputs | Direct inference estimate |
| --- | --- | ---: |
| Image-first pilot | 3,000 FLUX images × $0.003 | $9 |
| Mixed launch | 3,000 FLUX images × $0.003 and 500 Wan clips × $0.20 | $109 |
| Video-heavy cohort | 10,000 FLUX images × $0.003 and 2,000 Wan clips × $0.20 | $430 |
| Image-to-image sample budget | 500 FLUX.1 Dev outputs × $0.03 | $15 |
| Background removal and upscaling | Measured p95 billed seconds × account rate × volume | Set after receipts are verified |

The Wan example uses five seconds. This adapter requests 81 frames at 16 fps. Confirm rounding and charged units from actual receipts. The FLUX presets each fall within one rounded megapixel. No cost estimate assumes a paid request was run. [FLUX](https://fal.ai/models/fal-ai/flux/schnell) · [Wan](https://fal.ai/models/fal-ai/wan/v2.2-a14b/text-to-video) · [FLUX edit](https://fal.ai/models/fal-ai/flux/dev/image-to-image) · [Billing units](https://fal.ai/docs/documentation/model-apis/pricing)

## Example allowances for business planning

Start from a working cost unit of $0.001 per credit. Round up per operation after measured inference, media retention, bandwidth, ambiguous failures and a safety margin. Example scenarios below are independent of development sandbox credit amounts.

| Operation | Illustrative cost allowance | Example credit debit |
| --- | ---: | ---: |
| FLUX image | $0.005 | 5 |
| Wan 480p clip | $0.26 | 260 |
| FLUX edit | $0.04 | 40 |
| Background removal | $0.01 provisional | 10 provisional |
| Upscale | $0.02 provisional | 20 provisional |

Illustrative paid allowance examples are 2,500 credits for $9 and 6,000 credits for $19, in either case after merchant/legal approval and only once tested. The full-redemption contribution before fees and infrastructure would be $6.50 and $13 respectively using the above cost unit. A 2,500-credit allowance would cover at most nine 260-credit videos or 500 five-credit images. Reserve capacity for support, tax, FX, abuse, retention and heavy use before deciding on actual offers. Keep the Free plan's commercial grant at zero until free-cohort exposure is measured. Paymob advertises 2.75% + EGP 3 per transaction on standard pricing. Confirm renewal, foreign cards, settlement, taxes and dispute fees for the intended merchant. [Paymob](https://paymob.com/en/pricing)

## Enforcement and accounting

- Credit reservations, reference ownership, plan limits and the global spend reservation are checked before a live job is created. The job and ledger changes commit together, and duplicates reuse the same job. Daily spend ceilings include open work carried from earlier days. Set an additional monthly ceiling and a separate cap at the provider.
- Model adapters bound output count to one. Image dimensions and Wan frame count/resolution are fixed server-side. Editing reference input is limited to PNG, 2 MB and 1024 pixels per side. Output reservations range from 8 to 32 MiB depending on operation. This limits app storage consumption. Cloud hosting, network egress and retained backups remain separate invoice lines.
- Estimate the worst billable unit count before approving a price ceiling. Per-compute-second endpoints may cost more than a local estimate. The Faypik ceiling is a reservation based on the verified assumption. It cannot constrain what a provider invoices for one request. Leave unbounded routes unavailable until measured and approved. Store actual cost only after matching the provider request and invoice.
- A confirmed failure returns customer credits. An ambiguous provider submission goes to review. Poll retries do not submit a new provider request. A customer can request a fresh quote after a final failure or cancellation. Daily and monthly spend reservations reflect conservatively estimated provider use, including reviewed jobs with unsettled outcomes.
- Price revisions are append-only through the admin workflow. Seven-day verification still applies. Set a weekly owner review and alert routing. The app emits throttled budget/bad-price events on attempted use. Add provider-side notifications and a calendar reminder for quiet weeks. Keep `FAYPIK_PROVIDER_DISPATCH_PAUSED=true` until activation is separately approved.

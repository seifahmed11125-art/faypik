# Filuma financial review · 14 December 2026

**Keep all four paid allocations. Hold cloud activation.** Run `npm run pricing:scenarios` to reproduce the estimates. Spending was $0. The $50 validation ceiling does not authorize purchases.

## Full utilization

Amounts below are monthly contribution in USD equivalent after the modeled costs, before payroll, marketing and other overhead. They do not measure net profit.

USD is canonical. The historical example uses the [CBE average market USD sell rate](https://www.cbe.org.eg/en/economic-research/statistics/exchange-rates?visible=1&width=1850) of 54.2996 EGP on 10 December 2026 ([historical lookup](https://www.cbe.org.eg/en/economic-research/statistics/exchange-rates/historical-data)). It is expired for checkout. The toggle changes emphasis only.

Plan | USD | Illustrative EGP | Credits | USD base | EGP base | USD downside | EGP downside
---|---:|---:|---:|---:|---:|---:|---:
Lite | 9 | 489 | 900 | 4.38 | 4.39 | 1.49 | 0.97
Starter | 19 | 1,032 | 1,900 | 10.38 | 10.39 | 6.03 | 4.93
Creator | 39 | 2,118 | 3,900 | 22.36 | 22.37 | 15.12 | 12.86
Studio | 99 | 5,376 | 9,900 | 58.33 | 58.34 | 42.38 | 36.63

The 1,000 / 5,000 / 15,000 packs cost $12 / $55 / $150, equivalent to EGP 652 / 2,987 / 8,145 at the same rate. Each converted price rounds upward once to a whole pound before encoding in piastres. A manual renewal uses a fresh quote under the same rule.

- Base assumes settlement at the quoted rate, 2% refunds, 14% inclusive tax, 2.75% fees on gross plus EGP 3 locally or $0.06 for USD, $0.15 storage, $0.60 infrastructure and two $0.10 trials per payer.
- Downside locks at 60 and settles at 65 EGP/USD. It assumes 8% refunds, same tax, 5% plus EGP 6 or $0.10 fees, $0.50 storage, $1 infrastructure, ten trials and 30% higher provider rates. These are sensitivity inputs. Verify actual tax treatment, processor fees and settlement spread before launch.
- Net sales = settlement value × (1 − refunds) / (1 + tax) − fees. The 35% target permits $0.002889 per credit across plans and packs at baseline. Hold the reviewed $0.002328 ceiling to preserve model estimates. Round each output up to whole credits before multiplying by 1–4 independent jobs. Preserve higher FLUX preset floors.
- Full-use subscription inference consumes 28.0–28.2% in the base case. Downside reaches 40.6% in USD and 44.0% in EGP. Restoring 35% under those conditions requires a $0.001853 ceiling in original provider costs. Recheck settlement spreads and model rates before activation. No allocation reduction recommended.

## Egypt payment roadmap · blocked

- [Paymob methods](https://developers.paymob.com/paymob-docs/getting-started/overview) list Visa, Mastercard, Vodafone Cash, Orange Cash, e& money and We Pay. Prefer hosted card checkout with 3DS and manual monthly renewal. [Tokenized subscriptions](https://www.paymob.com/en/subscriptions) exist, but require written approval for the actual merchant, card integration, currency and variable renewal amounts, explicit consent, advance price notice and cancellation. Keep all wallets manual unless separately verified. Packs are one-time only.
- [EBC describes InstaPay and IPN](https://www.egyptianbanks.com/instant-payment-network/). Filuma has no verified merchant collection integration. Require an approved bank or PSP contract with order references, authenticated event and status inquiry, settlement and refund procedures. Exclude personal transfers, screenshots and uploaded receipts.
- [Paymob public standard pricing](https://paymob.com/en/pricing) lists 2.75% plus EGP 3 and weekly bank settlement. Confirm business and beneficial-owner verification, Egyptian settlement account, digital AI credit eligibility, domestic and international pricing, method-specific fees, tax, reserve, chargebacks and payout delays in writing. [Refund API](https://developers.paymob.com/paymob-docs/developers/manage-payment-apis/refund) availability does not establish every rail's partial refunds, cutoff or fee treatment. Require each method to pass refund and reversal reconciliation independently.
- The simulation pins the dated CBE observation server-side. Its conservative 24-hour validity starts at Cairo midnight on the published date. No clock refresh, live feed or fallback. Before launch procure an authorized timestamped source, retain provenance and immutable rate versions, reject future, missing, stale, anomalous or conflicting observations and disable checkout on errors. Simulate a ten-minute lock capped by source expiry. Never let the client choose rates, totals or timestamps.
- Replace legacy fixed EGP offers before enabling checkout. Persist a single-use quote bound to workspace, buyer, SKU, credits, currency, source, timestamp, expiry, tax, fees and final minor units. Disclose all line items, renewal terms and total before consent. Require fresh approval on expiry. The local matching closure is a test fixture only.
- Reuse Paymob's [HMAC verification](https://developers.paymob.com/paymob-docs/developers/webhook-callbacks-and-hmac/hmac), server inquiry and existing order ledger. Verify final success, environment, integration, merchant, order, exact currency and amount against the locked record. Apply entitlements atomically once. Reconcile late, partial or mismatched payments without granting benefits. Audit reversals. A redirect or browser claim cannot settle an order.

## Comparable customer spend

Effective USD at full nominal utilization. [Higgsfield Plus](https://higgsfield.ai/pricing.md) uses $59/1,200 at monthly renewal with published [video](https://geo.higgsfield.ai/higgsfield-ai-pricing-guide) and [image](https://geo.higgsfield.ai/blog/recommended/where-to-use-nano-banana) examples. [Magnific Premium](https://www.magnific.com/pricing) uses $14.50 × 12/240,000 annually. Filuma uses $0.01 per USD subscription credit. Match duration and resolution where published. Input mode, bundled access, audio, promotions and usage rights may differ.

Example | Competitor | Filuma simulation | Provider
---|---:|---:|---:
Wan 3 720p 5s | Higgsfield 7.5 credits ≈ $0.37 | 215 ≈ $2.15 | $0.50
Wan 3 720p 2s | Magnific 200 ≈ $0.145 | 86 ≈ $0.86 | $0.20
Kling 4 1080p 5s | Higgsfield 18.75 ≈ $0.92 | 505 ≈ $5.05 | $1.175
Kling 4 1080p 3s | Magnific 840 ≈ $0.609 | 303 ≈ $3.03 | $0.705
Nano Banana Pro 1K | Higgsfield 2 ≈ $0.098 / Magnific 75 ≈ $0.054 | 65 ≈ $0.65 | $0.15

Matching these examples would undercut list inference cost. Seek volume terms first. Offer lower-cost alternatives such as Klein 1K at four credits without claiming equivalent quality.

## Provider evidence and limits

Public fal endpoint pages and their API schemas are the basis for this USD snapshot. Links identify the route under review. Published availability and commercial-use labels alone do not establish Filuma's access, redistribution rights or approval to resell. Review the [platform terms](https://fal.ai/legal/terms-of-service), [API terms](https://fal.ai/legal/api-services), individual licenses, territory, input rights, account eligibility and actual invoice rounding before enabling any route. All remain off. No authenticated inference or invoice validation performed.

### Images

- [Schnell](https://fal.ai/models/fal-ai/flux/schnell) $0.003 and [Dev edit](https://fal.ai/models/fal-ai/flux/dev/image-to-image) $0.03 per MP, modeled at one MP only. [FLUX 3](https://fal.ai/models/blackforestlabs/flux-3/text-to-image) and [Klein](https://fal.ai/models/blackforestlabs/flux-3/klein/text-to-image) at 768/1K/1.5K/2K/4K cost $0.041/0.048/0.070/0.100/0.607 and $0.008/0.009/0.011/0.014/0.036 per output.
- [Seedream 5.5 edit](https://fal.ai/models/bytedance/seedream/v5.5/edit) $0.03 at 1K or 1.5K, $0.0525 at 2K, $0.1185 at 4K plus $0.012 per reference per job (1–10). [5.0 Lite](https://fal.ai/models/bytedance/seedream/v5/lite/text-to-image) $0.035 at auto 2–4K. [Kling 4](https://fal.ai/models/kling/v4/text-to-image) $0.063/0.094/0.157 at 2/4/8K. [Recraft V4.1](https://fal.ai/models/fal-ai/recraft/v4.1/text-to-vector) $0.08 or [Pro](https://fal.ai/models/fal-ai/recraft/v4.1/pro/text-to-vector) $0.30 per SVG.
- [Nano Banana Pro edit](https://fal.ai/models/fal-ai/nano-banana-pro/edit) $0.15 at 1/2K or $0.30 at 4K, one reference in planner, search excluded. [Nano Banana 3](https://fal.ai/models/google/nano-banana-3) and [2.1 edit](https://fal.ai/models/google/nano-banana-2.1/edit) $1.764 per million input tokens, $8.823 text/reasoning output and $35.294 image output.
- GPT Image 2.6 [Sunburst](https://fal.ai/models/openai/gpt-image-2.6/sunburst/edit) and [Flare](https://fal.ai/models/openai/gpt-image-2.6/flare/edit) per million uncached tokens cost $5/$10 text in/out and $8/$30 image in/out. [MiniMax H3 Image](https://fal.ai/models/minimax/h3-image/text-to-image) $2.30 text in and $3.80 image out. Token fixtures only. Quality-dependent token totals and variable GPU runtimes need verified upper bounds before quoting.

### Video

Rates per output second unless specified. The planner limits all routes to at most 20 seconds and only exposes selected combinations.

- [Wan 2.2](https://fal.ai/models/fal-ai/wan/v2.2-a14b/text-to-video) $0.04/0.06/0.08 at 480/580/720p, 16 fps, 2–10s simulated. Existing 81-frame preset costs $0.2025 or 87 credits. A 10s 480p simulation costs 172 credits.
- [Wan 3](https://fal.ai/models/alibaba/wan-3.0/text-to-video) and [still input](https://fal.ai/models/alibaba/wan-3.0/image-to-video) $0.05/0.10/0.20 at 480/720/1080p, [2–30s](https://fal.ai/wan-3), optional audio. [Happy Wan](https://fal.ai/models/alibaba/happy-wan/text-to-video) same rates at 5/10/12s examples. [Prime](https://fal.ai/models/alibaba/happy-wan/prime/text-to-video) $0.068/0.14/0.28, 5s example only.
- [Kling 4](https://fal.ai/models/kling/v4/image-to-video) start image, 3–20s subset, $0.157/0.235/0.549 at 720/1080p/4K plus $0.047/0.078 for 1080p/4K HDR. [Flash](https://fal.ai/models/kling/v4/flash/image-to-video) $0.094 at 720p. [Veo 3.1](https://fal.ai/models/fal-ai/veo3.1) $0.20 silent or $0.40 audio, [Fast](https://fal.ai/models/fal-ai/veo3.1/fast) $0.10 or $0.15 at 720/1080p, only 4/6/8s.
- [Seedance 2](https://fal.ai/models/bytedance/seedance-2.0/text-to-video) 4–15s $0.014 per thousand tokens. [2.5](https://fal.ai/models/bytedance/seedance-2.5/reference-to-video) and [Flash](https://fal.ai/models/bytedance/seedance-2.5/flash/reference-to-video) 4–20s subset $0.0214/$0.014 per thousand at 720p with 1–30/1–10 stills. Estimate 16:9 tokens as width × height × 24 × seconds / 1024. Video references change billing and are excluded.
- [MiniMax H3 Max](https://fal.ai/models/minimax/h3-max/text-to-video) $0.05/0.08/0.16 at 480/768/1080p, output length can overrun. [Hailuo 2.3 Pro](https://fal.ai/models/fal-ai/minimax/hailuo-2.3/pro/image-to-video) $0.49 per clip. Neither has a duration slider or executable quote here.

## Promotion and launch gates

One independently reviewed, verified grant of 40 nonrenewing credits. No category choice before first use. Local replay allows up to three Schnell 1 MP or Klein 1K images in any mix ($0.009–0.027 total for three), or one silent Wan 2.2 480p 2s simulation ($0.08, 35 credits). Remaining credits cannot override count, category or $0.10 limits. Confirm 32-frame acceptance and billing before eligibility. Browser tools remain free.

The estimator creates no grant, reservation or entitlement. Keep promotion off until an atomic redemption ledger enforces these rules across simultaneous requests, retries and refunds alongside durable claim receipts, account and global limits. Revalidate every price, frame count and license, reconcile actual metering and obtain separate approval before any live use.

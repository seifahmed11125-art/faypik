# Filuma financial review · 14 December 2026

**Keep all four paid allocations. Hold cloud activation.** Run `npm run pricing:scenarios` to reproduce the estimates. Spending was $0. The $50 validation ceiling does not authorize purchases.

## Full utilization

Amounts below are monthly contribution in USD equivalent after the modeled costs, before payroll, marketing and other overhead. They do not measure net profit.

Plan | USD / EGP | Credits | USD base | EGP base | USD downside | EGP downside
---|---:|---:|---:|---:|---:|---:
Lite | 9 / 399 | 900 | 4.38 | 3.54 | 1.49 | −0.68
Starter | 19 / 849 | 1,900 | 10.38 | 8.70 | 6.03 | 1.54
Creator | 39 / 1,699 | 3,900 | 22.36 | 18.19 | 15.12 | 5.38
Studio | 99 / 4,299 | 9,900 | 58.33 | 47.49 | 42.38 | 17.51

- Base assumes 50 EGP/USD, 2% refunds, 14% inclusive tax, fees of 2.75% plus $0.06 on gross, $0.15 storage, $0.60 infrastructure and two $0.10 trials per payer.
- Downside assumes 65 EGP/USD, 8% refunds, same tax, 5% plus $0.10 fees, $0.50 storage, $1 infrastructure, ten trials and 30% higher provider rates. These are sensitivity inputs, not contracted charges or tax determinations.
- Net sales = gross × (1 − refunds) / (1 + tax) − fees. Allocate at most 35% of the lowest net sales per credit across plans and packs. The EGP 15,000 pack limits provider spend to $0.002328 per credit. Round each output up to whole credits before multiplying by 1–4 independent jobs. Preserve higher FLUX preset floors.
- At full use the base inference share reaches 28.0–28.2% for USD subscriptions and 31.4–32.2% for EGP, up to 35% including packs. At unchanged credits downside reaches 40.6%, 60.0% and 65.1% respectively. Restoring the target then requires rebasing to $0.001252 of original provider cost per credit. Pause and review rates if FX or costs drift. Lite EGP breaks even at 3.23 trials per payer under stress. Start with at most two per payer equivalent if approved.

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

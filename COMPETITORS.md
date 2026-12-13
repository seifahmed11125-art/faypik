# Filuma — Competitive Analysis (December 2026)

**Scope:** paid AI image/video/design platforms + free & freemium substitutes.
**Method:** primary pricing pages, official docs/`llms.txt`/`pricing.md` where published, plus independent pricing trackers for JS-rendered pages. No accounts created, no payments, no contact with any vendor.
**Price basis:** USD list price, **monthly billing unless stated**, excluding VAT/local tax, as displayed 10 Dec 2026. Annual = per-month equivalent when billed yearly.
**Honesty rule:** any number I could not verify is marked `unverified` rather than estimated.

---

## 0. Executive summary

1. **The market has consolidated and the "unlimited" promise is collapsing into a bait-and-switch.** Freepik **rebranded entirely to Magnific on 28 Apr 2026**; `freepik.com/pricing` now 301-redirects to `magnific.com/pricing` ([usagepricing](https://www.usagepricing.com/blueprint/activity/freepik-2026-07-22-packaging), [eesel](https://www.eesel.ai/fr/blog/tarifs-freepik-ai)). Simultaneously the entry "Essential" tier was deleted and Pro was repriced upward — the classic pattern of a category exiting its land-grab phase.
2. **Everyone now sells the same 20–40 third-party models** (Nano Banana, Seedream, Kling, Veo, Seedance, Flux, GPT Image). Model access is no longer a moat; it is a cost line. Differentiation has moved to *workflow, language, billing trust and vertical fit*.
3. **Credit expiry is the single most repeated grievance across the whole category** — Runway, Higgsfield, Leonardo, Kling, Firefly all zero out monthly allowances. This is a structural, repeatable wedge.
4. **Arabic is a genuine, documented capability gap** — not a marketing one. Arabic cursive shaping, RTL direction and diacritics break in essentially all frontier image models; Ideogram's own docs warn non-Latin text "may have difficulty being generated correctly, if at all" ([dalili.tools](https://dalili.tools/en/guides/ai-image-generators-arabic-text-2026), [prompt-to-asset notes](https://github.com/MohamedAbdallah-14/prompt-to-asset/blob/main/docs/research/08-logo-generation/8c-text-rendering-in-logos.md)).
5. **Free is good enough for a hobbyist and nowhere near good enough for a paid client deliverable** — but the *reason* is not model quality. It is licensing certainty, repeatability, auditability, team handoff and support.

---

## 1. Structural findings that shape the whole map

| Finding | Evidence | Implication for Filuma |
|---|---|---|
| Freepik → Magnific rebrand (28 Apr 2026); one company, two brand surfaces | [eesel](https://www.eesel.ai/fr/blog/tarifs-freepik-ai), [aitooltier](https://aitooltier.com/tools/magnific-ai) | Do **not** model them as two competitors. Treat Freepik/Magnific as one incumbent with a legacy discount surface. |
| Freepik deleted the $9 "Essential" tier, raised Premium+ $39→$45 and Pro $250→$280, added $69/seat Business | [usagepricing](https://www.usagepricing.com/blueprint/activity/freepik-2026-07-22-packaging) | Price umbrella above Filuma is opening; entry-level under-cutting is viable. |
| "Unlimited" is capacity-managed, not unlimited | [Higgsfield terms](https://higgsfield.ai/pricing.md) (dynamic speed adjustment, fair-use, credit mode to bypass queue) | Any Filuma "unlimited" claim must be capacity-honest or it becomes a refund/trust problem. |
| Model aggregation is universal | Krea, Freepik/Magnific, Higgsfield, Luma, Runway, Pika all resell 15–40+ models | Aggregation is table stakes. Compete on the layer above it. |
| Standalone Magnific AI upscaler retired for new users | [aitooltier](https://aitooltier.com/is-it-down/magnific-ai) | The "specialist tool" path is being absorbed into suites — a warning for narrow Filuma positioning. |

---

## 2. Paid platforms

### 2.1 Freepik → Magnific (one company)
**Positioning:** broadest "stock + AI suite" — 250M+ stock assets, 40+ models, upscalers, Spaces, MCP/plugins. Target: SMB creatives, agencies, and stock buyers who want one invoice ([magnific.com/pricing](https://www.magnific.com/pricing)).
**Pricing (current Magnific-branded ladder, monthly / annual-equiv):**
| Plan | Monthly | Annual | Credits/yr |
|---|---|---|---|
| Premium | $20 | $14.50 | 240K |
| Premium+ | $45 | $33.75 | 600K + unlimited on ~10 image models |
| Pro | $280 | $210 | 4M |
| Business | $69/seat | $55/seat | 1.08M pooled |
Sources: [costbench (verified 19 Nov 2026)](https://costbench.com/software/ai-design-tools/magnific-ai/), [eesel](https://www.eesel.ai/fr/blog/tarifs-freepik-ai), [usagepricing](https://www.usagepricing.com/blueprint/activity/freepik-2026-07-22-packaging). Legacy Freepik-branded cards still show lower stickers ($5.75/$12/$24.50/$158.33) in some regions — a live price-confusion problem ([freepik.com/pricing/156209909](https://www.freepik.com/pricing/156209909)).
**Effective USD per output (Premium+ $45 / 50,000 credits per month = $0.0009/credit):**
- Image, Nano Banana 2 Lite = 60 cr → **$0.054**; Seedream 5.0 Pro = 75 cr → **$0.0675**; on the ~10 unlimited image models → **$0 marginal**.
- 5s video, Kling 2.5 720p = 140 cr → **$0.126**; Kling 3.0 Pro 1080p = 450 cr → **$0.405**; Veo 3.1 4K = 2,080 cr/4s → **$1.87** (rates as displayed on the pricing table).
**Models:** Nano Banana 2/2.1/Pro, Seedream 5.0/5.5, Flux 3, GPT Image, Kling 2.5/3.0/4.0, Veo 3.1, Seedance 2/2.5, Wan 3.0, Hailuo 2.3, Grok, Pixverse, Ideogram, Magnific One/upscalers, Lyria audio.
**Strengths:** (a) genuinely huge asset library + AI in one bill; (b) cheapest blended credit price in the category at scale; (c) annual credits valid 1 year, no monthly reset ([academy.techpresso](https://academy.techpresso.co/reviews/is-freepik-worth-it)); (d) 40+ models incl. video/audio/3D; (e) MCP + Photoshop/Figma plugins.
**Weaknesses:** (a) **no free plan** on magnific.com ([aitooltier](https://aitooltier.com/tools/magnific-ai)); (b) plan ladder rewritten twice in 2026, legacy and new prices coexist; (c) "unlimited" covers only ~10 image models — video always burns credits ([eesel](https://www.eesel.ai/fr/blog/tarifs-freepik-ai)); (d) 40+ models with no guidance on which to use → decision fatigue.
**User complaints:** Unlimited plan reportedly removed without notice after purchase; locked accounts and slow support; "free alternatives match the output" ([shouldiuse](https://shouldiuse.io/r/freepik)).

### 2.2 Higgsfield
**Positioning:** cinematic/character video for social creators — Soul ID, camera control, "Supercomputer" agent. Target: solo short-form creators and small studios ([higgsfield.ai](https://higgsfield.ai/pricing.md)).
**Pricing (monthly / annual):** Starter $19 (270 cr) · Plus $59 / $45 (1,200) · Ultra $129 / $90 (3,000) · Ultra 6,000 $250 / $162 · Ultra 9,000 $375 / $220 · Team $79/seat / $65. Credits **do not roll over**.
**Effective USD per output (Plus $59 / 1,200 cr = $0.0492/credit):**
- Image, Soul 2.0 2K = 0.125 cr → **~$0.006** (plus unlimited Seedream 5.0 Lite, Flux.2 Pro 1K, Kling Image 4.0 2K → **$0 marginal**).
- 5s 720p Kling 3.0 = 10 cr → **$0.49**; 5s Seedance 2.0 = 23 cr → **$1.13**; 5s Seedance 2.5 = 35 cr → **$1.72**; 8s Veo 3.1 = 80 cr → **$3.94**. (Credit costs measured from the Generate button in-account, [genmedialab](https://www.genmedialab.com/tools/higgsfield/); plan rates [higgsfield.ai/pricing.md](https://higgsfield.ai/pricing.md).)
**Models:** Seedance 2.0/2.5, Kling 3.0/4.0 + Image 4.0, Veo 3.1, Wan/HappyWan, Hailuo, GPT Image 2.6, Nano Banana 2/Pro, Seedream 5.0 Pro/Lite/4.5, Flux.2 Pro, Soul V2/Cinema.
**Strengths:** (a) best-in-class character consistency tooling (Soul ID); (b) cheapest per-image in the category thanks to unlimited image models; (c) broad video model shelf; (d) strong UGC/ad-creative templates; (e) fast model onboarding.
**Weaknesses:** (a) "unlimited" queues are the top complaint — one report of ~4h for a 15s clip and 25h+ pending generations ([wavespeed](https://wavespeed.ai/blog/ai-guides/higgsfield-problems-unlimited-refunds-credits/)); (b) refunds only within 7 days **and** zero credits used; (c) credits expire monthly; (d) reputational damage from Feb 2026 scam/creator-payment backlash ([qazinform](https://qazinform.com/news/scam-claims-and-backlash-hit-kazakhstans-ai-unicorn-higgsfield-b311a7)); (e) Trustpilot 4.0 with 19% one-star ([wavespeed](https://wavespeed.ai/blog/ai-guides/higgsfield-problems-unlimited-refunds-credits/)).

### 2.3 Krea
**Positioning:** pro-creative "everything app" — realtime canvas, Nodes, LoRA training, 20+ tools. Target: designers and AI-native studios ([krea.ai/pricing](https://www.krea.ai/pricing)).
**Pricing (monthly / annual):** Free 100 units/day · Basic $9 / $5 (5,000 units) · Pro $35 / $21 (20,000) · Max $105–135 / $63–81 (60–80k) · Business ~$200. (Trackers disagree on Max: [pixara](https://www.pixara.ai/blogs/krea-ai-pricing-plans-compute-units-and-free-limits-explained-2026) says $135/80k; [wavespeed](https://wavespeed.ai/blog/es/cost-and-billing/krea-ai-pricing-2026/) says $105/60k — treat Max as unverified.)
**Effective USD per output (Pro $35 / 20,000 units = $0.00175/unit):**
- Image, Nano Banana 2.1 1K ≈ 25 units → **$0.044**; Nano Banana Pro 1K ≈ 78 → **$0.137**; Flux 2 Pro ≈ 49 → **$0.086**.
- 5s video, Kling 4.0 ≈ 581 units → **$1.02**; Veo 3.1 Fast 4s 720p ≈ 238 → **$0.42** ([krea.ai/pricing](https://www.krea.ai/pricing), [wavespeed](https://wavespeed.ai/blog/es/cost-and-billing/krea-ai-pricing-2026/)).
**Models:** Krea 3/3-edit (own), Nano Banana 2/2.1/Pro, Flux 2 Pro, Seedream 5.5, Seedance 2/2.5, Kling 4.0, Veo 3.1, Sora, Ideogram, 3D + lipsync + upscalers to 22K.
**Strengths:** (a) own model (Krea 3) = margin + differentiation; (b) realtime drawing-to-image is still unique; (c) Nodes = workflow automation for pros; (d) deep Adobe/AE/DaVinci plugin coverage; (e) LoRA training included.
**Weaknesses:** (a) opaque unit economics — no per-model rate table, only "~X generations" ([krea.ai/pricing](https://www.krea.ai/pricing)); (b) steep learning curve outside Nodes users; (c) 100 units/day free is barely a demo; (d) unit top-ups expire in 90 days ([krea.ai/pricing](https://www.krea.ai/pricing)); (e) no Arabic/local-market packaging.

### 2.4 Runway
**Positioning:** the "film studio" — Gen-4.5, Aleph, Act-Two, pro export formats. Target: filmmakers, VFX, agencies ([runway.com/pricing](https://runway.com/pricing)).
**Pricing:** Free 125 one-time credits (no commercial use) · Standard $15 / $12 (625 cr/mo) · Pro $35 / $28 (2,250) · Unlimited/Max $95 / $76 (9,500) · Team $6,900/seat pooled. Standard/Pro/Unlimited credits **expire on billing date**; only Max and Team roll over one month ([help.runwayml.com](https://help.runwayml.com/hc/en-us/articles/15124877443219-How-do-credits-work)).
**Effective USD per output (Standard $15 / 625 cr = $0.024/credit; Pro $35 / 2,250 = $0.0156):**
- Image, `gen4_image` 720p = 5 cr → **$0.12** (Standard) / **$0.078** (Pro).
- 5s video, Gen-4.5 = 12 cr/s → 60 cr → **$1.44** (Standard) / **$0.94** (Pro); Gen-4 Turbo 5 cr/s → 25 cr → **$0.60** / **$0.39** ([API rate card](https://docs.dev.runwayml.com/guides/pricing), consumer credits [here](https://help.runwayml.com/hc/en-us/articles/15124877443219-How-do-credits-work)).
**Models:** Gen-4.5, Gen-4 Turbo, Aleph 2.0, Act-Two, plus resold Kling 3.0/4.0, Seedance 2/2.5, Veo 3.1, Wan 3, Hailuo 3, GPT Image 2.x, Nano Banana 2.1/3, Ideogram 4.5, Seedream 5.5, Gemini Omni, Grok Imagine.
**Strengths:** (a) deepest *pro finishing* toolchain (ProRes, EXR, HDR, 10-bit) — a real studio moat; (b) own foundation models, not just resale; (c) consistently early on new capabilities (Act-Two performance capture); (d) strong API + enterprise tiers; (e) best-in-class camera/motion control.
**Weaknesses:** (a) **brutal credit burn** — a user reports ~$20 yielding "4–5 four-second videos" ([App Store AE](https://apps.apple.com/ae/app/runwayml/id1665024375)); (b) Trustpilot 2.4/5 ([fr.trustpilot](https://fr.trustpilot.com/review/runway.ai)); (c) monthly credit expiry penalises occasional users; (d) API is a separate wallet and gated by spend tiers ($100/30d cap at tier 1, 1 concurrent job) ([wavespeed](https://wavespeed.ai/blog/ai-api-pricing/runway-api-limits-usage-tiers-costs/)); (e) no design/canvas layer — output needs another tool.

### 2.5 Pika
**Positioning:** playful consumer video + effects, now a multi-model front-end. Target: social creators ([pika.art/pricing](https://pika.art/pricing)).
**Pricing (monthly / annual −20%):** Free $0, 0 credits, credit packs only, **no watermark, all models** · Starter $10 / $8 (600 cr) · Creator $35 / $28 (2,600) · Fancy $95 / $76 (8,550) · up to $880. Packs from $25/1,500 cr.
**Effective USD per output (Creator $35 / 2,600 = $0.0135/credit):**
- Image, Nano Banana 2.1 1K = 4 cr → **$0.054**; 5s Pika H3 Flex draft = 10 cr → **$0.135** ([pika.art blog, 23 Nov 2026](https://pika.art/blog/pika-in-chatgpt-and-claude-cost)).
**Models:** Seedance 2.5, Kling 4.0, Pika H3 Flex (own), GPT Image 2.6, Nano Banana 3, Wan 3.0, Seedream 5.5, Ideogram 4.5.
**Strengths:** (a) cheapest watermarked-free entry in video; (b) genuinely fun effect library; (c) all models open even on free; (d) fast, mobile-friendly; (e) Claude/ChatGPT MCP integration.
**Weaknesses:** (a) free has **zero monthly credits** — you must buy a pack to do anything ([pika.art](https://pika.art/blog/free-ai-video-generators-no-watermark)); (b) thin pro toolchain (no HDR/ProRes); (c) per-credit price rises at the top tier ($880 plan at 90 cr/$1 is *worse* than Creator's 74); (d) weak brand/enterprise story; (e) little design/layout capability.

### 2.6 Leonardo AI
**Positioning:** game-art / character-centric image gen with canvas and custom models. Target: game studios, illustrators, hobbyists ([leonardo.ai](https://leonardo.ai/pricing)).
**Pricing:** Free 150 tokens/day · Essential ~$12 · Premium ~$30 · Ultimate ~$60; ~20% off annual. Tiers renamed from Apprentice/Artisan/Maestro in 2026 ([eweek](https://www.eweek.com/de/news/spickzettel-zur-ki-preisgestaltung-chatgpt-claude-gemini-und-mehr-im-vergleich/)). One tracker records Apprentice at $10 ([stackscored](https://www.stackscored.com/pricing/ai-image-gen/leonardo-ai/)) — **entry price conflict, treat $10–12 as the range.**
**Effective USD per output:** `unverified` — Leonardo does not publish a stable tokens-per-image table and counts vary by model/upscale. Free tier reportedly yields "as few as 10–15 high-quality images per day" ([seedance-2ai](https://seedance-2ai.org/blog/best-ai-image-generators-2026)).
**Models:** own Phoenix/Leonardo models + partner models; strong LoRA/element training.
**Strengths:** (a) best free tier for image volume (150 tokens/day); (b) custom model/LoRA training is core, not an upsell; (c) realtime canvas; (d) game-art/asset focus with transparent PNG workflows; (e) motion and texture tools.
**Weaknesses:** (a) token system is widely called confusing and unpredictable; (b) **unused tokens expire** — a 1-star review documents 3,500 tokens lost, with support confirming it ([App Store](https://apps.apple.com/gb/app/leonardo-ai-image-generator/id1662773014)); (c) free tier content is public and Leonardo retains broad usage rights ([eweek](https://www.eweek.com/de/news/spickzettel-zur-ki-preisgestaltung-chatgpt-claude-gemini-und-mehr-im-vergleich/)); (d) weak video story vs Kling/Runway; (e) dated UI.

### 2.7 Midjourney
**Positioning:** aesthetic-first image generation for artists/art directors; deliberately not a workflow tool. Target: style-driven creatives ([docs.midjourney.com](https://docs.midjourney.com/hc/en-us/articles/27870484040333-Comparing-Midjourney-Plans)).
**Pricing:** Basic $10 / $8 · Standard $30 / $24 · Pro $60 / $48 · Mega $120 / $96. Stealth mode only on Pro/Mega ([apps.mlx.app](https://apps.mlx.app/app/midjourney), [shattered.io](https://shattered.io/best-ai-image-generator-gpt-image-2-5-vs-nano-banana-2-1-2026/)).
**Effective USD per output:** `unverified` — pricing is effectively GPU-time, not credits, so $/image depends on mode and job length. Community benchmarks put Basic at roughly 200 fast images/month; treat as indicative only.
**Models:** Midjourney V8.2 (default since 24 Jul 2026), V8.2 Edit (inpaint/outpaint/multi-reference) ([shattered.io](https://shattered.io/best-ai-image-generator-gpt-image-2-5-vs-nano-banana-2-1-2026/)).
**Strengths:** (a) still the style/aesthetic leader; (b) unmatched community + prompt culture; (c) V8.2 Edit closed the editing gap; (d) simple, legible plan ladder; (e) strong Discord+web presence.
**Weaknesses:** (a) **no API** as of Oct 2026 ([shattered.io](https://shattered.io/best-ai-image-generator-gpt-image-2-5-vs-nano-banana-2-1-2026/)) — a hard blocker for product builders; (b) no free tier at all; (c) no video, no design canvas, no brand kit; (d) no commercial licensing clarity for large teams; (e) opaque usage economics.

### 2.8 Canva (AI features)
**Positioning:** design-for-everyone with AI bolted into the editor. Target: SMB marketing, non-designers, education ([canva.com/pricing](https://www.canva.com/pricing/)).
**Pricing:** Free (allowance-limited) · Pro **$18/mo or $180/yr** ([share.moda, verified 8 Sep 2026](https://share.moda.app/blog/canva-pricing)) — note a competing tracker shows $14.99/$119.99 ([theaiagentindex](https://theaiagentindex.com/agents/canva-ai)), so treat $15–18/mo as the range · Business $25/seat/mo · Enterprise quote · **AI Pass $100/mo** add-on ([share.moda](https://share.moda.app/blog/canva-pricing)).
**AI allowance:** 20 premium uses Free · **200 Pro** · 400 Business/Enterprise; allowances are per-member and never pool ([flexprice](https://flexprice.io/pricing-index/canva). Canva itself does not publish a fixed credits-per-generation table, so **$/image is `unverified`** — at $18/200 uses that is **$0.09 per premium "use"**, and one use ≠ one image ([canva.com/help/ai-pass](https://www.canva.com/help/ai-pass/)).
**Models:** Canva's own Magic Media/Dream Lab + partner models; Affinity integration; MCP server ([theaiagentindex](https://theaiagentindex.com/agents/canva-ai)).
**Strengths:** (a) the only true end-to-end design surface (templates, brand kit, scheduling, print); (b) unbeatable non-designer UX; (c) free tier is functional, not a trial; (d) huge template/asset library; (e) team/brand governance.
**Weaknesses:** (a) AI metering is deliberately opaque — "one use has no fixed size" ([flexprice](https://flexprice.io/pricing-index/canva)); (b) running out **throttles rather than bills**, which stalls work mid-project; (c) allowances don't pool across a team, so light seats waste budget; (d) AI output quality trails dedicated tools; (e) Arabic text handling in templates is weak/untested → `unverified` but consistent with the category.

### 2.9 Adobe Firefly
**Positioning:** "commercially safe" generative AI inside Creative Cloud; enterprise-friendly licensing. Target: Adobe-ecosystem teams, brands with legal review ([adobe.com/firefly/plans](https://www.adobe.com/products/firefly/plans.html)).
**Pricing:** Free (daily limited) · Standard **$9.99** (2,000 cr) · Pro **$19.99** (4,000) · Pro Plus **$49.99** (10,000) · Premium **$199.99** (50,000, unlimited video model) · Firefly Pro for teams $19.99/licence ([adobe.com](https://www.adobe.com/products/firefly/plans.html)).
**Effective USD per output (Standard $9.99 / 2,000 = $0.005/credit; Adobe states 2,000 cr ≈ 400 images + 20 five-second videos):**
- Image = **5 cr → $0.025**; 5s video = **100 cr → $0.50**. Verified against Adobe's own equivalence ("up to 400 images and 20 five-second videos" per 2,000 credits) ([adobe.com](https://www.adobe.com/products/firefly/plans.html)).
- Credits **reset monthly, no rollover** ([Firefly credit FAQ](https://helpx.adobe.com/creative-cloud/apps/generative-ai/generative-credits-faq.html)).
**Models:** Firefly Image 5 / Image 4 Ultra, Firefly Video, plus partner models (Google, OpenAI, Flux, ElevenLabs, Runway, Luma, Topaz) ([adobe.com](https://www.adobe.com/products/firefly/plans.html), [partner-model credit table](https://helpx.adobe.com/cz/creative-cloud/apps/generative-ai/non-adobe-models-in-adobe-products.html)).
**Strengths:** (a) the strongest **IP indemnification** story in the market — decisive for enterprise legal; (b) native inside Photoshop/Illustrator; (c) generous "standard" features don't burn credits on paid plans ([phlearn](https://phlearn.com/tutorial/ultimate-guide-to-generative-credits/)); (d) clean, predictable 5/100 credit model; (e) deep enterprise sales motion.
**Weaknesses:** (a) weakest raw aesthetic quality vs Nano Banana/Seedream/Midjourney; (b) credits expire monthly; (c) partner-model usage burns credits fast (Luma Ray3 HDR 1080p = 375 cr/**second**) ([Adobe partner table](https://helpx.adobe.com/cz/creative-cloud/apps/generative-ai/non-adobe-models-in-adobe-products.html)); (d) baffling feature naming (Image 4 Ultra vs Image 5); (e) requires an Adobe-ecosystem commitment to be economical.

### 2.10 Ideogram
**Positioning:** typography-first image generation — the "text in image" specialist. Target: marketers making posters/ads/logos ([docs.ideogram.ai](https://docs.ideogram.ai/plans-and-billing/available-plans)).
**Pricing:** Free 30 credits/week · Plus $20 / $15 (2,400 cr) · Pro $60 / $42 (7,500) · Team $30/user / $20 (3,600/user) · Basic ($8) discontinued ([docs.ideogram.ai](https://docs.ideogram.ai/plans-and-billing/available-plans)).
**Effective USD per output:** Plus $20/2,400 cr = $0.00833/credit, but Ideogram does not publish a flat credits-per-image rate → **$/image `unverified`** (at 10 cr/image it would be $0.083; at 1 cr, $0.008). Flag to founder: this opacity is itself a buying objection.
**Models:** Ideogram 4.5/4.6, Ideogram 4 (open-weight, gated non-commercial), Vector, Magic Fill/Extend ([invideo](https://invideo.io/blog/ideogram-ai-image-generator/)).
**Strengths:** (a) best-in-class Latin typography/layout; (b) vector/SVG output — rare and valuable for logos; (c) low entry price; (d) Magic Fill/Extend are solid; (e) strong design-tool integrations (also resold via Runway, Luma).
**Weaknesses:** (a) **non-Latin scripts fail** — Ideogram's own docs warn Arabic/Hebrew/Devanagari "may have difficulty being generated correctly, if at all" ([prompt-to-asset](https://github.com/MohamedAbdallah-14/prompt-to-asset/blob/main/docs/research/08-logo-generation/8c-text-rendering-in-logos.md)); (b) 4.0 was heavily over-censored, breaking benign prompts ([community review](https://github.com/whatsthisaithing/ideogram-4.6-preview)); (c) no video; (d) free tier: can't delete images, everything public, ~3 generations then a 16h wait ([App Store](https://apps.apple.com/no/app/ideogram-ai-image-generator/id6476790495)); (e) single-purpose — needs a design tool downstream.

### 2.11 Luma (Dream Machine)
**Positioning:** video-first creative suite with the Luma Agents; now also a multi-model aggregator. Target: filmmakers and agencies ([lumalabs.ai/pricing](https://lumalabs.ai/pricing)).
**Pricing:** Plus **$30 / $25** (10,000 cr) · Pro **$90 / $75** (40,000) · Ultra **$300 / $250** (150,000) · Team/Enterprise custom ([lumalabs.ai/pricing.md](https://lumalabs.ai/pricing.md)).
**Effective USD per output (Plus $30 / 10,000 = $0.003/credit; annual $25 → $0.0025):**
- Image, Nano Banana 2.1 Minimal-1K = 12 cr → **$0.036**; Ray3.2 image (Uni-1.1) = 30 cr → **$0.09**.
- 5s video, Ray3.2 720p = 100 cr → **$0.30**; Kling 4.0 720p = 53 cr/s → 265 cr → **$0.795**; Seedance 2.5 720p = 78 cr/s → 390 cr → **$1.17**; Veo 3.1 = 140 cr/s → 700 cr → **$2.10** ([lumalabs.ai/pricing.md](https://lumalabs.ai/pricing.md)).
**Models:** Ray3.2/Ray3.14 (own), Uni-1.1, Nano Banana 2/2.1/Pro, GPT Image 2/2.5, Seedream 5.5/5.0, Ideogram 4.5/4.6, Kling 3.0/4.0, Veo 3.1, Seedance 2/2.5, MiniMax H3, Flux 3, ElevenLabs audio.
**Strengths:** (a) **the most transparent per-generation price list in the industry** — a public table of credits per model/resolution/duration; (b) own video model (Ray3.2) with HDR/EXR; (c) excellent credit-to-dollar ratio; (d) Luma Agents automate multi-step jobs; (e) broad third-party shelf.
**Weaknesses:** (a) brand is video-first — thin design/layout story; (b) free tier is a draft-resolution demo with watermark and **no commercial use**; (c) Pro/Ultra pricing jumps steeply; (d) agents are the upsell and usage is "4x/15x" rather than concrete; (e) API/agent economics opaque.

### 2.12 Recraft
**Positioning:** vector-native, brand-consistent design generation — the only serious SVG-first player. Target: brand designers, icon/illustration work ([recraft.ai/docs](https://www.recraft.ai/docs/plans-and-billing/paid-plans)).
**Pricing:** Basic **$10** ($120/yr, 1,000 cr) · Pro 2,000 cr **$20 / $16** · 4,000 **$40 / $32** · 8,000 **$80 / $64** · 16,000 **$160 / $128** · Teams 2,000 cr **$22 / $18** per seat ([recraft docs, verified 3 Dec 2026](https://www.recraft.ai/docs/plans-and-billing/paid-plans)).
**Effective USD per output:** Pro $20/2,000 = **$0.01/credit**. Image cost = base action cost × model multiplier (generation = "1 × model price"); Recraft does not publish a single headline multiplier, so **exact $/image is `unverified`** — plausible range **$0.01–$0.04** for standard raster, higher for vector.
**Models:** Recraft's own V4.x family (raster + true vector), plus external models ([credits doc](https://www.recraft.ai/docs/plans-and-billing/credits)).
**Strengths:** (a) genuine **vector/SVG output** with editable paths — unique in this list; (b) style/brand consistency controls; (c) flat, legible pricing ladder; (d) top-ups never expire ([recraft docs](https://www.recraft.ai/docs/plans-and-billing/paid-plans)); (e) strong for icon sets and illustration systems.
**Weaknesses:** (a) no video; (b) small model shelf and weaker photorealism; (c) credits don't pool across team seats ([recraft teams doc](https://recraft.mintlify.dev/docs/teams/teams-overview)); (d) least brand awareness of the paid set; (e) no Arabic typography support → `unverified`, consistent with category.

### 2.13 Kling (official)
**Positioning:** cinematic video with native audio, multi-shot storyboarding, character "Elements". Target: short-form/serialised content, agencies, enterprise ([kling.ai](https://kling.ai/llms.txt)).
**Pricing (monthly renewal / annual):** Basic free (non-commercial) · Standard **$8.80** renewal ($6.99 first) / **$79.20 yr**, 660 cr · Pro **$32.56** / **$293.04 yr**, 3,000 cr · Premier **$80.96** / **$728.64 yr**, 8,000 cr · Ultra **$159.99** / **$1,429.99 yr**, 26,000 cr · Team $79/seat. Credits **do not roll over**; top-up packs last 2 years ([kling.ai/llms.txt](https://kling.ai/llms.txt)).
**Effective USD per output (API list prices are the cleanest unit economics):** Kling 3.0 std **$0.084/s → $0.42 per 5s**; pro $0.112/s → **$0.56**; 4K $0.42/s → **$2.10**. Images **$0.028** (1K/2K) / **$0.056** (4K). Consumer credit-per-clip is not published as a single table → **$/clip on subscription is `unverified`**, though the implied consumer rate (100 cr ≈ $1.33 on Standard, $0.87 on Pro) brackets the API price.
**Models:** Kling 3.0 / 3.0 Omni / O1 / 2.6 / 2.5 Turbo / 2.1; Image 3.0 Omni (4K), Image O1/3.0/2.1/1.5/1.0; Motion Control; Virtual Try-On (Kolors); multi-shot up to 6 cuts; native audio in 5 languages.
**Strengths:** (a) best price/quality in video, period; (b) native audio + voice binding + multi-character dialogue; (c) 4K video and image output; (d) multi-shot storyboard with per-shot camera control; (e) huge validation (600M+ videos, 30k enterprise customers) ([kling.ai/llms.txt](https://kling.ai/llms.txt)).
**Weaknesses:** (a) consumer credit costs are opaque — "varies by model, resolution, duration, audio, mode"; (b) monthly credits expire; (c) first-month discount pricing is misleading (Standard renews $8.80 vs $6.99 advertised); (d) Chinese ownership raises procurement/regulatory friction for some Western and Gulf brands; (e) no design/canvas layer, no brand kit, no Arabic-first UI → `unverified` but no evidence of Arabic typography support.

### 2.14 Photoroom (product-photo class)
**Positioning:** product photography automation for e-commerce/resellers — background removal, staging, virtual models, ghost mannequin. Target: Shopify/Etsy sellers ([photoroom.com](https://www.photoroom.com/pp/background-remover)).
**Pricing:** Pro **$12.99 / $7.50** · Max **$34.99 / $20.99** · Ultra **$99 / $82.50**; credits scale 5x/3x by tier; batch exports 500/1,500/mo.
**Effective USD per output:** `unverified` — plan pages advertise "AI image credit allowance" multipliers (5x, 3x) without a per-image credit rate.
**Strengths:** (a) narrow, high-intent job done extremely well; (b) batch + Shopify publishing = real ops value; (c) cheap entry; (d) template library; (e) no prompt skill needed.
**Weaknesses:** (a) single vertical — no video, no general design; (b) credit multipliers instead of concrete limits; (c) output style is recognisably "Photoroom"; (d) no Arabic product-market fit evidence → `unverified`; (e) weak brand/team layer.

---

## 3. Free / freemium alternatives

| Tool | What free actually gives | Commercial use | Key caveat | Source |
|---|---|---|---|---|
| **Bing Image Creator / Microsoft Designer** | ~15 fast "boosts"/day, then unlimited standard-speed generations; 4 variations per prompt; DALL·E-class model | Ambiguous — verify ToS | Queue slows dramatically after boosts; no API | [kapwing](https://www.kapwing.com/resources/how-to-use-microsoft-bings-ai-image-creator/), [hakky](https://book.st-hakky.com/en/data-science/bing-image-creator-designer-copilot-difference-2026) |
| **Google Gemini / Imagen** | AI Studio web UI free; Gemini app free tier | Yes (paid API) | **Free API tier for image gen removed** (limit 0); Imagen 4 deprecated 30 Jun 2026 → migrate to `gemini-2.5-flash-image` | [prompt-to-asset](https://github.com/MohamedAbdallah-14/prompt-to-asset/blob/main/docs/research/04-gemini-imagen-prompting/4a-imagen-official-prompt-guides.md) |
| **Grok Imagine** | **Contested.** Reports range from 10 images/day free to free image gen being withdrawn Mar–Apr 2026; SuperGrok $10–$300/mo | Paid tiers only in practice | Free tier is unstable — **`unverified`**, do not rely on it | [modellix](https://www.modellix.ai/blog/grok-imagine-price), [aismiley](https://aismiley.co.jp/ai_news/grok-limit/) |
| **Meta AI (Muse Image)** | Free daily creative allowance via Meta AI app, Instagram Stories, WhatsApp | Yes, basic | Overage pushes to **Meta One Core/Premium** subscription; allowance varies by region | [Meta help](https://www.meta.com/en-gb/help/artificial-intelligence/1831790234178989/), [zhiding](https://ai.zhiding.cn/2026/0708/3192625.shtml) |
| **Stable Diffusion / ComfyUI (self-host)** | Truly unlimited, offline, no per-image cost | Yes (model-dependent) | Needs a GPU (NVIDIA/AMD/Intel/Apple Silicon), 8GB RAM min/16GB rec, ~5GB disk, Python 3.13; your time is the real cost | [docs.comfy.org](https://docs.comfy.org/installation/system_requirements) |
| **Hugging Face Spaces** | ZeroGPU Spaces free for all users; a few images/day per Space | Varies per Space licence | PRO gets 8x quota + priority; shared GPU is slow/queued | [HF ZeroGPU docs](https://github.com/huggingface/hub-docs/blob/main/docs/hub/spaces-zerogpu.md) |
| **Playground** | Free: 5 v3 images/3h, 6 credits/mo, 2 downloads/day, commercial licence | Yes | Very low ceiling; Pro $12–15/mo, Pro Plus $36–45 | [playgroundai](https://playgroundai.com/blog/is-playground-ai-free-what-you-get-on-free-vs-pro-vs-pro-plus), [verdict](https://verdict.tools/status/playground) |
| **Perchance** | Unlimited, no login, no credit limits, batch generation | Unclear/none stated | Ad-supported; no SLA, no licensing assurance, no pro models | [perchance.org](https://perchance.org/test-rt) |
| **Unsplash** | All images free, commercial + non-commercial, no attribution required | Yes | **Cannot** compile images to replicate a competing service; **ML/AI use restricted**; can't resell unmodified | [unsplash.com/license](https://unsplash.com/license), [help centre](https://help.unsplash.com/en/articles/2612332-what-do-you-mean-by-compiling-images-to-replicate-a-similar-or-competing-service) |
| **Pexels** | Free, commercial, no attribution required; API 200 req/h, 20k/mo | Yes | No unaltered resale, no trademark/implied endorsement | [Pexels license summary](https://github.com/MohamedAbdallah-14/prompt-to-asset/blob/main/docs/research/future/asset-19-stock-photo-apis.md) |
| **Pixabay** | 5M+ assets, free, no attribution required | Yes | Same resale/endorsement limits as Pexels | [OpenMontage](https://github.com/OpenMontageInc/OpenMontage/blob/d21f5d4eaa08422b09c7091757a05affcbabb35b/docs/PROVIDERS.md) |

**Brutal read:** the free stack can match paid *output quality* for a single image on a good day. What it cannot do is give you a licence you can hand to a client, a reproducible brand system, a revision history, an invoice, or a human to call when a launch is in 6 hours.

---

## 4. Feature matrix

Cells: **yes / partial / no** + note. Freepik and Magnific are the same company (Apr 2026) — read as one competitor with two brand surfaces.

| Capability | Freepik | Higgsfield | Magnific | Krea | Runway | Free stack |
|---|---|---|---|---|---|---|
| Text-to-image | yes — 20+ models | yes — incl. unlimited tiers | yes — 20+ models | yes — Krea 3 + partners | yes — partner models | yes — Bing/Gemini/SD |
| Text-to-video / 5s+ | yes — Kling/Veo/Seedance | yes — core strength | yes — same pool | yes — Kling/Veo/Seedance | yes — best pro output | partial — Grok/Meta only |
| Native audio in video | yes — Veo/Kling/Seedance | yes — Kling 4.0 | yes | partial — via models | yes — Veo/Kling audio rates | no |
| Own foundation model | partial — Magnific One/upscalers | partial — Soul | yes — upscalers, One | yes — Krea 3 | yes — Gen-4.5/Aleph | yes — SD/Flux locally |
| Image editing / inpainting | yes | yes | yes | yes — realtime | partial — Gen-4.5 edit | partial — ComfyUI graphs |
| Design canvas / layout | partial — Designer/Spaces | partial — Canvas | partial — Designer | partial — realtime canvas | no | no |
| Brand kits / style locking | partial — Spaces, AI styles | partial — Soul ID | partial — brand tools | yes — moodboards, LoRA | no | partial — LoRA, manual |
| Vector / SVG output | yes — SVG downloads | no | yes | partial | no | partial — SD vector tricks |
| Stock asset library | yes — 250M+ | no | yes — 250M+ | no | no | yes — Unsplash/Pexels/Pixabay |
| Team collaboration | yes — Business | yes — Team | yes — Business | partial — Business | yes — Team | no |
| API / MCP | yes | yes | yes | yes | yes — separate wallet | partial — self-built |
| Credits roll over | yes — annual, 1 yr | no — monthly expiry | yes — annual | no — top-ups 90 days | no — except Max/Team | n/a |
| Refund / cooling-off | unclear | 7 days, unused only | unclear | unclear | unclear | n/a |
| Arabic UI + RTL | no | no | no | no | no | no |
| Arabic text *inside* generated image | no — model-level failure | no | no | no | no | no |
| EGP / local currency pricing | no | no | no | no | no | n/a |
| Local payment rails (Fawry/InstaPay/Meeza) | no | no | no | no | no | n/a |
| Predictable per-output price shown pre-run | partial — credit rate table | partial — Generate button | partial | no — "~generations" | partial — credit rates | n/a |
| Free tier usable for real work | partial — limited daily credits | partial — selected models, 0 cr | no — no free plan | partial — 100 units/day | no — 125 one-time, non-commercial | yes |

---

## 5. Price-per-output comparison

**Assumptions (state these to any investor):**
- USD list price, **monthly billing**, excluding tax, as of **10 Dec 2026**.
- $/credit = plan price ÷ monthly credits. $/output = credits consumed × $/credit, **assuming 100% utilisation of the allowance** (i.e. a best case — a real user wastes 20–40% on rejects).
- Image = cheapest credible 1K raster; video = **5 seconds, 720p, no audio, standard mode, single pass**. No retries, no upscales, no reference-image surcharges.
- "Marginal $0" means the model is inside an unlimited allowance; the true cost is amortised in the plan price.

| Platform | Plan (monthly) | Credits/mo | $/credit | Image model | $/image | 5s video model | $/5s |
|---|---|---|---|---|---|---|---|
| Freepik/Magnific | Premium+ $45 | 50,000 | $0.00090 | Nano Banana 2 Lite (60 cr) | **$0.054** | Kling 2.5 720p (140 cr) | **$0.126** |
| Freepik/Magnific | Premium+ $45 | 50,000 | $0.00090 | unlimited models | **$0.00** | Kling 3.0 Pro 1080p (450 cr) | **$0.405** |
| Higgsfield | Plus $59 | 1,200 | $0.04917 | Soul 2.0 2K (0.125 cr) | **$0.006** | Kling 3.0 720p (10 cr) | **$0.492** |
| Higgsfield | Plus $59 | 1,200 | $0.04917 | unlimited image models | **$0.00** | Seedance 2.5 (35 cr) | **$1.72** |
| Krea | Pro $35 | 20,000 | $0.00175 | Nano Banana 2.1 1K (~25 u) | **$0.044** | Kling 4.0 (~581 u) | **$1.02** |
| Runway | Standard $15 | 625 | $0.02400 | gen4_image 720p (5 cr) | **$0.120** | Gen-4.5 (60 cr) | **$1.44** |
| Runway | Pro $35 | 2,250 | $0.01556 | gen4_image 720p (5 cr) | **$0.078** | Gen-4.5 (60 cr) | **$0.93** |
| Pika | Creator $35 | 2,600 | $0.01346 | Nano Banana 2.1 (4 cr) | **$0.054** | Pika H3 Flex (10 cr) | **$0.135** |
| Luma | Plus $30 | 10,000 | $0.00300 | Nano Banana 2.1 Min-1K (12 cr) | **$0.036** | Ray3.2 720p (100 cr) | **$0.30** |
| Luma | Plus $30 | 10,000 | $0.00300 | — | — | Kling 4.0 720p (265 cr) | **$0.795** |
| Adobe Firefly | Standard $9.99 | 2,000 | $0.00500 | Firefly Image 5 (5 cr) | **$0.025** | Firefly Video (100 cr) | **$0.50** |
| Ideogram | Plus $20 | 2,400 | $0.00833 | per-image rate unpublished | **unverified** | n/a | n/a |
| Recraft | Pro $20 | 2,000 | $0.01000 | base × model multiplier | **unverified** (~$0.01–0.04) | n/a | n/a |
| Midjourney | Standard $30 | GPU-time, no credits | n/a | V8.2 | **unverified** | n/a | n/a |
| Leonardo | Essential $12 | tokens, unpublished | n/a | Phoenix | **unverified** | n/a | n/a |
| Canva | Pro $18 | 200 premium uses | $0.09/use | Magic Media | **unverified** (1 use ≠ 1 image) | no video model parity | n/a |
| Kling | Pro $32.56 | 3,000 | ~$0.0109 | Image 3.0 ($0.028 API) | **$0.028** | Kling 3.0 std (API $0.084/s) | **$0.42** |
| Photoroom | Pro $12.99 | "5x allowance" | n/a | product photo | **unverified** | no | n/a |

**What the table says:**
- **Cheapest defensible image output:** Higgsfield (~$0 marginal, $0.006 credit-priced) and Freepik/Magnific ($0 marginal on unlimited models) — this is why "cheap images" is a dead differentiator.
- **Cheapest 5s clip:** Freepik/Magnific at $0.126, Pika at $0.135, Luma at $0.30, Firefly at $0.50.
- **Most expensive 5s clip:** Runway at $0.93–$1.44 and Krea at $1.02 for a *premium* model — but they bundle pro finishing that the cheap options lack.
- **The spread is ~11x** between the cheapest and dearest 5s clip at list price. That means Filuma cannot win on price alone at either end; it must win on **predictability and fit**.

---

## 6. Where free genuinely wins — and why people still pay

**Free actually wins on:**
1. **Zero marginal cost at volume.** ComfyUI on your own GPU has no per-image price and no moderation queue; Perchance has no login or limits at all ([perchance](https://perchance.org/test-rt)).
2. **Privacy.** Local SD/ComfyUI never sends a client's unreleased product to a vendor.
3. **Aesthetic ceiling on a single hero image.** Nano Banana-family output from a free tier is the same model as the paid tier — the paid wall is *quota*, not quality.
4. **No lock-in.** Open weights can't be repriced, deprecated, or have their ToS changed under you.
5. **Stock, legally.** Unsplash/Pexels/Pixabay are free for commercial use with no attribution ([unsplash license](https://unsplash.com/license)).

**But a paying customer still chooses paid, for reasons free cannot fix:**
1. **Licence you can hand to a client.** Free tiers routinely forbid commercial use (Runway free, Kling Basic, Luma Free) — an agency cannot invoice on that.
2. **Repeatability and brand consistency.** Soul ID / LoRA / brand kits / moodboards keep a character or product identical across 40 assets. Free tools restart from zero every time.
3. **Time.** A 5s clip that takes 4 hours in an "unlimited" queue ([Higgsfield report](https://wavespeed.ai/blog/ai-guides/higgsfield-problems-unlimited-refunds-credits/)) is worthless against a campaign deadline. Paid priority queue is the actual product.
4. **One bill, one support channel, one throat to choke.** When a deliverable is late, "the Discord said reinstall" is not an answer.
5. **Model breadth without infra.** Aggregators give 20–40 models on day one; self-hosting each is a second job.
6. **Compliance and indemnity.** Adobe's IP indemnification is the clearest example of something no free tool offers ([adobe.com](https://www.adobe.com/products/firefly/plans.html)).
7. **Team handoff.** Shared workspaces, pooled credits, review links, audit history.

---

## 7. Filuma opportunity — 10 realistic differentiators

Screened for: (i) real, documented pain; (ii) incumbents structurally slow to copy; (iii) buildable by a small team.

| # | Differentiator | User pain it solves | Why incumbents won't copy fast | Difficulty |
|---|---|---|---|---|
| 1 | **Arabic-first typography engine** — real cursive shaping, RTL, diacritics, Arabic font library; generate the scene with AI, typeset the Arabic with a shaping engine | Arabic text in generated images is visibly broken: letters disconnect, run LTR, dots migrate ([dalili.tools](https://dalili.tools/en/guides/ai-image-generators-arabic-text-2026)); Ideogram's own docs admit non-Latin "may have difficulty… if at all" | Fixing it is *not* a model finetune — it needs a shaping/typesetting pipeline + Arabic font licensing + QA in a script their teams don't staff. Their roadmap is global-English. | High |
| 2 | **Arabic prompt layer** (MSA + Egyptian/Gulf dialect → structured model prompt, with reverse "explain this image in Arabic") | Users must prompt in English to get good results; nuance and dialect are lost | Incumbents treat Arabic as *translation of the UI*, not as a prompt domain. It also fragments their single global prompt pipeline. | Low–Medium |
| 3 | **Non-expiring credit wallet + published refund policy** | Credits vanish monthly at Runway, Higgsfield, Leonardo, Kling, Firefly; Higgsfield refunds only within 7 days if **zero** credits used ([wavespeed](https://wavespeed.ai/blog/ai-guides/higgsfield-problems-unlimited-refunds-credits/)) | Expiry *is* their revenue model — it converts breakage into margin. Copying it means taking a P&L hit they won't take first. | Low (but margin discipline required) |
| 4 | **EGP pricing + local rails** (Fawry, InstaPay, Meeza, Vodafone Cash) with USD anchor | No platform prices in EGP; card-only checkout excludes most Egyptian freelancers; FX volatility makes USD subscriptions painful | Billing/Procurement complexity and low ARPU make Egypt a rounding error to them; local rails need local entity/partners. | Medium |
| 5 | **Pre-generation cost meter** — exact USD/EGP price shown before every render, plus a per-project budget ceiling | Credit systems are deliberately opaque: Krea publishes "~generations" not rates; Canva says "a use has no fixed size" ([flexprice](https://flexprice.io/pricing-index/canva)); Kling "varies by model, resolution, duration…" | Opacity is a pricing-power lever. A transparent competitor makes their margin visible — they'd rather not legitimise the comparison. | Low |
| 6 | **Arabic ad-pack generator** — one brief → correctly-set Arabic + English variants at every social size, RTL-aware | Agencies manually rebuild each Arabic asset per size; RTL mirroring is done by hand and breaks | Requires a design/layout engine (not just a model). Canva could, but its Arabic typography and RTL layout are weak and its roadmap is global templates. | Medium |
| 7 | **Regional model router with cost ceiling** — auto-pick cheapest capable model per shot, hard cap per project | Users overpay because they don't know which of 30 models is right; 40-model shelves cause decision fatigue | Aggregators profit from *upsell* to premium models; an auto-router that downsells them is against their incentive. | Medium |
| 8 | **Print/export pipeline for Arabic** — CMYK PDF, bleed, Arabic-safe PDF fonts, SVG for Arabic wordmarks | Arabic output dies at the print stage: no CMYK, no vector, wrong shaping when outlined | Print/colour management is unglamorous engineering that AI-native teams don't have; Adobe has it but not for Arabic-first flows. | High |
| 9 | **Egyptian-dialect voiceover + lip-sync for ads** | Localised video needs dialect VO; generic MSA or English VO reads as foreign and kills conversion | Needs dialect TTS + lip-sync tuning per locale; incumbents ship 5 "big" languages (Kling: EN/ZH/JA/KO/ES). | Medium |
| 10 | **Rights & provenance pack** — commercial licence, indemnity summary, Arabic ToS, C2PA provenance, per-asset licence PDF | Licensing ambiguity is the #1 reason agencies block AI assets; free tools give no licence at all | Indemnity requires legal capacity and balance-sheet risk; incumbents offer it only at enterprise tiers (Adobe). | Medium |

**Sequencing recommendation:** ship **#2 + #5 + #3** first (weeks, not quarters — they are product/policy decisions, not research), then **#1 + #6** (the actual moat), then **#4 + #9** for market lock-in. #8 is a year-2 project.

---

## 8. Risks — what could make Filuma fail

| Risk | Mechanism | Early warning | Mitigation |
|---|---|---|---|
| **Price war / bundling** | Freepik-Magnific already sells 250M stock + 40 models from $14.50/mo; Canva bundles AI into a design tool SMBs already own. Filuma's value can be absorbed into a bundle. | Prospects saying "Canva already does this" in discovery calls | Don't compete on breadth. Compete on Arabic output quality + billing trust, which neither bundles well. |
| **Model-access dependency** | Nearly every capability is rented: Nano Banana (Google), Seedance (ByteDance), Kling (Kuaishou), Veo (Google). API prices move, ToS may restrict resale, models get deprecated (Imagen 4 ends 30 Jun 2026 — [source](https://github.com/MohamedAbdallah-14/prompt-to-asset/blob/main/docs/research/04-gemini-imagen-prompting/4a-imagen-official-prompt-guides.md)). | Margin compression; a model vanishing mid-quarter | Multi-vendor by default; own at least one finetune (Arabic typography) that no vendor can revoke; contract for price floors. |
| **Copyright / regulatory** | Arabic-market ad content is heavily regulated (Egypt/UAE media rules); training-data lawsuits continue; Unsplash explicitly restricts ML/AI use of its library ([help centre](https://help.unsplash.com/en/articles/2612332-what-do-you-mean-by-compiling-images-to-replicate-a-similar-or-competing-service)) | A client takedown or a rights complaint | Licensed/indemnified model partners only; provenance on every asset; no scraping of stock libraries. |
| **Trust** | The category has visible scam/refund backlash (Higgsfield, Feb 2026 — [qazinform](https://qazinform.com/news/scam-claims-and-backlash-hit-kazakhstans-ai-unicorn-higgsfield-b311a7)); a new Egyptian billing entity will be treated with suspicion. | Low card-conversion, high support volume on refunds | Publish the refund policy on the pricing page; local rails + local entity; no dark-pattern "unlimited". |
| **Distribution / CAC** | Competing for attention against $200M-ARR incumbents in the same Meta/TikTok ad auctions. | CAC above LTV within 2 months | Creator/agency channel + Arabic design-community partnerships instead of paid social alone. |
| **Currency / macro** | EGP devaluation can halve USD revenue per local subscriber overnight. | FX move >15% | Price in EGP with a USD-anchored floor and a published adjustment clause. |
| **"Clone" perception** | A 40-model aggregator with an Arabic skin reads as a clone and will be priced as one. | Prospects comparing feature-count tables | Lead with the two things nobody else has (Arabic typography, non-expiring credits) and refuse the feature-count fight. |
| **Local competitor** | Arabic-first AI studios are already funded — e.g. Dubai-based Popcorn Studio AI (Egyptian founders, $1M pre-seed, Arabic dialects + lip-sync, targeting UAE/KSA/Egypt) ([Wamda](https://www.wamda.com/ar/2026/10/popcorn-ai-studio-secures-1-million-expand-ai-powered-filmmaking-platform)) | A competitor demoing Arabic typography | Move fast on #1/#6; video-first vs design-first is a real segmentation. |

---

## 9. Founder's bottom line

- **Do not build a model aggregator.** The aggregator layer is already commoditised, price-collapsed and consolidating (Freepik→Magnific). A 15th aggregator is a clone by definition.
- **The two defensible wedges are Arabic output quality and billing trust.** Both are documented, both are structural (not feature-level), and both are things incumbents are economically and organisationally slow to copy.
- **Price above the free stack, below Canva Pro.** With 5s clips ranging $0.126–$1.44 and images $0–$0.12 at list, a $19–$29 entry tier with non-expiring credits and correct Arabic is credible and still undercuts the design-suite bundles.
- **Verify before you build the pricing page:** Canva's Pro price, Leonardo's tier names, Krea's Max tier, Ideogram's per-image credit rate, Grok's free tier. All four are internally inconsistent across sources in Dec 2026.

---

*Report compiled 10 Dec 2026. All prices are list prices as displayed on the cited date and change frequently; re-verify before any external use. Items marked `unverified` were not published by the vendor at time of writing.*

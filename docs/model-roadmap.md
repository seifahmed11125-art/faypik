# Filuma · Model verification and launch sequence
14 December 2026 · Public documentation review only. No API calls, weights, trials or invoices. These are candidate endpoints offered by fal, not a claim that every region has the same release. Reference rates are USD provider costs, never a Filuma quote. Prefer the individual endpoint over older comparison articles. Recheck immediately before approval.

## Eight cloud candidates in order of value to test

| Candidate and exact fal endpoint | Customer job | Billing basis and decision |
|---|---|---|
| 1 · [FLUX 3 Klein](https://fal.ai/models/blackforestlabs/flux-3/klein/edit-image) | Fast product variations | $0.009 per 1K output, $0.014 at 2K. Same rates for [text generation](https://fal.ai/models/blackforestlabs/flux-3/klein/text-to-image). Start with this predictable baseline. |
| 2 · [Nano Banana 2.1](https://fal.ai/models/google/nano-banana-2.1/edit) | Preserve a product across scenes | Per million tokens $1.764 input text or image, $8.823 text/thinking output, $35.294 image output. Bound reasoning and references before quoting. |
| 3 · [GPT Image 2.6 Flare](https://fal.ai/models/openai/gpt-image-2.6/flare/edit) | Follow art direction and revise campaign copy | Per million text tokens $5 input / $10 output, image $8 input / $30 output. Cached text/image inputs $1.25/$2. Validate Arabic lettering. |
| 4 · [Seedream 5.5](https://fal.ai/models/bytedance/seedream/v5.5/edit) | Batch reference compositions | $0.03 at 1K or 1.5K, $0.0525 at 2K, $0.1185 at 4K, plus $0.012 per reference **for each output**. Four 1K edits with two inputs would cost $0.216. |
| 5 · [Recraft V4.1 Vector](https://fal.ai/models/fal-ai/recraft/v4.1/text-to-vector) | SVG icons and identity work | $0.08 per image. Sanitize SVGs and isolate previews before accepting vector files. [Pro](https://fal.ai/models/fal-ai/recraft/v4.1/pro/text-to-vector) costs $0.30. |
| 6 · [Wan 3.0 Prime](https://fal.ai/models/alibaba/wan-3.0-prime/image-to-video) | Product motion previews | $0.068 / $0.14 / $0.28 per output second at 480p / 720p / 1080p. Five seconds at 480p costs $0.34. Distinct from existing Wan 2.2. |
| 7 · [Veo 3.1 Fast](https://fal.ai/models/fal-ai/veo3.1/fast) | Short text-to-video ads | 720p or 1080p costs $0.10/s silent and $0.15/s with sound. 4K costs $0.30/$0.35 per second. Explicit audio selection required. |
| 8 · [Kling 4.0 Flash](https://fal.ai/models/kling/v4/flash/image-to-video) | Fast 720p product animation | $0.094 per output second. Hold until account access is confirmed. The [family page](https://fal.ai/kling-4) still describes API availability as pending despite published endpoints. |

These are complementary **test priorities**, not popularity rankings. Benchmark the first two against existing editing workflows first. Keep overlapping alternatives closed unless quality, conversion and margins justify them. Keep current sandbox tools for background removal and enlargement. Do not offer masking, expansion, relighting, mockups or identity consistency until the precise controls have passed representative tests.

## Alternatives and constraints

- [Nano Banana Pro editing](https://fal.ai/models/fal-ai/nano-banana-pro/edit) costs $0.15 per image, double at 4K, with separate search charges. [GPT Image 2.6 Sunburst](https://fal.ai/models/openai/gpt-image-2.6/sunburst/edit) uses the same token rates as Flare but output token counts vary. [FLUX 3 Image](https://fal.ai/models/blackforestlabs/flux-3/text-to-image) costs $0.048 at 1K and $0.10 at 2K per generated image. Compare final artwork quality before adding these.
- [Kling 4.0](https://fal.ai/models/kling/v4/image-to-video) lists $0.157/$0.235/$0.549 per second at 720p/1080p/4K. HDR adds $0.047/s at 1080p or $0.078/s at 4K. [Hailuo 2.3 Pro](https://fal.ai/models/fal-ai/minimax/hailuo-2.3/pro/image-to-video) animates a still at $0.49 per video generation. Avoid treating that as a per-second price.
- [Seedance 2.5](https://fal.ai/models/bytedance/seedance-2.5/reference-to-video) enables multi-reference motion. Per thousand tokens $0.0214 at 480p/720p, $0.0234 at 1080p, $0.0094 at 4K. Video references add input duration and multiply the rate by 0.6. [Flash](https://fal.ai/models/bytedance/seedance-2.5/flash/reference-to-video) lists $0.014 per thousand with a 0.614 multiplier for video input. Reject estimates without verified input and output token bounds.

**Commercial gate.** The provider marks the reviewed endpoints for commercial use. The [platform terms](https://fal.ai/legal/terms-of-service) distinguish customer applications from prohibited resale of service rights. The [API terms](https://fal.ai/legal/api-services) also govern end users. Confirm the specific application, territories, downstream model conditions, data retention, input rights and end-user policies before launch. No blanket redistribution or merchant clearance. Keep server-side quotes, budget caps, idempotency, refunds and explicit confirmation. No automatic top-ups. Current development spend $0, validation ceiling $50 with separate approval required.

## Local shortlist

Model file sizes below exclude the runtime and working memory. All three are candidates for zero paid inference on the user's device. None is installed or benchmarked. The free production paths today are browser editing, cropping, resizing, conversion and compression.

| Priority | Source and first-use file | Rights and device test |
|---|---|---|
| 1 · Portrait matting | [MODNet](https://github.com/ZHKKKe/MODNet) · [quantized ONNX, 6.63 MB](https://huggingface.co/Xenova/modnet/tree/main/onnx) | Apache-2.0 covers models and code, excludes demo GIFs. Test WASM first on phones. Evaluate hair edges and backgrounds. |
| 2 · Enlargement | [Swin2SR classical ×2](https://huggingface.co/caidas/swin2SR-classical-sr-x2-64) · [quantized ONNX, 21.5 MB](https://huggingface.co/Xenova/swin2SR-classical-sr-x2-64/tree/main/onnx) | Apache-2.0 model cards. Test small overlapping tiles in WASM and check seams, speed and memory before larger exports. |
| 3 · General cutouts | [BiRefNet Lite](https://huggingface.co/ZhengPeng7/BiRefNet_lite) · [FP16 ONNX, 115 MB](https://huggingface.co/onnx-community/BiRefNet_lite-ONNX/tree/main/onnx) | MIT model cards. Prefer desktop WebGPU with shader-f16. Verify graph support and headroom before download. The current cloud BiRefNet is separate and chargeable. |

Apache-2.0 and MIT permit commercial use subject to their conditions. Pin revisions and hashes, include licenses, retain attribution and applicable notices, mark modifications and confirm conversion provenance before redistribution.

- [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) uses BSD-3-Clause for its project. Verify a specific weight and browser export separately. [GFPGAN](https://github.com/TencentARC/GFPGAN) uses Apache-2.0 but review StyleGAN, face detection and restoration assets independently. [DDColor](https://github.com/piddnad/DDColor) lists Apache-2.0. Confirm checkpoint terms, conversion and peak memory before colorization. No approved browser packages for these three.
- [Tiny-SD](https://huggingface.co/segmind/tiny-sd) is a distilled generation model under CreativeML Open RAIL-M with use restrictions. Its [repository](https://huggingface.co/segmind/tiny-sd/tree/main) is about 1.06 GB. Defer for size, downstream rights review and lack of mobile validation.
- Prefer [Transformers.js](https://huggingface.co/docs/transformers.js/en/guides/webgpu) for supported pipelines and [ONNX Runtime Web](https://onnxruntime.ai/docs/get-started/with-javascript/web.html) for direct sessions. Probe adapter, required features, buffer limits, WASM operators and storage quota. The [WASM32 4 GB ceiling](https://onnxruntime.ai/docs/tutorials/web/large-models.html) is not available RAM. A single 1024² RGB float32 tensor already needs 12 MiB, excluding intermediate tensors. Minimum device RAM remains unverified.
- Obtain explicit opt-in with file size, cache verified versions locally with removal controls, process off the UI thread and release sessions on exit. Fail locally on unsupported devices or memory pressure. Never send an image to a cloud fallback.

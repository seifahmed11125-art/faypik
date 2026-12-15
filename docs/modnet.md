# Milestone 5A · MODNet local portrait review

Experimental, loopback only. No public release. No inference API, provider key, credits, cloud fallback or migration. The default workflow uses full precision. Only portraits were evaluated.

## Reproduce

1. From the checkout with dependencies installed, use Node 22+, curl and tar. Run `node scripts/setup-modnet.mjs` once before starting the local server. The installer downloads public files only, verifies the npm archive by SHA-512 and checks the weights and notices by SHA-256. Existing verified files in `backups/modnet-review` are reused. The installer archive is larger than the browser payload. A hash mismatch stops setup. Inspect the named cached file before replacing it.
2. Start the existing preview on loopback. Open `/en/tools?model=modnet` or `/ar/tools?model=modnet` under Free Tools. Selection checks image dimensions. Remove background starts a dedicated module worker. Cancel and clear terminates it and drops the photo. The slider reveals the original from the left. Solid preview does not alter the PNG. Save to Creative Canvas explicitly persists a local design in the current verified browser scope.
3. Run `npm test -- tests/portrait.spec.ts tests/isolation.spec.ts tests/tools.spec.ts tests/canvas.spec.ts` against the local server. The real model and corrupt-weight cases skip on an unprovisioned checkout. Run setup first and verify no skips.
4. Optional `node scripts/setup-modnet.mjs --compare` also stages the smaller model and downloads the two public-domain test photos to the ignored review folder. Use the same local worker with a File and a boolean comparison flag, e.g. `worker.postMessage({file,quantized:true})` in a local browser harness. The UI never selects this variant. Compare the final message's png, inference and total fields. No user input belongs in public assets, fixtures or Git.

## Model and runtime

[MODNet by Ke et al.](https://github.com/ZHKKKe/MODNet#license) explicitly covers models under Apache-2.0 and excludes its demo GIFs. [Xenova's ONNX release](https://huggingface.co/Xenova/modnet/tree/fa2fa546052fba4c08921230a26cc69a333fca12) declares Apache-2.0 and points to that project. We verified the published LFS objects, not a reproducible chain from an identified original PyTorch checkpoint. Resolve that conversion provenance and complete license review before public distribution.

| Unmodified artifact | Bytes | SHA-256 |
|---|---:|---|
| model.onnx | 25,888,640 | 07c308cf0fc7e6e8b2065a12ed7fc07e1de8febb7dc7839d7b7f15dd66584df9 |
| model_quantized.onnx | 6,632,188 | 92e49898c3e05a6d7a944fc67a8cb87c4aad754ffb6ebd949528c7d1105fee3a |

Follow [Apache 2.0 section 4](https://www.apache.org/licenses/LICENSE-2.0#redistribution). Supply the license, retain applicable attribution and notices including any upstream NOTICE, and mark modified files. No separate NOTICE found at these model sources. No endorsement or trademark rights implied. Setup places the upstream license, Microsoft ONNX Runtime MIT license and ThirdPartyNotices alongside the assets. Preserve them. Keep ignored public/modnet-assets out of releases, including directory-based deployment bundles.

[ONNX Runtime Web](https://onnxruntime.ai/docs/tutorials/web/) 1.22.0, single-threaded WASM SIMD only. JS glue plus WASM total 11,279,369 bytes uncompressed. First use loads about 37.17 MB including FP32 from the local origin. Only the worker permits WASM compilation. Cache Storage holds public weights when available, checked again by SHA-256 on every read. No automatic retry. The model and runtime stay out of application bundles. Secure context, Web Crypto, module workers, createImageBitmap and OffscreenCanvas with PNG encoding required. Tested in desktop Chrome on Windows. Mobile viewport tests do not establish phone performance. No WebGPU, Safari or low-memory device qualification.

[Processor](https://huggingface.co/Xenova/modnet/blob/fa2fa546052fba4c08921230a26cc69a333fca12/preprocessor_config.json) and [model card](https://huggingface.co/Xenova/modnet/blob/fa2fa546052fba4c08921230a26cc69a333fca12/README.md) specify RGB, 1/255 rescaling, mean and standard deviation 0.5 per channel, and single-channel foreground matte. We use float32 NCHW, short side 512 with a local long-side ceiling of 896 and multiples of 32. The continuous mask is resampled to decoded dimensions and multiplied into existing alpha. PNG export preserves oriented raster size, not original metadata.

Input caps are 12 MiB, 6 MP, 4096 px per edge and 4:1. JPEG and PNG only. Very long headers can be rejected. Working memory exceeds download size, with about 24 MB per full 6 MP RGBA surface plus model activations and decoder memory. Slow devices can hit the 90-second timeout. Worker termination and object URL revocation release references on clear, replacement, scope changes and unmount. Browser memory reclamation is not secure erasure. Canvas persistence is scoped IndexedDB, not protection against same-origin code or local profile access.

## Measured sample review

Desktop Chrome, single runs in a local development preview. Each cell gives inference / worker start-to-PNG in milliseconds. Timings include varying cache states and exclude UI, worker script startup and setup. No network download benchmark or ground-truth accuracy score.

| Input | FP32 | Quantized | Visual inspection |
|---|---:|---:|---|
| Filuma concept-1, warm side light, 508 × 508 | 967 / 1589 | 1047 / 1389 | FP32 retained more flyaways. Fine strands and pale fabric edges still soften. Quantized retained background and cut into the shoulder. |
| [NASA astronaut](https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.astronaut), 512 × 512 | 967 / 1234 | 999 / 1275 | FP32 preserved helmet and suit. Quantized removed most of the helmet and part of the torso. |
| [Official White House portrait, Pete Souza](https://commons.wikimedia.org/wiki/File:President_Barack_Obama.jpg), resized to 1200 × 1499 | 1211 / 1647 | 1222 / 1579 | Both isolated the jacket from flags and curtains. Inspect low-contrast grey hair for feathering. |

Public-domain test photos used locally only. All six PNGs matched source dimensions and had alpha. No general object claims. Review more diverse hair textures, difficult backlighting, and real mobile devices before considering wider availability.

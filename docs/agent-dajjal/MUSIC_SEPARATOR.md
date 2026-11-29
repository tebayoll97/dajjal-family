# Agent Dajjal — Vocal & Instrument Separator

## Product behavior
- Public routes: \`/id/tools/music-separator\` and \`/en/tools/music-separator\`. Legacy \`/df/agent-dajjal/tools/music-separator\` redirects to the localized route.
- Processing runs in the browser using \`@audio/neural-separate\`, \`@audio/neural-runtime\`, ONNX Runtime Web, and the SCNet model. The source audio is not sent to an application API.
- Model: SCNet compact ONNX, approximately 13 MB, fetched from the pinned \`audiojs/scnet\` Hugging Face revision and SHA-256 checked by the separation library.
- SCNet weights are MIT-licensed. Package and model references are listed below.
- Input: browser-decodable MP3, WAV, M4A, AAC, OGG, or FLAC; max 25 MiB and max 180 seconds.
- Output: vocals and instrumental residual as stereo 16-bit WAV at 44.1 kHz. Preview is available before the explicit download action.
- The instrumental output is the input mix minus the extracted vocal stem.
- WebGPU is preferred when the runtime reports a usable adapter; if WebGPU session initialization/inference fails, the client retries once with WASM.
- The model is cached through the browser Cache API under \`audio-neural\`; the browser may evict cached data according to its own storage policy.

## Project history
- History is stored in browser IndexedDB, not in Supabase or a server.
- Up to five completed projects are retained per browser profile. Saving a sixth removes the oldest entry.
- Each history entry stores the original filename, timestamp, duration, input size, and both output WAV blobs so the project can be previewed and downloaded again.
- Each entry has an individual delete action with confirmation.
- Clearing browser site data, using another browser/device/profile, or storage eviction can remove local history. No cross-device sync is promised.
- If IndexedDB quota is exceeded, the current result remains previewable/downloadable in the open page, but that project cannot be added to history.

## Resource and UX safeguards
- Duration and file-size limits reduce the chance of oversized decode allocations on mobile devices.
- Audio decoding is performed once in the page; decoded channel buffers are transferred (not cloned) to a dedicated module Web Worker for model inference. WAV encoding also runs in the worker so large PCM-to-WAV loops do not block the page thread.
- SCNet inference runs in the worker so ONNX Runtime computation does not occupy the page's main JavaScript thread.
- SCNet complex-spectrogram segmentation uses `step: 0.5` instead of the library's denser `0.25` default, reducing overlapping inference work with a small documented quality trade-off.
- Model bytes are fetched through the runtime's Cache API integration in the worker; the page does not keep a second model-byte copy.
- The page locks document scrolling and switches to a focused processing screen while the worker is active. Previous inline overflow/touch styles are restored when processing ends.
- WebGPU remains preferred when available; a worker-side WebGPU failure retries with WASM.
- Model download, worker-reported separation chunk, and output-encoding stages are shown. A long-running individual chunk may keep the percentage unchanged until that chunk completes.
- All UI strings are bilingual through the existing LanguageProvider (\`/id\` and \`/en\`).
- Shared Card, Button, Badge, Alert, ProgressBar, SvgIcon, ConfirmDialog, AudioPlayer, EmptyState, Link, PageHeader, and SectionHeader components are used. Styling consumes existing semantic tokens from the four global foundation stylesheets.

## Model and runtime references
- \`@audio/neural-separate\` 0.7.1 — MIT package: https://www.npmjs.com/package/@audio/neural-separate
- \`@audio/neural-runtime\` 0.2.1 — MIT package: https://www.npmjs.com/package/@audio/neural-runtime
- SCNet model card and license: https://huggingface.co/audiojs/scnet
- Runtime source separation and browser backend docs: https://github.com/audiojs/neural

## Verification checklist
- [ ] Production build completes with the pinned package versions.
- [ ] Both localized routes return successfully and metadata/hreflang are correct.
- [ ] First model download and subsequent Cache API hit are verified.
- [ ] A supported audio fixture produces both non-empty WAV stems.
- [ ] Vocal and instrumental previews play to completion.
- [ ] Both WAV downloads open and have expected duration.
- [ ] Six completed projects leave only the newest five.
- [ ] Deleting one history item removes only that project.
- [ ] Mobile Android memory/performance and WebGPU/WASM fallback are tested.
- [ ] Verify worker bundling and ONNX Runtime WASM asset loading in production Android browsers.
- [ ] Compare output quality and processing time using the same audio fixture before/after the `step: 0.5` optimization.
- [ ] Verify scroll lock restoration after success, worker error, decode error, and navigation/unmount.
- [ ] Light/Dark and ID/EN visual QA is completed.

Build success alone does not count as a real audio-separation or browser QA pass.

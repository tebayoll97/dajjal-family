import separate from "@audio/neural-separate";
import { backends, fetchModel } from "@audio/neural-runtime";

const MODEL_URL = "https://huggingface.co/audiojs/scnet/resolve/e71bcdb42bce1d62b7fae25ba90fcbcf90f73f46/scnet.int8.onnx";
const MODEL_CACHE_NAME = "audio-neural";
const MODEL_STEP = 0.5;

function post(id, type, detail = {}, transfer = []) {
  self.postMessage({ id, type, ...detail }, transfer);
}

async function warmModel(id) {
  post(id, "progress", { stage: "model-download", loaded: 0, total: 0 });
  let modelBytes = await fetchModel(MODEL_URL, {
    progress: ({ loaded, total }) => {
      post(id, "progress", { stage: "model-download", loaded, total });
    },
  });
  const size = modelBytes.byteLength;
  modelBytes = null;
  post(id, "progress", { stage: "model-download", loaded: size, total: size });
}

async function separateAudio(id, channels) {
  await warmModel(id);
  post(id, "progress", { stage: "model-ready" });

  const available = await backends();
  const preferred = available.includes("webgpu") ? "webgpu" : "wasm";
  post(id, "progress", { stage: "backend", backend: preferred.toUpperCase() });

  const run = (device) => separate(channels, {
    sampleRate: 44100,
    model: "scnet",
    targets: ["vocals"],
    device,
    chunk: 11,
    overlap: 2,
    step: MODEL_STEP,
    progress: ({ chunk, totalChunks }) => {
      post(id, "progress", { stage: "separating", chunk, totalChunks });
    },
  });

  try {
    return { ...(await run(preferred)), backend: preferred.toUpperCase() };
  } catch (error) {
    if (preferred !== "webgpu") throw error;
    post(id, "progress", { stage: "fallback" });
    return { ...(await run("wasm")), backend: "WASM" };
  }
}

self.onmessage = async (event) => {
  const { id, channels: channelBuffers } = event.data || {};
  if (!id || !Array.isArray(channelBuffers) || !channelBuffers.length) return;

  try {
    const channels = channelBuffers.map((buffer) => new Float32Array(buffer));
    const result = await separateAudio(id, channels);
    const vocals = result.stems?.vocals;
    const residual = result.residual;
    if (!vocals?.length || !residual?.length) throw new Error("SEPARATION_OUTPUT_MISSING");

    const transfer = [...vocals, ...residual].map((channel) => channel.buffer);
    post(id, "result", {
      vocals: vocals.map((channel) => channel.buffer),
      residual: residual.map((channel) => channel.buffer),
      sampleRate: result.sampleRate || 44100,
      backend: result.backend,
    }, transfer);
  } catch (error) {
    post(id, "error", { error: error?.message || "SEPARATION_FAILED" });
  }
};

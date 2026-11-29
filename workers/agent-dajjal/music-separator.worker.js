import separate from "@audio/neural-separate";
import { backends, fetchModel } from "@audio/neural-runtime";

const MODEL_URL = "https://huggingface.co/audiojs/scnet/resolve/e71bcdb42bce1d62b7fae25ba90fcbcf90f73f46/scnet.int8.onnx";
const MODEL_CACHE_NAME = "audio-neural";
const MODEL_STEP = 0.5;

function encodeWav(channels, sampleRate) {
  const count = Math.max(1, Math.min(2, channels.length));
  const length = channels[0].length;
  const dataSize = length * count * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const write = (offset, value) => {
    for (let index = 0; index < value.length; index += 1) view.setUint8(offset + index, value.charCodeAt(index));
  };
  write(0, "RIFF");
  view.setUint32(4, dataSize + 36, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, count, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * count * 2, true);
  view.setUint16(32, count * 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let index = 0; index < length; index += 1) {
    for (let channel = 0; channel < count; channel += 1) {
      const sample = Math.max(-1, Math.min(1, channels[channel]?.[index] ?? channels[0][index] ?? 0));
      view.setInt16(offset, sample < 0 ? sample * 32768 : sample * 32767, true);
      offset += 2;
    }
  }
  return new Blob([buffer], { type: "audio/wav" });
}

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

    post(id, "progress", { stage: "encoding" });
    const sampleRate = result.sampleRate || 44100;
    const vocalsWav = encodeWav(vocals, sampleRate);
    const instrumentalWav = encodeWav(residual, sampleRate);
    post(id, "result", {
      vocals: vocalsWav,
      instrumental: instrumentalWav,
      sampleRate,
      backend: result.backend,
    });
  } catch (error) {
    post(id, "error", { error: error?.message || "SEPARATION_FAILED" });
  }
};

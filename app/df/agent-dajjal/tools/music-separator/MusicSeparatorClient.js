"use client";

import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/app/components/LanguageProvider";
import { withLocalePrefix } from "@/lib/localePath";
import { Alert, Badge, Button, Card, ConfirmDialog, ProgressBar, SvgIcon, AudioPlayer, EmptyState, Link, PageHeader, SectionHeader } from "@/app/components/ui";
import styles from "./music-separator.module.css";

const MODEL_URL = "https://huggingface.co/audiojs/scnet/resolve/e71bcdb42bce1d62b7fae25ba90fcbcf90f73f46/scnet.int8.onnx";
const DB_NAME = "df-agent-dajjal-music-projects";
const STORE_NAME = "projects";
const MAX_HISTORY = 5;
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_DURATION_SECONDS = 180;
const TARGET_SAMPLE_RATE = 44100;

const COPY = {
  id: {
    eyebrow: "AGENT DAJJAL · PEMROSESAN AUDIO LOKAL", prepare: "Mempersiapkan audio…", title: "Pemisah Vokal & Instrumen",
    intro: "Pisahkan vokal dari musik pengiring menggunakan AI langsung di browser. Audio tidak diunggah ke server.",
    back: "Semua tools", choose: "Pilih audio", change: "Ganti audio", fileHint: "MP3, WAV, M4A, AAC, OGG, FLAC · Maks. 25 MB · Durasi maks. 3 menit",
    process: "Pisahkan audio", processing: "Memproses audio…", original: "Audio asli", vocals: "Vokal", instrumental: "Instrumen",
    preview: "Preview hasil", download: "Unduh WAV", modelDownload: "Mengunduh model AI…", modelReady: "Model siap · Memisahkan audio…",
    processingStage: "Menganalisis dan memisahkan audio…", workerUnavailable: "Browser ini tidak mendukung pemrosesan audio di latar worker. Coba browser versi terbaru.", complete: "Pemisahan selesai. Dengarkan hasilnya sebelum mengunduh.",
    local: "100% lokal", privacy: "Audio diproses di perangkat. Model AI sekitar 13 MB diunduh sekali dan dapat disimpan di cache browser.",
    invalid: "Format audio tidak didukung. Pilih MP3, WAV, M4A, AAC, OGG, atau FLAC.",
    large: "Ukuran audio melebihi batas 25 MB.", long: "Durasi audio melebihi batas 3 menit.",
    decode: "Browser tidak dapat membaca audio ini. Coba file lain dalam format yang didukung.",
    failed: "Pemisahan gagal. Periksa dukungan browser dan ruang memori perangkat, lalu coba lagi.",
    history: "Riwayat proyek", historyHint: "Maksimal 5 proyek tersimpan di browser ini.", emptyHistory: "Belum ada proyek. Hasil pemisahan yang selesai akan tersimpan di sini.",
    open: "Preview", delete: "Hapus", deleteTitle: "Hapus proyek ini?", deleteDescription: "Hasil vokal dan instrumen proyek ini akan dihapus dari penyimpanan browser.",
    cancel: "Batal", confirmDelete: "Hapus proyek", saved: "Proyek tersimpan di perangkat ini.", saveFailed: "Hasil siap dipreview, tetapi riwayat tidak dapat disimpan. Periksa ruang penyimpanan browser.",
    historyUnavailable: "Penyimpanan riwayat tidak tersedia di browser ini. Hasil tetap dapat dipreview dan diunduh selama halaman terbuka.",
    selected: "Audio dipilih", noProject: "Pilih audio untuk memulai.", duration: "Durasi", size: "Ukuran",
    model: "AI separation · SCNet", source: "Sumber", newProject: "Pilih audio baru", outputFormat: "WAV stereo · 44,1 kHz",
  },
  en: {
    eyebrow: "AGENT DAJJAL · LOCAL AUDIO PROCESSING", prepare: "Preparing audio…", title: "Vocal & Instrument Separator",
    intro: "Separate vocals from backing music with AI directly in your browser. Your audio is never uploaded to a server.",
    back: "All tools", choose: "Choose audio", change: "Change audio", fileHint: "MP3, WAV, M4A, AAC, OGG, FLAC · Max 25 MB · Max 3 minutes",
    process: "Separate audio", processing: "Processing audio…", original: "Original audio", vocals: "Vocals", instrumental: "Instrumental",
    preview: "Preview results", download: "Download WAV", modelDownload: "Downloading AI model…", modelReady: "Model ready · Separating audio…",
    processingStage: "Analyzing and separating audio…", workerUnavailable: "This browser does not support background audio processing. Try an up-to-date browser.", complete: "Separation complete. Listen to the results before downloading.",
    local: "100% local", privacy: "Audio is processed on your device. The ~13 MB AI model downloads once and may be cached by your browser.",
    invalid: "Unsupported audio format. Choose MP3, WAV, M4A, AAC, OGG, or FLAC.",
    large: "Audio file exceeds the 25 MB limit.", long: "Audio duration exceeds the 3-minute limit.",
    decode: "This browser could not read the audio. Try another supported audio file.",
    failed: "Separation failed. Check browser support and available device memory, then try again.",
    history: "Project history", historyHint: "Up to 5 projects are stored in this browser.", emptyHistory: "No projects yet. Completed separations will appear here.",
    open: "Preview", delete: "Delete", deleteTitle: "Delete this project?", deleteDescription: "The vocal and instrumental results will be deleted from this browser's storage.",
    cancel: "Cancel", confirmDelete: "Delete project", saved: "Project saved on this device.", saveFailed: "The result is ready to preview, but history could not be saved. Check browser storage space.",
    historyUnavailable: "Project history is unavailable in this browser. Results can still be previewed and downloaded while this page stays open.",
    selected: "Audio selected", noProject: "Choose audio to get started.", duration: "Duration", size: "Size",
    model: "AI separation · SCNet", source: "Source", newProject: "Choose new audio", outputFormat: "Stereo WAV · 44.1 kHz",
  },
};

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("INDEXEDDB_UNAVAILABLE"));
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("INDEXEDDB_OPEN_FAILED"));
  });
}

async function readAllProjects() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll();
    request.onsuccess = () => { db.close(); resolve((request.result || []).sort((a, b) => b.createdAt - a.createdAt)); };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}

async function readProjects() {
  return (await readAllProjects()).slice(0, MAX_HISTORY);
}

async function saveProject(project) {
  const db = await openDatabase();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(project);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error("HISTORY_SAVE_FAILED"));
  });
  db.close();
  const overflow = (await readAllProjects()).slice(MAX_HISTORY);
  if (overflow.length) {
    const cleanupDb = await openDatabase();
    await new Promise((resolve, reject) => {
      const tx = cleanupDb.transaction(STORE_NAME, "readwrite");
      overflow.forEach((item) => tx.objectStore(STORE_NAME).delete(item.id));
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    cleanupDb.close();
  }
}

async function removeProject(id) {
  const db = await openDatabase();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
  db.close();
}

function readAudioDuration(file) {
  return new Promise((resolve, reject) => {
    const audio = new Audio();
    const url = URL.createObjectURL(file);
    const cleanup = () => { audio.removeAttribute("src"); audio.load(); URL.revokeObjectURL(url); };
    audio.preload = "metadata";
    audio.onloadedmetadata = () => { const duration = audio.duration; cleanup(); resolve(duration); };
    audio.onerror = () => { cleanup(); reject(new Error("AUDIO_DECODE_FAILED")); };
    audio.src = url;
    audio.load();
  });
}

function runSeparationWorker(channels, onProgress) {
  return new Promise((resolve, reject) => {
    if (typeof Worker === "undefined") {
      reject(new Error("WORKER_UNAVAILABLE"));
      return;
    }

    let worker;
    try {
      worker = new Worker(
        new URL("../../../../../workers/agent-dajjal/music-separator.worker.js", import.meta.url),
        { type: "module", name: "df-music-separator" }
      );
    } catch {
      reject(new Error("WORKER_UNAVAILABLE"));
      return;
    }

    const requestId = globalThis.crypto?.randomUUID?.() || String(Date.now());
    const cleanup = () => {
      worker.onmessage = null;
      worker.onerror = null;
      worker.terminate();
    };

    worker.onmessage = (event) => {
      const message = event.data || {};
      if (message.id !== requestId) return;
      if (message.type === "progress") {
        onProgress?.(message);
        return;
      }
      if (message.type === "result") {
        cleanup();
        resolve({
          stems: { vocals: message.vocals.map((buffer) => new Float32Array(buffer)) },
          residual: message.residual.map((buffer) => new Float32Array(buffer)),
          sampleRate: message.sampleRate,
          backend: message.backend,
        });
        return;
      }
      if (message.type === "error") {
        cleanup();
        reject(new Error(message.error || "SEPARATION_FAILED"));
      }
    };

    worker.onerror = () => {
      cleanup();
      reject(new Error("WORKER_PROCESS_FAILED"));
    };

    const transfers = channels.map((channel) => channel.buffer);
    worker.postMessage({ id: requestId, channels: transfers }, transfers);
  });
}

function formatBytes(value) {
  if (!Number.isFinite(value)) return "—";
  return value < 1024 * 1024 ? (value / 1024).toFixed(1) + " KB" : (value / (1024 * 1024)).toFixed(2) + " MB";
}
function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return "—";
  return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
}
function safeBaseName(name) {
  return (name || "audio").replace(/\.[^.]+$/, "").replace(/[^\p{L}\p{N}_-]+/gu, "-").slice(0, 64) || "audio";
}

function encodeWav(channels, sampleRate) {
  const count = Math.max(1, Math.min(2, channels.length));
  const length = channels[0].length;
  const dataSize = length * count * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const write = (offset, value) => { for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i)); };
  write(0, "RIFF"); view.setUint32(4, dataSize + 36, true); write(8, "WAVE"); write(12, "fmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, count, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * count * 2, true);
  view.setUint16(32, count * 2, true); view.setUint16(34, 16, true); write(36, "data"); view.setUint32(40, dataSize, true);
  let offset = 44;
  for (let i = 0; i < length; i++) for (let channel = 0; channel < count; channel++) {
    const sample = Math.max(-1, Math.min(1, channels[channel]?.[i] ?? channels[0][i] ?? 0));
    view.setInt16(offset, sample < 0 ? sample * 32768 : sample * 32767, true);
    offset += 2;
  }
  return new Blob([buffer], { type: "audio/wav" });
}

function downloadBlob(blob, filename) {
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = filename;
  document.body.appendChild(anchor); anchor.click(); anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export default function MusicSeparatorClient() {
  const { language } = useLanguage();
  const t = COPY[language] || COPY.id;
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [fileUrl, setFileUrl] = useState("");
  const [activeProject, setActiveProject] = useState(null);
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [resultUrls, setResultUrls] = useState({ vocals: "", instrumental: "" });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [historyReady, setHistoryReady] = useState(false);
  const [backendLabel, setBackendLabel] = useState("WASM");

  useEffect(() => {
    if (!busy) return undefined;
    const root = document.documentElement;
    const body = document.body;
    const previous = {
      rootOverflow: root.style.overflow,
      rootOverscroll: root.style.overscrollBehavior,
      bodyOverflow: body.style.overflow,
      bodyTouchAction: body.style.touchAction,
      bodyOverscroll: body.style.overscrollBehavior,
    };
    root.style.overflow = "hidden";
    root.style.overscrollBehavior = "none";
    body.style.overflow = "hidden";
    body.style.touchAction = "none";
    body.style.overscrollBehavior = "none";
    return () => {
      root.style.overflow = previous.rootOverflow;
      root.style.overscrollBehavior = previous.rootOverscroll;
      body.style.overflow = previous.bodyOverflow;
      body.style.touchAction = previous.bodyTouchAction;
      body.style.overscrollBehavior = previous.bodyOverscroll;
    };
  }, [busy]);

  useEffect(() => {
    if (!file) { setFileUrl(""); return; }
    const url = URL.createObjectURL(file);
    setFileUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!activeProject) { setResultUrls({ vocals: "", instrumental: "" }); return; }
    const vocals = URL.createObjectURL(activeProject.vocals);
    const instrumental = URL.createObjectURL(activeProject.instrumental);
    setResultUrls({ vocals, instrumental });
    return () => { URL.revokeObjectURL(vocals); URL.revokeObjectURL(instrumental); };
  }, [activeProject]);

  useEffect(() => {
    let mounted = true;
    readProjects().then((items) => { if (mounted) setHistory(items); }).catch(() => {
      if (mounted) setError(t.historyUnavailable);
    }).finally(() => { if (mounted) setHistoryReady(true); });
    return () => { mounted = false; };
  }, [t.historyUnavailable]);

  const chooseFile = (next) => {
    if (!next || busy) return;
    const extension = next.name.split(".").pop()?.toLowerCase();
    const allowed = ["mp3", "wav", "m4a", "aac", "ogg", "flac"];
    if (!(next.type.startsWith("audio/") || allowed.includes(extension))) {
      setFile(null); setActiveProject(null); setError(t.invalid); return;
    }
    if (next.size > MAX_FILE_BYTES) {
      setFile(null); setActiveProject(null); setError(t.large); return;
    }
    setFile(next); setActiveProject(null); setError(""); setNotice(""); setProgress(0); setStage("");
  };

  const processAudio = async () => {
    if (!file || busy) return;
    setBusy(true); setError(""); setNotice(""); setActiveProject(null); setProgress(2); setStage(t.prepare);
    let decodedBuffer = null;
    let decoder = null;
    try {
      if (typeof AudioContext === "undefined" && typeof webkitAudioContext === "undefined") {
        throw new Error("AUDIO_DECODE_FAILED");
      }
      const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
      decoder = new AudioContextConstructor({ sampleRate: TARGET_SAMPLE_RATE });
      const encodedAudio = await file.arrayBuffer();
      decodedBuffer = await decoder.decodeAudioData(encodedAudio);
      if (!Number.isFinite(decodedBuffer.duration) || decodedBuffer.duration <= 0) throw new Error("AUDIO_DECODE_FAILED");
      if (decodedBuffer.duration > MAX_DURATION_SECONDS) throw new Error("AUDIO_TOO_LONG");

      const duration = decodedBuffer.duration;
      const channels = [];
      for (let channel = 0; channel < Math.min(2, decodedBuffer.numberOfChannels); channel++) {
        channels.push(new Float32Array(decodedBuffer.getChannelData(channel)));
      }
      if (!channels.length) throw new Error("AUDIO_DECODE_FAILED");

      await decoder.close().catch(() => {});
      decoder = null;
      decodedBuffer = null;

      setStage(t.modelDownload); setProgress(5);
      const separated = await runSeparationWorker(channels, (message) => {
        if (message.stage === "model-download") {
          const ratio = message.total > 0 ? message.loaded / message.total : 0;
          setProgress(Math.min(24, 5 + ratio * 19));
          setStage(t.modelDownload + (message.total ? " " + Math.round(ratio * 100) + "%" : ""));
        } else if (message.stage === "model-ready") {
          setProgress(27); setStage(t.modelReady);
        } else if (message.stage === "backend") {
          setBackendLabel(message.backend || "WASM");
        } else if (message.stage === "separating") {
          const ratio = message.totalChunks ? message.chunk / message.totalChunks : 0;
          setProgress(Math.min(94, 27 + ratio * 67));
          setStage(t.processingStage + (message.totalChunks ? " " + message.chunk + "/" + message.totalChunks : ""));
        } else if (message.stage === "fallback") {
          setBackendLabel("WASM"); setProgress(27); setStage(t.modelReady);
        }
      });

      const vocalsChannels = separated.stems?.vocals;
      const instrumentalChannels = separated.residual;
      if (!vocalsChannels?.length || !instrumentalChannels?.length) throw new Error("SEPARATION_OUTPUT_MISSING");

      const project = {
        id: globalThis.crypto?.randomUUID?.() || String(Date.now()) + "-" + Math.random().toString(16).slice(2),
        name: file.name, duration, inputSize: file.size, createdAt: Date.now(),
        vocals: encodeWav(vocalsChannels, separated.sampleRate || TARGET_SAMPLE_RATE),
        instrumental: encodeWav(instrumentalChannels, separated.sampleRate || TARGET_SAMPLE_RATE),
      };
      setActiveProject(project); setProgress(100); setStage("");
      try {
        await saveProject(project);
        setHistory(await readProjects());
        setNotice(t.saved + " " + t.complete);
      } catch {
        setNotice(t.complete); setError(t.saveFailed);
      }
    } catch (cause) {
      const message = String(cause?.message || "");
      if (message === "AUDIO_TOO_LONG") setError(t.long);
      else if (message.toLowerCase().includes("decode") || message === "AUDIO_DECODE_FAILED") setError(t.decode);
      else if (message === "WORKER_UNAVAILABLE") setError(t.workerUnavailable);
      else setError(t.failed);
      setStage("");
    } finally {
      if (decoder && decoder.state !== "closed") await decoder.close().catch(() => {});
      decodedBuffer = null;
      setBusy(false);
    }
  };

  const openHistory = (project) => {
    if (busy) return;
    setFile(null); setActiveProject(project); setError(""); setNotice("");
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await removeProject(deleteTarget.id);
      setHistory((items) => items.filter((item) => item.id !== deleteTarget.id));
      if (activeProject?.id === deleteTarget.id) setActiveProject(null);
      setDeleteTarget(null);
    } catch {
      setError(t.historyUnavailable); setDeleteTarget(null);
    }
  };

  const baseName = safeBaseName(activeProject?.name || file?.name || "audio");
  const hasResult = Boolean(activeProject?.vocals && activeProject?.instrumental);

  if (busy) {
    return (
      <main className={"ui-page " + styles.processingPage} aria-busy="true">
        <section className={styles.focusPanel} role="status" aria-live="polite">
          <div className={styles.processingMark}><SvgIcon name="audio-waveform" size={30} /></div>
          <h1>{t.processing}</h1>
          <p>{stage || t.processingStage}</p>
          <ProgressBar value={progress} label={stage || t.processing} showValue />
          <span>{t.model} · {backendLabel}</span>
          <span className={styles.processingHint}>{language === "en" ? "Keep this page open while your device processes the audio." : "Biarkan halaman ini tetap terbuka selama perangkat memproses audio."}</span>
        </section>
      </main>
    );
  }

  return (
    <main className={"ui-page ui-stack-lg " + styles.page}>
      <div className={styles.topbar}>
        <Link href={withLocalePrefix("/tools", language)}><SvgIcon name="arrow-left" size={16} />{t.back}</Link>
        <Badge variant="success"><SvgIcon name="shield" size={14} />{t.local}</Badge>
      </div>

      <PageHeader eyebrow={t.eyebrow} title={t.title} description={t.intro} />

      <Card className={"ui-stack " + styles.workspace}>
        {!activeProject && (
          <section className={styles.sourceSection}>
            <SectionHeader
              title={t.source}
              description={file ? file.name : t.noProject}
              actions={file ? <Button variant="secondary" size="sm" disabled={busy} onClick={() => inputRef.current?.click()}><SvgIcon name="upload" size={16} />{t.change}</Button> : null}
            />
            {file ? (
              <div className={styles.sourcePlayer}>
                <AudioPlayer src={fileUrl} label={t.original} />
                <p>{formatBytes(file.size)} · {t.outputFormat}</p>
              </div>
            ) : (
              <EmptyState
                className={styles.emptySource}
                icon={<SvgIcon name="music" size={27} />}
                title={t.choose}
                description={t.fileHint}
                action={<Button size="sm" disabled={busy} onClick={() => inputRef.current?.click()}><SvgIcon name="upload" size={16} />{t.choose}</Button>}
              />
            )}
            <input ref={inputRef} className={styles.hiddenInput} aria-label={t.choose} type="file" accept="audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/aac,audio/ogg,audio/flac,.mp3,.wav,.m4a,.aac,.ogg,.flac" onChange={(event) => { chooseFile(event.target.files?.[0]); event.target.value = ""; }} />
            {file && <Button wide loading={busy} disabled={busy} onClick={processAudio}>{busy ? t.processing : t.process}</Button>}
          </section>
        )}

        {hasResult && (
          <section className={styles.resultSection}>
            <SectionHeader title={t.preview} description={activeProject.name} actions={<Badge variant="success">{t.complete}</Badge>} />
            <div className={styles.stemGrid}>
              <Card className={styles.stemCard}>
                <SectionHeader level={3} title={t.vocals} />
                <AudioPlayer src={resultUrls.vocals} label={t.vocals} />
                <Button wide onClick={() => downloadBlob(activeProject.vocals, baseName + "-vocals.wav")}><SvgIcon name="download" size={16} />{t.download} · {t.vocals}</Button>
              </Card>
              <Card className={styles.stemCard}>
                <SectionHeader level={3} title={t.instrumental} />
                <AudioPlayer src={resultUrls.instrumental} label={t.instrumental} />
                <Button wide onClick={() => downloadBlob(activeProject.instrumental, baseName + "-instrumental.wav")}><SvgIcon name="download" size={16} />{t.download} · {t.instrumental}</Button>
              </Card>
            </div>
            <p className={styles.resultMeta}>{formatDuration(activeProject.duration)} · {formatBytes(activeProject.vocals.size + activeProject.instrumental.size)} · {t.outputFormat}</p>
            <Button variant="secondary" onClick={() => { setActiveProject(null); setFile(null); setNotice(""); }}><SvgIcon name="plus" size={16} />{t.newProject}</Button>
          </section>
        )}

        {error && <Alert variant="danger">{error}</Alert>}
        {notice && !error && <Alert variant="success">{notice}</Alert>}
      </Card>

      <section className={styles.historySection}>
        <SectionHeader title={t.history} description={t.historyHint} actions={<Badge>{history.length}/5</Badge>} />
        {!historyReady ? <p className={styles.muted}>{t.processing}</p> : history.length === 0 ? (
          <EmptyState className={styles.emptyHistory} icon={<SvgIcon name="calendar" size={22} />} title={t.emptyHistory} />
        ) : (
          <div className={styles.historyList}>
            {history.map((project) => (
              <Card key={project.id} className={styles.historyItem}>
                <div className={styles.historyInfo}>
                  <strong title={project.name}>{project.name}</strong>
                  <span>{new Date(project.createdAt).toLocaleString(language === "en" ? "en-US" : "id-ID")} · {formatDuration(project.duration)} · {formatBytes(project.vocals.size + project.instrumental.size)}</span>
                </div>
                <div className={styles.historyActions}>
                  <Button size="sm" variant="secondary" disabled={busy} onClick={() => openHistory(project)}><SvgIcon name="eye" size={15} />{t.open}</Button>
                  <Button size="sm" variant="danger" disabled={busy} onClick={() => setDeleteTarget(project)}><SvgIcon name="trash" size={15} />{t.delete}</Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <Alert variant="info"><span className="ui-icon-label"><SvgIcon name="shield" size={17} />{t.privacy}</span></Alert>
      <ConfirmDialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} onConfirm={confirmDelete}
        title={t.deleteTitle} description={t.deleteDescription} confirmLabel={t.confirmDelete} cancelLabel={t.cancel} />
    </main>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Dialog, TextField } from "@/app/components/ui";


export default function AllianceIdentityHeader({ language = "id", isAdmin = false, accessToken = "" }) {
  const en = language === "en";
  const [alliance, setAlliance] = useState(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [sourceFile, setSourceFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const imageRef = useRef(null);
  const dragRef = useRef(null);
  const canvasRef = useRef(null);
  const cropFrameRef = useRef(null);
  const fileInputRef = useRef(null);
  const locale = en ? "en" : "id";

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/ids/alliance", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Unable to load alliance.");
      setAlliance(payload.alliance);
      setName(payload.alliance.name || "");
      setDescription(payload.alliance.description?.[locale] || "");
    } catch (err) { setError(err.message); }
  }, [locale]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!sourceFile) { setPreview(""); return; }
    const url = URL.createObjectURL(sourceFile);
    setPreview(url);
    setZoom(1); setOffset({ x: 0, y: 0 });
    return () => URL.revokeObjectURL(url);
  }, [sourceFile]);

  const openEditor = () => {
    setName(alliance?.name || "");
    setDescription(alliance?.description?.[locale] || "");
    setError(""); setNotice(""); setSourceFile(null); setOpen(true);
  };

  const pointerDown = (event) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { x: event.clientX, y: event.clientY, offset };
  };
  const pointerMove = (event) => {
    if (!dragRef.current) return;
    setOffset({ x: dragRef.current.offset.x + (event.clientX - dragRef.current.x), y: dragRef.current.offset.y + (event.clientY - dragRef.current.y) });
  };
  const pointerUp = () => { dragRef.current = null; };

  const cropFile = async () => {
    const image = imageRef.current;
    const canvas = canvasRef.current;
    const frame = cropFrameRef.current;
    if (!image || !canvas || !frame || !image.naturalWidth || !image.naturalHeight) throw new Error("Image is not ready.");

    // Export at a fixed high resolution while preserving the exact aspect ratio
    // of the live cover panel and its responsive crop preview.
    const frameRect = frame.getBoundingClientRect();
    const previewWidth = frameRect.width;
    const previewHeight = frameRect.height;
    if (!previewWidth || !previewHeight) throw new Error("Crop preview is not ready.");
    const outputWidth = 1600;
    const outputHeight = Math.round(outputWidth * previewHeight / previewWidth);
    canvas.width = outputWidth;
    canvas.height = outputHeight;

    const context = canvas.getContext("2d");
    const scaleX = outputWidth / previewWidth;
    const scaleY = outputHeight / previewHeight;
    const base = Math.max(previewWidth / image.naturalWidth, previewHeight / image.naturalHeight) * zoom;
    const drawW = image.naturalWidth * base * scaleX;
    const drawH = image.naturalHeight * base * scaleY;
    const x = (outputWidth - drawW) / 2 + offset.x * scaleX;
    const y = (outputHeight - drawH) / 2 + offset.y * scaleY;

    context.clearRect(0, 0, outputWidth, outputHeight);
    context.drawImage(image, x, y, drawW, drawH);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) throw new Error("Unable to crop image.");
    return new File([blob], "ids-cover.jpg", { type: "image/jpeg" });
  };

  const uploadCover = async () => {
    if (!sourceFile) return;
    try {
      setSaving(true); setError("");
      const file = await cropFile();
      const form = new FormData(); form.append("file", file);
      const response = await fetch("/api/ids/alliance/cover", { method: "POST", headers: { Authorization: "Bearer " + accessToken }, body: form });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Cover upload failed.");
      setAlliance(value => ({ ...value, coverFileId: payload.fileId, coverUrl: payload.coverUrl }));
      setSourceFile(null); setNotice(en ? "Cover updated." : "Cover berhasil diperbarui.");
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  };

  const saveDescription = async (event) => {
    event.preventDefault();
    try {
      setSaving(true); setError(""); setNotice("");
      const response = await fetch("/api/ids/alliance", { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: "Bearer " + accessToken }, body: JSON.stringify({ name, description, sourceLocale: locale }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Unable to save.");
      setAlliance(value => ({ ...value, name: payload.alliance.name, description: { id: payload.alliance.description_id, en: payload.alliance.description_en } }));
      setNotice(en ? "Alliance identity saved and translated." : "Identitas aliansi tersimpan dan diterjemahkan.");
      setOpen(false);
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  };

  return (
    <>
      <section className="ids-identity-card" aria-label={en ? "Alliance identity" : "Identitas aliansi"}>
        <div className="ids-identity-cover" style={alliance?.coverUrl ? { backgroundImage: "linear-gradient(90deg,rgba(0,0,0,.78),rgba(0,0,0,.15)),url('" + alliance.coverUrl + "')" } : undefined}>
          {isAdmin ? <button className="ids-identity-edit" type="button" onClick={openEditor} aria-label={en ? "Edit alliance identity" : "Edit identitas aliansi"} title={en ? "Edit identity" : "Edit identitas"}>
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>
          </button> : null}
          <div className="ids-identity-cover-copy">
            <span>{alliance?.serverName || "DARKWAR SURVIVAL"} · {en ? "SERVER" : "SERVER"} {alliance?.serverNumber ?? "—"}</span>
            <h1>{alliance?.name || "IDS"}</h1>
            <p>{alliance?.description?.[locale] || (en ? "Alliance identity and community." : "Identitas dan komunitas aliansi.")}</p>
          </div>
        </div>
        {notice ? <p className="ids-form-success" role="status">{notice}</p> : null}
        {error && !open ? <p className="ids-form-alert" role="alert">{error}</p> : null}
      </section>

      <Dialog open={open} onClose={() => { if (!saving) setOpen(false); }} title={en ? "Edit alliance identity" : "Edit identitas aliansi"} description={en ? "Update the cover and bilingual description." : "Perbarui cover dan deskripsi bilingual."} closeLabel={en ? "Close" : "Tutup"} className="ids-identity-dialog">
        <form className="ids-identity-editor" onSubmit={saveDescription}>
          <TextField label={en ? "Alliance name" : "Nama aliansi"} value={name} maxLength={40} onChange={event => setName(event.target.value)} required />
          <div className="ids-crop-field">
            <label>{en ? "Cover preview · same ratio as the alliance panel" : "Preview cover · rasio sama dengan panel aliansi"}</label>
            <div className="ids-crop-current">
              {preview ? <span>{en ? "New image selected" : "Gambar baru dipilih"}</span> : alliance?.coverUrl ? <img src={alliance.coverUrl} alt={en ? "Current alliance cover" : "Cover aliansi saat ini"} /> : <span>{en ? "No cover uploaded yet" : "Belum ada cover yang diunggah"}</span>}
              <button type="button" className="ids-cover-select" onClick={() => fileInputRef.current?.click()} disabled={saving}>
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M20 16.5v2A1.5 1.5 0 0 1 18.5 20h-13A1.5 1.5 0 0 1 4 18.5v-2"/></svg>
                {preview ? (en ? "Change image" : "Ganti gambar") : (en ? "Choose cover image" : "Pilih gambar cover")}
              </button>
              <input ref={fileInputRef} className="ids-cover-file-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={event => { const file = event.target.files?.[0] || null; if (file && file.size > 12 * 1024 * 1024) { setError(en ? "Image must be smaller than 12 MB." : "Ukuran gambar maksimal 12 MB."); event.target.value = ""; return; } setError(""); setSourceFile(file); }} />
            </div>
            {preview ? <>
              <div ref={cropFrameRef} className="ids-crop-frame" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp}>
                <img ref={imageRef} src={preview} alt="" draggable="false" style={{ transform: "translate(" + offset.x + "px," + offset.y + "px) scale(" + zoom + ")" }} />
              </div>
              <p className="ids-crop-help">{en ? "Drag the image inside the frame to position it." : "Geser gambar di dalam frame untuk mengatur posisinya."}</p>
              <label>{en ? "Zoom" : "Perbesar"} · {zoom.toFixed(1)}×</label>
              <input type="range" min="1" max="3" step="0.05" value={zoom} onChange={event => setZoom(Number(event.target.value))} />
              <div className="ids-crop-actions"><Button type="button" variant="secondary" onClick={() => { setZoom(1); setOffset({ x: 0, y: 0 }); }}>{en ? "Reset crop" : "Atur ulang"}</Button><Button type="button" onClick={uploadCover} disabled={saving} loading={saving}>{en ? "Use cropped cover" : "Gunakan hasil crop"}</Button></div>
            </> : <p className="ids-crop-help">{en ? "Select a photo to crop it to the same shape as the alliance cover panel." : "Pilih foto untuk crop dengan bentuk yang sama seperti panel cover aliansi."}</p>}
          </div>
          <TextField as="textarea" label={(en ? "Description (English source)" : "Deskripsi (sumber Indonesia)")} value={description} maxLength={1200} rows={4} onChange={event => setDescription(event.target.value)} required />
          <p className="ids-crop-help">{en ? "Gemini will translate this description into Indonesian when saved." : "Gemini akan menerjemahkan deskripsi ini ke bahasa Inggris saat disimpan."}</p>
          {error ? <p className="ids-form-alert" role="alert">{error}</p> : null}
          <div className="ids-identity-actions"><Button type="button" variant="secondary" onClick={() => setOpen(false)} disabled={saving}>{en ? "Cancel" : "Batal"}</Button><Button type="submit" loading={saving} disabled={saving || !accessToken}>{en ? "Save description" : "Simpan deskripsi"}</Button></div>
        </form>
      </Dialog>
      <canvas ref={canvasRef} className="ids-crop-canvas" />
    </>
  );
}

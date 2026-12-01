"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Dialog, SvgIcon, TextField } from "@/app/components/ui";

const driveUrl = (id) => id ? "https://drive.google.com/thumbnail?id=" + encodeURIComponent(id) + "&sz=w1600" : "";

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
    const scale = event.currentTarget.getBoundingClientRect().width / 280;
    setOffset({ x: dragRef.current.offset.x + (event.clientX - dragRef.current.x) / scale, y: dragRef.current.offset.y + (event.clientY - dragRef.current.y) / scale });
  };
  const pointerUp = () => { dragRef.current = null; };

  const cropFile = async () => {
    const image = imageRef.current;
    const canvas = canvasRef.current;
    if (!image || !canvas) throw new Error("Image is not ready.");
    const side = 1200;
    canvas.width = side; canvas.height = side;
    const context = canvas.getContext("2d");
    const naturalW = image.naturalWidth, naturalH = image.naturalHeight;
    const base = Math.max(280 / naturalW, 280 / naturalH) * zoom;
    const drawW = naturalW * base * (side / 280), drawH = naturalH * base * (side / 280);
    const x = (side - drawW) / 2 + offset.x * (side / 280);
    const y = (side - drawH) / 2 + offset.y * (side / 280);
    context.clearRect(0, 0, side, side);
    context.drawImage(image, x, y, drawW, drawH);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.9));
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
          {isAdmin ? <button className="ids-identity-edit" type="button" onClick={openEditor} aria-label={en ? "Edit alliance identity" : "Edit identitas aliansi"}><SvgIcon name="pencil" size="sm" /></button> : null}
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
            <label>{en ? "Square cover · 1:1" : "Cover persegi · 1:1"}</label>
            <div className="ids-crop-frame" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp}>
              {preview ? <img ref={imageRef} src={preview} alt="" draggable="false" style={{ transform: "translate(" + offset.x + "px," + offset.y + "px) scale(" + zoom + ")" }} /> : alliance?.coverUrl ? <img src={alliance.coverUrl} alt="" /> : <span>{en ? "Choose a cover image" : "Pilih gambar cover"}</span>}
            </div>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => setSourceFile(event.target.files?.[0] || null)} />
            {preview ? <><label>{en ? "Zoom" : "Perbesar"} · {zoom.toFixed(1)}×</label><input type="range" min="1" max="3" step="0.05" value={zoom} onChange={event => setZoom(Number(event.target.value))} /><div className="ids-crop-actions"><Button type="button" variant="secondary" onClick={() => { setZoom(1); setOffset({ x: 0, y: 0 }); }}>{en ? "Reset crop" : "Atur ulang"}</Button><Button type="button" onClick={uploadCover} disabled={saving} loading={saving}>{en ? "Use cropped cover" : "Gunakan hasil crop"}</Button></div></> : <p className="ids-crop-help">{en ? "Drag to reposition, then adjust zoom." : "Geser gambar untuk mengatur posisi, lalu atur zoom."}</p>}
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

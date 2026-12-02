"use client";
import { useCallback, useEffect, useState } from "react";
import useAdminAccess from "@/app/components/useAdminAccess";
import { supabaseAdminClient } from "@/lib/supabaseAdminClient";
import styles from "./store-admin.module.css";
import StoreTransactionLogs from "./StoreTransactionLogs";
function rupiah(value) { return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value || 0)); }
function slugify(value) { return String(value || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
export default function AdminStorePage() {
  const isAdmin = useAdminAccess();
  const [token, setToken] = useState("");
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [tagline, setTagline] = useState("");
  const [summary, setSummary] = useState("");
  const [formatLabel, setFormatLabel] = useState("");
  const [pageCount, setPageCount] = useState("");
  const [editingProduct, setEditingProduct] = useState(null);
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [comparePrice, setComparePrice] = useState("");
  const [type, setType] = useState("ebook");
  const [ebookLanguage, setEbookLanguage] = useState("id");
  const [featured, setFeatured] = useState(false);
  const [productFile, setProductFile] = useState(null);
  const [initialFileProvider, setInitialFileProvider] = useState("google_drive");
  const [initialFileUrl, setInitialFileUrl] = useState("");
  const [initialFileTitle, setInitialFileTitle] = useState("");
  const [coverFile, setCoverFile] = useState(null);
  const [deliveryProduct, setDeliveryProduct] = useState(null);
  const [deliveryFiles, setDeliveryFiles] = useState([]);
  const [deliveryTitle, setDeliveryTitle] = useState("");
  const [deliveryUrl, setDeliveryUrl] = useState("");
  const [deliveryProvider, setDeliveryProvider] = useState("google_drive");
  const [deliveryUpload, setDeliveryUpload] = useState(null);
  const [deliveryLoading, setDeliveryLoading] = useState(false);

  useEffect(() => {
    let active = true;
    supabaseAdminClient.auth.getSession().then(({ data }) => { if (active) setToken(data.session?.access_token || ""); });
    return () => { active = false; };
  }, []);

  const loadProducts = useCallback(async () => {
    if (!token) return;
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/admin/store/products", { headers: { Authorization: "Bearer " + token }, cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Produk gagal dimuat.");
      setProducts(result.products || []);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { if (isAdmin && token) loadProducts(); }, [isAdmin, token, loadProducts]);

  async function createProduct(event) {
    event.preventDefault(); setSaving(true); setError(""); setMessage("");
    try {
      const form = new FormData();
      form.set("title", title); form.set("slug", slug || slugify(title));
      form.set("tagline", tagline); form.set("content_summary", summary); form.set("description", description);
      form.set("format_label", formatLabel); form.set("page_count", pageCount);
      form.set("price", price); form.set("compare_at_price", comparePrice); form.set("product_type", type); form.set("language", type === "ebook" ? ebookLanguage : "");
      form.set("featured", String(featured));
      form.set("delivery_provider", initialFileProvider);
      form.set("delivery_url", initialFileUrl);
      form.set("delivery_title", initialFileTitle);
      if (productFile) form.set("product_file", productFile);
      if (coverFile) form.set("cover_file", coverFile);
      const response = await fetch("/api/admin/store/products", { method: "POST", headers: { Authorization: "Bearer " + token }, body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Produk gagal dibuat.");
      setMessage("Produk berhasil disimpan sebagai draft.");
      setTitle(""); setSlug(""); setSlugEdited(false); setTagline(""); setSummary(""); setDescription(""); setFormatLabel(""); setPageCount("");
      setPrice(""); setComparePrice(""); setType("ebook"); setEbookLanguage("id"); setFeatured(false); setProductFile(null); setCoverFile(null); setInitialFileProvider("google_drive"); setInitialFileUrl(""); setInitialFileTitle("");
      event.target.reset();
      await loadProducts();
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  }

  async function loadDeliveryFiles(product) {
    setDeliveryProduct(product); setDeliveryFiles([]); setDeliveryLoading(true); setError("");
    try {
      const response = await fetch("/api/admin/store/products/" + product.id + "/files", { headers: { Authorization: "Bearer " + token }, cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Daftar file gagal dimuat.");
      setDeliveryFiles(result.files || []);
    } catch (e) { setError(e.message); }
    finally { setDeliveryLoading(false); }
  }

  async function addDeliveryFile(event) {
    event.preventDefault(); if (!deliveryProduct) return;
    setSaving(true); setError(""); setMessage("");
    try {
      const form = new FormData(); form.set("title", deliveryTitle); form.set("provider", deliveryProvider);
      if (deliveryProvider === "supabase") { if (!deliveryUpload) throw new Error("Pilih file yang akan diunggah."); form.set("file", deliveryUpload); }
      else form.set("external_url", deliveryUrl);
      const response = await fetch("/api/admin/store/products/" + deliveryProduct.id + "/files", {
        method: "POST", headers: { Authorization: "Bearer " + token }, body: form,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "File gagal ditambahkan.");
      setDeliveryTitle(""); setDeliveryUrl(""); setDeliveryUpload(null); setMessage("File delivery berhasil ditambahkan.");
      await loadDeliveryFiles(deliveryProduct);
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  }

  async function toggleDeliveryFile(file) {
    try {
      const response = await fetch("/api/admin/store/products/" + deliveryProduct.id + "/files", {
        method: "PATCH", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ file_id: file.id, is_active: !file.is_active }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Status file gagal diperbarui.");
      await loadDeliveryFiles(deliveryProduct);
    } catch (e) { setError(e.message); }
  }

  function startEditProduct(product) {
    setEditingProduct({ id: product.id, product_type: product.product_type || "ebook", language: product.language || "id", format_label: product.format_label || "", page_count: product.page_count ?? product.pages ?? "" });
  }

  async function saveProductMetadata() {
    if (!editingProduct) return;
    const rawPages = String(editingProduct.page_count ?? "").trim();
    const page_count = rawPages ? Number(rawPages) : null;
    if (page_count !== null && (!Number.isSafeInteger(page_count) || page_count < 1 || page_count > 100000)) {
      setError("Jumlah halaman harus berupa angka bulat antara 1 dan 100.000, atau dikosongkan.");
      return;
    }
    setSaving(true);
    try {
      const saved = await updateProduct(editingProduct.id, { format_label: editingProduct.format_label, page_count, language: editingProduct.product_type === "ebook" ? editingProduct.language : null });
      if (saved) setEditingProduct(null);
    } finally { setSaving(false); }
  }

  async function updateProduct(id, patch) {
    setError(""); setMessage("");
    try {
      const response = await fetch("/api/admin/store/products/" + id, {
        method: "PATCH", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify(patch),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Perubahan gagal disimpan.");
      setMessage("Perubahan produk tersimpan."); await loadProducts(); return true;
    } catch (e) { setError(e.message); return false; }
  }

  if (!isAdmin) return <main className={styles.page}><section className={styles.notice}>Akses administrator diperlukan untuk mengelola DV FAMILY STORE.</section></main>;

  return (
    <main className={styles.page}>
      <header className={styles.header}><div><span>DV FAMILY STORE / COMMERCE</span><h1>DV FAMILY STORE</h1><p>Kelola katalog produk digital, harga, dan publikasi.</p></div><a href="/store" target="_blank" rel="noreferrer">Lihat toko ↗</a></header>
      {message ? <p className={styles.success}>{message}</p> : null}{error ? <p className={styles.error}>{error}</p> : null}
      <StoreTransactionLogs token={token} />
      <section className={styles.panel}>
        <div className={styles.panelHead}><div><span>PRODUCT MANAGEMENT</span><h2>Tambah produk</h2></div><small>File produk disimpan privat</small></div>
        <form className={styles.form} onSubmit={createProduct}>
          <label>Nama produk<input required minLength={3} maxLength={140} value={title} onChange={(e) => { setTitle(e.target.value); if (!slugEdited) setSlug(slugify(e.target.value)); }} placeholder="Contoh: Panduan Strategi Kill Day" /></label>
          <label>Slug URL<input required value={slug} onChange={(e) => { setSlug(slugify(e.target.value)); setSlugEdited(true); }} placeholder="panduan-strategi-kill-day" /></label>
          <label>Tagline<input maxLength={180} value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="Satu kalimat manfaat utama" /></label>
          <div className={styles.twoCol}>
            <label>Harga jual (IDR)<input required type="number" min="1" step="1" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="49000" /></label>
            <label>Harga pembanding (opsional)<input type="number" min="1" step="1" value={comparePrice} onChange={(e) => setComparePrice(e.target.value)} placeholder="69000" /></label>
          </div>
          <label>Ringkasan produk<textarea rows="2" maxLength={500} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Manfaat utama yang akan diterima pembeli." /></label>
          <div className={styles.twoCol}>
            <label>Format / isi produk (opsional)<input maxLength={120} value={formatLabel} onChange={(e) => setFormatLabel(e.target.value)} placeholder="Contoh: PDF + Bonus / Banyak File" /></label>
            <label>Jumlah halaman (opsional)<input type="number" min="1" max="100000" step="1" value={pageCount} onChange={(e) => setPageCount(e.target.value)} placeholder="Kosongkan jika tidak diketahui" /></label>
          </div>
          <label>Deskripsi lengkap<textarea rows="4" maxLength={12000} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Jelaskan isi produk, sasaran pembaca, dan hasil yang realistis." /></label>
          {type === "ebook" ? <label>Bahasa e-book<select value={ebookLanguage} onChange={e => setEbookLanguage(e.target.value)}><option value="id">Bahasa Indonesia</option><option value="en">English</option><option value="id_en">Bilingual (Indonesia &amp; English)</option><option value="other">Bahasa lainnya</option></select></label> : null}
          <div className={styles.twoCol}>
            <label>Jenis produk<select value={type} onChange={(e) => setType(e.target.value)}><option value="ebook">E-book</option><option value="download">Digital download</option><option value="template">Template</option></select></label>
            <label className={styles.check}><input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} /> Tandai sebagai pilihan utama</label>
          </div>
          <div className={styles.twoCol}>
            <label>Sumber file utama<select value={initialFileProvider} onChange={e => setInitialFileProvider(e.target.value)}>
              <option value="google_drive">Google Drive (file / folder)</option>
              <option value="external_url">URL eksternal HTTPS</option>
              <option value="supabase">Upload ke Supabase Storage</option>
            </select></label>
            <label>Nama file / folder<input required maxLength={180} value={initialFileTitle} onChange={e => setInitialFileTitle(e.target.value)} placeholder="Contoh: Folder materi ebook" /></label>
          </div>
          {initialFileProvider === "supabase" ? <label>File produk (PDF / EPUB / ZIP / DOCX)<input required type="file" accept=".pdf,.epub,.zip,.docx" onChange={e => setProductFile(e.target.files?.[0] || null)} /></label> : <label>URL file / folder<input required type="url" value={initialFileUrl} onChange={e => setInitialFileUrl(e.target.value)} placeholder={initialFileProvider === "google_drive" ? "https://drive.google.com/drive/folders/..." : "https://..." } /></label>}
          <label>Cover (JPG / PNG / WebP)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setCoverFile(e.target.files?.[0] || null)} /></label>
          <p className={styles.hint}>Upload Supabase maksimal 50 MB; cover maksimal 8 MB. Untuk folder Google Drive, pastikan izin berbagi folder sudah sesuai agar pembeli dapat membuka seluruh file di dalamnya. Produk baru disimpan sebagai draft untuk diperiksa sebelum diterbitkan.</p>
          <button disabled={saving || !token}>{saving ? "Menyimpan produk..." : "Simpan sebagai draft"}</button>
        </form>
      </section>
      <section className={styles.panel}>
        <div className={styles.panelHead}><div><span>CATALOG</span><h2>Produk tersimpan</h2></div><button type="button" className={styles.refresh} onClick={loadProducts}>Muat ulang</button></div>
        {loading ? <p className={styles.hint}>Memuat katalog...</p> : products.length ? <div className={styles.list}>{products.map((p) => (
          <article className={styles.product} key={p.id}>
            <div className={styles.productInfo}><b>{p.title}</b><span>/{p.slug} · {rupiah(p.price)}</span></div>
            <span className={styles.status} data-status={p.status}>{p.status.toUpperCase()}</span>
            <button type="button" className={styles.smallButton} onClick={() => updateProduct(p.id, { status: p.status === "active" ? "draft" : "active" })}>{p.status === "active" ? "Jadikan draft" : "Terbitkan"}</button>
            <button type="button" className={styles.smallButton} onClick={() => startEditProduct(p)}>Edit info</button>
            <button type="button" className={styles.smallButton} onClick={() => loadDeliveryFiles(p)}>Kelola file</button>
            <button type="button" className={styles.smallButton} onClick={() => updateProduct(p.id, { featured: !p.featured })}>{p.featured ? "Lepas pilihan" : "Jadikan pilihan"}</button>
            {editingProduct?.id === p.id ? <div className={styles.form}>
              <label>Format / isi produk<input maxLength={120} value={editingProduct.format_label} onChange={e => setEditingProduct(current => ({ ...current, format_label: e.target.value }))} placeholder="PDF + Bonus / Banyak File" /></label>
              {editingProduct.product_type === "ebook" ? <label>Bahasa e-book<select value={editingProduct.language} onChange={e => setEditingProduct(current => ({ ...current, language: e.target.value }))}><option value="id">Bahasa Indonesia</option><option value="en">English</option><option value="id_en">Bilingual (Indonesia &amp; English)</option><option value="other">Bahasa lainnya</option></select></label> : null}
              <label>Jumlah halaman<input type="number" min="1" max="100000" step="1" value={editingProduct.page_count} onChange={e => setEditingProduct(current => ({ ...current, page_count: e.target.value }))} placeholder="Kosongkan jika tidak diketahui" /></label>
              <div className={styles.twoCol}>
                <button type="button" disabled={saving} onClick={saveProductMetadata}>{saving ? "Menyimpan..." : "Simpan info"}</button>
                <button type="button" className={styles.refresh} onClick={() => setEditingProduct(null)}>Batal</button>
              </div>
            </div> : null}
          </article>
        ))}</div> : <p className={styles.hint}>Belum ada produk. Tambahkan produk pertama melalui formulir di atas.</p>}
      </section>
      {deliveryProduct ? <section className={styles.panel}>
        <div className={styles.panelHead}><div><span>PRODUCT DELIVERY</span><h2>File: {deliveryProduct.title}</h2></div><button type="button" className={styles.refresh} onClick={() => setDeliveryProduct(null)}>Tutup</button></div>
        <form className={styles.form} onSubmit={addDeliveryFile}>
          <label>Nama file<input required maxLength={180} value={deliveryTitle} onChange={e => setDeliveryTitle(e.target.value)} placeholder="Contoh: Workbook bonus.pdf" /></label>
          <div className={styles.twoCol}>
            <label>Sumber file<select value={deliveryProvider} onChange={e => setDeliveryProvider(e.target.value)}><option value="supabase">Upload Supabase Storage</option><option value="google_drive">Google Drive</option><option value="external_url">URL eksternal HTTPS</option></select></label>
            {deliveryProvider === "supabase" ? <label>File PDF / EPUB / ZIP / DOCX<input required type="file" accept=".pdf,.epub,.zip,.docx" onChange={e => setDeliveryUpload(e.target.files?.[0] || null)} /></label> : <label>URL file / folder<input required type="url" value={deliveryUrl} onChange={e => setDeliveryUrl(e.target.value)} placeholder="https://drive.google.com/..." /></label>}
          </div>
          <p className={styles.hint}>Upload Supabase menyimpan file secara privat. Untuk Google Drive, atur izin agar pembeli dapat membuka link. Link eksternal wajib HTTPS.</p>
          <button disabled={saving || !token}>{saving ? "Menyimpan..." : "Tambah file ke produk"}</button>
        </form>
        <div className={styles.list}>
          {deliveryLoading ? <p className={styles.hint}>Memuat file...</p> : deliveryFiles.length ? deliveryFiles.map(file => <article className={styles.product} key={file.id}>
            <div className={styles.productInfo}><b>{file.title}</b><span>{file.provider} · {file.is_active ? "Aktif" : "Nonaktif"}</span></div>
            <button type="button" className={styles.smallButton} onClick={() => toggleDeliveryFile(file)}>{file.is_active ? "Nonaktifkan" : "Aktifkan"}</button>
          </article>) : <p className={styles.hint}>Belum ada file tambahan. File utama lama tetap tersedia.</p>}
        </div>
      </section> : null}
    </main>
  );
}

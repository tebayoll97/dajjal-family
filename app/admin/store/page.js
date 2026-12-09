"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import useAdminAccess from "@/app/components/useAdminAccess";
import { supabaseAdminClient } from "@/lib/supabaseAdminClient";
import styles from "./store-admin.module.css";
import StoreTransactionLogs from "./StoreTransactionLogs";
import StoreSalesAnalytics from "./StoreSalesAnalytics";
import { ImageDropzone } from "@/app/components/ui/ImageDropzone";
import { DropdownMenu } from "@/app/components/ui/DropdownMenu";
import { ConfirmDialog } from "@/app/components/ui/ConfirmDialog";
import { Dialog } from "@/app/components/ui/Dialog";
import { Button } from "@/app/components/ui/Button";
import SvgIcon from "@/app/components/ui/SvgIcon";
import { clearStoreToast, notifyStore } from "@/app/components/ui/StoreToast";
function rupiah(value) { return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value || 0)); }
function slugify(value) { return String(value || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
const catalogLabels = [
  { value: "none", label: "Tanpa label" },
  { value: "featured", label: "Featured" },
  { value: "promo", label: "Promo" },
  { value: "limited", label: "Limited" },
  { value: "bundle", label: "Bundle" },
];
function productCategories(product) {
  const raw = product?.category_tags ?? product?.categories ?? [];
  if (Array.isArray(raw)) {
    return raw
      .map(item => typeof item === "string" ? item : item?.name || item?.label || "")
      .map(item => String(item).trim())
      .filter(Boolean);
  }
  if (typeof raw !== "string" || !raw.trim()) return [];
  const value = raw.trim();
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) {
      return parsed
        .map(item => typeof item === "string" ? item : item?.name || item?.label || "")
        .map(item => String(item).trim())
        .filter(Boolean);
    }
  } catch {}
  return value.split(",").map(item => item.trim()).filter(Boolean);
}
export default function AdminStorePage() {
  const isAdmin = useAdminAccess();
  const [token, setToken] = useState("");
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("transactions");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);
  const addProductFormRef = useRef(null);
  const actionLockRef = useRef(false);
  const [toast, setToast] = useState(null);
  const [title, setTitle] = useState("");
  const [categoryInput, setCategoryInput] = useState("");
  const [author, setAuthor] = useState("");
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
  const [catalogLabel, setCatalogLabel] = useState("none");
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
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [labelFilter, setLabelFilter] = useState("all");
  const [confirmEditSave, setConfirmEditSave] = useState(false);
  const [coverPreview, setCoverPreview] = useState("");

  useEffect(() => {
    const onToast = event => {
      const detail = event.detail || {};
      const message = typeof detail.message === "string" ? detail.message.trim() : "";
      if (!message) return;
      setToast({ message, type: ["success", "error", "warning", "info"].includes(detail.type) ? detail.type : "success", duration: 4000, id: Date.now() });
    };
    const onClear = () => setToast(null);
    window.addEventListener("df-store-toast", onToast);
    window.addEventListener("df-store-toast-clear", onClear);
    return () => { window.removeEventListener("df-store-toast", onToast); window.removeEventListener("df-store-toast-clear", onClear); };
  }, []);
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(null), toast.duration || 4000); return () => window.clearTimeout(timer); }, [toast]);
  useEffect(() => {
    let active = true;
    supabaseAdminClient.auth.getSession().then(({ data }) => { if (active) setToken(data.session?.access_token || ""); });
    return () => { active = false; };
  }, []);

  const loadProducts = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const response = await fetch("/api/admin/store/products", { headers: { Authorization: "Bearer " + token }, cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Produk gagal dimuat.");
      setProducts(result.products || []);
    } catch (e) { notifyStore(e.message, "error"); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { if (isAdmin && token) loadProducts(); }, [isAdmin, token, loadProducts]);
  useEffect(() => { if (!coverFile) { setCoverPreview(""); return; } const url = URL.createObjectURL(coverFile); setCoverPreview(url); return () => URL.revokeObjectURL(url); }, [coverFile]);

  async function createProduct(status = "draft") {
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    setSaving(true); clearStoreToast();
    try {
      const form = new FormData();
      form.set("title", title); form.set("category_tags", categoryInput); form.set("author", author);
      form.set("tagline", tagline); form.set("content_summary", summary); form.set("description", description);
      form.set("format_label", formatLabel); form.set("page_count", pageCount);
      form.set("price", price); form.set("compare_at_price", comparePrice); form.set("product_type", type); form.set("language", type === "ebook" ? ebookLanguage : "");
      form.set("catalog_label", catalogLabel);
      form.set("status", status);
      form.set("delivery_provider", initialFileProvider);
      form.set("delivery_url", initialFileUrl);
      form.set("delivery_title", initialFileTitle);
      if (productFile) form.set("product_file", productFile);
      if (coverFile) form.set("cover_file", coverFile);
      const response = await fetch("/api/admin/store/products", { method: "POST", headers: { Authorization: "Bearer " + token }, body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Produk gagal dibuat.");
      notifyStore(status === "active" ? "Produk berhasil diterbitkan." : "Produk berhasil disimpan sebagai draft.");
      setTitle(""); setSlug(""); setSlugEdited(false); setCategoryInput(""); setAuthor(""); setTagline(""); setSummary(""); setDescription(""); setFormatLabel(""); setPageCount("");
      setPrice(""); setComparePrice(""); setType("ebook"); setEbookLanguage("id"); setCatalogLabel("none"); setProductFile(null); setCoverFile(null); setInitialFileProvider("google_drive"); setInitialFileUrl(""); setInitialFileTitle("");
      setConfirmAction(null);
      setActiveTab("catalog");
      await loadProducts();
    } catch (e) {
      setConfirmAction(null);
      notifyStore(e.message, "error");
    }
    finally { actionLockRef.current = false; setSaving(false); }
  }

  async function loadDeliveryFiles(product) {
    setDeliveryProduct(product); setDeliveryFiles([]); setDeliveryLoading(true);
    try {
      const response = await fetch("/api/admin/store/products/" + product.id + "/files", { headers: { Authorization: "Bearer " + token }, cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Daftar file gagal dimuat.");
      setDeliveryFiles(result.files || []);
    } catch (e) { notifyStore(e.message, "error"); }
    finally { setDeliveryLoading(false); }
  }

  async function addDeliveryFile(event) {
    event.preventDefault(); if (!deliveryProduct) return;
    setSaving(true); clearStoreToast();
    try {
      const form = new FormData(); form.set("title", deliveryTitle); form.set("provider", deliveryProvider);
      if (deliveryProvider === "supabase") { if (!deliveryUpload) throw new Error("Pilih file yang akan diunggah."); form.set("file", deliveryUpload); }
      else form.set("external_url", deliveryUrl);
      const response = await fetch("/api/admin/store/products/" + deliveryProduct.id + "/files", {
        method: "POST", headers: { Authorization: "Bearer " + token }, body: form,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "File gagal ditambahkan.");
      setDeliveryTitle(""); setDeliveryUrl(""); setDeliveryUpload(null); notifyStore("File delivery berhasil ditambahkan.");
      await loadDeliveryFiles(deliveryProduct);
    } catch (e) { notifyStore(e.message, "error"); }
    finally { setSaving(false); }
  }

  async function toggleDeliveryFile(file) {
    setSaving(true);
    try {
      const response = await fetch("/api/admin/store/products/" + deliveryProduct.id + "/files", {
        method: "PATCH", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ file_id: file.id, is_active: !file.is_active }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Status file gagal diperbarui.");
      await loadDeliveryFiles(deliveryProduct);
    } catch (e) { notifyStore(e.message, "error"); }
    finally { setSaving(false); }
  }

  function startEditProduct(product) {
    setEditingProduct({ id: product.id, title: product.title || "", slug: product.slug || "", author: product.author || "", category_tags: Array.isArray(product.category_tags) ? product.category_tags.join(", ") : "", tagline: product.tagline || "", description: product.description || "", content_summary: product.content_summary || "", price: String(product.price ?? ""), compare_at_price: String(product.compare_at_price ?? ""), product_type: product.product_type || "ebook", language: product.language || "id", format_label: product.format_label || "", page_count: product.page_count ?? product.pages ?? "", status: product.status || "draft", catalog_label: product.catalog_label || (product.featured ? "featured" : "none"), cover_file: null });
  }

  async function saveProductMetadata() {
    if (!editingProduct) return;
    const rawPages = String(editingProduct.page_count ?? "").trim();
    const page_count = rawPages ? Number(rawPages) : null;
    if (page_count !== null && (!Number.isSafeInteger(page_count) || page_count < 1 || page_count > 100000)) {
      notifyStore("Jumlah halaman harus berupa angka bulat antara 1 dan 100.000, atau dikosongkan.", "error");
      return;
    }
    setSaving(true);
    try {
      const form = new FormData();
      for (const key of ["title","slug","author","category_tags","tagline","description","content_summary","price","compare_at_price","product_type","language","format_label","status"]) form.set(key, String(editingProduct[key] ?? ""));
      form.set("page_count", page_count === null ? "" : String(page_count)); form.set("catalog_label", editingProduct.catalog_label || "none");
      if (editingProduct.cover_file) form.set("cover_file", editingProduct.cover_file);
      const response = await fetch("/api/admin/store/products/" + editingProduct.id, { method: "PATCH", headers: { Authorization: "Bearer " + token }, body: form });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || "Produk gagal diperbarui.");
      notifyStore("Produk berhasil diperbarui."); setConfirmEditSave(false); await loadProducts(); setEditingProduct(null);
    } catch (e) { notifyStore(e.message || "Produk gagal diperbarui.", "error"); }
    finally { setSaving(false); }
  }

  async function updateProduct(id, patch) {
    if (actionLockRef.current) return false;
    actionLockRef.current = true;
    setSaving(true);
    clearStoreToast();
    try {
      const response = await fetch("/api/admin/store/products/" + id, {
        method: "PATCH", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify(patch),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Perubahan gagal disimpan.");
      notifyStore(patch.status === "active" ? "Produk berhasil diterbitkan." : patch.status === "draft" ? "Produk berhasil dijadikan draft." : "Perubahan produk tersimpan."); await loadProducts(); setConfirmAction(null); return true;
    } catch (e) { setConfirmAction(null); notifyStore(e.message, "error"); return false; }
    finally { actionLockRef.current = false; setSaving(false); }
  }

  async function deleteProduct() {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      const response = await fetch("/api/admin/store/products/" + deleteTarget.id, { method: "DELETE", headers: { Authorization: "Bearer " + token } });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Produk gagal dihapus.");
      setProducts(current => current.filter(product => product.id !== deleteTarget.id));
      if (editingProduct?.id === deleteTarget.id) setEditingProduct(null);
      if (deliveryProduct?.id === deleteTarget.id) setDeliveryProduct(null);
      notifyStore("Produk berhasil dihapus."); setDeleteTarget(null);
    } catch (e) { notifyStore(e.message || "Produk gagal dihapus.", "error"); }
    finally { setDeleteLoading(false); }
  }

  const visibleProducts = products.filter(product => {
    const matchesStatus = statusFilter === "all" || product.status === statusFilter;
    const matchesTitle = String(product.title || "").toLocaleLowerCase("id").includes(search.trim().toLocaleLowerCase("id"));
    const currentLabel = product.catalog_label || (product.featured ? "featured" : "none");
    const matchesLabel = labelFilter === "all" || currentLabel === labelFilter;
    return matchesStatus && matchesTitle && matchesLabel;
  });

  if (!isAdmin) return <main className={styles.page}><section className={styles.notice}>Akses administrator diperlukan untuk mengelola DV FAMILY STORE.</section></main>;

  return (
    <main className={styles.page}>
      <header className={styles.header}><div><span>DV FAMILY STORE / COMMERCE</span><h1>DV FAMILY STORE</h1><p>Kelola katalog produk digital, harga, dan publikasi.</p></div><a href="/store" target="_blank" rel="noreferrer">Lihat toko ↗</a></header>
      <nav className={styles.adminTabs} role="tablist" aria-label="Menu Admin Store">{[{id:"transactions",label:"Log Transaksi"},{id:"add",label:"Tambah Produk"},{id:"catalog",label:"Katalog"},{id:"analytics",label:"Analitik Penjualan"}].map(tab => <button key={tab.id} type="button" role="tab" aria-selected={activeTab===tab.id} className={activeTab===tab.id?styles.adminTabActive:styles.adminTab} onClick={()=>setActiveTab(tab.id)}>{tab.label}</button>)}</nav>
      {activeTab === "transactions" ? <StoreTransactionLogs token={token} /> : null}
      {activeTab === "analytics" ? <StoreSalesAnalytics token={token} /> : null}
      {activeTab === "add" ? <section className={styles.panel}>
        <div className={styles.panelHead}><div><span>PRODUCT MANAGEMENT</span><h2>Tambah produk</h2></div><small>File produk disimpan privat</small></div>
        <form ref={addProductFormRef} className={styles.form} onSubmit={event => { event.preventDefault(); createProduct("draft"); }}>
          <label>Jenis produk<select value={type} onChange={e=>setType(e.target.value)}><option value="ebook">E-book</option><option value="license">License</option><option value="gaming">Gaming</option><option value="template">Template</option></select></label>
          {type === "ebook" ? <>
          <fieldset className={styles.formGroup}><legend>Informasi utama</legend>
          <label>Judul E-book<input required minLength={3} maxLength={140} value={title} onChange={(e) => { setTitle(e.target.value); if (!slugEdited) setSlug(slugify(e.target.value)); }} placeholder="Contoh: Panduan Strategi Kill Day" /></label>
          <label>Kategori<input required maxLength={500} value={categoryInput} onChange={e=>setCategoryInput(e.target.value)} placeholder="Spiritual, Pengembangan Diri, Filsafat"/></label>
          <label>Tagline<textarea rows="2" maxLength={300} value={tagline} onChange={e=>setTagline(e.target.value)} placeholder="Kalimat utama yang menggambarkan pesan penting ebook"/></label>
          <label>Deskripsi singkat<textarea required rows="2" maxLength={500} value={summary} onChange={e=>setSummary(e.target.value)} placeholder="Informasi produk: judul buku, jumlah halaman, penerbit, dan format"/></label>
          <label>Deskripsi panjang<textarea required rows="4" maxLength={12000} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Jelaskan isi dan manfaat E-book"/></label>
          </fieldset>
          <fieldset className={styles.formGroup}><legend>Informasi tambahan</legend>
          <label>Penulis / Penerbit (opsional)<input maxLength={180} value={author} onChange={e=>setAuthor(e.target.value)} placeholder="Nama penulis atau penerbit"/></label>
          <div className={styles.twoCol}>
            <label>Jumlah halaman (opsional)<input type="number" min="1" max="100000" step="1" value={pageCount} onChange={(e) => setPageCount(e.target.value)} placeholder="Kosongkan jika tidak diketahui" /></label>
          </div>
          <label>Bahasa e-book<select value={ebookLanguage} onChange={e => setEbookLanguage(e.target.value)}><option value="id">Bahasa Indonesia</option><option value="en">English</option><option value="id_en">Bilingual (Indonesia &amp; English)</option><option value="other">Bahasa lainnya</option></select></label>
          </fieldset>
          <fieldset className={styles.formGroup}><legend>File dan harga</legend>
          <div className={styles.twoCol}>
            <label>Harga jual (IDR)<input required type="number" min="1" step="1" value={price} onChange={e=>setPrice(e.target.value)} placeholder="49000"/></label>
            <label>Harga coret (opsional)<input type="number" min="1" step="1" value={comparePrice} onChange={e=>setComparePrice(e.target.value)} placeholder="69000"/></label>
          </div>
          <label>Format file<input required maxLength="120" value={formatLabel} onChange={e=>setFormatLabel(e.target.value)} placeholder="Contoh: PDF"/></label>
          <fieldset className={styles.formGroup}><legend>Label katalog</legend>
            <div className={styles.labelChoices}>
              {[{value:"none",label:"Tanpa label"},{value:"featured",label:"Featured"},{value:"promo",label:"Promo"},{value:"limited",label:"Limited"},{value:"bundle",label:"Bundle"}].map(option=><label className={styles.labelChoice} key={option.value}><input type="radio" name="catalog_label" value={option.value} checked={catalogLabel===option.value} onChange={()=>setCatalogLabel(option.value)}/><span>{option.label}</span></label>)}
            </div>
          </fieldset>
          <div className={styles.twoCol}>
            <label>Sumber file utama<select value={initialFileProvider} onChange={e => setInitialFileProvider(e.target.value)}>
              <option value="google_drive">Google Drive (file / folder)</option><option value="dropbox">Dropbox (file / folder)</option>
            </select></label>
            <label>Nama file / folder<input required maxLength={180} value={initialFileTitle} onChange={e => setInitialFileTitle(e.target.value)} placeholder="Contoh: Folder materi ebook" /></label>
          </div>
          <label>URL file / folder {initialFileProvider === "dropbox" ? "Dropbox" : "Google Drive"}<input required type="url" value={initialFileUrl} onChange={e => setInitialFileUrl(e.target.value)} placeholder={initialFileProvider === "dropbox" ? "https://www.dropbox.com/scl/fi/..." : "https://drive.google.com/drive/folders/..."} /></label>
          <div className={styles.coverUpload}><ImageDropzone label="Cover produk" description="JPG, PNG atau WebP · maksimal 8 MB · disimpan di Google Drive pusat" actionLabel="Pilih cover" onFiles={files=>setCoverFile(files[0])}/>{coverPreview ? <img className={styles.coverPreview} src={coverPreview} alt="Preview cover produk"/> : null}{coverFile ? <small>{coverFile.name}</small> : null}</div>
          </fieldset>
          <p className={styles.hint}>Slug, SEO, Open Graph, dan alt cover dibuat otomatis.</p>
          <div className={styles.editActions}><button type="submit" disabled={saving || !token || !coverFile}>{saving ? "Menyimpan..." : "Simpan sebagai draft"}</button><button type="button" disabled={saving || !token || !coverFile} onClick={() => { if (addProductFormRef.current?.reportValidity()) setConfirmAction({ kind: "create", status: "active", title }); }}>Terbitkan</button></div>
          </> : <p className={styles.hint}>Form untuk jenis produk ini akan disiapkan pada tahap berikutnya.</p>}
        </form>
      </section> : null}
      {activeTab === "catalog" ? <section className={styles.panel}>
        <div className={styles.panelHead}><div><span>CATALOG</span><h2>Produk tersimpan</h2></div><button type="button" className={styles.refresh} onClick={loadProducts}>Muat ulang</button></div>
        <div className={styles.catalogTools}>
          <label className={styles.catalogSearch} htmlFor="admin-catalog-search">
            <SvgIcon name="search" size="17px"/>
            <input id="admin-catalog-search" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Cari berdasarkan judul produk..." autoComplete="off"/>
            {search ? <button type="button" aria-label="Hapus pencarian" onClick={() => setSearch("")}><SvgIcon name="close" size="16px"/></button> : null}
          </label>
          <select aria-label="Filter berdasarkan label" value={labelFilter} onChange={event => setLabelFilter(event.target.value)}>
            <option value="all">Semua Label</option>
            {catalogLabels.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </div>
        {loading ? <p className={styles.hint}>Memuat katalog...</p> : products.length ? visibleProducts.length ? <div className={styles.list}>{visibleProducts.map((p) => {
          const currentLabel = p.catalog_label || (p.featured ? "featured" : "none");
          const labelInfo = catalogLabels.find(item => item.value === currentLabel);
          const categories = productCategories(p);
          const priceValue = Number(p.price || 0);
          const compareValue = Number(p.compare_at_price || 0);
          const hasDiscount = Number.isFinite(compareValue) && Number.isFinite(priceValue) && compareValue > priceValue && priceValue > 0;
          const discountPercent = hasDiscount ? Math.round(((compareValue - priceValue) / compareValue) * 100) : 0;
          return (
          <article className={styles.product} key={p.id}>
            <div className={styles.productInfo}>
              <div className={styles.productMediaActions}>
                {p.cover_image_url ? <img className={styles.productCover} src={p.cover_image_url} alt="" /> : <span className={styles.coverFallback}>DV</span>}
                <DropdownMenu label="Aksi" className={styles.productActions}>
                  <button type="button" onClick={e => { e.currentTarget.closest("details")?.removeAttribute("open"); startEditProduct(p); }}>Edit info</button>
                  <button type="button" onClick={e => { e.currentTarget.closest("details")?.removeAttribute("open"); loadDeliveryFiles(p); }}>Kelola file</button>
                  <button type="button" onClick={e => { e.currentTarget.closest("details")?.removeAttribute("open"); setConfirmAction({ kind: "status", id: p.id, status: p.status === "active" ? "draft" : "active", title: p.title }); }}>{p.status === "active" ? "Jadikan draft" : "Terbitkan"}</button>
                  <button type="button" className={styles.dangerAction} onClick={e => { e.currentTarget.closest("details")?.removeAttribute("open"); setDeleteTarget(p); }}>Hapus produk</button>
                </DropdownMenu>
              </div>
              <div className={styles.productDetails}>
                <b>{p.title}</b>
                {p.slug ? <a className={styles.productSlug} href={`https://store.dajjalfamily.com/product/${encodeURIComponent(p.slug)}`} target="_blank" rel="noreferrer">/{p.slug}</a> : null}
                {categories.length ? <span className={styles.productCategories}>{categories.join(" · ")}</span> : null}
                {labelInfo && labelInfo.value !== "none" ? <span className={styles.catalogLabel} data-label={labelInfo.value}>{labelInfo.label}</span> : null}
                <div className={styles.productPriceRow}>
                  <div className={styles.productPriceStack}>
                    <strong>{rupiah(priceValue)}</strong>
                    {hasDiscount ? <del>{rupiah(compareValue)}</del> : null}
                  </div>
                  {hasDiscount ? <strong className={styles.productDiscount}>{discountPercent}%</strong> : null}
                </div>
              </div>
            </div>
            <span className={styles.status} data-status={p.status}>{p.status.toUpperCase()}</span>
            {editingProduct?.id === p.id ? <Dialog open={!!editingProduct} onClose={() => { if (!saving) setEditingProduct(null); }} title="Edit informasi produk" description="Perbarui informasi katalog produk." closeOnEscape={!saving} closeDisabled={saving} closeOnBackdrop={false}>
              <div className={styles.editPanel}>
              <label>Jenis produk<input value={editingProduct.product_type === "ebook" ? "E-book" : editingProduct.product_type} disabled/></label>
              {editingProduct.product_type === "ebook" ? <>
                <fieldset className={styles.formGroup}><legend>Informasi utama</legend>
                  <label>Judul E-book<input required value={editingProduct.title} onChange={e=>setEditingProduct(v=>({...v,title:e.target.value}))}/></label>
                  <label>Kategori<input value={editingProduct.category_tags} onChange={e=>setEditingProduct(v=>({...v,category_tags:e.target.value}))} placeholder="Spiritual, Pengembangan Diri"/></label>
                  <label>Tagline<textarea rows="2" maxLength={300} value={editingProduct.tagline} onChange={e=>setEditingProduct(v=>({...v,tagline:e.target.value}))} placeholder="Kalimat utama yang menggambarkan pesan penting ebook"/></label>
                  <label>Deskripsi singkat<textarea rows="2" value={editingProduct.content_summary} onChange={e=>setEditingProduct(v=>({...v,content_summary:e.target.value}))} placeholder="Informasi produk: judul buku, halaman, penerbit, format"/></label>
                  <label>Deskripsi panjang<textarea rows="4" value={editingProduct.description} onChange={e=>setEditingProduct(v=>({...v,description:e.target.value}))}/></label>
                </fieldset>
                <fieldset className={styles.formGroup}><legend>Informasi tambahan</legend>
                  <label>Penulis / Penerbit (opsional)<input value={editingProduct.author} onChange={e=>setEditingProduct(v=>({...v,author:e.target.value}))}/></label>
                  <div className={styles.twoCol}>
                    <label>Jumlah halaman<input type="number" min="1" max="100000" value={editingProduct.page_count} onChange={e=>setEditingProduct(v=>({...v,page_count:e.target.value}))}/></label>
                    <label>Bahasa<select value={editingProduct.language} onChange={e=>setEditingProduct(v=>({...v,language:e.target.value}))}><option value="id">Indonesia</option><option value="en">English</option><option value="id_en">Bilingual</option><option value="other">Lainnya</option></select></label>
                  </div>
                </fieldset>
                <fieldset className={styles.formGroup}><legend>File dan harga</legend>
                  <label>Format file<input value={editingProduct.format_label} onChange={e=>setEditingProduct(v=>({...v,format_label:e.target.value}))}/></label>
                  <div className={styles.twoCol}>
                    <label>Harga<input type="number" min="1" value={editingProduct.price} onChange={e=>setEditingProduct(v=>({...v,price:e.target.value}))}/></label>
                    <label>Harga coret<input type="number" min="1" value={editingProduct.compare_at_price} onChange={e=>setEditingProduct(v=>({...v,compare_at_price:e.target.value}))}/></label>
                  </div>
                  <label>Status<select value={editingProduct.status} onChange={e=>setEditingProduct(v=>({...v,status:e.target.value}))}><option value="draft">Draft</option><option value="active">Aktif</option><option value="archived">Arsip</option></select></label>
                  <div className={styles.coverEdit}><ImageDropzone label="Ganti cover E-book" description="JPG, PNG atau WebP · maksimal 8 MB · Google Drive" actionLabel="Pilih cover" onFiles={files=>setEditingProduct(v=>({...v,cover_file:files[0]}))}/>{editingProduct.cover_file?<span>{editingProduct.cover_file.name}</span>:null}</div>
                </fieldset>
                <fieldset className={styles.formGroup}><legend>Label katalog</legend><div className={styles.labelChoices}>{[{value:"none",label:"Tanpa label"},{value:"featured",label:"Featured"},{value:"promo",label:"Promo"},{value:"limited",label:"Limited"},{value:"bundle",label:"Bundle"}].map(option=><label className={styles.labelChoice} key={option.value}><input type="radio" name={"catalog_label_"+editingProduct.id} value={option.value} checked={(editingProduct.catalog_label||"none")===option.value} onChange={()=>setEditingProduct(v=>({...v,catalog_label:option.value}))}/><span>{option.label}</span></label>)}</div></fieldset>
                <div className={styles.editActions}><button type="button" disabled={saving} onClick={() => setConfirmEditSave(true)}>{saving?"Menyimpan...":"Simpan perubahan"}</button><button type="button" className={styles.refresh} disabled={saving} onClick={()=>setEditingProduct(null)}>Batal</button></div>
              </> : <p className={styles.hint}>Form jenis produk ini belum tersedia.</p>}
            </div>
            </Dialog> : null}
          </article>
          );
        })}</div> : <p className={styles.hint}>Tidak ada produk yang cocok dengan pencarian atau filter label.</p> : <p className={styles.hint}>Belum ada produk. Tambahkan produk pertama melalui formulir di atas.</p>}
      {deliveryProduct ? <Dialog open={!!deliveryProduct} onClose={() => { if (!saving && !deliveryLoading) setDeliveryProduct(null); }} title="Kelola file produk" description={deliveryProduct.title} closeOnEscape={!saving && !deliveryLoading} closeDisabled={saving || deliveryLoading} closeOnBackdrop={false}>
      <section className={styles.deliveryPanel}>
        <div className={styles.panelHead}><div><span>PRODUCT DELIVERY</span><h2>File: {deliveryProduct.title}</h2></div><button type="button" className={styles.refresh} disabled={saving || deliveryLoading} onClick={() => setDeliveryProduct(null)}>Tutup</button></div>
        <form className={styles.form} onSubmit={addDeliveryFile}>
          <label>Nama file<input required maxLength={180} value={deliveryTitle} onChange={e => setDeliveryTitle(e.target.value)} placeholder="Contoh: Workbook bonus.pdf" /></label>
          <div className={styles.twoCol}>
            <label>Sumber file<select value={deliveryProvider} onChange={e => setDeliveryProvider(e.target.value)}><option value="google_drive">Google Drive</option><option value="dropbox">Dropbox</option></select></label>
            <label>URL file / folder {deliveryProvider === "dropbox" ? "Dropbox" : "Google Drive"}<input required type="url" value={deliveryUrl} onChange={e => setDeliveryUrl(e.target.value)} placeholder={deliveryProvider === "dropbox" ? "https://www.dropbox.com/scl/fi/..." : "https://drive.google.com/..."} /></label>
          </div>
          <p className={styles.hint}>Gunakan link file atau folder Google Drive atau Dropbox. Pastikan izin berbagi sudah diatur agar pembeli dapat mengakses file.</p>
          <button disabled={saving || !token}>{saving ? "Menyimpan..." : "Tambah file ke produk"}</button>
        </form>
        <div className={styles.list}>
          {deliveryLoading ? <p className={styles.hint}>Memuat file...</p> : deliveryFiles.length ? deliveryFiles.map(file => <article className={styles.product} key={file.id}>
            <div className={styles.productInfo}><b>{file.title}</b><span>{file.provider === "dropbox" ? "Dropbox" : file.provider === "google_drive" ? "Google Drive" : file.provider} · {file.is_active ? "Aktif" : "Nonaktif"}</span></div>
            <button type="button" className={styles.smallButton} disabled={saving || deliveryLoading} onClick={() => toggleDeliveryFile(file)}>{file.is_active ? "Nonaktifkan" : "Aktifkan"}</button>
          </article>) : <p className={styles.hint}>Belum ada file tambahan. File utama lama tetap tersedia.</p>}
        </div>
      </section>
      </Dialog> : null}
      </section> : null}
      <Dialog open={!!confirmAction} onClose={() => { if (!saving) setConfirmAction(null); }} title={confirmAction?.kind === "create" ? "Terbitkan produk?" : confirmAction?.status === "active" ? "Terbitkan produk?" : "Jadikan draft?"} description={confirmAction ? `Apakah Anda yakin ingin ${confirmAction.status === "active" ? "menerbitkan" : "mengubah"} produk “${confirmAction.title || "ini"}”${confirmAction.status === "draft" ? " menjadi draft" : " ke katalog publik"}?` : ""} closeOnEscape={!saving} closeDisabled={saving} closeOnBackdrop={false} actions={<><Button variant="secondary" disabled={saving} onClick={() => setConfirmAction(null)}>Tidak</Button><Button disabled={saving} loading={saving} onClick={() => confirmAction?.kind === "create" ? createProduct("active") : updateProduct(confirmAction.id, { status: confirmAction.status })}>Ya, lanjutkan</Button></>}><p className={styles.confirmNote}>Periksa kembali pilihan ini sebelum melanjutkan.</p></Dialog>
      <ConfirmDialog open={confirmEditSave} onClose={() => { if (!saving) setConfirmEditSave(false); }} onConfirm={saveProductMetadata} title="Simpan perubahan produk?" description="Perubahan informasi produk akan disimpan dan ditampilkan sesuai status publikasinya." confirmLabel="Ya, simpan perubahan" cancelLabel="Tidak, kembali" loading={saving}><p className={styles.confirmNote}>Pastikan judul, kategori, harga, dan informasi produk sudah benar.</p></ConfirmDialog>
      <ConfirmDialog open={!!deleteTarget} onClose={() => { if (!deleteLoading) setDeleteTarget(null); }} onConfirm={deleteProduct} title="Hapus produk?" description={deleteTarget ? `Produk “${deleteTarget.title}” akan dihapus dari katalog. Riwayat pesanan tetap dipertahankan.` : ""} confirmLabel="Ya, hapus produk" cancelLabel="Tidak, batalkan" confirmVariant="danger" loading={deleteLoading}><p className={styles.confirmNote}>Tindakan ini tidak dapat dibatalkan. Cover produk yang tersimpan di Google Drive akan dihapus. File sumber e-book di Google Drive atau Dropbox tidak ikut dihapus.</p></ConfirmDialog>
      {toast ? <div className={styles.toastLayer} aria-live="polite" aria-atomic="true"><div key={toast.id} className={styles.toastCard} data-type={toast.type} role={toast.type === "error" ? "alert" : "status"}><span className={styles.toastIcon} aria-hidden="true">{toast.type === "success" ? "✓" : toast.type === "error" ? "!" : toast.type === "warning" ? "⚠" : "i"}</span><span className={styles.toastMessage}>{toast.message}</span><button type="button" className={styles.toastClose} aria-label="Tutup notifikasi" onClick={() => setToast(null)}>×</button><span className={styles.toastTimer} style={{ animationDuration: (toast.duration || 4000) + "ms" }} /></div></div> : null}
    </main>
  );
}

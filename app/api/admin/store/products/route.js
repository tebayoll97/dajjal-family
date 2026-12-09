import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { storeDriveImageUrl } from "@/lib/storeDriveMedia";
import { verifyAdmin } from "@/lib/adminAuth";
import { getGoogleDriveAccessToken, findOrCreateDriveFolder, uploadDriveFile, makeDriveFilePubliclyReadable, deleteDriveFile } from "@/lib/googleDriveStorage";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0" };
function reply(data, status = 200) { return NextResponse.json(data, { status, headers }); }
function slugify(value) {
  return String(value || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 90);
}
function safeName(value) { return String(value || "file").split(/[\\/]/).pop().replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100); }
const fileTypes = new Set(["application/pdf", "application/epub+zip", "application/zip", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]);
const coverTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
export async function GET(request) {
  const auth = await verifyAdmin(request);
  if (!auth.authorized) return reply({ error: auth.error }, auth.status);
  const { data, error } = await supabaseAdmin.from("df_store_products")
    .select("id,slug,title,tagline,description,content_summary,price,compare_at_price,product_type,cover_image_url,cover_google_drive_file_id,status,featured,catalog_label,format_label,page_count,pages,language,category_tags,created_at")
    .order("created_at", { ascending: false });
  if (error) return reply({ error: "Tidak dapat memuat produk." }, 500);
  const ids = (data || []).map(product => product.id);
  const { data: ebookRows } = ids.length ? await supabaseAdmin.from("df_store_ebook_details").select("product_id,author,publisher").in("product_id", ids) : { data: [] };
  const ebookMap = new Map((ebookRows || []).map(row => [row.product_id, row]));
  return reply({ products: (data || []).map(product => ({ ...product, author: ebookMap.get(product.id)?.author || "", publisher: ebookMap.get(product.id)?.publisher || "", cover_image_url: storeDriveImageUrl(product) })) });
}
export async function POST(request) {
  const auth = await verifyAdmin(request);
  if (!auth.authorized) return reply({ error: auth.error }, auth.status);

  let uploadedDriveCover = null;
  try {
    const form = await request.formData();
    const title = String(form.get("title") || "").trim().slice(0, 140);
    const slug = slugify(form.get("slug") || title);
    const description = String(form.get("description") || "").trim().slice(0, 12000);
    const tagline = String(form.get("tagline") || "").trim().slice(0, 300);
    const catalogLabel = String(form.get("catalog_label") || "none");
    const contentSummary = String(form.get("content_summary") || "").trim().slice(0, 500);
    const formatLabel = String(form.get("format_label") || "").trim().slice(0, 120);
    const categories = String(form.get("category_tags") || "").split(",").map(value => value.trim()).filter(Boolean).slice(0, 20);
    const author = String(form.get("author") || "").trim().slice(0, 180);
    const pageCountRaw = String(form.get("page_count") || "").trim();
    const pageCount = pageCountRaw ? Number(pageCountRaw) : null;
    const price = Number(form.get("price"));
    const compareRaw = String(form.get("compare_at_price") || "").trim();
    const compareAtPrice = compareRaw ? Number(compareRaw) : null;
    const productType = String(form.get("product_type") || "ebook");
    const status = String(form.get("status") || "draft");
    const language = productType === "ebook" ? String(form.get("language") || "id") : null;
    const productFile = form.get("product_file");
    const deliveryProvider = String(form.get("delivery_provider") || "google_drive");
    const deliveryUrl = String(form.get("delivery_url") || "").trim().slice(0, 2000);
    const deliveryTitle = String(form.get("delivery_title") || (productFile?.name || "")).trim().slice(0, 180);
    const coverFile = form.get("cover_file");
    if (title.length < 3 || !slug || !Number.isSafeInteger(price) || price < 1) return reply({ error: "Judul, slug, dan harga wajib diisi dengan benar." }, 400);
    if (productType === "ebook" && (!contentSummary || !description || !formatLabel || !categories.length || !language || !coverFile || !deliveryUrl)) return reply({ error: "Lengkapi judul, kategori, deskripsi, bahasa, format, cover, file, dan harga E-book." }, 400);
    if (compareAtPrice !== null && (!Number.isSafeInteger(compareAtPrice) || compareAtPrice < price)) return reply({ error: "Harga pembanding harus sama atau lebih tinggi dari harga jual." }, 400);
    if (pageCount !== null && (!Number.isSafeInteger(pageCount) || pageCount < 1 || pageCount > 100000)) return reply({ error: "Jumlah halaman harus berupa angka bulat antara 1 dan 100.000, atau dikosongkan." }, 400);
    if (!["ebook", "download", "template", "license", "gaming"].includes(productType)) return reply({ error: "Jenis produk tidak valid." }, 400);
    if (productType === "ebook" && !["id", "en", "id_en", "other"].includes(language)) return reply({ error: "Bahasa e-book tidak valid." }, 400);
    if (!["none", "featured", "promo", "limited", "bundle"].includes(catalogLabel)) return reply({ error: "Label katalog tidak valid." }, 400);
    if (!["draft", "active"].includes(status)) return reply({ error: "Status publikasi tidak valid." }, 400);
    if (!["google_drive", "dropbox"].includes(deliveryProvider) || deliveryTitle.length < 1) return reply({ error: "Nama dan sumber file utama wajib diisi." }, 400);
    {
      try {
        const url = new URL(deliveryUrl);
        const allowedHosts = deliveryProvider === "dropbox" ? ["dropbox.com", "www.dropbox.com", "dl.dropboxusercontent.com"] : ["drive.google.com", "docs.google.com"];
        if (url.protocol !== "https:" || !allowedHosts.includes(url.hostname.toLowerCase())) throw new Error();
      } catch { return reply({ error: deliveryProvider === "dropbox" ? "URL Dropbox tidak valid." : "URL Google Drive tidak valid." }, 400); }
    }
    const { data: existing } = await supabaseAdmin.from("df_store_products").select("id").eq("slug", slug).maybeSingle();
    if (existing) return reply({ error: "Slug produk sudah digunakan." }, 409);
    const productPath = null;
    let coverUrl = null;
    let coverDriveId = null;
    if (coverFile && typeof coverFile.arrayBuffer === "function" && coverFile.size > 0) {
      if (coverFile.size > 8388608 || !coverTypes.has(coverFile.type)) throw new Error("Cover harus JPG, PNG, atau WebP maksimal 8 MB.");
      const accessToken = await getGoogleDriveAccessToken();
      const { data: connection, error: connectionError } = await supabaseAdmin.from("df_storage_connections")
        .select("drive_root_folder_id").eq("singleton", true).maybeSingle();
      if (connectionError) throw connectionError;
      if (!connection?.drive_root_folder_id) throw new Error("Google Drive pusat belum terhubung.");
      const storeFolder = await findOrCreateDriveFolder({ accessToken, name: "DV FAMILY STORE", parentId: connection.drive_root_folder_id });
      const productsFolder = await findOrCreateDriveFolder({ accessToken, name: "Products", parentId: storeFolder.id });
      const productFolder = await findOrCreateDriveFolder({ accessToken, name: slug, parentId: productsFolder.id });
      const coverSlot = (slug.slice(0, 65).replace(/-+$/,"") || "product") + "-cover";
      uploadedDriveCover = await uploadDriveFile({ accessToken, file: coverFile, folderId: productFolder.id, slot: coverSlot });
      await makeDriveFilePubliclyReadable({ accessToken, fileId: uploadedDriveCover.id });
      coverDriveId = uploadedDriveCover.id;
      coverUrl = "/api/store/media/" + encodeURIComponent(coverDriveId);
    }
    const { data: product, error } = await supabaseAdmin.from("df_store_products").insert({
      slug, title, tagline, description, content_summary: contentSummary, product_type: productType, language,
      price, compare_at_price: compareAtPrice, cover_image_url: coverUrl, cover_google_drive_file_id: coverDriveId, file_path: productPath,
      format_label: formatLabel || null, page_count: pageCount, pages: pageCount, category_tags: categories,
      status, catalog_label: catalogLabel, featured: catalogLabel === "featured",
    }).select("id,slug,title,status").single();
    if (error) throw new Error("Data produk gagal disimpan.");
    if (productType === "ebook") {
      const { error: ebookError } = await supabaseAdmin.from("df_store_ebook_details").upsert({ product_id: product.id, author: author || null, publisher: null, updated_at: new Date().toISOString() });
      if (ebookError) { await supabaseAdmin.from("df_store_products").delete().eq("id", product.id); throw new Error("Informasi E-book gagal disimpan."); }
    }
    const { error: deliveryError } = await supabaseAdmin.from("df_store_product_files").insert({
      product_id: product.id, title: deliveryTitle, provider: deliveryProvider,
      storage_path: null, external_url: deliveryUrl,
      file_name: null, mime_type: null,
      sort_order: 0, is_active: true,
    });
    if (deliveryError) {
      await supabaseAdmin.from("df_store_products").delete().eq("id", product.id);
      throw new Error("File utama gagal disimpan. Pastikan migrasi File Delivery sudah diterapkan.");
    }
    return reply({ success: true, product });
  } catch (error) {
    if (uploadedDriveCover?.id) { try { const accessToken = await getGoogleDriveAccessToken(); await deleteDriveFile({ accessToken, fileId: uploadedDriveCover.id }); } catch (cleanupError) { console.error("Store Drive cover cleanup failed:", cleanupError); } }
    console.error("Admin store product create failed:", error);
    return reply({ error: error.message || "Produk gagal dibuat." }, 400);
  }
}

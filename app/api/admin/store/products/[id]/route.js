import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { verifyAdmin } from "@/lib/adminAuth";
import { storeDriveImageUrl } from "@/lib/storeDriveMedia";
import { getGoogleDriveAccessToken, findOrCreateDriveFolder, uploadDriveFile, makeDriveFilePubliclyReadable, deleteDriveFile } from "@/lib/googleDriveStorage";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0" };
function reply(data, status = 200) { return NextResponse.json(data, { status, headers }); }
function slugify(value) { return String(value || "").toLowerCase().normalize("NFKD").replace(/[\\u0300-\\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 90); }
const coverTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
export async function DELETE(request, { params }) {
  const auth = await verifyAdmin(request);
  if (!auth.authorized) return reply({ error: auth.error }, auth.status);
  try {
    const { id } = await params;
    const { data: product, error: productError } = await supabaseAdmin.from("df_store_products").select("id,title,file_path,cover_google_drive_file_id").eq("id", id).maybeSingle();
    if (productError || !product) return reply({ error: "Produk tidak ditemukan." }, 404);
    const { error: deleteError } = await supabaseAdmin.from("df_store_products").delete().eq("id", id);
    if (deleteError) throw new Error("Produk gagal dihapus. Periksa relasi data produk lalu coba lagi.");
    if (product.cover_google_drive_file_id) {
      try { await deleteDriveFile({ accessToken: await getGoogleDriveAccessToken(), fileId: product.cover_google_drive_file_id }); }
      catch (error) { console.error("Store cover cleanup failed:", error); }
    }
    return reply({ success: true });
  } catch (error) {
    console.error("Admin Store product delete failed:", error);
    return reply({ error: error.message || "Produk gagal dihapus." }, 400);
  }
}

export async function PATCH(request, { params }) {
  const auth = await verifyAdmin(request);
  if (!auth.authorized) return reply({ error: auth.error }, auth.status);
  let uploadedCover = null;
  try {
    const { id } = await params;
    const contentType = request.headers.get("content-type") || "";
    const isForm = contentType.includes("multipart/form-data");
    const body = isForm ? await request.formData() : await request.json();
    const get = (key) => isForm ? body.get(key) : body[key];
    const { data: current, error: currentError } = await supabaseAdmin.from("df_store_products")
      .select("id,slug,title,product_type,cover_google_drive_file_id").eq("id", id).maybeSingle();
    if (currentError || !current) return reply({ error: "Produk tidak ditemukan." }, 404);
    const update = {};
    const fields = ["title", "tagline", "description", "content_summary"];
    for (const field of fields) if (get(field) !== undefined && get(field) !== null) {
      const limits = { title: 140, tagline: 300, description: 12000, content_summary: 500 };
      const value = String(get(field)).trim().slice(0, limits[field]);
      if (field === "title" && value.length < 3) return reply({ error: "Judul minimal 3 karakter." }, 400);
      update[field] = value || (field === "title" || field === "description" ? current[field] : null);
    }
    if (get("slug") !== undefined && get("slug") !== null) {
      const slug = slugify(get("slug"));
      if (!slug) return reply({ error: "Slug tidak valid." }, 400);
      if (slug !== current.slug) {
        const { data: duplicate } = await supabaseAdmin.from("df_store_products").select("id").eq("slug", slug).neq("id", id).maybeSingle();
        if (duplicate) return reply({ error: "Slug sudah digunakan produk lain." }, 409);
      }
      update.slug = slug;
    }
    if (get("price") !== undefined && get("price") !== null && get("price") !== "") {
      const price = Number(get("price"));
      if (!Number.isSafeInteger(price) || price < 1) return reply({ error: "Harga jual tidak valid." }, 400);
      update.price = price;
    }
    if (get("compare_at_price") !== undefined) {
      const raw = get("compare_at_price");
      const value = raw === null || raw === "" ? null : Number(raw);
      if (value !== null && (!Number.isSafeInteger(value) || value < (update.price ?? 1))) return reply({ error: "Harga pembanding harus sama atau lebih tinggi dari harga jual." }, 400);
      update.compare_at_price = value;
    }
    if (get("product_type") !== undefined && get("product_type") !== null) {
      const value = String(get("product_type"));
      if (!["ebook", "download", "template", "license", "gaming"].includes(value)) return reply({ error: "Jenis produk tidak valid." }, 400);
      update.product_type = value;
    }
    if (get("category_tags") !== undefined) {
      const raw = Array.isArray(get("category_tags")) ? get("category_tags").join(",") : String(get("category_tags") || "");
      update.category_tags = raw.split(",").map(value => value.trim()).filter(Boolean).slice(0, 20);
    }
    if (get("status") !== undefined && ["draft", "active", "archived"].includes(get("status"))) update.status = get("status");
    if (get("catalog_label") !== undefined) {
      const value = String(get("catalog_label") || "none");
      if (!["none", "featured", "promo", "limited", "bundle"].includes(value)) return reply({ error: "Label katalog tidak valid." }, 400);
      update.catalog_label = value;
      update.featured = value === "featured";
    } else if (get("featured") !== undefined) {
      update.featured = get("featured") === true || get("featured") === "true";
      update.catalog_label = update.featured ? "featured" : "none";
    }
    if (get("language") !== undefined) {
      const value = get("language") === "" || get("language") === null ? null : String(get("language"));
      if (value !== null && !["id", "en", "id_en", "other"].includes(value)) return reply({ error: "Bahasa e-book tidak valid." }, 400);
      update.language = value;
    }
    if (get("format_label") !== undefined) update.format_label = String(get("format_label") || "").trim().slice(0, 120) || null;
    if (get("page_count") !== undefined) {
      const raw = get("page_count");
      const value = raw === null || raw === "" ? null : Number(raw);
      if (value !== null && (!Number.isSafeInteger(value) || value < 1 || value > 100000)) return reply({ error: "Jumlah halaman tidak valid." }, 400);
      update.page_count = value; update.pages = value;
    }
    const coverFile = get("cover_file");
    if (coverFile && typeof coverFile.arrayBuffer === "function" && coverFile.size > 0) {
      if (coverFile.size > 8388608 || !coverTypes.has(coverFile.type)) return reply({ error: "Cover harus JPG, PNG, atau WebP maksimal 8 MB." }, 400);
      const accessToken = await getGoogleDriveAccessToken();
      const { data: connection, error: connectionError } = await supabaseAdmin.from("df_storage_connections").select("drive_root_folder_id").eq("singleton", true).maybeSingle();
      if (connectionError) throw connectionError;
      if (!connection?.drive_root_folder_id) return reply({ error: "Google Drive pusat belum terhubung." }, 409);
      const nextSlug = update.slug || current.slug;
      const storeFolder = await findOrCreateDriveFolder({ accessToken, name: "DV FAMILY STORE", parentId: connection.drive_root_folder_id });
      const productsFolder = await findOrCreateDriveFolder({ accessToken, name: "Products", parentId: storeFolder.id });
      const productFolder = await findOrCreateDriveFolder({ accessToken, name: nextSlug, parentId: productsFolder.id });
      uploadedCover = await uploadDriveFile({ accessToken, file: coverFile, folderId: productFolder.id, slot: (nextSlug.slice(0, 65).replace(/-+$/,"") || "product") + "-cover" });
      await makeDriveFilePubliclyReadable({ accessToken, fileId: uploadedCover.id });
      update.cover_google_drive_file_id = uploadedCover.id;
      update.cover_image_url = "/api/store/media/" + encodeURIComponent(uploadedCover.id);
    }
    const author = get("author") === undefined ? undefined : String(get("author") || "").trim().slice(0, 180);
    if (!Object.keys(update).length && author === undefined) return reply({ error: "Tidak ada perubahan yang dikirim." }, 400);
    update.updated_at = new Date().toISOString();
    const { data, error } = await supabaseAdmin.from("df_store_products").update(update).eq("id", id)
      .select("id,slug,title,tagline,description,content_summary,price,compare_at_price,product_type,cover_image_url,cover_google_drive_file_id,status,featured,catalog_label,format_label,page_count,language").single();
    if (error) throw new Error("Produk gagal diperbarui.");
    if ((update.product_type || current.product_type) === "ebook" && author !== undefined) {
      const { error: ebookError } = await supabaseAdmin.from("df_store_ebook_details").upsert({ product_id: id, author: author || null, publisher: null, updated_at: new Date().toISOString() });
      if (ebookError) throw new Error("Informasi E-book gagal diperbarui.");
    }
    if (uploadedCover && current.cover_google_drive_file_id) {
      try { await deleteDriveFile({ accessToken: await getGoogleDriveAccessToken(), fileId: current.cover_google_drive_file_id }); }
      catch (cleanupError) { console.error("Previous Store cover cleanup failed:", cleanupError); }
    }
    return reply({ success: true, product: { ...data, cover_image_url: storeDriveImageUrl(data) } });
  } catch (error) {
    if (uploadedCover?.id) {
      try { await deleteDriveFile({ accessToken: await getGoogleDriveAccessToken(), fileId: uploadedCover.id }); }
      catch (cleanupError) { console.error("New Store cover cleanup failed:", cleanupError); }
    }
    console.error("Admin Store product update failed:", error);
    return reply({ error: error.message || "Produk gagal diperbarui." }, 400);
  }
}

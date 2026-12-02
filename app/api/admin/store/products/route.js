import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { verifyAdmin } from "@/lib/adminAuth";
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
    .select("id,slug,title,tagline,price,compare_at_price,product_type,cover_image_url,status,featured,created_at")
    .order("created_at", { ascending: false });
  if (error) return reply({ error: "Tidak dapat memuat produk." }, 500);
  return reply({ products: data || [] });
}
export async function POST(request) {
  const auth = await verifyAdmin(request);
  if (!auth.authorized) return reply({ error: auth.error }, auth.status);
  let uploadedProductPath = null;
  let uploadedCoverPath = null;
  try {
    const form = await request.formData();
    const title = String(form.get("title") || "").trim().slice(0, 140);
    const slug = slugify(form.get("slug") || title);
    const description = String(form.get("description") || "").trim().slice(0, 12000);
    const tagline = String(form.get("tagline") || "").trim().slice(0, 180);
    const contentSummary = String(form.get("content_summary") || "").trim().slice(0, 500);
    const price = Number(form.get("price"));
    const compareRaw = String(form.get("compare_at_price") || "").trim();
    const compareAtPrice = compareRaw ? Number(compareRaw) : null;
    const productType = String(form.get("product_type") || "ebook");
    const productFile = form.get("product_file");
    const coverFile = form.get("cover_file");
    if (title.length < 3 || !slug || !Number.isSafeInteger(price) || price < 1) return reply({ error: "Judul, slug, dan harga wajib diisi dengan benar." }, 400);
    if (compareAtPrice !== null && (!Number.isSafeInteger(compareAtPrice) || compareAtPrice < price)) return reply({ error: "Harga pembanding harus sama atau lebih tinggi dari harga jual." }, 400);
    if (!["ebook", "download", "template"].includes(productType)) return reply({ error: "Jenis produk tidak valid." }, 400);
    if (!productFile || typeof productFile.arrayBuffer !== "function" || productFile.size < 1 || productFile.size > 52428800) return reply({ error: "File produk wajib diunggah dan maksimal 50 MB." }, 400);
    if (!fileTypes.has(productFile.type)) return reply({ error: "Format produk harus PDF, EPUB, ZIP, atau DOCX." }, 400);
    const { data: existing } = await supabaseAdmin.from("df_store_products").select("id").eq("slug", slug).maybeSingle();
    if (existing) return reply({ error: "Slug produk sudah digunakan." }, 409);
    const productPath = "products/" + randomUUID() + "-" + safeName(productFile.name);
    const productUpload = await supabaseAdmin.storage.from("df-store-products").upload(productPath, productFile, { contentType: productFile.type, upsert: false });
    if (productUpload.error) throw new Error("File produk gagal diunggah.");
    uploadedProductPath = productPath;
    let coverUrl = null;
    if (coverFile && typeof coverFile.arrayBuffer === "function" && coverFile.size > 0) {
      if (coverFile.size > 8388608 || !coverTypes.has(coverFile.type)) throw new Error("Cover harus JPG, PNG, atau WebP maksimal 8 MB.");
      const coverPath = "covers/" + randomUUID() + "-" + safeName(coverFile.name);
      const coverUpload = await supabaseAdmin.storage.from("df-store-covers").upload(coverPath, coverFile, { contentType: coverFile.type, upsert: false });
      if (coverUpload.error) throw new Error("Cover gagal diunggah.");
      uploadedCoverPath = coverPath;
      coverUrl = supabaseAdmin.storage.from("df-store-covers").getPublicUrl(coverPath).data.publicUrl;
    }
    const { data: product, error } = await supabaseAdmin.from("df_store_products").insert({
      slug, title, tagline, description, content_summary: contentSummary, product_type: productType,
      price, compare_at_price: compareAtPrice, cover_image_url: coverUrl, file_path: productPath,
      status: "draft", featured: form.get("featured") === "true",
    }).select("id,slug,title,status").single();
    if (error) throw new Error("Data produk gagal disimpan.");
    const { error: deliveryError } = await supabaseAdmin.from("df_store_product_files").insert({ product_id: product.id, title: productFile.name, provider: "supabase", storage_path: productPath, file_name: safeName(productFile.name), mime_type: productFile.type, sort_order: 0, is_active: true });
    if (deliveryError) console.warn("Initial delivery file row not saved; legacy file_path fallback remains active:", deliveryError.message);
    return reply({ success: true, product });
  } catch (error) {
    if (uploadedProductPath) await supabaseAdmin.storage.from("df-store-products").remove([uploadedProductPath]);
    if (uploadedCoverPath) await supabaseAdmin.storage.from("df-store-covers").remove([uploadedCoverPath]);
    console.error("Admin store product create failed:", error);
    return reply({ error: error.message || "Produk gagal dibuat." }, 400);
  }
}

import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { verifyAdmin } from "@/lib/adminAuth";
export const dynamic = "force-dynamic";
export async function PATCH(request, { params }) {
  const auth = await verifyAdmin(request);
  if (!auth.authorized) return NextResponse.json({ error: auth.error }, { status: auth.status, headers: { "Cache-Control": "no-store" } });
  try {
    const { id } = await params;
    const body = await request.json();
    const update = {};
    if (["draft", "active", "archived"].includes(body.status)) update.status = body.status;
    if (typeof body.featured === "boolean") update.featured = body.featured;
    if (Object.prototype.hasOwnProperty.call(body, "language")) {
      const value = body.language === null || body.language === "" ? null : String(body.language);
      if (value !== null && !["id", "en", "id_en", "other"].includes(value)) return NextResponse.json({ error: "Bahasa e-book tidak valid." }, { status: 400 });
      update.language = value;
    }
    if (Object.prototype.hasOwnProperty.call(body, "format_label")) {
      if (typeof body.format_label !== "string") return NextResponse.json({ error: "Format produk harus berupa teks." }, { status: 400 });
      update.format_label = body.format_label.trim().slice(0, 120) || null;
    }
    if (Object.prototype.hasOwnProperty.call(body, "page_count")) {
      const raw = body.page_count;
      const value = raw === null || raw === "" ? null : Number(raw);
      if (value !== null && (!Number.isSafeInteger(value) || value < 1 || value > 100000)) return NextResponse.json({ error: "Jumlah halaman harus berupa angka bulat antara 1 dan 100.000, atau dikosongkan." }, { status: 400 });
      update.page_count = value;
      update.pages = value;
    }
    if (!Object.keys(update).length) return NextResponse.json({ error: "Tidak ada perubahan yang valid." }, { status: 400 });
    update.updated_at = new Date().toISOString();
    const { data, error } = await supabaseAdmin.from("df_store_products").update(update).eq("id", id).select("id,status,featured,format_label,page_count,language").single();
    if (error) return NextResponse.json({ error: "Produk gagal diperbarui." }, { status: 400 });
    return NextResponse.json({ success: true, product: data }, { headers: { "Cache-Control": "no-store" } });
  } catch (_) {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}

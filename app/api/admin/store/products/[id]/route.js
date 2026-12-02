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
    if (!Object.keys(update).length) return NextResponse.json({ error: "Tidak ada perubahan yang valid." }, { status: 400 });
    update.updated_at = new Date().toISOString();
    const { data, error } = await supabaseAdmin.from("df_store_products").update(update).eq("id", id).select("id,status,featured").single();
    if (error) return NextResponse.json({ error: "Produk gagal diperbarui." }, { status: 400 });
    return NextResponse.json({ success: true, product: data }, { headers: { "Cache-Control": "no-store" } });
  } catch (_) {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}

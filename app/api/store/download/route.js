import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
export const dynamic = "force-dynamic";
export async function POST(request) {
  try {
    const body = await request.json();
    const orderCode = typeof body.orderCode === "string" ? body.orderCode.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!orderCode || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Masukkan kode pesanan dan email yang valid." }, { status: 400 });
    const { data: order, error: orderError } = await supabaseAdmin.from("df_store_orders")
      .select("id,customer_email,payment_status").eq("order_code", orderCode).maybeSingle();
    if (orderError || !order || order.customer_email.toLowerCase() !== email) return NextResponse.json({ error: "Pesanan tidak ditemukan atau email tidak cocok." }, { status: 404 });
    if (order.payment_status !== "paid") return NextResponse.json({ error: "Pembayaran belum terverifikasi." }, { status: 403 });
    const { data: items, error: itemError } = await supabaseAdmin.from("df_store_order_items")
      .select("product_title,file_path").eq("order_id", order.id);
    if (itemError || !items?.length) return NextResponse.json({ error: "File produk belum tersedia. Hubungi admin." }, { status: 404 });
    const downloads = [];
    for (const item of items) {
      const { data, error } = await supabaseAdmin.storage.from("df-store-products").createSignedUrl(item.file_path, 120, { download: true });
      if (error || !data?.signedUrl) {
        console.error("Store signed download URL failed:", error);
        return NextResponse.json({ error: "File belum dapat diakses. Hubungi admin." }, { status: 503 });
      }
      downloads.push({ title: item.product_title, url: data.signedUrl });
    }
    return NextResponse.json({ downloads }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
  } catch (error) {
    console.error("Store download request failed:", error);
    return NextResponse.json({ error: "Permintaan unduhan gagal diproses." }, { status: 500 });
  }
}

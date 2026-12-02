import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0" };
function reply(data, status=200) { return NextResponse.json(data, { status, headers }); }
export async function POST(request) {
  try {
    const body = await request.json();
    const orderCode = typeof body.orderCode === "string" ? body.orderCode.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!orderCode || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply({ error: "Data pesanan tidak valid." }, 400);
    const { data: order, error } = await supabaseAdmin.from("df_store_orders")
      .select("id,order_code,customer_email,payment_status").eq("order_code", orderCode).maybeSingle();
    if (error || !order || order.customer_email.toLowerCase() !== email) return reply({ error: "Pesanan tidak ditemukan." }, 404);
    if (order.payment_status === "paid") return reply({ error: "Pesanan sudah dibayar dan tidak dapat dibatalkan." }, 409);
    if (order.payment_status !== "pending") return reply({ error: "Pesanan ini sudah tidak menunggu pembayaran." }, 409);
    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    if (!serverKey) return reply({ error: "Pembatalan pembayaran belum tersedia. Hubungi admin." }, 503);
    const production = process.env.MIDTRANS_IS_PRODUCTION === "true";
    const base = production ? "https://api.midtrans.com" : "https://api.sandbox.midtrans.com";
    const auth = Buffer.from(serverKey + ":").toString("base64");
    const gateway = await fetch(base + "/v2/" + encodeURIComponent(order.order_code) + "/cancel", {
      method: "POST", headers: { Authorization: "Basic " + auth, Accept: "application/json" },
      signal: AbortSignal.timeout(12000), cache: "no-store",
    });
    const result = await gateway.json().catch(() => ({}));
    if (!gateway.ok && !["cancel", "expire", "deny", "failure"].includes(String(result.transaction_status || "").toLowerCase())) {
      return reply({ error: "Penyedia pembayaran belum mengonfirmasi pembatalan. Silakan muat ulang status pesanan." }, 502);
    }
    const { data: updatedOrder, error: updateError } = await supabaseAdmin.from("df_store_orders")
      .update({ payment_status: "cancelled", updated_at: new Date().toISOString(), provider_payload: result })
      .eq("id", order.id).eq("payment_status", "pending").select("payment_status").maybeSingle();
    if (updateError) return reply({ error: "Status pembatalan belum dapat disimpan." }, 500);
    if (!updatedOrder || updatedOrder.payment_status !== "cancelled") return reply({ error: "Status pesanan berubah saat pembatalan diproses. Muat ulang riwayat pesanan." }, 409);
    return reply({ success: true, payment_status: "cancelled" });
  } catch (error) {
    console.error("Store order cancellation failed:", error);
    return reply({ error: "Pembatalan pesanan gagal diproses." }, 500);
  }
}

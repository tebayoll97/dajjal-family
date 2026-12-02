import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { verifyAdmin } from "@/lib/adminAuth";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0" };
export async function GET(request) {
  const auth = await verifyAdmin(request);
  if (!auth.authorized) return NextResponse.json({ error: auth.error }, { status: auth.status, headers });
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const allowed = ["paid", "failed", "pending", "cancelled", "expired"];
  if (!allowed.includes(status)) return NextResponse.json({ error: "Filter transaksi tidak valid." }, { status: 400, headers });
  let query = supabaseAdmin.from("df_store_orders")
    .select("id,order_code,customer_name,customer_email,amount,currency,payment_status,created_at,updated_at,paid_at,payment_type,provider_transaction_id,df_store_order_items(product_title,quantity)");
  query = status === "failed" ? query.in("payment_status", ["failed", "expired"]) : query.eq("payment_status", status);
  const { data, error } = await query.order("created_at", { ascending: false }).limit(100);
  if (error) {
    console.error("Admin store transaction log failed:", error);
    return NextResponse.json({ error: "Log transaksi tidak dapat dimuat." }, { status: 500, headers });
  }
  return NextResponse.json({ orders: data || [] }, { headers });
}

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
    .select("id,order_code,customer_name,customer_email,amount,currency,payment_status,created_at,updated_at,paid_at,payment_type,provider_transaction_id");
  query = status === "failed" ? query.in("payment_status", ["failed", "expired"]) : query.eq("payment_status", status);
  const { data: orders, error } = await query.order("created_at", { ascending: false }).limit(100);
  if (error) {
    console.error("Admin store transaction log failed:", error);
    return NextResponse.json({ error: "Log transaksi tidak dapat dimuat." }, { status: 500, headers });
  }
  const orderIds = (orders || []).map(order => order.id);
  let items = [];
  if (orderIds.length) {
    const result = await supabaseAdmin.from("df_store_order_items")
      .select("order_id,product_id,product_title,quantity,unit_price,line_total")
      .in("order_id", orderIds)
      .order("created_at", { ascending: true });
    if (result.error) {
      console.error("Admin store order item lookup failed:", result.error);
      return NextResponse.json({ error: "Detail produk transaksi tidak dapat dimuat." }, { status: 500, headers });
    }
    items = result.data || [];
  }
  const grouped = new Map();
  for (const item of items) {
    if (!grouped.has(item.order_id)) grouped.set(item.order_id, []);
    grouped.get(item.order_id).push(item);
  }
  const resultOrders = (orders || []).map(order => {
    const orderItems = grouped.get(order.id) || [];
    return { ...order, items: orderItems, product_count: orderItems.reduce((sum, item) => sum + Number(item.quantity || 1), 0) };
  });
  return NextResponse.json({ orders: resultOrders }, { headers });
}

import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function validSignature(received, expected) {
  if (typeof received !== "string" || !/^[a-f0-9]{128}$/i.test(received)) return false;
  const left = Buffer.from(received, "hex"); const right = Buffer.from(expected, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}
export async function POST(request) {
  try {
    const signatureSecret = process.env.MIDTRANS_SIGNATURE_SECRET_KEY;
    if (!signatureSecret) {
      console.error("MIDTRANS_SIGNATURE_SECRET_KEY is not configured.");
      return NextResponse.json({ error: "Notification verification is not configured." }, { status: 503 });
    }
    const payload = await request.json();
    const orderCode = String(payload.order_id || "");
    const statusCode = String(payload.status_code || "");
    const grossAmount = String(payload.gross_amount || "");
    const signature = String(payload.signature_key || "");
    if (!orderCode || !statusCode || !grossAmount) return NextResponse.json({ error: "Invalid notification payload." }, { status: 400 });
    const expected = createHash("sha512").update(orderCode + statusCode + grossAmount + signatureSecret).digest("hex");
    if (!validSignature(signature, expected)) return NextResponse.json({ error: "Invalid notification signature." }, { status: 401 });
    if (process.env.MIDTRANS_MERCHANT_ID && payload.merchant_id !== process.env.MIDTRANS_MERCHANT_ID) return NextResponse.json({ error: "Merchant mismatch." }, { status: 401 });
    const { data: order, error: lookupError } = await supabaseAdmin.from("df_store_orders")
      .select("id,amount,payment_status").eq("provider_order_id", orderCode).maybeSingle();
    if (lookupError || !order) {
      console.error("Midtrans notification order lookup failed:", lookupError);
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    const receivedAmount = Number(grossAmount);
    if (!Number.isFinite(receivedAmount) || Math.round(receivedAmount) !== Number(order.amount)) return NextResponse.json({ error: "Payment amount mismatch." }, { status: 400 });
    const transactionStatus = String(payload.transaction_status || "").toLowerCase();
    const fraudStatus = String(payload.fraud_status || "").toLowerCase();
    let nextStatus = "pending";
    if (transactionStatus === "settlement" || (transactionStatus === "capture" && fraudStatus === "accept")) nextStatus = "paid";
    else if (transactionStatus === "expire") nextStatus = "expired";
    else if (transactionStatus === "cancel") nextStatus = "cancelled";
    else if (transactionStatus === "deny" || transactionStatus === "failure") nextStatus = "failed";
    if (order.payment_status === "paid" && nextStatus !== "paid") return NextResponse.json({ success: true, ignored: true });
    const update = {
      payment_status: nextStatus, provider_transaction_id: payload.transaction_id || null,
      payment_type: payload.payment_type || null, provider_payload: payload, updated_at: new Date().toISOString(),
      ...(nextStatus === "paid" ? { paid_at: new Date().toISOString() } : {}),
    };
    const { error: updateError } = await supabaseAdmin.from("df_store_orders").update(update).eq("id", order.id);
    if (updateError) {
      console.error("Midtrans notification update failed:", updateError);
      return NextResponse.json({ error: "Unable to update order." }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Midtrans notification handler failed:", error);
    return NextResponse.json({ error: "Notification processing failed." }, { status: 500 });
  }
}

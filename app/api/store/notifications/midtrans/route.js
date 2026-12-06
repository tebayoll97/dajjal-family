import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(data, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

function validSignature(received, expected) {
  if (typeof received !== "string" || !/^[a-f0-9]{128}$/i.test(received)) return false;
  const left = Buffer.from(received, "hex");
  const right = Buffer.from(expected, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function POST(request) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "Invalid JSON payload." }, 400);
  }

  const orderCode = String(payload?.order_id || "");

  // Midtrans test notifications use a reserved payment_notif_test_ order ID.
  // Acknowledge the connectivity test without looking up or changing any order.
  if (orderCode.startsWith("payment_notif_test_")) {
    console.info("Midtrans test notification received.", {
      merchantId: payload?.merchant_id || null,
      transactionStatus: payload?.transaction_status || null,
    });
    return json({ success: true, test: true });
  }

  try {
    const signatureSecret = process.env.MIDTRANS_SIGNATURE_SECRET_KEY;
    if (!signatureSecret) {
      console.error("MIDTRANS_SIGNATURE_SECRET_KEY is not configured.");
      return json({ error: "Notification verification is not configured." }, 503);
    }

    const statusCode = String(payload?.status_code || "");
    const grossAmount = String(payload?.gross_amount || "");
    const signature = String(payload?.signature_key || "");
    if (!orderCode || !statusCode || !grossAmount || !payload?.transaction_status) {
      return json({ error: "Invalid notification payload." }, 400);
    }

    const expected = createHash("sha512")
      .update(orderCode + statusCode + grossAmount + signatureSecret)
      .digest("hex");
    if (!validSignature(signature, expected)) {
      console.warn("Midtrans notification rejected: invalid signature.", { orderCode });
      return json({ error: "Invalid notification signature." }, 401);
    }

    if (process.env.MIDTRANS_MERCHANT_ID && payload.merchant_id !== process.env.MIDTRANS_MERCHANT_ID) {
      console.warn("Midtrans notification rejected: merchant mismatch.", { orderCode });
      return json({ error: "Merchant mismatch." }, 401);
    }

    const { data: order, error: lookupError } = await supabaseAdmin
      .from("df_store_orders")
      .select("id,amount,payment_status,paid_at,provider_payload")
      .eq("provider_order_id", orderCode)
      .maybeSingle();

    if (lookupError) {
      console.error("Midtrans notification order lookup failed:", { orderCode, error: lookupError });
      return json({ error: "Unable to look up order." }, 500);
    }
    if (!order) {
      console.warn("Midtrans notification order not found.", { orderCode });
      return json({ error: "Order not found." }, 404);
    }

    const receivedAmount = Number(grossAmount);
    if (!Number.isFinite(receivedAmount) || Math.round(receivedAmount) !== Number(order.amount)) {
      console.warn("Midtrans notification amount mismatch.", { orderCode });
      return json({ error: "Payment amount mismatch." }, 400);
    }

    const transactionStatus = String(payload.transaction_status).toLowerCase();
    const fraudStatus = String(payload.fraud_status || "").toLowerCase();
    let nextStatus = "pending";
    if (transactionStatus === "settlement" || (transactionStatus === "capture" && fraudStatus === "accept")) nextStatus = "paid";
    else if (transactionStatus === "expire") nextStatus = "expired";
    else if (transactionStatus === "cancel") nextStatus = "cancelled";
    else if (transactionStatus === "deny" || transactionStatus === "failure") nextStatus = "failed";

    // A cancel notification emitted while the customer is replacing a Snap session must not
    // hide the still-pending store order before the replacement token is persisted.
    if (transactionStatus === "cancel" && order.provider_payload?._payment_change_in_progress === true) {
      return json({ success: true, ignored: true, reason: "payment_method_change_in_progress" });
    }

    // Never let a delayed non-paid notification downgrade an already paid order.
    if (order.payment_status === "paid" && nextStatus !== "paid") {
      return json({ success: true, ignored: true });
    }

    const now = new Date().toISOString();
    const update = {
      payment_status: nextStatus,
      provider_transaction_id: payload.transaction_id || null,
      payment_type: payload.payment_type || null,
      provider_payload: payload,
      updated_at: now,
      ...(nextStatus === "paid" ? { paid_at: order.paid_at || now } : {}),
    };
    let updateQuery=supabaseAdmin.from("df_store_orders")
      .update(update)
      .eq("id", order.id)
      .eq("provider_order_id", orderCode);
    // Atomic guard closes the race where a delayed cancel/expire notification
    // reads pending just before another notification marks the order paid.
    if(nextStatus!=="paid")updateQuery=updateQuery.neq("payment_status","paid");
    const { data: updatedOrder, error: updateError } = await updateQuery.select("id").maybeSingle();

    if (updateError) {
      console.error("Midtrans notification update failed:", { orderCode, error: updateError });
      return json({ error: "Unable to update order." }, 500);
    }
    if(updatedOrder||nextStatus==="paid"){
      const reservationStatus=nextStatus==="paid"?"paid":["expired","cancelled","failed"].includes(nextStatus)?"released":null;
      if(reservationStatus){
       const {error:reservationError}=await supabaseAdmin.from("df_store_purchase_reservations")
        .update({reservation_status:reservationStatus,updated_at:now}).eq("order_id",order.id);
       if(reservationError)console.error("Store purchase reservation status update failed:",{orderCode,error:reservationError});
      }
    }

    console.info("Midtrans notification processed.", { orderCode, paymentStatus: nextStatus });
    return json({ success: true });
  } catch (error) {
    console.error("Midtrans notification handler failed:", error);
    return json({ error: "Notification processing failed." }, 500);
  }
}

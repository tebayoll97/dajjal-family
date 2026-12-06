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

    const {data:attempt,error:attemptLookupError}=await supabaseAdmin.from("df_store_payment_attempts")
      .select("id,order_id,amount,payment_status,paid_at").eq("provider_order_id",orderCode).maybeSingle();
    if(attemptLookupError){
      console.error("Midtrans payment attempt lookup failed:",{orderCode,error:attemptLookupError});
      return json({error:"Unable to look up payment attempt."},500);
    }
    let order=null;
    if(attempt){
      const {data:attemptOrder,error:orderLookupError}=await supabaseAdmin.from("df_store_orders")
        .select("id,order_code,provider_order_id,amount,payment_status,paid_at,provider_payload")
        .eq("id",attempt.order_id).maybeSingle();
      if(orderLookupError)return json({error:"Unable to look up order."},500);
      order=attemptOrder;
    }else{
      const {data:currentOrder,error:lookupError}=await supabaseAdmin.from("df_store_orders")
        .select("id,order_code,provider_order_id,amount,payment_status,paid_at,provider_payload")
        .eq("provider_order_id",orderCode).maybeSingle();
      if(lookupError){
        console.error("Midtrans notification order lookup failed:",{orderCode,error:lookupError});
        return json({error:"Unable to look up order."},500);
      }
      order=currentOrder;
    }
    if(!order){
      console.warn("Midtrans notification order not found.",{orderCode});
      return json({error:"Order not found."},404);
    }
    const expectedAmount=Number(attempt?.amount??order.amount);
    const receivedAmount=Number(grossAmount);
    if(!Number.isFinite(receivedAmount)||Math.round(receivedAmount)!==expectedAmount){
      console.warn("Midtrans notification amount mismatch.",{orderCode});
      return json({error:"Payment amount mismatch."},400);
    }

    const transactionStatus = String(payload.transaction_status).toLowerCase();
    const fraudStatus = String(payload.fraud_status || "").toLowerCase();
    let nextStatus = "pending";
    if (transactionStatus === "settlement" || (transactionStatus === "capture" && fraudStatus === "accept")) nextStatus = "paid";
    else if (transactionStatus === "expire") nextStatus = "expired";
    else if (transactionStatus === "cancel") nextStatus = "cancelled";
    else if (transactionStatus === "deny" || transactionStatus === "failure") nextStatus = "failed";

    const now = new Date().toISOString();
    const attemptUpdate={
      payment_status:nextStatus,
      provider_transaction_id:payload.transaction_id||null,
      payment_type:payload.payment_type||null,
      provider_payload:payload,
      updated_at:now,
      ...(nextStatus==="paid"?{paid_at:attempt?.paid_at||now}:{})
    };
    if(attempt){
      let attemptQuery=supabaseAdmin.from("df_store_payment_attempts").update(attemptUpdate).eq("id",attempt.id);
      if(nextStatus!=="paid")attemptQuery=attemptQuery.neq("payment_status","paid");
      const {error:attemptUpdateError}=await attemptQuery;
      if(attemptUpdateError){
        console.error("Midtrans payment attempt update failed:",{orderCode,error:attemptUpdateError});
        return json({error:"Unable to update payment attempt."},500);
      }
    }

    // A delayed non-paid callback from an older payment method may update its own
    // attempt record, but must never change the current order's status.
    const isCurrentAttempt=order.provider_order_id===orderCode;
    if(transactionStatus==="cancel"&&isCurrentAttempt&&order.provider_payload?._payment_change_in_progress===true){
      return json({success:true,ignored:true,reason:"payment_method_change_in_progress"});
    }
    const canUpdateOrder=nextStatus==="paid"||isCurrentAttempt;
    let updatedOrder=null;
    if(canUpdateOrder){
      const orderUpdate={
        payment_status:nextStatus,
        provider_transaction_id:payload.transaction_id||null,
        payment_type:payload.payment_type||null,
        provider_payload:payload,
        updated_at:now,
        ...(nextStatus==="paid"?{paid_at:order.paid_at||now}:{})
      };
      let orderQuery=supabaseAdmin.from("df_store_orders").update(orderUpdate).eq("id",order.id);
      if(nextStatus!=="paid")orderQuery=orderQuery.eq("provider_order_id",orderCode).neq("payment_status","paid");
      const {data,error:updateError}=await orderQuery.select("id").maybeSingle();
      if(updateError){
        console.error("Midtrans notification update failed:",{orderCode,error:updateError});
        return json({error:"Unable to update order."},500);
      }
      updatedOrder=data;
    }
    if(updatedOrder||nextStatus==="paid"&&order.payment_status==="paid"){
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

import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getStoreUser } from "@/lib/storeAuth";
import { storeDriveImageUrl } from "@/lib/storeDriveMedia";
import { verifyGuestOrderToken } from "@/lib/storeGuestAccess";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store, max-age=0" };

function resolvePaymentStatus(transactionStatus, fraudStatus) {
  const status = String(transactionStatus || "").toLowerCase();
  const fraud = String(fraudStatus || "").toLowerCase();
  if (status === "settlement" || (status === "capture" && fraud === "accept")) return "paid";
  if (status === "expire") return "expired";
  if (status === "cancel") return "cancelled";
  if (status === "deny" || status === "failure") return "failed";
  return "pending";
}

async function reconcilePendingOrder(order) {
  if (order.payment_status !== "pending" || !order.provider_order_id) return order;
  // The retry endpoint is replacing the old Snap session. Do not reconcile its
  // cancellation notification into the store order while the replacement is in flight.
  if (order.provider_payload?._payment_change_in_progress === true) return order;

  const serverKey = process.env.MIDTRANS_SERVER_KEY;
  if (!serverKey) {
    console.error("Cannot reconcile Midtrans status: MIDTRANS_SERVER_KEY is not configured.");
    return order;
  }

  const production = process.env.MIDTRANS_IS_PRODUCTION === "true";
  const baseUrl = production ? "https://api.midtrans.com" : "https://api.sandbox.midtrans.com";
  const url = baseUrl + "/v2/" + encodeURIComponent(order.provider_order_id) + "/status";

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: "Basic " + Buffer.from(serverKey + ":").toString("base64"),
      },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const gateway = await response.json().catch(() => ({}));

    const transactionNotFound = response.status === 404 || String(gateway.status_code || "") === "404";
    if (!response.ok || transactionNotFound) {
      // Snap can return 404 when the buyer never selected a payment method.
      // The checkout token expires after two hours; release its reservation then.
      const {data:latestAttempt}=await supabaseAdmin.from("df_store_payment_attempts").select("created_at").eq("provider_order_id",order.provider_order_id).order("attempt_number",{ascending:false}).limit(1).maybeSingle();
      const attemptCreatedAt=latestAttempt?.created_at||order.created_at;
      const ageMs=Date.now()-new Date(attemptCreatedAt||0).getTime();
      if(transactionNotFound&&Number.isFinite(ageMs)&&ageMs>=2*60*60*1000){
        const now=new Date().toISOString();
        const {data:expired}=await supabaseAdmin.from("df_store_orders").update({
          payment_status:"expired",updated_at:now
        }).eq("id",order.id).eq("provider_order_id",order.provider_order_id).eq("payment_status","pending")
          .select("id").maybeSingle();
        if(expired){
          await supabaseAdmin.from("df_store_payment_attempts").update({payment_status:"expired",updated_at:now})
            .eq("provider_order_id",order.provider_order_id).neq("payment_status","paid");
          await supabaseAdmin.from("df_store_purchase_reservations").update({reservation_status:"released",updated_at:now}).eq("order_id",order.id);
          return {...order,payment_status:"expired",snap_redirect_url:null,snap_token:null};
        }
      }
      console.warn("Midtrans status reconciliation returned non-2xx.", {
        orderCode: order.order_code,
        status: response.status,
      });
      return order;
    }

    if (String(gateway.order_id || "") !== String(order.provider_order_id)) {
      console.error("Midtrans status reconciliation order ID mismatch.", { orderCode: order.order_code, expectedOrderId: order.provider_order_id, actualOrderId: gateway.order_id ?? null, providerResponseStatus: response.status, providerResponseKeys: Object.keys(gateway || {}) });
      return order;
    }

    if (process.env.MIDTRANS_MERCHANT_ID && gateway.merchant_id !== process.env.MIDTRANS_MERCHANT_ID) {
      console.error("Midtrans status reconciliation merchant mismatch.", { orderCode: order.order_code });
      return order;
    }

    const amount = Number(gateway.gross_amount);
    if (!Number.isFinite(amount) || Math.round(amount) !== Number(order.amount)) {
      console.error("Midtrans status reconciliation amount mismatch.", { orderCode: order.order_code });
      return order;
    }

    const nextStatus = resolvePaymentStatus(gateway.transaction_status, gateway.fraud_status);
    if (nextStatus === "pending") return { ...order, has_midtrans_transaction: true };

    const now = new Date().toISOString();
    const update = {
      payment_status: nextStatus,
      provider_transaction_id: gateway.transaction_id || null,
      payment_type: gateway.payment_type || null,
      provider_payload: gateway,
      updated_at: now,
      ...(nextStatus === "paid" ? { paid_at: order.paid_at || now } : {}),
    };

    const { data: updated, error } = await supabaseAdmin
      .from("df_store_orders")
      .update(update)
      .eq("id", order.id)
.eq("payment_status", "pending")
      .eq("provider_order_id", order.provider_order_id)
      .select("payment_status,paid_at,provider_order_id,snap_redirect_url,snap_token,provider_payload")
      .maybeSingle();

    if (error) {
      console.error("Midtrans status reconciliation database update failed.", {
        orderCode: order.order_code,
        error,
      });
      return order;
    }

    if (updated) {
      const {error:attemptSyncError}=await supabaseAdmin.from("df_store_payment_attempts").update({
        payment_status:updated.payment_status,provider_transaction_id:gateway.transaction_id||null,
        payment_type:gateway.payment_type||null,provider_payload:gateway,updated_at:now,
        ...(updated.payment_status==="paid"?{paid_at:updated.paid_at||now}:{})
      }).eq("provider_order_id",order.provider_order_id);
      if(attemptSyncError)console.error("Store payment attempt reconciliation failed:",{orderCode:order.order_code,error:attemptSyncError});
      if(updated.payment_status==="paid"||["expired","cancelled","failed"].includes(updated.payment_status)){
        const reservationStatus=updated.payment_status==="paid"?"paid":"released";
        const {error:reservationError}=await supabaseAdmin.from("df_store_purchase_reservations")
          .update({reservation_status:reservationStatus,updated_at:now}).eq("order_id",order.id);
        if(reservationError)console.error("Store reservation reconciliation failed:",{orderCode:order.order_code,error:reservationError});
      }
      console.info("Midtrans status reconciled.", {
        orderCode: order.order_code,
        paymentStatus: updated.payment_status,
      });
      return { ...order, ...updated, has_midtrans_transaction: true };
    }

    // Another webhook/request may have updated the order concurrently. Read its latest state.
    const { data: latest } = await supabaseAdmin
      .from("df_store_orders")
      .select("payment_status,paid_at,provider_order_id,snap_redirect_url,snap_token,provider_payload")
      .eq("id", order.id)
      .maybeSingle();
    return latest ? { ...order, ...latest, has_midtrans_transaction: true } : { ...order, has_midtrans_transaction: true };
  } catch (error) {
    console.warn("Midtrans status reconciliation failed; returning stored order status.", {
      orderCode: order.order_code,
      error: error?.message || String(error),
    });
    return order;
  }
}

export async function GET(request, { params }) {
  const { orderCode } = await params;
  const code = String(orderCode || "");
  const { user, error: authError } = await getStoreUser(request);
  if (authError) return NextResponse.json({ error: authError }, { status: 401, headers });

  const { data: storedOrder, error } = await supabaseAdmin
    .from("df_store_orders")
    .select("id,order_code,provider_order_id,user_id,customer_phone,customer_email,guest_access_token_hash,payment_status,amount,currency,created_at,paid_at,snap_redirect_url,snap_token,provider_payload")
    .eq("order_code", code)
    .maybeSingle();

  if (error || !storedOrder) {
    return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404, headers });
  }

  if (storedOrder.user_id) {
    if (!user || user.id !== storedOrder.user_id) {
      return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404, headers });
    }
  } else {
    const searchParams = new URL(request.url).searchParams;
    const phone = searchParams.get("phone") || "";
    const email = (request.headers.get("x-store-order-email") || searchParams.get("email") || "").trim().toLowerCase();
    const emailMatches = !!email && email === String(storedOrder.customer_email || "").trim().toLowerCase();
    const legacyPhoneMatches = !!phone && phone.replace(/[^0-9+]/g, "") === String(storedOrder.customer_phone || "").replace(/[^0-9+]/g, "");
    const authorized = storedOrder.guest_access_token_hash
      ? verifyGuestOrderToken(storedOrder, request)
      : (emailMatches || legacyPhoneMatches);
    if (!authorized) {
      return NextResponse.json({ error: "Pesanan tidak ditemukan. Periksa data kontak saat checkout." }, { status: 404, headers });
    }
  }

  // Reconcile only after the caller has been authorized to view this order.
  const order = await reconcilePendingOrder(storedOrder);

  const { data: items } = await supabaseAdmin
    .from("df_store_order_items")
    .select("product_id,product_slug,product_title,quantity,line_total")
    .eq("order_id", order.id);
  const productIds = [...new Set((items || []).map(item => item.product_id).filter(Boolean))];
  const { data: products } = productIds.length
    ? await supabaseAdmin.from("df_store_products").select("id,slug,cover_google_drive_file_id").in("id", productIds)
    : { data: [] };
  const productMap = new Map((products || []).map(product => [product.id, product]));
  const orderItems = (items || []).map(item => ({ ...item, product_slug: item.product_slug || productMap.get(item.product_id)?.slug || null, cover_image_url: productMap.has(item.product_id) ? storeDriveImageUrl(productMap.get(item.product_id)) : null }));

  return NextResponse.json({
    order: {
      order_code: order.order_code,
      payment_status: order.payment_status,
      amount: order.amount,
      currency: order.currency,
      created_at: order.created_at,
      paid_at: order.paid_at,
      redirect_url: order.payment_status === "pending" ? order.snap_redirect_url : null,
      snap_token: order.payment_status === "pending" ? order.snap_token : null,
      client_key: order.payment_status === "pending"
        ? (process.env.MIDTRANS_CLIENT_KEY || process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY || null)
        : null,
      is_production: process.env.MIDTRANS_IS_PRODUCTION === "true",
      has_midtrans_transaction: order.has_midtrans_transaction === true,
      items: orderItems,
    },
  }, { headers });
}

import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const PRIVATE_HEADERS = { "Cache-Control": "private, no-store, max-age=0" };
function json(data, status = 200) { return NextResponse.json(data, { status, headers: PRIVATE_HEADERS }); }
export async function POST(request) {
  try {
    const body = await request.json();
    const productId = typeof body.productId === "string" ? body.productId : "";
    const customerName = typeof body.customerName === "string" ? body.customerName.trim().slice(0, 100) : "";
    const customerEmail = typeof body.customerEmail === "string" ? body.customerEmail.trim().toLowerCase().slice(0, 254) : "";
    if (!productId || customerName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) return json({ error: "Periksa nama, email, dan produk yang dipilih." }, 400);
    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    if (!serverKey) return json({ error: "Pembayaran belum diaktifkan. Silakan hubungi admin toko." }, 503);
    const { data: product, error: productError } = await supabaseAdmin.from("df_store_products")
      .select("id,slug,title,price,file_path,status").eq("id", productId).eq("status", "active").maybeSingle();
    if (productError || !product) return json({ error: "Produk tidak tersedia." }, 404);
    const amount = Number(product.price);
    if (!Number.isSafeInteger(amount) || amount < 1) return json({ error: "Harga produk tidak valid." }, 400);

    // Resume a still-valid Snap checkout for the same buyer and product instead of
    // creating another pending order every time the buyer returns to the store.
    const reuseAfter = new Date(Date.now() - 110 * 60 * 1000).toISOString();
    const { data: pendingOrders, error: pendingError } = await supabaseAdmin.from("df_store_orders")
      .select("id,order_code,amount,snap_redirect_url,created_at")
      .eq("customer_email", customerEmail)
      .eq("payment_status", "pending")
      .not("snap_redirect_url", "is", null)
      .gte("created_at", reuseAfter)
      .order("created_at", { ascending: false })
      .limit(10);
    if (pendingError) {
      console.error("Pending store order lookup failed:", pendingError);
    } else {
      for (const pendingOrder of pendingOrders || []) {
        if (Number(pendingOrder.amount) !== amount || !pendingOrder.snap_redirect_url) continue;
        const { data: matchingItem, error: matchingItemError } = await supabaseAdmin.from("df_store_order_items")
          .select("id").eq("order_id", pendingOrder.id).eq("product_id", product.id).maybeSingle();
        if (matchingItemError) {
          console.error("Pending store order item lookup failed:", matchingItemError);
          continue;
        }
        if (matchingItem) {
          return json({ order_code: pendingOrder.order_code, redirect_url: pendingOrder.snap_redirect_url, resumed: true });
        }
      }
    }

    const orderCode = "DFS-" + Date.now().toString(36).toUpperCase() + "-" + randomBytes(4).toString("hex").toUpperCase();
    const { data: order, error: orderError } = await supabaseAdmin.from("df_store_orders").insert({
      order_code: orderCode, customer_name: customerName, customer_email: customerEmail, amount,
      currency: "IDR", payment_provider: "midtrans", provider_order_id: orderCode, payment_status: "pending",
    }).select("id,order_code,amount").single();
    if (orderError || !order) {
      console.error("Store order creation failed:", orderError);
      return json({ error: "Pesanan belum dapat dibuat. Silakan coba lagi." }, 500);
    }
    const { error: itemError } = await supabaseAdmin.from("df_store_order_items").insert({
      order_id: order.id, product_id: product.id, product_slug: product.slug, product_title: product.title,
      unit_price: amount, quantity: 1, line_total: amount, file_path: product.file_path,
    });
    if (itemError) {
      await supabaseAdmin.from("df_store_orders").delete().eq("id", order.id);
      console.error("Store order item creation failed:", itemError);
      return json({ error: "Detail pesanan gagal disimpan." }, 500);
    }
    const production = process.env.MIDTRANS_IS_PRODUCTION === "true";
    const endpoint = production ? "https://app.midtrans.com/snap/v1/transactions" : "https://app.sandbox.midtrans.com/snap/v1/transactions";
    const siteUrl = (process.env.STORE_PUBLIC_URL || "https://store.dajjalfamily.com").replace(/\/$/, "");
    const auth = Buffer.from(serverKey + ":").toString("base64");
    const gatewayResponse = await fetch(endpoint, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: "Basic " + auth },
      body: JSON.stringify({
        transaction_details: { order_id: orderCode, gross_amount: amount },
        item_details: [{ id: product.id, price: amount, quantity: 1, name: product.title.slice(0, 50) }],
        customer_details: { first_name: customerName, email: customerEmail },
        callbacks: { finish: siteUrl + "/order/" + encodeURIComponent(orderCode) },
        expiry: { unit: "hour", duration: 2 },
      }),
      signal: AbortSignal.timeout(15000), cache: "no-store",
    });
    const gatewayData = await gatewayResponse.json().catch(() => ({}));
    if (!gatewayResponse.ok || !gatewayData.redirect_url || !gatewayData.token) {
      await supabaseAdmin.from("df_store_orders").update({ payment_status: "failed", updated_at: new Date().toISOString() }).eq("id", order.id);
      console.error("Midtrans Snap request failed:", {
        status: gatewayResponse.status,
        orderCode,
        error: gatewayData.error || null,
        error_messages: Array.isArray(gatewayData.error_messages) ? gatewayData.error_messages.slice(0, 5) : [],
      });
      return json({ error: "Penyedia pembayaran belum dapat membuat transaksi. Silakan coba kembali." }, 502);
    }
    const { error: updateError } = await supabaseAdmin.from("df_store_orders").update({
      snap_token: gatewayData.token, snap_redirect_url: gatewayData.redirect_url, updated_at: new Date().toISOString(),
    }).eq("id", order.id);
    if (updateError) {
      console.error("Store payment reference save failed:", updateError);
      return json({ error: "Transaksi dibuat, tetapi status checkout belum dapat disimpan. Hubungi admin dengan kode " + orderCode + ".", order_code: orderCode }, 500);
    }
    return json({ order_code: orderCode, redirect_url: gatewayData.redirect_url, resumed: false });
  } catch (error) {
    console.error("Store checkout error:", error);
    return json({ error: "Terjadi kesalahan saat memproses checkout." }, 500);
  }
}

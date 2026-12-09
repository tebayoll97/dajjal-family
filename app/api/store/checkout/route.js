import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getStoreUser } from "@/lib/storeAuth";
import { guestTokenHash } from "@/lib/storeGuestAccess";
import { checkStoreApiRateLimit, storeRateLimitResponse } from "@/lib/storeApiRateLimit";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const PRIVATE_HEADERS = { "Cache-Control": "private, no-store, max-age=0" };
function json(data,status=200){return NextResponse.json(data,{status,headers:PRIVATE_HEADERS});}
function cleanEmail(value){return String(value||"").trim().toLowerCase();}
function validEmail(value){return value.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);}
function snapUrl(order,production){
 return order.snap_redirect_url||(order.snap_token?((production?"https://app.midtrans.com":"https://app.sandbox.midtrans.com")+"/snap/v2/vtweb/"+encodeURIComponent(order.snap_token)):null);
}
export async function POST(request){
 try{
  const rateLimit = await checkStoreApiRateLimit(request, "checkout");
  if (!rateLimit.allowed) return storeRateLimitResponse(rateLimit);
  const body=await request.json();
  if(body.termsAccepted!==true)return json({error:"Setujui ketentuan & layanan sebelum melanjutkan ke metode pembayaran."},400);
  const {user,error:authError}=await getStoreUser(request);
  if(authError)return json({error:authError},401);
  const checkoutSessionId=String(body.checkoutSessionId||"").trim();
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(checkoutSessionId))
   return json({error:"Sesi checkout tidak valid. Muat ulang halaman dan coba kembali."},400);
  const productIds=Array.isArray(body.productIds)?[...new Set(body.productIds.filter(x=>typeof x==="string"&&x.length<=80))].slice(0,30):typeof body.productId==="string"?[body.productId]:[];
  const submittedName=typeof body.customerName==="string"?body.customerName.trim().slice(0,100):"";
  const profileName=String(user?.user_metadata?.full_name||user?.user_metadata?.name||user?.user_metadata?.display_name||"").trim().slice(0,100);
  const customerName=user?(profileName||submittedName):submittedName;
  const suppliedEmail=cleanEmail(body.customerEmail);
  const customerEmail=user?cleanEmail(user.email):suppliedEmail;
  if(!productIds.length||customerName.length<2)return json({error:"Periksa nama dan produk yang dipilih."},400);
  if(!validEmail(customerEmail))return json({error:"Masukkan alamat email yang valid."},400);
  if(user&&suppliedEmail&&suppliedEmail!==customerEmail)return json({error:"Email akun tidak sesuai dengan sesi login."},400);
  const guestAccessToken=user?null:String(body.guestAccessToken||"").trim();
  if(!user&&(!guestAccessToken||guestAccessToken.length<32||guestAccessToken.length>256))return json({error:"Sesi akses pesanan tamu tidak valid. Muat ulang checkout."},400);
  const serverKey=process.env.MIDTRANS_SERVER_KEY;
  const clientKey=process.env.MIDTRANS_CLIENT_KEY||process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY;
  if(!serverKey||!clientKey)return json({error:"Konfigurasi pembayaran Midtrans belum lengkap. Silakan hubungi admin toko."},503);
  const {data:products,error:productError}=await supabaseAdmin.from("df_store_products").select("id,slug,title,price,status").in("id",productIds).eq("status","active");
  if(productError||!products||products.length!==productIds.length)return json({error:"Salah satu produk tidak tersedia. Muat ulang keranjang."},404);
  const ordered=productIds.map(id=>products.find(p=>p.id===id)).filter(Boolean);
  const amount=ordered.reduce((sum,p)=>sum+Number(p.price),0);
  if(!Number.isSafeInteger(amount)||amount<1||ordered.some(p=>!Number.isSafeInteger(Number(p.price))||Number(p.price)<1))return json({error:"Harga atau total pembayaran tidak valid."},400);
  // Reuse the same checkout session before checking product ownership. This handles
  // network retries without creating a second order or losing the guest's access token.
  const {data:sessionOrder,error:sessionLookupError}=await supabaseAdmin.from("df_store_orders")
   .select("id,order_code,amount,snap_token,snap_redirect_url,payment_status,user_id,customer_email,guest_access_token_hash")
   .eq("checkout_session_id",checkoutSessionId).maybeSingle();
  if(sessionLookupError)return json({error:"Sesi checkout belum dapat diperiksa. Coba lagi."},503);
  if(sessionOrder){
   const sameOwner=user?sessionOrder.user_id===user.id:
    !sessionOrder.user_id&&cleanEmail(sessionOrder.customer_email)===customerEmail&&sessionOrder.guest_access_token_hash===guestTokenHash(guestAccessToken);
   if(!sameOwner)return json({error:"Sesi checkout tidak dapat digunakan untuk pembeli ini."},403);
   const {data:sessionItems,error:sessionItemsError}=await supabaseAdmin.from("df_store_order_items").select("product_id").eq("order_id",sessionOrder.id);
   const saved=[...(sessionItems||[])].map(item=>item.product_id).filter(Boolean).sort();
   const requested=[...productIds].sort();
   if(sessionItemsError||saved.length!==requested.length||saved.some((id,index)=>id!==requested[index])||Number(sessionOrder.amount)!==amount)
    return json({error:"Isi checkout berubah. Mulai checkout baru dari halaman produk atau keranjang."},409);
   if(sessionOrder.payment_status==="paid")return json({code:"PRODUCT_ALREADY_PURCHASED",error:"Produk sudah dibeli.",message:"Kamu sudah memiliki produk ini.",payment_status:"paid",order_code:sessionOrder.order_code,order_url:"/order/"+encodeURIComponent(sessionOrder.order_code),orders_url:"/orders",conflicting_products:ordered.map(p=>p.title)},409);
   if(sessionOrder.payment_status!=="pending")return json({code:"ORDER_NOT_PENDING",error:"Sesi pesanan ini sudah tidak aktif. Buka Pesanan Saya untuk melihat status dan membuat pembayaran baru jika diperlukan.",message:"Sesi pembayaran tidak lagi aktif.",payment_status:sessionOrder.payment_status,order_code:sessionOrder.order_code,order_url:"/order/"+encodeURIComponent(sessionOrder.order_code),orders_url:"/orders",conflicting_products:ordered.map(p=>p.title)},409);
   if(sessionOrder.snap_token)return json({order_code:sessionOrder.order_code,snap_token:sessionOrder.snap_token,redirect_url:snapUrl(sessionOrder,process.env.MIDTRANS_IS_PRODUCTION==="true"),is_production:process.env.MIDTRANS_IS_PRODUCTION==="true",reused:true,items:ordered.map(p=>({product_title:p.title,line_total:Number(p.price)}))});
   return json({code:"CHECKOUT_SESSION_PREPARING",error:"Pesanan sedang disiapkan. Buka Pesanan Saya untuk memeriksa statusnya.",message:"Sesi pembayaran sedang diproses.",payment_status:"pending",order_code:sessionOrder.order_code,order_url:"/order/"+encodeURIComponent(sessionOrder.order_code),orders_url:"/orders",conflicting_products:ordered.map(p=>p.title)},409);
  }

  // Reject a repeat purchase before creating a new Midtrans transaction.
  // Account ownership is keyed by auth user; guest history is matched by normalized checkout email.
  const existingOrdersQuery=supabaseAdmin.from("df_store_orders")
   .select("id,order_code,provider_order_id,amount,payment_status,created_at")
   .in("payment_status",["paid","pending"])
   .order("created_at",{ascending:false})
   .limit(100);
  const {data:existingOrders,error:existingOrdersError}=user
   ?await existingOrdersQuery.eq("user_id",user.id)
   :await existingOrdersQuery.is("user_id",null).eq("customer_email",customerEmail);
  if(existingOrdersError)return json({error:"Status kepemilikan produk belum dapat diperiksa. Coba lagi beberapa saat."},503);
  if(existingOrders?.length){
   const existingOrderIds=existingOrders.map(item=>item.id);
   const {data:existingItems,error:existingItemsError}=await supabaseAdmin.from("df_store_order_items")
    .select("order_id,product_id,product_title").in("order_id",existingOrderIds).in("product_id",productIds);
   if(existingItemsError)return json({error:"Status produk belum dapat diperiksa. Coba lagi beberapa saat."},503);
   const matching=(existingItems||[]).map(item=>({...item,order:existingOrders.find(order=>order.id===item.order_id)}))
    .filter(item=>item.order);
   // Refresh pending candidates with Midtrans before blocking a new checkout, so stale
   // pending rows that actually expired do not trap the buyer in a dead-end.
   const apiBase=process.env.MIDTRANS_IS_PRODUCTION==="true"?"https://api.midtrans.com":"https://api.sandbox.midtrans.com";
   const midtransAuth="Basic "+Buffer.from(serverKey+":").toString("base64");
   for(const candidate of [...new Map(matching.filter(item=>item.order.payment_status==="pending").map(item=>[item.order.id,item.order])).values()]){
    if(!candidate.provider_order_id)continue;
    try{
     const statusResponse=await fetch(apiBase+"/v2/"+encodeURIComponent(candidate.provider_order_id)+"/status",{
      headers:{Authorization:midtransAuth,Accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(8000)
     });
     const gateway=await statusResponse.json().catch(()=>({}));
     if(statusResponse.status===404&&Date.now()-new Date(candidate.created_at||0).getTime()>=2*60*60*1000){
      const now=new Date().toISOString();
      const {data:expired}=await supabaseAdmin.from("df_store_orders").update({payment_status:"expired",updated_at:now})
       .eq("id",candidate.id).eq("provider_order_id",candidate.provider_order_id).eq("payment_status","pending").select("id").maybeSingle();
      if(expired){
       candidate.payment_status="expired";
       await supabaseAdmin.from("df_store_payment_attempts").update({payment_status:"expired",updated_at:now})
        .eq("provider_order_id",candidate.provider_order_id).neq("payment_status","paid");
       await supabaseAdmin.from("df_store_purchase_reservations").update({reservation_status:"released",updated_at:now}).eq("order_id",candidate.id);
      }
      continue;
     }
     if(!statusResponse.ok||String(gateway.order_id||"")!==candidate.provider_order_id)continue;
     if(process.env.MIDTRANS_MERCHANT_ID&&gateway.merchant_id!==process.env.MIDTRANS_MERCHANT_ID)continue;
     if(Math.round(Number(gateway.gross_amount))!==Number(candidate.amount))continue;
     const status=String(gateway.transaction_status||"").toLowerCase();
     const fraud=String(gateway.fraud_status||"").toLowerCase();
     const next=status==="settlement"||(status==="capture"&&fraud==="accept")?"paid":
      status==="expire"?"expired":status==="cancel"?"cancelled":
      status==="deny"||status==="failure"?"failed":"pending";
     if(next!=="pending"){
      const now=new Date().toISOString();
      const {data:updated}=await supabaseAdmin.from("df_store_orders").update({
       payment_status:next,provider_transaction_id:gateway.transaction_id||null,payment_type:gateway.payment_type||null,
       provider_payload:gateway,updated_at:now,...(next==="paid"?{paid_at:now}:{})
      }).eq("id",candidate.id).eq("provider_order_id",candidate.provider_order_id).eq("payment_status","pending").select("id").maybeSingle();
      if(updated){
       candidate.payment_status=next;
       await supabaseAdmin.from("df_store_payment_attempts").update({
        payment_status:next,provider_transaction_id:gateway.transaction_id||null,
        payment_type:gateway.payment_type||null,provider_payload:gateway,updated_at:now,
        ...(next==="paid"?{paid_at:now}:{})
       }).eq("provider_order_id",candidate.provider_order_id);
       if(next==="paid"||["expired","cancelled","failed"].includes(next)){
        await supabaseAdmin.from("df_store_purchase_reservations")
         .update({reservation_status:next==="paid"?"paid":"released",updated_at:now}).eq("order_id",candidate.id);
       }
      }
     }
    }catch(statusError){console.warn("Store duplicate checkout status check deferred:",candidate.order_code,statusError?.message||statusError);}
   }
   const activeMatching=matching.filter(item=>["paid","pending"].includes(item.order.payment_status));
   if(activeMatching.length){
    const conflict=activeMatching[0];
    const paid=activeMatching.find(item=>item.order.payment_status==="paid");
    const selected=paid||conflict;
    const isPaid=selected.order.payment_status==="paid";
    const uniqueTitles=[...new Set(activeMatching.map(item=>item.product_title).filter(Boolean))];
    return json({
     code:isPaid?"PRODUCT_ALREADY_PURCHASED":"PRODUCT_PAYMENT_PENDING",
     error:isPaid
      ?"Produk sudah dibeli. Buka Pesanan Saya untuk melihat produk dan akses unduhan."
      :"Produk ini masih memiliki pesanan yang menunggu pembayaran. Lanjutkan dari riwayat pesanan agar tidak membuat tagihan ganda.",
     message:isPaid
      ?"Kamu sudah memiliki produk ini."
      :"Pembayaran untuk produk ini belum diselesaikan.",
     payment_status:selected.order.payment_status,
     order_code:selected.order.order_code,
     order_url:"/order/"+encodeURIComponent(selected.order.order_code),
     orders_url:"/orders",
     conflicting_products:uniqueTitles
    },409);
   }
  }

  const production=process.env.MIDTRANS_IS_PRODUCTION==="true";
  const orderCode="DFS-"+Date.now().toString(36).toUpperCase()+"-"+randomBytes(16).toString("hex").toUpperCase();

  const {data:order,error:orderError}=await supabaseAdmin.from("df_store_orders").insert({
   checkout_session_id:checkoutSessionId,order_code:orderCode,customer_name:customerName,customer_email:customerEmail,customer_phone:null,
   user_id:user?.id||null,guest_access_token_hash:user?null:guestTokenHash(guestAccessToken),amount,currency:"IDR",payment_provider:"midtrans",provider_order_id:orderCode,payment_status:"pending"
  }).select("id,order_code,amount,snap_token,snap_redirect_url,user_id,customer_email").single();

  if(orderError||!order){
   if(orderError?.code==="23505"){
    const {data:existing,error:existingError}=await supabaseAdmin.from("df_store_orders")
     .select("id,order_code,amount,snap_token,snap_redirect_url,payment_status,user_id,customer_email")
     .eq("checkout_session_id",checkoutSessionId).maybeSingle();
    if(existingError||!existing)return json({error:"Checkout sedang diproses. Tunggu sebentar lalu coba lagi."},409);
    const sameOwner=user?existing.user_id===user.id:!existing.user_id&&cleanEmail(existing.customer_email)===customerEmail&&existing.guest_access_token_hash===guestTokenHash(guestAccessToken);
    if(!sameOwner)return json({error:"Sesi checkout tidak dapat digunakan untuk akun ini."},403);
    const {data:existingItems,error:existingItemsError}=await supabaseAdmin.from("df_store_order_items").select("product_id").eq("order_id",existing.id);
    const savedIds=(existingItems||[]).map(x=>x.product_id).filter(Boolean).sort();
    const requestedIds=[...productIds].sort();
    if(existingItemsError||savedIds.length!==requestedIds.length||savedIds.some((id,index)=>id!==requestedIds[index])||Number(existing.amount)!==amount)
     return json({error:"Isi checkout berubah. Mulai checkout baru dari keranjang atau halaman produk."},409);
    if(existing.snap_token){
     return json({order_code:existing.order_code,snap_token:existing.snap_token,redirect_url:snapUrl(existing,production),is_production:production,reused:true,items:ordered.map(p=>({product_title:p.title,line_total:Number(p.price)}))});
    }
    return json({error:"Pesanan dengan sesi ini sedang disiapkan. Tunggu beberapa detik lalu tekan kembali."},409);
   }
   console.error("Store order creation failed:",orderError);
   return json({error:"Pesanan belum dapat dibuat. Silakan coba lagi."},500);
  }

  const itemRows=ordered.map(p=>({order_id:order.id,product_id:p.id,product_slug:p.slug,product_title:p.title,unit_price:Number(p.price),quantity:1,line_total:Number(p.price)}));
  const {data:savedItems,error:itemError}=await supabaseAdmin.from("df_store_order_items").insert(itemRows).select("id");
  const ownerKey=user
   ?"account:"+user.id
   :"guest:"+createHash("md5").update(customerEmail).digest("hex");
  const reservationRows=ordered.map(product=>({owner_key:ownerKey,product_id:product.id,order_id:order.id,reservation_status:"pending"}));
  const {error:reservationError}=await supabaseAdmin.from("df_store_purchase_reservations").insert(reservationRows);
  if(reservationError){
   await supabaseAdmin.from("df_store_orders").delete().eq("id",order.id);
   if(reservationError.code==="23505"){
    const {data:conflicts,error:conflictError}=await supabaseAdmin.from("df_store_purchase_reservations")
     .select("order_id,reservation_status").eq("owner_key",ownerKey).in("product_id",productIds).in("reservation_status",["paid","pending"]);
    if(conflictError)return json({error:"Status kepemilikan produk belum dapat diperiksa. Buka Pesanan Saya."},503);
    const conflictIds=[...new Set((conflicts||[]).map(row=>row.order_id))];
    const {data:conflictOrders}=conflictIds.length
     ?await supabaseAdmin.from("df_store_orders").select("id,order_code,payment_status,created_at").in("id",conflictIds).order("created_at",{ascending:false})
     :{data:[]};
    const paidOrder=(conflictOrders||[]).find(row=>row.payment_status==="paid");
    const pendingOrder=(conflictOrders||[]).find(row=>row.payment_status==="pending");
    const conflictOrder=paidOrder||pendingOrder;
    if(conflictOrder){
     const paid=conflictOrder.payment_status==="paid";
     return json({
      code:paid?"PRODUCT_ALREADY_PURCHASED":"PRODUCT_PAYMENT_PENDING",
      error:paid?"Produk sudah dibeli. Buka Pesanan Saya untuk melihat produk dan unduhan.":"Produk masih memiliki pembayaran yang menunggu. Lanjutkan melalui Pesanan Saya agar tidak membuat tagihan ganda.",
      message:paid?"Kamu sudah memiliki produk ini.":"Pembayaran produk ini belum diselesaikan.",
      payment_status:conflictOrder.payment_status,
      order_code:conflictOrder.order_code,
      order_url:"/order/"+encodeURIComponent(conflictOrder.order_code),
      orders_url:"/orders",
      conflicting_products:ordered.filter(product=>(conflicts||[]).some(row=>row.product_id===product.id)).map(product=>product.title)
     },409);
    }
   }
   console.error("Store purchase reservation failed:",reservationError);
   return json({error:"Produk belum dapat diamankan untuk checkout. Coba lagi beberapa saat."},500);
  }

  if(itemError||!savedItems||savedItems.length!==itemRows.length){
   await supabaseAdmin.from("df_store_order_items").delete().eq("order_id",order.id);
   await supabaseAdmin.from("df_store_orders").delete().eq("id",order.id);
   console.error("Store order items creation incomplete:",{expected:itemRows.length,created:savedItems?.length||0,error:itemError||null});
   return json({error:"Detail seluruh produk dalam keranjang gagal disimpan. Pesanan belum dibuat."},500);
  }
  const endpoint=production?"https://app.midtrans.com/snap/v1/transactions":"https://app.sandbox.midtrans.com/snap/v1/transactions";
  const siteUrl=(process.env.STORE_PUBLIC_URL||"https://store.dajjalfamily.com").replace(/\/$/,"");
  const auth=Buffer.from(serverKey+":").toString("base64");
  const customerDetails={first_name:customerName,email:customerEmail};
  const gatewayResponse=await fetch(endpoint,{method:"POST",headers:{Accept:"application/json","Content-Type":"application/json",Authorization:"Basic "+auth},body:JSON.stringify({
   transaction_details:{order_id:orderCode,gross_amount:amount},
   item_details:ordered.map(p=>({id:p.id,price:Number(p.price),quantity:1,name:p.title.slice(0,50)})),
   customer_details:customerDetails,
   callbacks:{finish:siteUrl+"/order/"+encodeURIComponent(orderCode)},expiry:{unit:"hour",duration:2}
  }),signal:AbortSignal.timeout(15000),cache:"no-store"});
  const gatewayData=await gatewayResponse.json().catch(()=>({}));
  if(!gatewayResponse.ok||!gatewayData.token){
   await supabaseAdmin.from("df_store_orders").update({payment_status:"failed",updated_at:new Date().toISOString()}).eq("id",order.id);
   await supabaseAdmin.from("df_store_purchase_reservations").update({reservation_status:"released",updated_at:new Date().toISOString()}).eq("order_id",order.id);
   console.error("Midtrans Snap request failed:",{status:gatewayResponse.status,orderCode,error:gatewayData.error||null});
   return json({error:"Penyedia pembayaran belum dapat membuat transaksi. Silakan coba kembali."},502);
  }
  const {error:updateError}=await supabaseAdmin.from("df_store_orders").update({snap_token:gatewayData.token,snap_redirect_url:gatewayData.redirect_url||null,updated_at:new Date().toISOString()}).eq("id",order.id);
  if(updateError)return json({error:"Transaksi dibuat, tetapi status checkout belum dapat disimpan. Hubungi admin dengan kode "+orderCode+"."},500);
  const {error:attemptError}=await supabaseAdmin.from("df_store_payment_attempts").insert({
   order_id:order.id,provider_order_id:orderCode,attempt_number:1,amount,snap_token:gatewayData.token,
   snap_redirect_url:gatewayData.redirect_url||null,payment_status:"pending"
  });
  if(attemptError){
   await fetch((production?"https://api.midtrans.com":"https://api.sandbox.midtrans.com")+"/v2/"+encodeURIComponent(orderCode)+"/cancel",{method:"POST",headers:{Authorization:"Basic "+auth,Accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(8000)}).catch(()=>{});
   await supabaseAdmin.from("df_store_orders").update({payment_status:"failed",updated_at:new Date().toISOString()}).eq("id",order.id).eq("payment_status","pending");
   await supabaseAdmin.from("df_store_purchase_reservations").update({reservation_status:"released",updated_at:new Date().toISOString()}).eq("order_id",order.id);
   console.error("Store payment attempt could not be recorded:",{orderCode,error:attemptError});
   return json({error:"Sesi pembayaran belum dapat diamankan. Pesanan belum bisa dibayar; silakan coba kembali."},500);
  }
  return json({order_code:orderCode,snap_token:gatewayData.token,redirect_url:gatewayData.redirect_url||null,is_production:production,items:ordered.map(p=>({product_title:p.title,line_total:Number(p.price)}))});
 }catch(error){console.error("Store checkout error:",error);return json({error:"Terjadi kesalahan saat memproses pembayaran."},500);}
}

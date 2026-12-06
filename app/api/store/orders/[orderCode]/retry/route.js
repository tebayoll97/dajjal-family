import {createHash,randomBytes} from "node:crypto";
import {NextResponse} from "next/server";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import {getStoreUser} from "@/lib/storeAuth";
import {verifyGuestOrderToken} from "@/lib/storeGuestAccess";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const reply=(data,status=200)=>NextResponse.json(data,{status,headers});
export async function POST(request,{params}){
 try{
  const {orderCode}=await params;
  const code=String(orderCode||"").trim();
  const body=await request.json().catch(()=>({}));
  const {user,error:authError}=await getStoreUser(request);
  if(authError)return reply({error:authError},401);
  const {data:order,error}=await supabaseAdmin.from("df_store_orders")
   .select("id,order_code,provider_order_id,user_id,customer_name,customer_email,customer_phone,guest_access_token_hash,amount,payment_status,provider_payload")
   .eq("order_code",code).maybeSingle();
  if(error||!order)return reply({error:"Pesanan tidak ditemukan."},404);
  if(order.user_id){
   if(!user||user.id!==order.user_id)return reply({error:"Pesanan tidak ditemukan."},404);
  }else{
   const phone=String(body.phone||"").replace(/[^0-9+]/g,"");
   const email=String(body.email||"").trim().toLowerCase();
   const storedPhone=String(order.customer_phone||"").replace(/[^0-9+]/g,"");
   const storedEmail=String(order.customer_email||"").trim().toLowerCase();
   const emailMatches=!!email&&email===storedEmail;
   const legacyPhoneMatches=!!storedPhone&&!!phone&&phone===storedPhone;
   const authorized=order.guest_access_token_hash?verifyGuestOrderToken(order,request,body):(emailMatches||legacyPhoneMatches);if(!authorized)return reply({error:"Pesanan tidak ditemukan. Periksa akses pesanan tamu."},404);
  }
  const changeMethod=body.changeMethod===true;
  const isPendingChange=changeMethod&&order.payment_status==="pending";
  if(!isPendingChange&&![ "failed","expired"].includes(order.payment_status))return reply({error:order.payment_status==="paid"?"Pesanan ini sudah dibayar.":"Aksi pembayaran tidak tersedia untuk status pesanan ini."},409);
  const serverKey=process.env.MIDTRANS_SERVER_KEY;
  const clientKey=process.env.MIDTRANS_CLIENT_KEY||process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY;
  if(!serverKey||!clientKey)return reply({error:"Konfigurasi pembayaran belum lengkap. Hubungi admin toko."},503);
  const production=process.env.MIDTRANS_IS_PRODUCTION==="true";
  const apiBase=production?"https://api.midtrans.com":"https://api.sandbox.midtrans.com";
  const snapBase=production?"https://app.midtrans.com":"https://app.sandbox.midtrans.com";
  const auth="Basic "+Buffer.from(serverKey+":").toString("base64");
  // Verify the current provider transaction before replacing the Snap session.
  const statusResponse=await fetch(apiBase+"/v2/"+encodeURIComponent(order.provider_order_id)+"/status",{
   headers:{Authorization:auth,Accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(12000)
  });
  let providerStatus=await statusResponse.json().catch(()=>({}));
  let terminal=String(providerStatus.transaction_status||"").toLowerCase();
  const markChangeInProgress=async()=>{
   const payload=order.provider_payload&&typeof order.provider_payload==="object"&&!Array.isArray(order.provider_payload)?order.provider_payload:{};
   const {data,error}=await supabaseAdmin.from("df_store_orders").update({provider_payload:{...payload,_payment_change_in_progress:true},updated_at:new Date().toISOString()}).eq("id",order.id).eq("provider_order_id",order.provider_order_id).eq("payment_status","pending").select("id").maybeSingle();
   return !error&&!!data;
  };
  const clearChangeInProgress=async()=>{
   const payload=order.provider_payload&&typeof order.provider_payload==="object"&&!Array.isArray(order.provider_payload)?order.provider_payload:{};
   const next={...payload};delete next._payment_change_in_progress;
   await supabaseAdmin.from("df_store_orders").update({provider_payload:next,updated_at:new Date().toISOString()}).eq("id",order.id).eq("provider_order_id",order.provider_order_id).eq("payment_status","pending");
  };
  let changeMarkerSet=false;
  if(isPendingChange){
   if(statusResponse.status===404){
    // Snap session can exist before a payment method is selected and before Core API has a transaction.
    if(!await markChangeInProgress())return reply({error:"Status pesanan berubah. Muat ulang sebelum mengubah metode pembayaran."},409);
    changeMarkerSet=true;
    const snapCancel=await fetch(snapBase+"/snap/v1/transactions/"+encodeURIComponent(order.snap_token||"")+"/cancel",{
     method:"POST",headers:{Authorization:auth,Accept:"application/json","Content-Type":"application/json"},
     cache:"no-store",signal:AbortSignal.timeout(10000)
    }).catch(()=>null);
    if(!order.snap_token||!snapCancel?.ok){await clearChangeInProgress();return reply({error:"Sesi pembayaran lama belum dapat ditutup. Silakan muat ulang dan coba lagi."},409);}
    terminal="cancel";
   }else if(!statusResponse.ok){
    return reply({error:"Status pembayaran terakhir belum dapat diverifikasi. Muat ulang beberapa saat lagi."},502);
   }else if(terminal==="pending"){
    if(!await markChangeInProgress())return reply({error:"Status pesanan berubah. Muat ulang sebelum mengubah metode pembayaran."},409);
    changeMarkerSet=true;
    const cancelResponse=await fetch(apiBase+"/v2/"+encodeURIComponent(order.provider_order_id)+"/cancel",{
     method:"POST",headers:{Authorization:auth,Accept:"application/json","Content-Type":"application/json"},
     cache:"no-store",signal:AbortSignal.timeout(12000)
    });
    const cancelData=await cancelResponse.json().catch(()=>({}));
    if(!cancelResponse.ok){await clearChangeInProgress();return reply({error:cancelData.status_message||"Midtrans belum dapat membatalkan transaksi lama. Metode pembayaran belum diubah."},409);}
    const verifyResponse=await fetch(apiBase+"/v2/"+encodeURIComponent(order.provider_order_id)+"/status",{
     headers:{Authorization:auth,Accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(12000)
    });
    providerStatus=await verifyResponse.json().catch(()=>({}));
    terminal=String(providerStatus.transaction_status||"").toLowerCase();
    if(!verifyResponse.ok||terminal!=="cancel"){await clearChangeInProgress();return reply({error:"Pembatalan transaksi lama belum terverifikasi. Sesi baru tidak dibuat untuk mencegah tagihan ganda."},409);}
   }else if(["settlement","capture","authorize"].includes(terminal)){
    if(terminal==="settlement"||(terminal==="capture"&&String(providerStatus.fraud_status||"").toLowerCase()==="accept")){
     const paidAt=new Date().toISOString();
     await supabaseAdmin.from("df_store_orders").update({payment_status:"paid",paid_at:paidAt,provider_transaction_id:providerStatus.transaction_id||null,updated_at:paidAt}).eq("id",order.id).eq("provider_order_id",order.provider_order_id);
     await supabaseAdmin.from("df_store_payment_attempts").update({payment_status:"paid",paid_at:paidAt,provider_transaction_id:providerStatus.transaction_id||null,provider_payload:providerStatus,updated_at:paidAt}).eq("provider_order_id",order.provider_order_id);
     await supabaseAdmin.from("df_store_purchase_reservations").update({reservation_status:"paid",updated_at:paidAt}).eq("order_id",order.id);
     return reply({error:"Pembayaran ternyata sudah berhasil. Muat ulang riwayat pesanan."},409);
    }
    return reply({error:"Transaksi kartu sedang diproses dan tidak aman untuk diganti. Periksa status pembayaran terlebih dahulu."},409);
   }else if(!["expire","deny","cancel","failure"].includes(terminal)){
    return reply({error:"Status transaksi Midtrans belum memungkinkan pergantian metode."},409);
   }
   // Also invalidate the old Snap page so it cannot be reused after this point.
   if(order.snap_token){
    await fetch(snapBase+"/snap/v1/transactions/"+encodeURIComponent(order.snap_token)+"/cancel",{
     method:"POST",headers:{Authorization:auth,Accept:"application/json","Content-Type":"application/json"},
     cache:"no-store",signal:AbortSignal.timeout(8000)
    }).catch(()=>{});
   }
  }else{
   if(!statusResponse.ok)return reply({error:"Status pembayaran terakhir belum dapat diverifikasi. Muat ulang beberapa saat lagi."},502);
   if(!["expire","deny","cancel","failure"].includes(terminal)){
    if(terminal==="settlement"||(terminal==="capture"&&String(providerStatus.fraud_status||"").toLowerCase()==="accept")){
     const paidAt=new Date().toISOString();
     await supabaseAdmin.from("df_store_orders").update({payment_status:"paid",paid_at:paidAt,provider_transaction_id:providerStatus.transaction_id||null,updated_at:paidAt}).eq("id",order.id).eq("provider_order_id",order.provider_order_id);
     await supabaseAdmin.from("df_store_payment_attempts").update({payment_status:"paid",paid_at:paidAt,provider_transaction_id:providerStatus.transaction_id||null,provider_payload:providerStatus,updated_at:paidAt}).eq("provider_order_id",order.provider_order_id);
     await supabaseAdmin.from("df_store_purchase_reservations").update({reservation_status:"paid",updated_at:paidAt}).eq("order_id",order.id);
     return reply({error:"Pembayaran ternyata sudah berhasil. Muat ulang riwayat pesanan."},409);
    }
    return reply({error:"Transaksi sebelumnya belum benar-benar berakhir. Silakan periksa status pembayaran terlebih dahulu."},409);
   }
  }
  const {data:items,error:itemError}=await supabaseAdmin.from("df_store_order_items")
   .select("product_id,product_title,quantity,unit_price,line_total").eq("order_id",order.id);
  if(itemError||!items?.length){if(changeMarkerSet)await clearChangeInProgress();return reply({error:"Detail pesanan tidak tersedia untuk pembayaran ulang."},409);}
  const amount=items.reduce((sum,item)=>sum+Number(item.line_total||0),0);
  if(!Number.isSafeInteger(amount)||amount<1||amount!==Number(order.amount)){if(changeMarkerSet)await clearChangeInProgress();return reply({error:"Total pesanan tidak valid. Hubungi admin toko."},409);}
  const previousAttemptStatus=terminal==="expire"?"expired":terminal==="deny"||terminal==="failure"?"failed":terminal==="cancel"?"cancelled":null;
  if(previousAttemptStatus){
   await supabaseAdmin.from("df_store_payment_attempts").update({payment_status:previousAttemptStatus,updated_at:new Date().toISOString()})
    .eq("provider_order_id",order.provider_order_id).neq("payment_status","paid");
  }
  const providerOrderId="DFS-R-"+Date.now().toString(36).toUpperCase()+"-"+randomBytes(5).toString("hex").toUpperCase();
  const siteUrl=(process.env.STORE_PUBLIC_URL||"https://store.dajjalfamily.com").replace(/\/$/,"");
  const customerEmail=String(order.customer_email||"").trim().toLowerCase();
  const customerDetails={first_name:order.customer_name,...(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)?{email:customerEmail}:{}),...(order.customer_phone&&!customerEmail?{phone:order.customer_phone}:{})};
  const gatewayResponse=await fetch(snapBase+"/snap/v1/transactions",{
   method:"POST",headers:{Authorization:auth,Accept:"application/json","Content-Type":"application/json"},
   body:JSON.stringify({
    transaction_details:{order_id:providerOrderId,gross_amount:amount},
    item_details:items.map(item=>({id:item.product_id||undefined,price:Number(item.unit_price),quantity:Number(item.quantity),name:String(item.product_title||"Produk digital").slice(0,50)})),
    customer_details:customerDetails,
    callbacks:{finish:siteUrl+"/order/"+encodeURIComponent(order.order_code)},
    expiry:{unit:"hour",duration:2}
   }),cache:"no-store",signal:AbortSignal.timeout(15000)
  });
  const gatewayData=await gatewayResponse.json().catch(()=>({}));
  if(!gatewayResponse.ok||!gatewayData.token||!gatewayData.redirect_url){if(changeMarkerSet)await clearChangeInProgress();return reply({error:"Midtrans belum dapat membuat sesi pembayaran baru. Coba lagi nanti."},502);}
  const {data:lastAttempt}=await supabaseAdmin.from("df_store_payment_attempts").select("attempt_number").eq("order_id",order.id).order("attempt_number",{ascending:false}).limit(1).maybeSingle();
  const attemptNumber=Number(lastAttempt?.attempt_number||0)+1;
  const {error:attemptInsertError}=await supabaseAdmin.from("df_store_payment_attempts").insert({
   order_id:order.id,provider_order_id:providerOrderId,attempt_number:attemptNumber,amount,
   snap_token:gatewayData.token,snap_redirect_url:gatewayData.redirect_url,payment_status:"pending",
   provider_payload:{retry_of:order.provider_order_id,reason:isPendingChange?"payment_method_change":"payment_retry"}
  });
  if(attemptInsertError){
   await fetch(apiBase+"/v2/"+encodeURIComponent(providerOrderId)+"/cancel",{method:"POST",headers:{Authorization:auth,Accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(8000)}).catch(()=>{});
   if(changeMarkerSet)await clearChangeInProgress();
   console.error("Store retry attempt could not be recorded:",attemptInsertError);
   return reply({error:"Sesi pembayaran belum dapat diamankan. Coba lagi beberapa saat."},500);
  }
  const {data:updated,error:updateError}=await supabaseAdmin.from("df_store_orders").update({
   provider_order_id:providerOrderId,snap_token:gatewayData.token,snap_redirect_url:gatewayData.redirect_url,
   payment_status:"pending",provider_transaction_id:null,payment_type:null,paid_at:null,provider_payload:{retry_of:order.provider_order_id,verified_status:terminal,reason:isPendingChange?"payment_method_change":"payment_retry"},
   updated_at:new Date().toISOString()
  }).eq("id",order.id).eq("payment_status",order.payment_status).eq("provider_order_id",order.provider_order_id)
   .select("order_code").maybeSingle();
  if(updateError||!updated){
   // Best-effort cancellation prevents an orphaned second charge if the order changed concurrently.
   await fetch(apiBase+"/v2/"+encodeURIComponent(providerOrderId)+"/cancel",{method:"POST",headers:{Authorization:auth,Accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(8000)}).catch(()=>{});
   await supabaseAdmin.from("df_store_payment_attempts").update({payment_status:"cancelled",updated_at:new Date().toISOString()}).eq("provider_order_id",providerOrderId);
   if(changeMarkerSet)await clearChangeInProgress();
   return reply({error:"Status pesanan berubah saat pembayaran ulang dibuat. Muat ulang riwayat pesanan."},409);
  }
  const ownerKey=order.user_id?"account:"+order.user_id:"guest:"+createHash("md5").update(String(order.customer_email||"").trim().toLowerCase()).digest("hex");
  const reservationRows=items.filter(item=>item.product_id).map(item=>({owner_key:ownerKey,product_id:item.product_id,order_id:order.id,reservation_status:"pending",updated_at:new Date().toISOString()}));
  if(reservationRows.length){
   const {data:refreshedReservations,error:reservationUpdateError}=await supabaseAdmin.from("df_store_purchase_reservations")
    .update({reservation_status:"pending",updated_at:new Date().toISOString()}).eq("order_id",order.id).select("product_id");
   const refreshedIds=new Set((refreshedReservations||[]).map(row=>row.product_id));
   const missingReservations=reservationRows.filter(row=>!refreshedIds.has(row.product_id));
   let reservationError=reservationUpdateError;
   if(!reservationError&&missingReservations.length){
    const {error:reservationInsertError}=await supabaseAdmin.from("df_store_purchase_reservations").insert(missingReservations);
    reservationError=reservationInsertError;
   }
   if(reservationError){
    await fetch(apiBase+"/v2/"+encodeURIComponent(providerOrderId)+"/cancel",{method:"POST",headers:{Authorization:auth,Accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(8000)}).catch(()=>{});
    await supabaseAdmin.from("df_store_payment_attempts").update({payment_status:"cancelled",updated_at:new Date().toISOString()}).eq("provider_order_id",providerOrderId);
    await supabaseAdmin.from("df_store_orders").update({payment_status:"failed",updated_at:new Date().toISOString()}).eq("id",order.id).eq("provider_order_id",providerOrderId).eq("payment_status","pending");
    console.error("Store retry reservation refresh failed:",{orderCode:order.order_code,error:reservationError});
    return reply({error:"Produk tidak dapat diamankan untuk pembayaran ulang. Sesi baru dibatalkan agar tidak terjadi tagihan ganda."},409);
   }
  }
  return reply({order_code:order.order_code,snap_token:gatewayData.token,redirect_url:gatewayData.redirect_url,is_production:production});
 }catch(error){
  console.error("Store payment retry failed:",error);
  return reply({error:"Pembayaran ulang gagal diproses. Silakan coba lagi."},500);
 }
}

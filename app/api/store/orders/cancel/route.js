import {NextResponse} from "next/server";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import {getStoreUser} from "@/lib/storeAuth";
import {verifyGuestOrderToken} from "@/lib/storeGuestAccess";
export const runtime="nodejs";export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const reply=(data,status=200)=>NextResponse.json(data,{status,headers});
export async function POST(request){try{
 const body=await request.json();const orderCode=typeof body.orderCode==="string"?body.orderCode.trim():"";
 const {user,error:authError}=await getStoreUser(request);if(authError)return reply({error:authError},401);
 const {data:order,error}=await supabaseAdmin.from("df_store_orders").select("id,order_code,provider_order_id,user_id,customer_email,customer_phone,guest_access_token_hash,amount,payment_status,snap_token").eq("order_code",orderCode).maybeSingle();
 if(error||!order)return reply({error:"Pesanan tidak ditemukan."},404);
 if(order.user_id){if(!user||user.id!==order.user_id)return reply({error:"Pesanan tidak ditemukan."},404);}
 else{const email=String(body.email||"").trim().toLowerCase();const phone=String(body.phone||"").replace(/[^0-9+]/g,"");const emailOk=!!email&&email===String(order.customer_email||"").trim().toLowerCase();const phoneOk=!!phone&&phone===String(order.customer_phone||"").replace(/[^0-9+]/g,"");const authorized=order.guest_access_token_hash?verifyGuestOrderToken(order,request,body):(emailOk||phoneOk);if(!authorized)return reply({error:"Pesanan tidak ditemukan. Periksa akses pesanan tamu."},404);}
 if(order.payment_status==="paid")return reply({error:"Pesanan sudah dibayar dan tidak dapat dibatalkan."},409);
 if(order.payment_status!=="pending")return reply({error:"Pesanan ini sudah tidak menunggu pembayaran."},409);
 const serverKey=process.env.MIDTRANS_SERVER_KEY;if(!serverKey)return reply({error:"Pembatalan pembayaran belum tersedia. Hubungi admin."},503);
 const production=process.env.MIDTRANS_IS_PRODUCTION==="true";const base=production?"https://api.midtrans.com":"https://api.sandbox.midtrans.com";const auth=Buffer.from(serverKey+":").toString("base64");
 const gateway=await fetch(base+"/v2/"+encodeURIComponent(order.provider_order_id||order.order_code)+"/cancel",{method:"POST",headers:{Authorization:"Basic "+auth,Accept:"application/json"},signal:AbortSignal.timeout(12000),cache:"no-store"});
 const result=await gateway.json().catch(()=>({}));
 if(!gateway.ok&&![ "cancel","expire","deny","failure"].includes(String(result.transaction_status||"").toLowerCase())){
  // No Core API transaction exists when the buyer never selected a payment method.
  if(gateway.status===404&&order.snap_token){
   const snapBase=production?"https://app.midtrans.com":"https://app.sandbox.midtrans.com";
   const snapCancel=await fetch(snapBase+"/snap/v1/transactions/"+encodeURIComponent(order.snap_token)+"/cancel",{method:"POST",headers:{Authorization:"Basic "+auth,Accept:"application/json","Content-Type":"application/json"},signal:AbortSignal.timeout(10000),cache:"no-store"}).catch(()=>null);
   if(!snapCancel?.ok)return reply({error:"Sesi pembayaran belum dapat ditutup oleh Midtrans. Pesanan tetap aktif agar tidak terjadi status yang keliru."},502);
   const now=new Date().toISOString();
   const {data:cancelled,error:cancelError}=await supabaseAdmin.from("df_store_orders").update({payment_status:"cancelled",updated_at:now,provider_payload:{snap_session_cancelled:true}}).eq("id",order.id).eq("payment_status","pending").select("id").maybeSingle();
   if(cancelError||!cancelled)return reply({error:"Sesi Snap ditutup, tetapi status pesanan belum dapat diperbarui. Muat ulang riwayat."},409);
   await supabaseAdmin.from("df_store_payment_attempts").update({payment_status:"cancelled",updated_at:now}).eq("provider_order_id",order.provider_order_id).neq("payment_status","paid");
   await supabaseAdmin.from("df_store_purchase_reservations").update({reservation_status:"released",updated_at:now}).eq("order_id",order.id);
   return reply({success:true,payment_status:"cancelled"});
  }
  return reply({error:"Penyedia pembayaran belum mengonfirmasi pembatalan. Silakan muat ulang status pesanan."},502);
 }
 const statusResponse=await fetch(base+"/v2/"+encodeURIComponent(order.provider_order_id||order.order_code)+"/status",{headers:{Authorization:"Basic "+auth,Accept:"application/json"},signal:AbortSignal.timeout(10000),cache:"no-store"});
 const verified=await statusResponse.json().catch(()=>({}));
 if(!statusResponse.ok||String(verified.order_id||"")!==String(order.provider_order_id||order.order_code)||Math.round(Number(verified.gross_amount))!==Number(order.amount||0)){
  return reply({error:"Status pembayaran belum dapat diverifikasi setelah permintaan pembatalan. Muat ulang riwayat pesanan."},502);
 }
 const providerStatus=String(verified.transaction_status||"").toLowerCase();
 if(providerStatus==="settlement"||(providerStatus==="capture"&&String(verified.fraud_status||"").toLowerCase()==="accept")){
  await supabaseAdmin.from("df_store_orders").update({payment_status:"paid",paid_at:new Date().toISOString(),provider_transaction_id:verified.transaction_id||null,payment_type:verified.payment_type||null,provider_payload:verified,updated_at:new Date().toISOString()}).eq("id",order.id).eq("payment_status","pending");
  await supabaseAdmin.from("df_store_purchase_reservations").update({reservation_status:"paid",updated_at:new Date().toISOString()}).eq("order_id",order.id);
  return reply({error:"Pembayaran ternyata sudah berhasil. Pesanan tidak dibatalkan; muat ulang riwayat untuk mengakses produk."},409);
 }
 if(!["cancel","expire","deny","failure"].includes(providerStatus))return reply({error:"Midtrans belum mengonfirmasi status akhir transaksi. Pesanan tetap dipertahankan agar tidak terjadi tagihan ganda."},409);
 const {data:updatedOrder,error:updateError}=await supabaseAdmin.from("df_store_orders").update({payment_status:"cancelled",updated_at:new Date().toISOString(),provider_payload:verified}).eq("id",order.id).eq("payment_status","pending").select("payment_status").maybeSingle();
 if(updateError)return reply({error:"Status pembatalan belum dapat disimpan."},500);
 if(!updatedOrder||updatedOrder.payment_status!=="cancelled")return reply({error:"Status pesanan berubah saat pembatalan diproses. Muat ulang riwayat pesanan."},409);
 await supabaseAdmin.from("df_store_purchase_reservations").update({reservation_status:"released",updated_at:new Date().toISOString()}).eq("order_id",order.id);
 return reply({success:true,payment_status:"cancelled"});
}catch(error){console.error("Store order cancellation failed:",error);return reply({error:"Pembatalan pesanan gagal diproses."},500);}}

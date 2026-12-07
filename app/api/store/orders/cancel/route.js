import {NextResponse} from "next/server";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import {getStoreUser} from "@/lib/storeAuth";
import {verifyGuestOrderToken} from "@/lib/storeGuestAccess";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const reply=(data,status=200)=>NextResponse.json(data,{status,headers});

function paidStatus(gateway){
 const status=String(gateway?.transaction_status||"").toLowerCase();
 return status==="settlement"||(status==="capture"&&String(gateway?.fraud_status||"").toLowerCase()==="accept");
}
function finalUnpaidStatus(gateway){
 return ["cancel","expire","deny","failure"].includes(String(gateway?.transaction_status||"").toLowerCase());
}
function gatewayChecks(gateway,order){
 const expectedOrderId=String(order.provider_order_id||order.order_code);
 const actualOrderId=String(gateway?.order_id||"");
 const actualAmount=Number(gateway?.gross_amount);
 const expectedMerchant=String(process.env.MIDTRANS_MERCHANT_ID||"");
 return {
  orderIdMatch:actualOrderId===expectedOrderId,
  expectedOrderId,actualOrderId,
  amountMatch:Number.isFinite(actualAmount)&&Math.round(actualAmount)===Number(order.amount||0),
  expectedAmount:Number(order.amount||0),actualAmountRaw:gateway?.gross_amount??null,
  merchantMatch:!expectedMerchant||gateway?.merchant_id===expectedMerchant,
  merchantCheckConfigured:!!expectedMerchant,
  actualMerchantId:gateway?.merchant_id??null,
 };
}
function validGateway(gateway,order){
 const checks=gatewayChecks(gateway,order);
 return checks.orderIdMatch&&checks.amountMatch&&checks.merchantMatch;
}

async function markCancelled(order,gateway,sessionOnly=false){
 const now=new Date().toISOString();
 const payload=sessionOnly?{snap_session_cancelled:true}:gateway;
 const {data:updated,error}=await supabaseAdmin.from("df_store_orders")
  .update({payment_status:"cancelled",updated_at:now,provider_payload:payload})
  .eq("id",order.id).eq("payment_status","pending").select("id").maybeSingle();
 if(error||!updated)return false;
 await supabaseAdmin.from("df_store_payment_attempts")
  .update({payment_status:"cancelled",updated_at:now,...(!sessionOnly?{provider_payload:gateway}:{})})
  .eq("provider_order_id",order.provider_order_id).neq("payment_status","paid");
 await supabaseAdmin.from("df_store_purchase_reservations")
  .update({reservation_status:"released",updated_at:now}).eq("order_id",order.id);
 return true;
}

export async function POST(request){
 try{
  const body=await request.json();
  const orderCode=typeof body.orderCode==="string"?body.orderCode.trim():"";
  const {user,error:authError}=await getStoreUser(request);
  if(authError)return reply({error:authError},401);
  const {data:order,error}=await supabaseAdmin.from("df_store_orders")
   .select("id,order_code,provider_order_id,user_id,customer_email,customer_phone,guest_access_token_hash,amount,payment_status,snap_token")
   .eq("order_code",orderCode).maybeSingle();
  if(error||!order)return reply({error:"Pesanan tidak ditemukan."},404);

  if(order.user_id){
   if(!user||user.id!==order.user_id)return reply({error:"Pesanan tidak ditemukan."},404);
  }else{
   const email=String(body.email||"").trim().toLowerCase();
   const phone=String(body.phone||"").replace(/[^0-9+]/g,"");
   const emailOk=!!email&&email===String(order.customer_email||"").trim().toLowerCase();
   const phoneOk=!!phone&&phone===String(order.customer_phone||"").replace(/[^0-9+]/g,"");
   const authorized=order.guest_access_token_hash?verifyGuestOrderToken(order,request,body):(emailOk||phoneOk);
   if(!authorized)return reply({error:"Pesanan tidak ditemukan. Periksa akses pesanan tamu."},404);
  }
  if(order.payment_status==="paid")return reply({error:"Pesanan sudah dibayar dan tidak dapat dibatalkan."},409);
  if(order.payment_status!=="pending")return reply({error:"Pesanan ini sudah tidak menunggu pembayaran."},409);
  if(!order.provider_order_id||!order.snap_token)return reply({error:"Data sesi pembayaran tidak lengkap. Muat ulang riwayat pesanan."},409);

  const serverKey=process.env.MIDTRANS_SERVER_KEY;
  if(!serverKey)return reply({error:"Pembatalan pembayaran belum tersedia. Hubungi admin."},503);
  const production=process.env.MIDTRANS_IS_PRODUCTION==="true";
  const coreBase=production?"https://api.midtrans.com":"https://api.sandbox.midtrans.com";
  const snapBase=production?"https://app.midtrans.com":"https://app.sandbox.midtrans.com";
  const auth="Basic "+Buffer.from(serverKey+":").toString("base64");
  const headersMidtrans={Authorization:auth,Accept:"application/json"};
  const statusUrl=coreBase+"/v2/"+encodeURIComponent(order.provider_order_id)+"/status";

  const readStatus=async()=>{
   const response=await fetch(statusUrl,{headers:headersMidtrans,signal:AbortSignal.timeout(10000),cache:"no-store"});
   const data=await response.json().catch(()=>({}));
   return {response,data};
  };
  let current=await readStatus();

  // Midtrans may return HTTP 200 while the JSON body carries status_code "404".
  // This means the Snap session exists, but no Core API transaction exists yet.
  const isCoreTransactionNotFound=(result)=>result.response.status===404||String(result.data?.status_code||"")==="404";
  if(isCoreTransactionNotFound(current)){
   const snapResponse=await fetch(snapBase+"/snap/v1/transactions/"+encodeURIComponent(order.snap_token)+"/cancel",{
    method:"POST",headers:{...headersMidtrans,"Content-Type":"application/json"},
    signal:AbortSignal.timeout(10000),cache:"no-store"
   }).catch(()=>null);
   const snapResult=await snapResponse?.json().catch(()=>({}))||{};
   const snapMessages=(snapResult.error_messages||[]).map(x=>String(x).toLowerCase());
   const alreadyCancelled=snapMessages.some(x=>x.includes("token already canceled"));
   if(!snapResponse?.ok&&!alreadyCancelled){
    // The buyer may have selected a method while cancellation was being processed.
    if(snapMessages.some(x=>x.includes("transaction is on progress")))current=await readStatus();
    else return reply({error:"Midtrans belum berhasil menutup sesi Snap. Coba muat ulang lalu batalkan kembali."},502);
   }else{
    // Verify that no Core API transaction was created in parallel.
    current=await readStatus();
    if(isCoreTransactionNotFound(current)){
     const cancelled=await markCancelled(order,null,true);
     if(!cancelled)return reply({error:"Sesi Snap sudah ditutup, tetapi status pesanan berubah. Muat ulang riwayat."},409);
     return reply({success:true,payment_status:"cancelled"});
    }
   }
  }

  if(!current.response.ok){
   return reply({error:"Status pembayaran belum dapat diverifikasi. Pesanan tetap dipertahankan agar tidak terjadi tagihan ganda."},502);
  }
  const validation=gatewayChecks(current.data,order);
  if(!validation.orderIdMatch||!validation.amountMatch||!validation.merchantMatch){
   console.error("Midtrans cancellation validation mismatch.",{orderCode,checks:validation,providerResponseStatus:current.response.status,providerStatusCode:current.data?.status_code??null,providerStatusMessage:current.data?.status_message??null,providerErrorId:current.data?.id??null,providerResponseKeys:Object.keys(current.data||{})});
   return reply({error:"Data transaksi Midtrans tidak cocok dengan pesanan. Pembatalan dihentikan demi keamanan."},409);
  }
  if(paidStatus(current.data)){
   const now=new Date().toISOString();
   await supabaseAdmin.from("df_store_orders").update({
    payment_status:"paid",paid_at:now,provider_transaction_id:current.data.transaction_id||null,
    payment_type:current.data.payment_type||null,provider_payload:current.data,updated_at:now
   }).eq("id",order.id).eq("payment_status","pending");
   await supabaseAdmin.from("df_store_purchase_reservations")
    .update({reservation_status:"paid",updated_at:now}).eq("order_id",order.id);
   return reply({error:"Pembayaran ternyata sudah berhasil. Pesanan tidak dibatalkan; muat ulang riwayat untuk mengakses produk."},409);
  }
  if(finalUnpaidStatus(current.data)){
   const cancelled=await markCancelled(order,current.data);
   return cancelled?reply({success:true,payment_status:"cancelled"}):reply({error:"Status pesanan berubah saat pembatalan diproses. Muat ulang riwayat."},409);
  }
  if(String(current.data.transaction_status||"").toLowerCase()!=="pending"){
   return reply({error:"Transaksi belum berada pada status yang aman untuk dibatalkan."},409);
  }

  const cancelResponse=await fetch(coreBase+"/v2/"+encodeURIComponent(order.provider_order_id)+"/cancel",{
   method:"POST",headers:headersMidtrans,signal:AbortSignal.timeout(12000),cache:"no-store"
  });
  const cancelResult=await cancelResponse.json().catch(()=>({}));
  const verified=await readStatus();
  if(verified.response.ok&&validGateway(verified.data,order)){
   if(paidStatus(verified.data)){
    const now=new Date().toISOString();
    await supabaseAdmin.from("df_store_orders").update({payment_status:"paid",paid_at:now,provider_transaction_id:verified.data.transaction_id||null,payment_type:verified.data.payment_type||null,provider_payload:verified.data,updated_at:now}).eq("id",order.id).eq("payment_status","pending");
    await supabaseAdmin.from("df_store_purchase_reservations").update({reservation_status:"paid",updated_at:now}).eq("order_id",order.id);
    return reply({error:"Pembayaran ternyata sudah berhasil. Pesanan tidak dibatalkan; muat ulang riwayat."},409);
   }
   if(finalUnpaidStatus(verified.data)){
    const cancelled=await markCancelled(order,verified.data);
    return cancelled?reply({success:true,payment_status:"cancelled"}):reply({error:"Status pesanan berubah saat pembatalan diproses. Muat ulang riwayat."},409);
   }
  }
  console.warn("Midtrans cancel not confirmed.",{orderCode, cancelStatus:cancelResponse.status, cancelMessage:cancelResult.status_message||cancelResult.message});
  return reply({error:"Midtrans belum mengonfirmasi pembatalan. Pesanan tetap aktif agar tidak terjadi status yang keliru."},409);
 }catch(error){
  console.error("Store order cancellation failed:",error);
  return reply({error:"Pembatalan pesanan gagal diproses."},500);
 }
}

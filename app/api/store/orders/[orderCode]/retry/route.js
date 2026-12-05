import {randomBytes} from "node:crypto";
import {NextResponse} from "next/server";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import {getStoreUser} from "@/lib/storeAuth";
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
   .select("id,order_code,provider_order_id,user_id,customer_name,customer_email,customer_phone,amount,payment_status")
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
   if(!emailMatches&&!legacyPhoneMatches)return reply({error:"Pesanan tidak ditemukan. Periksa data kontak checkout."},404);
  }
  if(!["failed","expired"].includes(order.payment_status))return reply({error:order.payment_status==="paid"?"Pesanan ini sudah dibayar.":"Pembayaran ulang hanya tersedia untuk pesanan gagal atau kedaluwarsa."},409);
  const serverKey=process.env.MIDTRANS_SERVER_KEY;
  const clientKey=process.env.MIDTRANS_CLIENT_KEY||process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY;
  if(!serverKey||!clientKey)return reply({error:"Konfigurasi pembayaran belum lengkap. Hubungi admin toko."},503);
  const production=process.env.MIDTRANS_IS_PRODUCTION==="true";
  const apiBase=production?"https://api.midtrans.com":"https://api.sandbox.midtrans.com";
  const snapBase=production?"https://app.midtrans.com":"https://app.sandbox.midtrans.com";
  const auth="Basic "+Buffer.from(serverKey+":").toString("base64");
  // Verify the last provider transaction is terminal before creating another charge.
  const statusResponse=await fetch(apiBase+"/v2/"+encodeURIComponent(order.provider_order_id)+"/status",{
   headers:{Authorization:auth,Accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(12000)
  });
  const providerStatus=await statusResponse.json().catch(()=>({}));
  if(!statusResponse.ok)return reply({error:"Status pembayaran terakhir belum dapat diverifikasi. Muat ulang beberapa saat lagi."},502);
  const terminal=String(providerStatus.transaction_status||"").toLowerCase();
  if(!["expire","deny","cancel","failure"].includes(terminal)){
   if(terminal==="settlement"||(terminal==="capture"&&String(providerStatus.fraud_status||"").toLowerCase()==="accept")){
    await supabaseAdmin.from("df_store_orders").update({payment_status:"paid",paid_at:new Date().toISOString(),provider_transaction_id:providerStatus.transaction_id||null,updated_at:new Date().toISOString()}).eq("id",order.id).eq("provider_order_id",order.provider_order_id);
    return reply({error:"Pembayaran ternyata sudah berhasil. Muat ulang riwayat pesanan."},409);
   }
   return reply({error:"Transaksi sebelumnya belum benar-benar berakhir. Silakan periksa status pembayaran terlebih dahulu."},409);
  }
  const {data:items,error:itemError}=await supabaseAdmin.from("df_store_order_items")
   .select("product_id,product_title,quantity,unit_price,line_total").eq("order_id",order.id);
  if(itemError||!items?.length)return reply({error:"Detail pesanan tidak tersedia untuk pembayaran ulang."},409);
  const amount=items.reduce((sum,item)=>sum+Number(item.line_total||0),0);
  if(!Number.isSafeInteger(amount)||amount<1||amount!==Number(order.amount))return reply({error:"Total pesanan tidak valid. Hubungi admin toko."},409);
  const providerOrderId="DFS-R-"+Date.now().toString(36).toUpperCase()+"-"+randomBytes(5).toString("hex").toUpperCase();
  const siteUrl=(process.env.STORE_PUBLIC_URL||"https://store.dajjalfamily.com").replace(/\/$/,"");
  const customerEmail=String(order.customer_email||"").trim().toLowerCase();
  const customerDetails={first_name:order.customer_name,...(/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(customerEmail)?{email:customerEmail}:{}),...(order.customer_phone&&!customerEmail?{phone:order.customer_phone}:{})};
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
  if(!gatewayResponse.ok||!gatewayData.token||!gatewayData.redirect_url)return reply({error:"Midtrans belum dapat membuat sesi pembayaran baru. Coba lagi nanti."},502);
  const {data:updated,error:updateError}=await supabaseAdmin.from("df_store_orders").update({
   provider_order_id:providerOrderId,snap_token:gatewayData.token,snap_redirect_url:gatewayData.redirect_url,
   payment_status:"pending",provider_transaction_id:null,payment_type:null,paid_at:null,provider_payload:{retry_of:order.provider_order_id,verified_status:terminal},
   updated_at:new Date().toISOString()
  }).eq("id",order.id).eq("payment_status",order.payment_status).eq("provider_order_id",order.provider_order_id)
   .select("order_code").maybeSingle();
  if(updateError||!updated){
   // Best-effort cancellation prevents an orphaned second charge if the order changed concurrently.
   await fetch(apiBase+"/v2/"+encodeURIComponent(providerOrderId)+"/cancel",{method:"POST",headers:{Authorization:auth,Accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(8000)}).catch(()=>{});
   return reply({error:"Status pesanan berubah saat pembayaran ulang dibuat. Muat ulang riwayat pesanan."},409);
  }
  return reply({order_code:order.order_code,snap_token:gatewayData.token,redirect_url:gatewayData.redirect_url,is_production:production});
 }catch(error){
  console.error("Store payment retry failed:",error);
  return reply({error:"Pembayaran ulang gagal diproses. Silakan coba lagi."},500);
 }
}

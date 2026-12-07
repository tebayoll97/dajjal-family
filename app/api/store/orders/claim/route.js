import {NextResponse} from "next/server";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import {getStoreUser} from "@/lib/storeAuth";
import {verifyGuestOrderToken} from "@/lib/storeGuestAccess";
import {checkStoreApiRateLimit,storeRateLimitResponse} from "@/lib/storeApiRateLimit";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const reply=(data,status=200)=>NextResponse.json(data,{status,headers});
const cleanPhone=value=>String(value||"").replace(/[^0-9+]/g,"");
export async function POST(request){
 try{
  const rateLimit=await checkStoreApiRateLimit(request,"guest_claim");
  if(!rateLimit.allowed)return storeRateLimitResponse(rateLimit);
  const {user,error:authError}=await getStoreUser(request);
  if(authError)return reply({error:authError},401);
  if(!user)return reply({error:"Login diperlukan."},401);
  const body=await request.json().catch(()=>({}));
  const orderCode=typeof body.orderCode==="string"?body.orderCode.trim():"";
  if(!/^DFS-[A-Z0-9-]{12,80}$/.test(orderCode))return reply({error:"Kode pesanan tidak valid."},400);
  const {data:order,error}=await supabaseAdmin.from("df_store_orders").select("id,user_id,customer_email,guest_access_token_hash").eq("order_code",orderCode).maybeSingle();
  if(error||!order)return reply({error:"Pesanan tidak ditemukan."},404);
  if(!order.user_id){const tokenAuthorized=order.guest_access_token_hash?verifyGuestOrderToken(order,request,body):String(user.email||"").trim().toLowerCase()===String(order.customer_email||"").trim().toLowerCase();if(!tokenAuthorized)return reply({error:"Akses pesanan tamu tidak valid. Pesanan tidak dapat disinkronkan."},403);}
  if(order.user_id){
   if(order.user_id===user.id)return reply({claimed:true,alreadyLinked:true});
   return reply({error:"Pesanan ini sudah terhubung ke akun lain."},409);
  }
  const {data:updated,error:updateError}=await supabaseAdmin.from("df_store_orders").update({user_id:user.id,guest_access_token_hash:null,updated_at:new Date().toISOString()}).eq("id",order.id).is("user_id",null).select("id").maybeSingle();
  if(updateError)return reply({error:"Pesanan belum dapat disinkronkan. Coba lagi nanti."},500);
  if(!updated){
   const {data:latest}=await supabaseAdmin.from("df_store_orders").select("user_id").eq("id",order.id).maybeSingle();
   if(latest?.user_id===user.id)return reply({claimed:true,alreadyLinked:true});
   return reply({error:"Pesanan sudah berubah atau telah diklaim akun lain."},409);
  }
  return reply({claimed:true,alreadyLinked:false});
 }catch(error){
  console.error("Store guest order claim failed:",error);
  return reply({error:"Terjadi kendala saat menyinkronkan pesanan."},500);
 }
}

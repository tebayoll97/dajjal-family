import {NextResponse} from "next/server";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import {getStoreUser} from "@/lib/storeAuth";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const reply=(data,status=200)=>NextResponse.json(data,{status,headers});
const cleanPhone=value=>String(value||"").replace(/[^0-9+]/g,"");
export async function POST(request){
 try{
  const {user,error:authError}=await getStoreUser(request);
  if(authError)return reply({error:authError},401);
  if(!user)return reply({error:"Login diperlukan."},401);
  const body=await request.json().catch(()=>({}));
  const orderCode=typeof body.orderCode==="string"?body.orderCode.trim():"";
  const phone=cleanPhone(body.phone);
  const email=String(body.email||"").trim().toLowerCase();
  if(!/^DFS-[A-Z0-9-]{12,80}$/.test(orderCode))return reply({error:"Kode pesanan tidak valid."},400);
  const {data:order,error}=await supabaseAdmin.from("df_store_orders").select("id,user_id,customer_phone,customer_email").eq("order_code",orderCode).maybeSingle();
  if(error||!order)return reply({error:"Pesanan tidak ditemukan."},404);
  if(order.user_id){
   if(order.user_id===user.id)return reply({claimed:true,alreadyLinked:true});
   return reply({error:"Pesanan ini sudah terhubung ke akun lain."},409);
  }
  const storedPhone=cleanPhone(order.customer_phone);
  const storedEmail=String(order.customer_email||"").trim().toLowerCase();
  const accountEmail=String(user.email||"").trim().toLowerCase();
  const emailMatches=!!storedEmail&&!!email&&email===storedEmail&&email===accountEmail;
  const legacyPhoneMatches=!storedEmail&&!!storedPhone&&!!phone&&phone===storedPhone;
  if(!emailMatches&&!legacyPhoneMatches)return reply({error:"Data kontak pesanan tidak cocok. Pesanan tetap tersimpan sebagai guest."},403);
  const {data:updated,error:updateError}=await supabaseAdmin.from("df_store_orders").update({user_id:user.id,updated_at:new Date().toISOString()}).eq("id",order.id).is("user_id",null).select("id").maybeSingle();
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

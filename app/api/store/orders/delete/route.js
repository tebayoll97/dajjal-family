import {NextResponse} from "next/server";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import {getStoreUser} from "@/lib/storeAuth";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const reply=(data,status=200)=>NextResponse.json(data,{status,headers});
const cleanPhone=value=>String(value||"").replace(/[^0-9+]/g,"");

export async function POST(request){
 try{
  const body=await request.json().catch(()=>({}));
  const orderCode=typeof body.orderCode==="string"?body.orderCode.trim():"";
  if(!/^DFS-[A-Z0-9-]{12,80}$/.test(orderCode))return reply({error:"Kode pesanan tidak valid."},400);
  const {user,error:authError}=await getStoreUser(request);
  if(authError)return reply({error:authError},401);
  const {data:order,error}=await supabaseAdmin.from("df_store_orders").select("id,order_code,user_id,customer_email,customer_phone,payment_status").eq("order_code",orderCode).maybeSingle();
  if(error||!order)return reply({error:"Pesanan tidak ditemukan."},404);
  const isGuest=!order.user_id;
  if(order.user_id){
   if(!user||user.id!==order.user_id)return reply({error:"Pesanan tidak ditemukan."},404);
  }else{
   const email=String(body.email||"").trim().toLowerCase(),phone=cleanPhone(body.phone);
   const storedEmail=String(order.customer_email||"").trim().toLowerCase(),storedPhone=cleanPhone(order.customer_phone);
   if(!(email&&storedEmail&&email===storedEmail)&&!(phone&&storedPhone&&phone===storedPhone))return reply({error:"Pesanan tidak ditemukan. Data kontak checkout tidak cocok."},404);
  }
  if(!["failed","expired"].includes(order.payment_status))return reply({error:"Hanya pesanan gagal atau kedaluwarsa yang dapat dihapus."},409);
  // Claim the terminal order first so a concurrent retry cannot move it back to pending.
  const {data:claimed,error:claimError}=await supabaseAdmin.from("df_store_orders").update({payment_status:"deleting",updated_at:new Date().toISOString()}).eq("id",order.id).in("payment_status",["failed","expired"]).select("payment_status").maybeSingle();
  if(claimError)return reply({error:"Riwayat pesanan belum dapat diproses untuk dihapus."},500);
  if(!claimed)return reply({error:"Status pesanan berubah. Muat ulang riwayat sebelum mencoba lagi."},409);
  const {error:itemError}=await supabaseAdmin.from("df_store_order_items").delete().eq("order_id",order.id);
  if(itemError){
   await supabaseAdmin.from("df_store_orders").update({payment_status:order.payment_status,updated_at:new Date().toISOString()}).eq("id",order.id).eq("payment_status","deleting");
   return reply({error:"Detail pesanan belum dapat dihapus. Status pesanan dipulihkan; coba lagi."},500);
  }
  const {data:deleted,error:deleteError}=await supabaseAdmin.from("df_store_orders").delete().eq("id",order.id).eq("payment_status","deleting").select("id").maybeSingle();
  if(deleteError||!deleted){
   await supabaseAdmin.from("df_store_orders").update({payment_status:order.payment_status,updated_at:new Date().toISOString()}).eq("id",order.id).eq("payment_status","deleting");
   return reply({error:"Riwayat pesanan belum dapat dihapus. Status pesanan dipulihkan; coba lagi."},500);
  }
  return reply({success:true,is_guest:isGuest});
 }catch(error){
  console.error("Store order deletion failed:",error);
  return reply({error:"Penghapusan riwayat pesanan gagal diproses."},500);
 }
}

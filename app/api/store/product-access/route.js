import {NextResponse} from "next/server";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import {getStoreUser} from "@/lib/storeAuth";
import {guestTokenHash} from "@/lib/storeGuestAccess";
import {checkStoreApiRateLimit,storeRateLimitResponse} from "@/lib/storeApiRateLimit";

export const dynamic="force-dynamic";
export const runtime="nodejs";
const reply=(data,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store, max-age=0"}});
export async function POST(request){
 try{
  const rateLimit=await checkStoreApiRateLimit(request,"product_access");
  if(!rateLimit.allowed)return storeRateLimitResponse(rateLimit);
  const body=await request.json().catch(()=>({}));
  const {user,error:authError}=await getStoreUser(request);
  if(authError)return reply({error:authError},401);
  const productIds=[...new Set((Array.isArray(body.productIds)?body.productIds:[]).filter(id=>typeof id==="string"&&id.length<=80))].slice(0,100);
  if(!productIds.length)return reply({products:{}});
  const ordersById=new Map();
  if(user){
   const {data,error}=await supabaseAdmin.from("df_store_orders").select("id,payment_status,created_at").eq("user_id",user.id).in("payment_status",["paid","pending"]).order("created_at",{ascending:false}).limit(300);
   if(error)return reply({error:"Status kepemilikan produk belum dapat diperiksa."},503);
   for(const order of data||[])ordersById.set(order.id,order);
  }
  const tokens=[...new Set((Array.isArray(body.guestAccessTokens)?body.guestAccessTokens:[]).filter(token=>typeof token==="string"&&token.length>=32&&token.length<=256))].slice(0,100);
  const hashes=[];
  for(const token of tokens){try{hashes.push(guestTokenHash(token));}catch{}}
  if(hashes.length){
   const {data,error}=await supabaseAdmin.from("df_store_orders").select("id,payment_status,created_at").is("user_id",null).in("guest_access_token_hash",hashes).in("payment_status",["paid","pending"]).order("created_at",{ascending:false}).limit(300);
   if(error)return reply({error:"Status kepemilikan produk guest belum dapat diperiksa."},503);
   for(const order of data||[])ordersById.set(order.id,order);
  }
  if(!ordersById.size)return reply({products:{}});
  const orderIds=[...ordersById.keys()];
  const {data:items,error:itemError}=await supabaseAdmin.from("df_store_order_items").select("order_id,product_id").in("order_id",orderIds).in("product_id",productIds);
  if(itemError)return reply({error:"Status produk belum dapat diperiksa."},503);
  const products={};
  for(const item of items||[]){
   if(!item.product_id)continue;
   const status=ordersById.get(item.order_id)?.payment_status;
   if(status==="paid"||(!products[item.product_id]&&status==="pending")||(products[item.product_id]==="pending"&&status==="paid"))products[item.product_id]=status;
  }
  return reply({products});
 }catch(error){
  console.error("Store product ownership lookup failed:",error);
  return reply({error:"Status kepemilikan produk belum dapat diperiksa."},500);
 }
}

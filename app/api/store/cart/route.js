import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getStoreUser } from "@/lib/storeAuth";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const reply=(data,status=200)=>NextResponse.json(data,{status,headers});
async function auth(request){const result=await getStoreUser(request);if(result.error)return {response:reply({error:result.error},401)};if(!result.user)return {response:reply({error:"Login diperlukan."},401)};return result;}
async function rows(userId){
 const {data,error}=await supabaseAdmin.from("df_store_carts").select("product_id,created_at").eq("user_id",userId).order("created_at",{ascending:true});
 if(error)throw error;
 const ids=(data||[]).map(x=>x.product_id);if(!ids.length)return [];
 const {data:products,error:productError}=await supabaseAdmin.from("df_store_products").select("id,slug,title,price,cover_image_url").in("id",ids).eq("status","active");
 if(productError)throw productError;
 const map=new Map((products||[]).map(p=>[p.id,p]));
 return ids.map(id=>map.get(id)).filter(Boolean);
}
export async function GET(request){try{const a=await auth(request);if(a.response)return a.response;return reply({items:await rows(a.user.id)});}catch(e){console.error("Store cart read failed",e);return reply({error:"Keranjang akun belum dapat dimuat."},500);}}
export async function POST(request){try{
 const a=await auth(request);if(a.response)return a.response;const body=await request.json();const ids=[...new Set((Array.isArray(body.productIds)?body.productIds:typeof body.productId==="string"?[body.productId]:[]).filter(x=>typeof x==="string"))].slice(0,30);
 if(!ids.length)return reply({items:await rows(a.user.id)});
 const {data:products,error}=await supabaseAdmin.from("df_store_products").select("id").in("id",ids).eq("status","active");
 if(error)return reply({error:"Produk keranjang tidak dapat diverifikasi."},500);
 if((products||[]).length!==ids.length)return reply({error:"Salah satu produk sudah tidak tersedia."},404);
 const payload=ids.map(product_id=>({user_id:a.user.id,product_id}));
 const {error:upsertError}=await supabaseAdmin.from("df_store_carts").upsert(payload,{onConflict:"user_id,product_id",ignoreDuplicates:true});
 if(upsertError)throw upsertError;
 return reply({items:await rows(a.user.id)});
}catch(e){console.error("Store cart update failed",e);return reply({error:"Keranjang akun belum dapat diperbarui."},500);}}
export async function DELETE(request){try{
 const a=await auth(request);if(a.response)return a.response;const body=await request.json().catch(()=>({}));
 let query=supabaseAdmin.from("df_store_carts").delete().eq("user_id",a.user.id);
 if(typeof body.productId==="string")query=query.eq("product_id",body.productId);
 const {error}=await query;if(error)throw error;
 return reply({items:await rows(a.user.id)});
}catch(e){console.error("Store cart removal failed",e);return reply({error:"Produk gagal dihapus dari keranjang."},500);}}

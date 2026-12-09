import {NextResponse} from "next/server";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import {getStoreUser} from "@/lib/storeAuth";
import {verifyGuestOrderToken} from "@/lib/storeGuestAccess";
import {checkStoreApiRateLimit,storeRateLimitResponse} from "@/lib/storeApiRateLimit";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const reply=(data,status=200)=>NextResponse.json(data,{status,headers});
export async function POST(request){try{
 const rateLimit=await checkStoreApiRateLimit(request,"download");
 if(!rateLimit.allowed)return storeRateLimitResponse(rateLimit);
 const body=await request.json();const orderCode=typeof body.orderCode==="string"?body.orderCode.trim():"";
 if(!/^DFS-[A-Z0-9-]{12,80}$/.test(orderCode))return reply({error:"Kode pesanan tidak valid."},400);
 const {user,error:authError}=await getStoreUser(request);if(authError)return reply({error:authError},401);
 const {data:order,error:orderError}=await supabaseAdmin.from("df_store_orders").select("id,user_id,customer_phone,customer_email,guest_access_token_hash,payment_status").eq("order_code",orderCode).maybeSingle();
 if(orderError||!order)return reply({error:"Pesanan tidak ditemukan."},404);
 if(order.user_id){if(!user||user.id!==order.user_id)return reply({error:"Pesanan tidak ditemukan."},404);}
 else{const phone=String(body.phone||"").replace(/[^0-9+]/g,"");const email=String(body.email||"").trim().toLowerCase();const emailOk=!!email&&email===String(order.customer_email||"").trim().toLowerCase();const legacyPhoneOk=!!phone&&phone===String(order.customer_phone||"").replace(/[^0-9+]/g,"");const authorized=order.guest_access_token_hash?verifyGuestOrderToken(order,request,body):(emailOk||legacyPhoneOk);if(!authorized)return reply({error:"Pesanan tidak ditemukan."},404);}
 if(order.payment_status!=="paid")return reply({error:"File tersedia setelah pembayaran terverifikasi."},403);
 const {data:items,error:itemError}=await supabaseAdmin.from("df_store_order_items").select("product_id,product_title,file_path").eq("order_id",order.id);
 if(itemError||!items?.length)return reply({error:"Produk pesanan tidak ditemukan."},404);
 const downloads=[];
 for(const item of items){
  let productFiles=[];let filesError=null;
  if(item.product_id){const result=await supabaseAdmin.from("df_store_product_files").select("id,title,provider,storage_path,external_url,file_name,mime_type,sort_order").eq("product_id",item.product_id).eq("is_active",true).order("sort_order",{ascending:true}).order("created_at",{ascending:true});productFiles=result.data||[];filesError=result.error;}
  if(filesError)productFiles=[{title:item.product_title,provider:"supabase",storage_path:item.file_path,file_name:null}];
  for(const file of productFiles){
   const rawUrl=typeof file.external_url==="string"?file.external_url.trim():"";
   if(!["google_drive","dropbox"].includes(file.provider))continue;
   try{
    const url=new URL(rawUrl);
    const allowedHosts=file.provider==="dropbox"?["dropbox.com","www.dropbox.com","dl.dropboxusercontent.com"]:["drive.google.com","docs.google.com"];
    if(url.protocol!=="https:"||!allowedHosts.includes(url.hostname.toLowerCase()))continue;
    downloads.push({product_title:item.product_title,title:file.title,url:rawUrl,action:"open",provider:file.provider});
   }catch{}
  }
 }
 if(!downloads.length)return reply({error:"Link Google Drive atau Dropbox untuk produk ini belum tersedia. Hubungi admin."},404);
 return reply({downloads});
}catch(error){console.error("Store download request failed:",error);return reply({error:"Permintaan unduhan gagal diproses."},500);}}

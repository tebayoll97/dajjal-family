import {NextResponse} from "next/server";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import {verifyAdmin} from "@/lib/adminAuth";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
function reply(data,status=200){return NextResponse.json(data,{status,headers});}
function validExternalUrl(value){try{const u=new URL(value);return u.protocol==="https:"&&["drive.google.com","docs.google.com"].includes(u.hostname) || u.protocol==="https:"&&u.hostname.length>3;}catch{return false;}}
export async function GET(request,{params}){
 const auth=await verifyAdmin(request);if(!auth.authorized)return reply({error:auth.error},auth.status);
 const {id}=await params;
 const {data,error}=await supabaseAdmin.from("df_store_product_files").select("id,product_id,title,provider,storage_path,external_url,file_name,mime_type,sort_order,is_active,created_at").eq("product_id",id).order("sort_order").order("created_at");
 if(error)return reply({error:"Daftar file belum tersedia. Pastikan migrasi File Delivery sudah diterapkan."},503);
 return reply({files:data||[]});
}
export async function POST(request,{params}){
 const auth=await verifyAdmin(request);if(!auth.authorized)return reply({error:auth.error},auth.status);
 try{
  const {id}=await params;const body=await request.json();
  const title=typeof body.title==="string"?body.title.trim().slice(0,180):"";
  const provider=body.provider==="google_drive"?"google_drive":body.provider==="external_url"?"external_url":"";
  const url=typeof body.external_url==="string"?body.external_url.trim().slice(0,2000):"";
  if(title.length<1||!provider||!validExternalUrl(url))return reply({error:"Isi nama file dan URL HTTPS yang valid."},400);
  const {data:product,error:productError}=await supabaseAdmin.from("df_store_products").select("id").eq("id",id).maybeSingle();
  if(productError||!product)return reply({error:"Produk tidak ditemukan."},404);
  const {data,error}=await supabaseAdmin.from("df_store_product_files").insert({product_id:id,title,provider,external_url:url,sort_order:Number.isInteger(body.sort_order)?body.sort_order:0,is_active:true}).select("id,title,provider,external_url,sort_order,is_active").single();
  if(error){console.error("Store product file create failed:",error);return reply({error:"File gagal ditambahkan. Pastikan migrasi File Delivery sudah diterapkan."},503);}
  return reply({success:true,file:data},201);
 }catch(error){console.error("Store product file admin error:",error);return reply({error:"Permintaan tidak valid."},400);}
}
export async function PATCH(request,{params}){
 const auth=await verifyAdmin(request);if(!auth.authorized)return reply({error:auth.error},auth.status);
 try{const {id}=await params;const body=await request.json();const fileId=String(body.file_id||"");if(!fileId)return reply({error:"ID file tidak valid."},400);
 const patch={};if(typeof body.is_active==="boolean")patch.is_active=body.is_active;if(typeof body.title==="string")patch.title=body.title.trim().slice(0,180);
 if(!Object.keys(patch).length)return reply({error:"Tidak ada perubahan."},400);patch.updated_at=new Date().toISOString();
 const {data,error}=await supabaseAdmin.from("df_store_product_files").update(patch).eq("id",fileId).eq("product_id",id).select("id,title,is_active").single();
 if(error)return reply({error:"File gagal diperbarui."},400);return reply({success:true,file:data});
 }catch{return reply({error:"Permintaan tidak valid."},400);}
}

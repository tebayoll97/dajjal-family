import {randomUUID} from "node:crypto";
import {NextResponse} from "next/server";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import {verifyAdmin} from "@/lib/adminAuth";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
function reply(data,status=200){return NextResponse.json(data,{status,headers});}
function validExternalUrl(value,provider){
 try{const u=new URL(value);if(u.protocol!=="https:")return false;return provider!=="google_drive"||["drive.google.com","docs.google.com"].includes(u.hostname);}catch{return false;}
}
function safeName(value){return String(value||"file").split(/[\\/]/).pop().replace(/[^a-zA-Z0-9._-]/g,"_").slice(-100);}
const allowedTypes=new Set(["application/pdf","application/epub+zip","application/zip","application/vnd.openxmlformats-officedocument.wordprocessingml.document"]);
export async function GET(request,{params}){
 const auth=await verifyAdmin(request);if(!auth.authorized)return reply({error:auth.error},auth.status);
 const {id}=await params;const {data,error}=await supabaseAdmin.from("df_store_product_files").select("id,product_id,title,provider,storage_path,external_url,file_name,mime_type,sort_order,is_active,created_at").eq("product_id",id).order("sort_order").order("created_at");
 if(error)return reply({error:"Daftar file belum tersedia. Pastikan migrasi File Delivery sudah diterapkan."},503);
 return reply({files:data||[]});
}
export async function POST(request,{params}){
 const auth=await verifyAdmin(request);if(!auth.authorized)return reply({error:auth.error},auth.status);
 let uploadedPath=null;
 try{
  const {id}=await params;const contentType=request.headers.get("content-type")||"";
  let body={},file=null;
  if(contentType.includes("multipart/form-data")){const form=await request.formData();body={title:form.get("title"),provider:form.get("provider")};file=form.get("file");}
  else body=await request.json();
  const title=typeof body.title==="string"?body.title.trim().slice(0,180):"";
  const provider=["supabase","google_drive","external_url"].includes(body.provider)?body.provider:"";
  if(title.length<1||!provider)return reply({error:"Nama file dan sumber file wajib diisi."},400);
  const {data:product,error:productError}=await supabaseAdmin.from("df_store_products").select("id").eq("id",id).maybeSingle();
  if(productError||!product)return reply({error:"Produk tidak ditemukan."},404);
  let storagePath=null,externalUrl=null,fileName=null,mimeType=null;
  if(provider==="supabase"){
   if(!file||typeof file.arrayBuffer!=="function"||file.size<1||file.size>52428800||!allowedTypes.has(file.type))return reply({error:"Pilih file PDF, EPUB, ZIP, atau DOCX maksimal 50 MB."},400);
   storagePath="products/"+randomUUID()+"-"+safeName(file.name);fileName=safeName(file.name);mimeType=file.type;
   const uploaded=await supabaseAdmin.storage.from("df-store-products").upload(storagePath,file,{contentType:file.type,upsert:false});
   if(uploaded.error)throw new Error("File gagal diunggah ke Supabase Storage.");
   uploadedPath=storagePath;
  }else{
   externalUrl=typeof body.external_url==="string"?body.external_url.trim().slice(0,2000):"";
   if(!validExternalUrl(externalUrl,provider))return reply({error:provider==="google_drive"?"Gunakan link Google Drive HTTPS yang valid.":"Gunakan URL HTTPS yang valid."},400);
  }
  const {data,error}=await supabaseAdmin.from("df_store_product_files").insert({product_id:id,title,provider,storage_path:storagePath,external_url:externalUrl,file_name:fileName,mime_type:mimeType,sort_order:Number.isInteger(body.sort_order)?body.sort_order:0,is_active:true}).select("id,title,provider,external_url,file_name,sort_order,is_active").single();
  if(error)throw new Error("Data file gagal disimpan. Pastikan migrasi File Delivery sudah diterapkan.");
  return reply({success:true,file:data},201);
 }catch(error){if(uploadedPath)await supabaseAdmin.storage.from("df-store-products").remove([uploadedPath]);console.error("Store product file create failed:",error);return reply({error:error.message||"File gagal ditambahkan."},503);}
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

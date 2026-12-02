import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
export async function POST(request){
 try{
  const body=await request.json();const orderCode=typeof body.orderCode==="string"?body.orderCode.trim():"";
  if(!/^DFS-[A-Z0-9-]{12,80}$/.test(orderCode))return NextResponse.json({error:"Kode pesanan tidak valid."},{status:400,headers});
  const {data:order,error:orderError}=await supabaseAdmin.from("df_store_orders").select("id,payment_status").eq("order_code",orderCode).maybeSingle();
  if(orderError||!order)return NextResponse.json({error:"Pesanan tidak ditemukan."},{status:404,headers});
  if(order.payment_status!=="paid")return NextResponse.json({error:"File tersedia setelah pembayaran terverifikasi."},{status:403,headers});
  const {data:items,error:itemError}=await supabaseAdmin.from("df_store_order_items").select("product_id,product_title,file_path").eq("order_id",order.id);
  if(itemError||!items?.length)return NextResponse.json({error:"Produk pesanan tidak ditemukan."},{status:404,headers});
  const downloads=[];
  for(const item of items){
   let productFiles=[];let filesError=null;
   if(item.product_id){
    const result=await supabaseAdmin.from("df_store_product_files").select("id,title,provider,storage_path,external_url,file_name,mime_type,sort_order").eq("product_id",item.product_id).eq("is_active",true).order("sort_order",{ascending:true}).order("created_at",{ascending:true});
    productFiles=result.data||[];filesError=result.error;
   }
   // Legacy fallback keeps existing paid orders downloadable until the additive
   // product-files migration is applied or for older products without file rows.
   if(filesError||!productFiles.length)productFiles=[{title:item.product_title,provider:"supabase",storage_path:item.file_path,file_name:null}];
   for(const file of productFiles){
    if(file.provider==="google_drive"||file.provider==="external_url"){
     if(!/^https:\/\//i.test(file.external_url||""))continue;
     downloads.push({product_title:item.product_title,title:file.title,url:file.external_url,action:"open",provider:file.provider});
    }else{
     const {data,error}=await supabaseAdmin.storage.from("df-store-products").createSignedUrl(file.storage_path||item.file_path,300,{download:file.file_name||true});
     if(error||!data?.signedUrl){console.error("Store signed download URL failed:",error);return NextResponse.json({error:"Salah satu file belum dapat diakses. Hubungi admin toko."},{status:503,headers});}
     downloads.push({product_title:item.product_title,title:file.title,url:data.signedUrl,action:"download",provider:"supabase"});
    }
   }
  }
  if(!downloads.length)return NextResponse.json({error:"File produk belum tersedia. Hubungi admin."},{status:404,headers});
  return NextResponse.json({downloads},{headers});
 }catch(error){console.error("Store download request failed:",error);return NextResponse.json({error:"Permintaan unduhan gagal diproses."},{status:500,headers});}
}

import {NextResponse} from "next/server";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import {withStoreDriveImage} from "@/lib/storeDriveMedia";

export const dynamic="force-dynamic";
export const runtime="nodejs";

const PAGE_SIZE=8;
const LABELS=new Set(["featured","bundle","promo","limited"]);
const FIELDS="id,slug,title,tagline,description,content_summary,category_tags,product_type,price,compare_at_price,cover_image_url,cover_google_drive_file_id,featured,catalog_label";

const reply=(body,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"no-store, max-age=0"}});
export async function GET(request){
 try{
  const params=new URL(request.url).searchParams;
  const limit=Math.min(PAGE_SIZE,Math.max(1,Number.parseInt(params.get("limit")||String(PAGE_SIZE),10)||PAGE_SIZE));
  const offset=Math.min(100000,Math.max(0,Number.parseInt(params.get("offset")||"0",10)||0));
  const rawLabel=(params.get("label")||"").trim().toLowerCase();
  const label=LABELS.has(rawLabel)?rawLabel:"";
  const search=(params.get("q")||"").trim().slice(0,100);
  const productType=(params.get("type")||"").trim().toLowerCase();
  const category=(params.get("category")||"").trim().slice(0,80);
  let query=supabaseAdmin.from("df_store_products").select(FIELDS,{count:"exact"})
   .eq("status","active")
   .order("featured",{ascending:false})
   .order("sort_order",{ascending:true})
   .order("created_at",{ascending:false})
   .order("id",{ascending:true});
  if(label)query=query.eq("catalog_label",label);
  if(productType)query=query.eq("product_type",productType);\n  if(category)query=query.contains("category_tags",[category]);
  if(search){
   const escaped=search.replace(/[\\%_]/g,"\\$&");
   query=query.or(["title","tagline","content_summary","description"].map(field=>field+".ilike.%"+escaped+"%").join(","));
  }
  const {data,error,count}=await query.range(offset,offset+limit-1);
  if(error){
   console.error("Public store catalog query failed:",error);
   return reply({error:"Katalog produk belum dapat dimuat."},503);
  }
  const products=(data||[]).map(withStoreDriveImage);
  return reply({products,total:Number(count||0),offset,limit,hasMore:offset+products.length<Number(count||0)});
 }catch(error){
  console.error("Public store catalog request failed:",error);
  return reply({error:"Katalog produk belum dapat dimuat."},500);
 }
}

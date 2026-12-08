import {notFound} from "next/navigation";
import Link from "next/link";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import {storeDriveImageUrl} from "@/lib/storeDriveMedia";
import styles from "../../store.module.css";
import ProductDetailClient from "./ProductDetailClient";
import SvgIcon from "@/app/components/ui/SvgIcon";
import {getStoreDemoTestimonials} from "@/lib/storeDemoTestimonials";
export const dynamic="force-dynamic";
export async function generateMetadata({params}){
 const {slug}=await params;const {data}=await supabaseAdmin.from("df_store_products").select("title,tagline,content_summary,description,cover_image_url,cover_google_drive_file_id").eq("slug",slug).eq("status","active").maybeSingle();
 const description=data?.tagline||data?.content_summary||data?.description||"Lihat detail produk digital di DV FAMILY STORE.";
 const imagePath=(data?.cover_google_drive_file_id ? storeDriveImageUrl(data) : null)||data?.cover_image_url||"/store/logo-dv-store.png";
 const image=new URL(imagePath,"https://store.dajjalfamily.com").toString();
 const productUrl=`https://store.dajjalfamily.com/product/${encodeURIComponent(slug)}`;
 return data?{
  title:data.title+" | DV FAMILY STORE",
  description,
  alternates:{canonical:productUrl},
  openGraph:{title:data.title,description,url:productUrl,siteName:"DV FAMILY STORE",type:"website",images:[{url:image,alt:"Cover "+data.title}]},
  twitter:{card:"summary_large_image",title:data.title,description,images:[{url:image,alt:"Cover "+data.title}]},
 }:{title:"Produk tidak ditemukan | DV FAMILY STORE"};
}
export default async function ProductPage({params}){
 const {slug}=await params;const {data,error}=await supabaseAdmin.from("df_store_products").select("*").eq("slug",slug).eq("status","active").maybeSingle();
 if(error||!data)notFound();
 const [{data:ebookDetails},testimonials]=await Promise.all([
  data.product_type==="ebook"?supabaseAdmin.from("df_store_ebook_details").select("author,publisher").eq("product_id",data.id).maybeSingle():Promise.resolve({data:null}),
  getStoreDemoTestimonials(),
 ]);
 const structuredData = data.product_type === "ebook" ? {
  "@context":"https://schema.org","@type":"Book",name:data.title,description:data.tagline||data.content_summary||data.description,
  author:ebookDetails?.author?{"@type":"Person",name:ebookDetails.author}:undefined,
  inLanguage:data.language||undefined,numberOfPages:data.page_count||data.pages||undefined,
  image:new URL((data.cover_google_drive_file_id?storeDriveImageUrl(data):null)||data.cover_image_url||"/store/logo-dv-store.png","https://store.dajjalfamily.com").toString(),
  offers:{"@type":"Offer",price:Number(data.price),priceCurrency:"IDR",availability:"https://schema.org/InStock"}
 } : {
  "@context":"https://schema.org","@type":"Product",name:data.title,description:data.tagline||data.content_summary||data.description,
  image:data.cover_google_drive_file_id?storeDriveImageUrl(data):"https://store.dajjalfamily.com/store/logo-dv-store.png",
  offers:{"@type":"Offer",price:Number(data.price),priceCurrency:"IDR",availability:"https://schema.org/InStock"}
 };
 return <main className={styles.store}><div className={styles.topline}><Link className={styles.brand} href="/"><img className={styles.brandLogo} src="/store/logo-dv-store.png" alt="DV FAMILY STORE"/><span>FAMILY <b>STORE</b></span></Link><div className="df-store-header-actions"><Link href="/cart" aria-label="Keranjang saya"><SvgIcon name="shopping-cart" size="20px"/><span>Keranjang saya</span></Link></div></div><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(structuredData).replace(/</g,"\\u003c")}}/><ProductDetailClient product={{...data,ebookDetails,cover_image_url:(data.cover_google_drive_file_id?storeDriveImageUrl(data):null)||data.cover_image_url}} testimonials={testimonials}/></main>;
}

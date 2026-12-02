import {notFound} from "next/navigation";
import Link from "next/link";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import styles from "../../store.module.css";
import ProductDetailClient from "./ProductDetailClient";
import SvgIcon from "@/app/components/ui/SvgIcon";
export const dynamic="force-dynamic";
export async function generateMetadata({params}){
 const {slug}=await params;const {data}=await supabaseAdmin.from("df_store_products").select("title,content_summary,description,cover_image_url").eq("slug",slug).eq("status","active").maybeSingle();
 return data?{title:data.title+" | DV FAMILY STORE",description:data.content_summary||data.description,openGraph:{title:data.title,description:data.content_summary||data.description,images:data.cover_image_url?[data.cover_image_url]:[]}}:{title:"Produk tidak ditemukan | DV FAMILY STORE"};
}
export default async function ProductPage({params}){
 const {slug}=await params;const {data,error}=await supabaseAdmin.from("df_store_products").select("id,slug,title,tagline,description,content_summary,product_type,price,compare_at_price,cover_image_url,featured").eq("slug",slug).eq("status","active").maybeSingle();
 if(error||!data)notFound();
 return <main className={styles.store}><div className={styles.topline}><Link className={styles.brand} href="/"><span className={styles.brandMark}>DV</span><span>FAMILY <b>STORE</b></span></Link><div className="df-store-header-actions"><Link href="/cart" aria-label="Keranjang"><SvgIcon name="shopping-basket" size="20px"/></Link><a href="https://wa.me/6285141320943" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"><SvgIcon name="message-circle" size="20px"/></a><a href="https://t.me/dajjalf4mily" target="_blank" rel="noopener noreferrer" aria-label="Telegram"><SvgIcon name="send" size="20px"/></a></div></div><ProductDetailClient product={data}/></main>;
}

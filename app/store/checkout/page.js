import {redirect} from "next/navigation";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import CheckoutClient from "../CheckoutClient";
import styles from "../store.module.css";
import Link from "next/link";
import SvgIcon from "@/app/components/ui/SvgIcon";
export const dynamic="force-dynamic";
export const metadata={title:"Checkout Keranjang | DV FAMILY STORE",robots:{index:false,follow:false}};
export default async function CheckoutPage({searchParams}){
 const params=await searchParams;
 if(params?.mode!=="cart")redirect("/cart");
 const ids=String(params?.ids||"").split(",").map(x=>x.trim()).filter(Boolean).slice(0,30);
 const {data}=ids.length?await supabaseAdmin.from("df_store_products").select("id,slug,title,price,cover_image_url").eq("status","active").in("id",ids):{data:[]};
 const ordered=ids.map(id=>(data||[]).find(p=>p.id===id)).filter(Boolean);
 return <main className={styles.store}><div className={styles.topline}><Link className={styles.brand} href="/"><img className={styles.brandLogo} src="/store/logo-dv-store.png" alt="DV FAMILY STORE"/><span>FAMILY <b>STORE</b></span></Link><div className="df-store-header-actions"><Link href="/cart" aria-label="Keranjang saya"><SvgIcon name="shopping-cart" size="20px"/><span>Keranjang saya</span></Link></div></div><CheckoutClient products={ordered} mode="cart"/></main>;
}

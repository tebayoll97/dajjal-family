"use client";
import { useEffect,useState } from "react";
import Link from "next/link";
import {getCart,removeCartProduct} from "../store-orders-db";
import styles from "../store.module.css";
import { notifyStore } from "@/app/components/ui/StoreToast";
import SvgIcon from "@/app/components/ui/SvgIcon";
import StoreSupportPanel from "../StoreSupportPanel";
const money=v=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(v||0));
export default function CartClient(){
 const [items,setItems]=useState([]);const [loading,setLoading]=useState(true);
 async function load(){try{setItems(await getCart())}finally{setLoading(false)}}
 useEffect(()=>{load();const refresh=()=>load();window.addEventListener("df-store-cart-changed",refresh);let channel;try{channel=new BroadcastChannel("df-store-cart");channel.onmessage=refresh;}catch{}return()=>{window.removeEventListener("df-store-cart-changed",refresh);channel?.close();}},[]);
 async function remove(id){try{await removeCartProduct(id);await load();notifyStore("Produk dihapus dari keranjang.");}catch(error){notifyStore(error.message||"Produk gagal dihapus.","error");}}
 const ids=items.map(x=>x.id);
 return <main className={styles.store}><div className={styles.topline}><Link className={styles.brand} href="/"><img className={styles.brandLogo} src="/store/logo-dv-store.png" alt="DV FAMILY STORE"/><span>FAMILY <b>STORE</b></span></Link><div className="df-store-header-actions"><Link href="/cart" aria-label="Keranjang saya"><SvgIcon name="shopping-cart" size="20px"/><span>Keranjang saya</span></Link></div></div>
 <section className={styles.catalog} style={{maxWidth:850,margin:"auto",minHeight:"70vh",paddingTop:30}}>
 <span className={styles.eyebrow}><SvgIcon name="shopping-cart" size="15px"/> SHOPPING CART</span>
 {loading?<p className={styles.cartStatus}>Memuat keranjang...</p>:items.length?<>
  <fieldset className={styles.checkoutFieldset+" "+styles.cartFieldset}>
   <legend>Keranjang</legend>
   <div className={styles.cartProductList}>{items.map(p=><article className={styles.cartProductCard} key={p.id}>
    <div className={styles.cartProductRow}>
     <div className={styles.cartProductCover}>{p.cover_image_url?<img src={p.cover_image_url} alt={"Cover "+p.title}/>:<SvgIcon name="book-open" size="25px"/>}</div>
     <div className={styles.cartProductInfo}><strong>{p.title}</strong><span>{money(p.price)}</span>{Number(p.compare_at_price)>Number(p.price)?<del>{money(p.compare_at_price)}</del>:null}</div>
    </div>
    <button className={styles.cartRemoveButton} type="button" onClick={()=>remove(p.id)} aria-label={"Hapus "+p.title}>Hapus</button>
   </article>)}</div>
   <div className={styles.cartTotal}><span>Total Bayar</span><strong>{money(items.reduce((s,p)=>s+Number(p.price||0),0))}</strong></div>
  </fieldset>
  <Link className={styles.payButton} href={"/checkout?mode=cart&ids="+encodeURIComponent(ids.join(","))}>Lanjut checkout</Link>
 </>:<div className={styles.empty}><h3>Keranjang masih kosong</h3><p>Pilih produk digital yang ingin dibeli.</p><Link className={styles.heroButton} href="/">Jelajahi produk</Link></div>}
  <StoreSupportPanel compact/>
 </section></main>;
}

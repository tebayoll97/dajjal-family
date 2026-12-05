"use client";
import { useEffect,useState } from "react";
import Link from "next/link";
import {getCart,removeCartProduct} from "../store-orders-db";
import styles from "../store.module.css";
import { notifyStore } from "@/app/components/ui/StoreToast";
import SvgIcon from "@/app/components/ui/SvgIcon";
const money=v=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(v||0));
export default function CartClient(){
 const [items,setItems]=useState([]);const [loading,setLoading]=useState(true);
 async function load(){try{setItems(await getCart())}finally{setLoading(false)}}
 useEffect(()=>{load();const refresh=()=>load();window.addEventListener("df-store-cart-changed",refresh);let channel;try{channel=new BroadcastChannel("df-store-cart");channel.onmessage=refresh;}catch{}return()=>{window.removeEventListener("df-store-cart-changed",refresh);channel?.close();}},[]);
 async function remove(id){try{await removeCartProduct(id);await load();notifyStore("Produk dihapus dari keranjang.");}catch(error){notifyStore(error.message||"Produk gagal dihapus.","error");}}
 const ids=items.map(x=>x.id);
 return <main className={styles.store}><div className={styles.topline}><Link className={styles.brand} href="/"><img className={styles.brandLogo} src="/store/logo-dv-store.png" alt="DV FAMILY STORE"/><span>FAMILY <b>STORE</b></span></Link><div className="df-store-header-actions"><Link href="/cart" aria-label="Keranjang saya"><SvgIcon name="shopping-cart" size="20px"/><span>Keranjang saya</span></Link></div></div>
 <section className={styles.catalog} style={{maxWidth:850,margin:"auto",minHeight:"70vh",paddingTop:40}}><span className={styles.eyebrow}><SvgIcon name="shopping-cart" size="16px"/> SHOPPING CART</span><h1 style={{fontSize:38,margin:"10px 0 24px"}}>Keranjang</h1>
 {loading?<p>Memuat keranjang...</p>:items.length?<><fieldset className={styles.checkoutFieldset}><legend>Daftar produk</legend><div style={{display:"grid",gap:12}}>{items.map(p=><article className={styles.bottomNote} key={p.id} style={{margin:0,padding:16,display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}><div><strong>{p.title}</strong><p style={{margin:"5px 0 0"}}>{money(p.price)}</p></div><button type="button" onClick={()=>remove(p.id)}>Hapus</button></article>)}</div></fieldset><fieldset className={styles.checkoutFieldset}><legend>Ringkasan keranjang</legend><div style={{display:"flex",justifyContent:"space-between",padding:"12px 0",fontWeight:800}}><span>Total</span><span>{money(items.reduce((s,p)=>s+Number(p.price||0),0))}</span></div></fieldset><Link className={styles.payButton} href={"/checkout?mode=cart&ids="+encodeURIComponent(ids.join(","))}>Lanjut checkout</Link></>:<div className={styles.empty}><h3>Keranjang masih kosong</h3><p>Pilih produk digital yang ingin dibeli.</p><Link className={styles.heroButton} href="/">Jelajahi produk</Link></div>}
 </section></main>;
}

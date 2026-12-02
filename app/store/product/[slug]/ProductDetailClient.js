"use client";
import Link from "next/link";
import {useState} from "react";
import {addCartProduct} from "../../store-orders-db";
import styles from "../../store.module.css";
import SvgIcon from "@/app/components/ui/SvgIcon";
import { notifyStore } from "@/app/components/ui/StoreToast";
const money=v=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(v||0));
export default function ProductDetailClient({product}){

 async function add(){try{await addCartProduct(product);notifyStore("Berhasil ditambahkan ke keranjang.");}catch(error){notifyStore(error.message||"Keranjang tidak dapat diperbarui.","error");}}
 return <section className={styles.catalog} style={{maxWidth:950,margin:"auto",paddingTop:38,minHeight:"70vh"}}>
 <Link href="/" className={styles.secure}><SvgIcon name="arrow-left" size="16px"/> Kembali ke katalog</Link>
 <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,280px),1fr))",gap:28,alignItems:"start",marginTop:22}}>
 <div className={styles.cover} style={{height:"auto",aspectRatio:"3/4",borderRadius:12}}>{product.cover_image_url?<img src={product.cover_image_url} alt={"Cover "+product.title}/>:<div className={styles.coverFallback}><span>DV DIGITAL EDITION</span><b>{product.title}</b></div>}</div>
 <div><span className={styles.eyebrow}>{String(product.product_type||"ebook").toUpperCase()}</span><h1 style={{fontSize:"clamp(30px,5vw,48px)",lineHeight:1.05,margin:"12px 0"}}>{product.title}</h1>{product.tagline?<p className={styles.tagline}>{product.tagline}</p>:null}<h2 style={{fontSize:26,margin:"18px 0"}}>{money(product.price)}</h2><p style={{color:"var(--s-muted)",lineHeight:1.8,whiteSpace:"pre-line"}}>{product.description||product.content_summary||"Produk digital pilihan DV FAMILY STORE."}</p>
 <div style={{display:"grid",gap:10,marginTop:24}}><Link className={styles.payButton} href={"/checkout?product="+encodeURIComponent(product.id)} style={{textAlign:"center",textDecoration:"none",padding:15}}>Pesan langsung</Link><button type="button" className={styles.heroButton} onClick={add}>Tambah ke keranjang</button></div>
 </div></div></section>;
}

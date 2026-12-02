"use client";
import { useEffect,useState } from "react";
import Link from "next/link";
import { addCartProduct,getCart } from "./store-orders-db";
import styles from "./store.module.css";
import SvgIcon from "@/app/components/ui/SvgIcon";
import { notifyStore } from "@/app/components/ui/StoreToast";
function rupiah(value) { return new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(value||0)); }
export default function Storefront({products=[]}) {
 const [cartCount,setCartCount]=useState(0);
 useEffect(()=>{getCart().then(items=>setCartCount(items.length)).catch(()=>{});},[]);
 async function add(product){try{await addCartProduct(product);const items=await getCart();setCartCount(items.length);notifyStore("Berhasil ditambahkan ke keranjang.");}catch(e){notifyStore(e.message||"Keranjang tidak dapat diperbarui.","error");}}
 return <main className={styles.store}>
  <div className={styles.topline}>
   <Link className={styles.brand} href="/"><span className={styles.brandMark}>DV</span><span>FAMILY <b>STORE</b></span></Link>
   <div className="df-store-header-actions"><Link href="/cart" aria-label={"Keranjang, "+cartCount+" produk"}><SvgIcon name="shopping-basket" size="20px"/></Link><a href="https://wa.me/6285141320943" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"><SvgIcon name="message-circle" size="20px"/></a><a href="https://t.me/dajjalf4mily" target="_blank" rel="noopener noreferrer" aria-label="Telegram"><SvgIcon name="send" size="20px"/></a></div>
  </div>
  <section className={styles.hero}>
   <div className={styles.heroCopy}><span className={styles.eyebrow}>DV FAMILY STORE · DIGITAL COLLECTION</span><h1>Knowledge that moves you <em>forward.</em></h1><p>Temukan panduan, e-book, dan sumber digital yang dirancang untuk memberi manfaat nyata. Pilih produk, bayar dengan aman, lalu akses secara digital.</p><a href="#catalog" className={styles.heroButton}>Jelajahi produk <span>↓</span></a></div>
   <div className={styles.heroVisual} aria-hidden="true"><div className={styles.orbit+" "+styles.orbitOne}/><div className={styles.orbit+" "+styles.orbitTwo}/><div className={styles.book}><span className={styles.bookKicker}>DV DIGITAL EDITION</span><span className={styles.bookTitle}>IDEAS<br/>INTO<br/><i>ACTION.</i></span><span className={styles.bookFoot}>DV FAMILY STORE</span></div><div className={styles.visualGlow}/></div>
  </section>
  <section className={styles.digitalCategories}><div className={styles.sectionHead}><div><span className={styles.eyebrow}>BROWSE BY CATEGORY</span><h2>Produk digital</h2></div></div><div className={styles.categoryGrid}><Link href="/ebook" className={styles.categoryTile}><span className={styles.categoryIcon}><SvgIcon name="book-open" size="25px"/></span><span><b>Ebook</b><small>Koleksi bacaan digital</small></span><SvgIcon name="chevron-right" size="18px"/></Link><Link href="/video" className={styles.categoryTile}><span className={styles.categoryIcon}><SvgIcon name="video" size="25px"/></span><span><b>Video Siap Pakai</b><small>Konten digital siap digunakan</small></span><SvgIcon name="chevron-right" size="18px"/></Link><Link href="/template" className={styles.categoryTile}><span className={styles.categoryIcon}><SvgIcon name="files" size="25px"/></span><span><b>Template Digital</b><small>File praktis dan siap pakai</small></span><SvgIcon name="chevron-right" size="18px"/></Link></div></section>
  <section className={styles.trustStrip}><div><span>01</span><b>Produk digital</b><small>Tanpa pengiriman fisik</small></div><div><span>02</span><b>Pembayaran aman</b><small>Diproses payment gateway</small></div><div><span>03</span><b>Akses praktis</b><small>Unduh setelah pembayaran terverifikasi</small></div></section>
  <section className={styles.catalog} id="catalog"><div className={styles.sectionHead}><div><span className={styles.eyebrow}>THE COLLECTION</span><h2>Produk pilihan</h2></div><span className={styles.count}>{products.length} PRODUK</span></div>
   
   {products.length?<div className={styles.grid}>{products.map(product=><article className={styles.card} key={product.id}>
    <Link href={"/product/"+encodeURIComponent(product.slug)} style={{color:"inherit",textDecoration:"none"}}><div className={styles.cover}>{product.cover_image_url?<img src={product.cover_image_url} alt={"Cover "+product.title} loading="lazy"/>:<div className={styles.coverFallback}><span>DV / DIGITAL</span><b>{product.title}</b></div>}{product.featured?<span className={styles.featured}>FEATURED</span>:null}</div>
    <div className={styles.cardBody}><span className={styles.productType}>{String(product.product_type||"ebook").toUpperCase()}</span><h3>{product.title}</h3>{product.tagline?<p className={styles.tagline}>{product.tagline}</p>:null}<p className={styles.description}>{product.content_summary||product.description}</p><div className={styles.priceRow}><div><strong>{rupiah(product.price)}</strong>{product.compare_at_price?<del>{rupiah(product.compare_at_price)}</del>:null}</div><span className={styles.secure}>Lihat detail ↗</span></div></div></Link>
    <div style={{padding:"0 18px 18px"}}><button type="button" className={styles.payButton} style={{width:"100%"}} onClick={()=>add(product)}>Tambah ke keranjang</button></div>
   </article>)}</div>:<div className={styles.empty}><SvgIcon name="book-open" size="30px"/><h3>Koleksi pertama sedang disiapkan</h3><p>Produk digital pilihan akan ditampilkan di sini setelah diterbitkan.</p></div>}
  </section>
  <section className={styles.bottomNote}><span className={styles.eyebrow}>SIMPLE · SECURE · DIGITAL</span><h2>One purchase.<br/><em>Instant access.</em></h2><p>Pembayaran diverifikasi oleh penyedia pembayaran. File produk tersedia di menu Pesanan Saya setelah pesanan dinyatakan lunas.</p></section>
  <footer className={styles.footer}><span>© {new Date().getFullYear()} DV FAMILY STORE</span><span><a href="https://wa.me/6285141320943" target="_blank" rel="noopener noreferrer">WhatsApp</a> · <a href="https://t.me/dajjalf4mily" target="_blank" rel="noopener noreferrer">Telegram</a></span></footer>
 </main>;
}

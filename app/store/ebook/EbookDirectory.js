"use client";
import { useEffect,useMemo,useState } from "react";
import Link from "next/link";
import SvgIcon from "@/app/components/ui/SvgIcon";
import { addCartProduct,getCart } from "../store-orders-db";
import { notifyStore } from "@/app/components/ui/StoreToast";
import styles from "../store.module.css";
import {useStoreProductAccess} from "../useStoreProductAccess";
const money=value=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(value||0));
function categoriesOf(product){const value=product.category_tags??product.categories??[];if(Array.isArray(value))return value.map(item=>typeof item==="string"?item:item?.name||item?.label).filter(Boolean);if(typeof value==="string")return value.split(",").map(item=>item.trim()).filter(Boolean);return [];}
const oshoCollections=[
 {id:"meditation",label:"Meditation Series",tag:"Meditation Series"},
 {id:"love",label:"Love Series",tag:"Love Series"},
 {id:"freedom",label:"Freedom Series",tag:"Freedom Series"},
 {id:"wisdom",label:"Wisdom Series",tag:"Wisdom Series"}
];
function isOsho(product){return /^osho$/i.test(String(product.author||"").trim());}
export default function EbookDirectory({products=[]}){
 const [tab,setTab]=useState("all");const [cartCount,setCartCount]=useState(0);
 const {productAccess,productAccessLoading,productAccessError,refreshProductAccess}=useStoreProductAccess(products);
 useEffect(()=>{let active=true;const refresh=()=>getCart().then(items=>{if(active)setCartCount(items.length)}).catch(()=>{});refresh();window.addEventListener("df-store-cart-changed",refresh);window.addEventListener("focus",refresh);let channel;try{channel=new BroadcastChannel("df-store-cart");channel.onmessage=refresh;}catch{}return()=>{active=false;window.removeEventListener("df-store-cart-changed",refresh);window.removeEventListener("focus",refresh);channel?.close()}},[]);
 const oshoProducts=useMemo(()=>products.filter(isOsho),[products]);
 const visible=useMemo(()=>{if(tab==="all")return products;if(tab==="osho")return oshoProducts;const selected=oshoCollections.find(item=>item.id===tab);return selected?oshoProducts.filter(product=>categoriesOf(product).some(tag=>tag.trim().toLowerCase()===selected.tag.toLowerCase())):oshoProducts;},[products,tab,oshoProducts]);
 async function add(product){if(productAccessLoading)return;if(productAccessError){await refreshProductAccess();notifyStore("Status kepemilikan sedang diperiksa ulang.");return;}if(productAccess[product.id]==="paid"){notifyStore("Kamu sudah memiliki produk ini. Produk tersedia di riwayat pesanan.", "info", {duration:3000,link:{href:"/orders",label:"Lihat Pesanan Saya"}});return;}if(productAccess[product.id]==="pending"){notifyStore("Pembayaran produk ini belum diselesaikan. Kamu dapat melanjutkannya dari riwayat pesanan.", "warning", {duration:3000,link:{href:"/orders",label:"Lanjutkan Pembayaran"}});return;}try{await addCartProduct(product);const items=await getCart();setCartCount(items.length);notifyStore("Berhasil ditambahkan ke keranjang.")}catch(e){notifyStore(e.message||"Keranjang tidak dapat diperbarui.","error")}}
 function changeTab(next){setTab(next);}
 return <main className={styles.store}>
  <header className={styles.topline}><Link className={styles.brand} href="/"><img className={styles.brandLogo} src="/store/logo-dv-store.png" alt="DV FAMILY STORE"/><span>FAMILY <b>STORE</b></span></Link><Link href="/cart" aria-label={"Keranjang saya, "+cartCount+" produk"} className={styles.storeCartLink}><SvgIcon name="shopping-cart" size="20px"/><span>Keranjang saya ({cartCount})</span></Link></header>
  <section className={styles.directoryHero}><span className={styles.eyebrow}>DIGITAL LIBRARY</span><h1>Koleksi <em>Ebook.</em></h1><p>Temukan bacaan digital pilihan untuk membuka perspektif dan memperkaya wawasan.</p></section>
  <section className={styles.catalog}><div className={styles.sectionHead}><div><span className={styles.eyebrow}>EXPLORE THE COLLECTION</span><h2>Jelajahi koleksi</h2></div><span className={styles.count}>{visible.length} EBOOK</span></div>
   <div className={styles.ebookTabs} role="tablist" aria-label="Filter koleksi ebook"><button type="button" role="tab" aria-selected={tab==="all"} className={tab==="all"?"is-active":""} onClick={()=>changeTab("all")}>Semua</button><button type="button" role="tab" aria-selected={tab==="osho"} className={tab==="osho"?"is-active":""} onClick={()=>changeTab("osho")}>Osho</button>{oshoCollections.map(item=><button key={item.id} type="button" role="tab" aria-selected={tab===item.id} className={tab===item.id?"is-active":""} onClick={()=>changeTab(item.id)}>{item.label}</button>)}</div>
   {visible.length?<div className={styles.grid}>{visible.map(product=><article className={styles.card+" "+styles.catalogCard} key={product.id}>
    <div className={styles.catalogCardMain}><div className={styles.catalogCardMedia}><Link href={"/product/"+encodeURIComponent(product.slug)} className={styles.catalogCoverLink} aria-label={"Lihat detail "+product.title}><div className={styles.cover}>{product.cover_image_url?<img src={product.cover_image_url} alt={"Cover "+product.title} loading="lazy"/>:<div className={styles.coverFallback}><span>DV / DIGITAL</span><b>{product.title}</b></div>}</div></Link><div className={styles.catalogPrice}><strong>{money(product.price)}</strong>{product.compare_at_price?<del>{money(product.compare_at_price)}</del>:null}</div></div>
     <div className={styles.catalogCardBody}><div className={styles.catalogCardBodyTop}><span className={styles.productType}>{String(product.product_type||"ebook").toUpperCase()}</span>{product.catalog_label && product.catalog_label !== "none" ? <span className={styles.catalogBadge+" "+styles["catalogBadge_"+product.catalog_label]}>{({featured:"FEATURED",promo:"PROMO",limited:"LIMITED",bundle:"BUNDLE"})[product.catalog_label]}</span> : product.featured ? <span className={styles.catalogBadge+" "+styles.catalogBadge_featured}>FEATURED</span> : null}</div><Link href={"/product/"+encodeURIComponent(product.slug)} className={styles.catalogTitleLink}><h3>{product.title}</h3></Link>{categoriesOf(product).length?<p className={styles.catalogCategory}>{categoriesOf(product).join(" · ")}</p>:null}{(product.tagline||product.content_summary)?<p className={styles.tagline}>{product.tagline||product.content_summary}</p>:<p className={styles.description}>{product.description||"Deskripsi produk belum tersedia."}</p>}</div>
    </div>
    <div className={styles.catalogCardActions}><Link href={"/product/"+encodeURIComponent(product.slug)} className={styles.catalogDetailsButton}><SvgIcon name="eye" size="18px"/>Details</Link><button type="button" className={styles.catalogAddButton+" "+(productAccess[product.id]==="paid"?"ownedProductButton":"")} disabled={productAccessLoading} title={productAccessError||undefined} onClick={()=>add(product)}>{productAccess[product.id]==="paid"?"Sudah Dimiliki":productAccess[product.id]==="pending"?"Menunggu Pembayaran":productAccessLoading?"Memeriksa...":productAccessError?"Cek Status":"Add to cart"}</button></div>
   </article>)}</div>:<div className={styles.empty}><SvgIcon name="book-open" size="30px"/><h3>{tab==="osho"?"Koleksi Osho belum tersedia":tab!=="all"?"Koleksi "+oshoCollections.find(item=>item.id===tab)?.label+" belum tersedia":"Koleksi ebook sedang disiapkan"}</h3><p>{tab==="osho"?"Ebook dengan author Osho akan muncul di sini.":tab!=="all"?"Tambahkan tag kategori "+oshoCollections.find(item=>item.id===tab)?.tag+" pada produk ebook Osho agar tampil di koleksi ini.":"Produk ebook pilihan akan segera hadir."}</p></div>}
  </section>
 </main>;
}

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
function categoryKey(value){return String(value).trim().toLocaleLowerCase("id-ID");}
export default function EbookDirectory({products=[]}){
 const [tab,setTab]=useState("all");const [search,setSearch]=useState("");const [cartCount,setCartCount]=useState(0);
 const {productAccess,productAccessLoading,productAccessError,refreshProductAccess}=useStoreProductAccess(products);
 useEffect(()=>{let active=true;const refresh=()=>getCart().then(items=>{if(active)setCartCount(items.length)}).catch(()=>{});refresh();window.addEventListener("df-store-cart-changed",refresh);window.addEventListener("focus",refresh);let channel;try{channel=new BroadcastChannel("df-store-cart");channel.onmessage=refresh;}catch{}return()=>{active=false;window.removeEventListener("df-store-cart-changed",refresh);window.removeEventListener("focus",refresh);channel?.close()}},[]);
 const categories=useMemo(()=>{const values=new Map();products.forEach(product=>{const uniqueCategories=new Set(categoriesOf(product).map(label=>String(label).trim()).filter(Boolean));uniqueCategories.forEach(clean=>{if(/\bseries\b/i.test(clean))return;const key=categoryKey(clean);const current=values.get(key)||{label:clean,count:0};current.count+=1;values.set(key,current);});});return [...values.entries()].filter(([,item])=>item.count>=3).map(([key,item])=>({key,label:item.label,count:item.count})).sort((a,b)=>a.label.localeCompare(b.label,"id"));},[products]);
 const normalizedSearch=search.trim().toLocaleLowerCase("id-ID");
 const visible=useMemo(()=>products.filter(product=>{
  const matchesCategory=tab==="all"||categoriesOf(product).some(label=>categoryKey(label)===tab);
  if(!matchesCategory)return false;
  if(!normalizedSearch)return true;
  const haystack=[product.title,product.tagline,product.content_summary,product.description,...categoriesOf(product)].filter(Boolean).join(" ").toLocaleLowerCase("id-ID");
  return haystack.includes(normalizedSearch);
 }),[products,tab,normalizedSearch]);
 useEffect(()=>{if(tab!=="all"&&!categories.some(item=>item.key===tab))setTab("all");},[categories,tab]);
 async function add(product){if(productAccessLoading)return;if(productAccessError){await refreshProductAccess();notifyStore("Status kepemilikan sedang diperiksa ulang.");return;}if(productAccess[product.id]==="paid"){notifyStore("Kamu sudah memiliki produk ini. Produk tersedia di riwayat pesanan.", "info", {duration:3000,link:{href:"/orders",label:"Lihat Pesanan Saya"}});return;}if(productAccess[product.id]==="pending"){notifyStore("Pembayaran produk ini belum diselesaikan. Kamu dapat melanjutkannya dari riwayat pesanan.", "warning", {duration:3000,link:{href:"/orders",label:"Lanjutkan Pembayaran"}});return;}try{await addCartProduct(product);const items=await getCart();setCartCount(items.length);notifyStore("Berhasil ditambahkan ke keranjang.")}catch(e){notifyStore(e.message||"Keranjang tidak dapat diperbarui.","error")}}
 function changeTab(next){setTab(next);}
 return <main className={styles.store}>
  <header className={styles.topline}><Link className={styles.brand} href="/"><img className={styles.brandLogo} src="/store/logo-dv-store.png" alt="DV FAMILY STORE"/><span>FAMILY <b>STORE</b></span></Link><Link href="/cart" aria-label={"Keranjang saya, "+cartCount+" produk"} className={styles.storeCartLink}><SvgIcon name="shopping-cart" size="20px"/><span>Keranjang saya ({cartCount})</span></Link></header>
  <section className={styles.directoryHero}><span className={styles.eyebrow}>DIGITAL LIBRARY</span><h1>Koleksi <em>Ebook.</em></h1><p>Temukan bacaan digital pilihan untuk membuka perspektif dan memperkaya wawasan.</p></section>
  <section className={styles.catalog}><div className={styles.sectionHead}><div><span className={styles.eyebrow}>EXPLORE THE COLLECTION</span><h2>Jelajahi koleksi</h2></div><span className={styles.count}>{visible.length} EBOOK</span></div>
   <div className={styles.catalogSearchWrap}><label className={styles.catalogSearch}><SvgIcon name="search" size="18px"/><input type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Cari judul atau topik ebook..." aria-label="Cari ebook"/>{search?<button type="button" onClick={()=>setSearch("")} aria-label="Hapus pencarian"><SvgIcon name="x" size="16px"/></button>:null}</label></div>
   <div className={styles.catalogTabs} role="tablist" aria-label="Filter kategori ebook">
    <button type="button" role="tab" aria-selected={tab==="all"} className={tab==="all"?styles.catalogTabActive:styles.catalogTab} onClick={()=>changeTab("all")}>Semua</button>
    {categories.map(item=><button key={item.key} type="button" role="tab" aria-selected={tab===item.key} className={tab===item.key?styles.catalogTabActive:styles.catalogTab} onClick={()=>changeTab(item.key)}>{item.label}</button>)}
   </div>
   {visible.length?<div className={styles.grid}>{visible.map(product=><article className={styles.card+" "+styles.catalogCard} key={product.id}>
    <div className={styles.catalogCardMain}><div className={styles.catalogCardMedia}><Link href={"/product/"+encodeURIComponent(product.slug)} className={styles.catalogCoverLink} aria-label={"Lihat detail "+product.title}><div className={styles.cover}>{product.cover_image_url?<img src={product.cover_image_url} alt={"Cover "+product.title} loading="lazy"/>:<div className={styles.coverFallback}><span>DV / DIGITAL</span><b>{product.title}</b></div>}</div></Link><div className={styles.catalogPrice}><strong>{money(product.price)}</strong>{product.compare_at_price?<del>{money(product.compare_at_price)}</del>:null}</div></div>
     <div className={styles.catalogCardBody}><div className={styles.catalogCardBodyTop}><span className={styles.productType}>{String(product.product_type||"ebook").toUpperCase()}</span>{product.catalog_label && product.catalog_label !== "none" ? <span className={styles.catalogBadge+" "+styles["catalogBadge_"+product.catalog_label]}>{({featured:"FEATURED",promo:"PROMO",limited:"LIMITED",bundle:"BUNDLE"})[product.catalog_label]}</span> : product.featured ? <span className={styles.catalogBadge+" "+styles.catalogBadge_featured}>FEATURED</span> : null}</div><Link href={"/product/"+encodeURIComponent(product.slug)} className={styles.catalogTitleLink}><h3>{product.title}</h3></Link>{categoriesOf(product).length?<p className={styles.catalogCategory}>{categoriesOf(product).join(" · ")}</p>:null}{(product.tagline||product.content_summary)?<p className={styles.tagline}>{product.tagline||product.content_summary}</p>:<p className={styles.description}>{product.description||"Deskripsi produk belum tersedia."}</p>}</div>
    </div>
    <div className={styles.catalogCardActions}><Link href={"/product/"+encodeURIComponent(product.slug)} className={styles.catalogDetailsButton}><SvgIcon name="eye" size="18px"/>Details</Link><button type="button" className={styles.catalogAddButton+" "+(productAccess[product.id]==="paid"?"ownedProductButton":"")} disabled={productAccessLoading} title={productAccessError||undefined} onClick={()=>add(product)}>{productAccess[product.id]==="paid"?"Sudah Dimiliki":productAccess[product.id]==="pending"?"Menunggu Pembayaran":productAccessLoading?"Memeriksa...":productAccessError?"Cek Status":"Add to cart"}</button></div>
   </article>)}</div>:<div className={styles.empty}><SvgIcon name="book-open" size="30px"/><h3>{normalizedSearch?"Ebook tidak ditemukan":tab!=="all"?"Kategori "+(categories.find(item=>item.key===tab)?.label||"ini")+" belum memiliki ebook":"Koleksi ebook sedang disiapkan"}</h3><p>{normalizedSearch?"Coba kata kunci atau kategori lain.":"Produk ebook pilihan akan segera hadir."}</p></div>}
  </section>
 </main>;
}

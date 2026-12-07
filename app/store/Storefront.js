"use client";
import { useEffect,useRef,useState } from "react";
import Link from "next/link";
import { addCartProduct,getCart } from "./store-orders-db";
import styles from "./store.module.css";
import SvgIcon from "@/app/components/ui/SvgIcon";
import { notifyStore } from "@/app/components/ui/StoreToast";
import {useStoreProductAccess} from "./useStoreProductAccess";
function rupiah(value){return new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(value||0))}
function categoriesOf(product){const value=product.category_tags??product.categories??[];if(Array.isArray(value))return value.map(item=>typeof item==="string"?item:item?.name||item?.label).filter(Boolean);if(typeof value==="string")return value.split(",").map(item=>item.trim()).filter(Boolean);return [];}
export default function Storefront({products:initialProducts=[],totalCount:initialTotal=0}){
 const [cartCount,setCartCount]=useState(0);
 const [products,setProducts]=useState(initialProducts);
 const [totalCount,setTotalCount]=useState(initialTotal);
 const [activeLabel,setActiveLabel]=useState("all");
 const [searchInput,setSearchInput]=useState("");
 const [searchQuery,setSearchQuery]=useState("");
 const [catalogLoading,setCatalogLoading]=useState(false);
 const [loadingMore,setLoadingMore]=useState(false);
 const [catalogError,setCatalogError]=useState("");
 const [moreError,setMoreError]=useState("");
 const [reloadCatalog,setReloadCatalog]=useState(0);
 const firstFilterRun=useRef(true);
 const requestSequence=useRef(0);
 const {productAccess,productAccessLoading,productAccessError,refreshProductAccess}=useStoreProductAccess(products);
 useEffect(()=>{let active=true;const refresh=()=>getCart().then(items=>{if(active)setCartCount(items.length)}).catch(()=>{});refresh();window.addEventListener("df-store-cart-changed",refresh);window.addEventListener("focus",refresh);let channel;try{channel=new BroadcastChannel("df-store-cart");channel.onmessage=refresh;}catch{}return()=>{active=false;window.removeEventListener("df-store-cart-changed",refresh);window.removeEventListener("focus",refresh);channel?.close();}},[]);
 useEffect(()=>{
  const timer=window.setTimeout(()=>setSearchQuery(searchInput.trim()),300);
  return()=>window.clearTimeout(timer);
 },[searchInput]);
 useEffect(()=>{
  if(firstFilterRun.current){firstFilterRun.current=false;return;}
  const controller=new AbortController();
  const requestId=++requestSequence.current;
  setProducts([]);
  setCatalogError("");
  setCatalogLoading(true);
  const params=new URLSearchParams({limit:"8",offset:"0"});
  if(activeLabel!=="all")params.set("label",activeLabel);
  if(searchQuery)params.set("q",searchQuery);
  fetch("/api/store/catalog?"+params.toString(),{cache:"no-store",signal:controller.signal})
   .then(async response=>{const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"Katalog produk gagal dimuat.");return data;})
   .then(data=>{if(requestId!==requestSequence.current)return;setProducts(data.products||[]);setTotalCount(Number(data.total||0));})
   .catch(error=>{if(error.name!=="AbortError"&&requestId===requestSequence.current)setCatalogError(error.message||"Katalog produk gagal dimuat.");})
   .finally(()=>{if(requestId===requestSequence.current)setCatalogLoading(false);});
  return()=>controller.abort();
 },[activeLabel,searchQuery,reloadCatalog]);
 async function loadMore(){
  if(loadingMore||catalogLoading||products.length>=totalCount)return;
  setLoadingMore(true);setMoreError("");
  const requestId=requestSequence.current;
  const params=new URLSearchParams({limit:"8",offset:String(products.length)});
  if(activeLabel!=="all")params.set("label",activeLabel);
  if(searchQuery)params.set("q",searchQuery);
  try{
   const response=await fetch("/api/store/catalog?"+params.toString(),{cache:"no-store"});
   const data=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(data.error||"Produk berikutnya gagal dimuat.");
   if(requestId!==requestSequence.current)return;
   setProducts(current=>{
    const seen=new Set(current.map(item=>item.id));
    return [...current,...(data.products||[]).filter(item=>!seen.has(item.id))];
   });
   setTotalCount(Number(data.total||0));
  }catch(error){setMoreError(error.message||"Produk berikutnya gagal dimuat.");}
  finally{setLoadingMore(false);}
 }
 const catalogTabs=[{id:"all",label:"Semua"},{id:"featured",label:"Unggulan"},{id:"bundle",label:"Paket Hemat"},{id:"promo",label:"Promo"},{id:"limited",label:"Terbatas"}];
 async function add(product){if(productAccessLoading)return;if(productAccessError){await refreshProductAccess();notifyStore("Status kepemilikan sedang diperiksa ulang.");return;}if(productAccess[product.id]==="paid"){notifyStore("Kamu sudah memiliki produk ini. Produk tersedia di riwayat pesanan.", "info", {duration:3000,link:{href:"/orders",label:"Lihat Pesanan Saya"}});return;}if(productAccess[product.id]==="pending"){notifyStore("Pembayaran produk ini belum diselesaikan. Kamu dapat melanjutkannya dari riwayat pesanan.", "warning", {duration:3000,link:{href:"/orders",label:"Lanjutkan Pembayaran"}});return;}try{await addCartProduct(product);const items=await getCart();setCartCount(items.length);notifyStore("Berhasil ditambahkan ke keranjang.")}catch(e){notifyStore(e.message||"Keranjang tidak dapat diperbarui.","error")}}
 return <main className={styles.store}>
  <div className={styles.topline}><Link className={styles.brand} href="/"><img className={styles.brandLogo} src="/store/logo-dv-store.png" alt="DV FAMILY STORE"/><span>FAMILY <b>STORE</b></span></Link><div className="df-store-header-actions"><Link href="/cart" aria-label={"Keranjang saya, "+cartCount+" produk"}><SvgIcon name="shopping-cart" size="20px"/><span>Keranjang saya ({cartCount})</span></Link></div></div>
  <section className={styles.hero}><div className={styles.heroCopy}><span className={styles.eyebrow}>DV FAMILY STORE · DIGITAL COLLECTION</span><h1>Knowledge that moves you <em>forward.</em></h1><p>Temukan panduan, e-book, dan sumber digital yang dirancang untuk memberi manfaat nyata. Pilih produk, bayar dengan aman, lalu akses secara digital.</p><a href="#catalog" className={styles.heroButton}>Jelajahi produk <span>↓</span></a></div><div className={styles.heroVisual} aria-hidden="true"><div className={styles.orbit+" "+styles.orbitOne}/><div className={styles.orbit+" "+styles.orbitTwo}/><div className={styles.book}><span className={styles.bookKicker}>DV DIGITAL EDITION</span><span className={styles.bookTitle}>IDEAS<br/>INTO<br/><i>ACTION.</i></span><span className={styles.bookFoot}>DV FAMILY STORE</span></div><div className={styles.visualGlow}/></div></section>
  <section className={styles.digitalCategories}><div className={styles.sectionHead}><div><span className={styles.eyebrow}>BROWSE BY CATEGORY</span><h2>Produk digital</h2></div></div><div className={styles.categoryGrid}><Link href="/ebook" className={styles.categoryTile}><span className={styles.categoryIcon}><SvgIcon name="book-open" size="25px"/></span><span><b>Ebook</b><small>Koleksi bacaan digital</small></span><SvgIcon name="chevron-right" size="18px"/></Link></div></section>
  <section className={styles.trustStrip}><div><span>01</span><b>Produk digital</b><small>Tanpa pengiriman fisik</small></div><div><span>02</span><b>Pembayaran aman</b><small>Diproses payment gateway</small></div><div><span>03</span><b>Akses praktis</b><small>Unduh setelah pembayaran terverifikasi</small></div></section>
  <section className={styles.catalog} id="catalog">
   <div className={styles.catalogSearchWrap}>
    <label className={styles.catalogSearch} htmlFor="store-product-search"><SvgIcon name="search" size="19px"/><input id="store-product-search" type="search" value={searchInput} onChange={event=>setSearchInput(event.target.value)} placeholder="Cari berdasarkan judul produk..." autoComplete="off"/>{searchInput?<button type="button" aria-label="Hapus pencarian" onClick={()=>setSearchInput("")}><SvgIcon name="close" size="17px"/></button>:null}</label>
   </div>
   <div className={styles.sectionHead}><div><span className={styles.eyebrow}>THE COLLECTION</span><h2>Jelajahi Produk</h2></div><span className={styles.count}>{products.length} DARI {totalCount} PRODUK</span></div>
   <div className={styles.catalogTabs} role="tablist" aria-label="Filter katalog produk">
    {catalogTabs.map(tab=><button key={tab.id} type="button" role="tab" aria-selected={activeLabel===tab.id} className={activeLabel===tab.id?styles.catalogTabActive:styles.catalogTab} onClick={()=>setActiveLabel(tab.id)}>{tab.label}</button>)}
   </div>
   {catalogLoading?<div className={styles.catalogLoadingGrid} role="status" aria-label="Memuat produk">{[0,1,2,3,4,5,6,7].map(item=><div className={styles.catalogSkeleton} key={item}><span/><i/><b/><em/></div>)}</div>:null}
   {catalogError?<div className={styles.catalogLoadError} role="alert"><p>{catalogError}</p><button type="button" onClick={()=>setReloadCatalog(value=>value+1)}><SvgIcon name="refresh-cw" size="15px"/> Coba Lagi</button></div>:null}
   {!catalogLoading&&products.length?<div className={styles.grid}>{products.map(product=><article className={styles.card+" "+styles.catalogCard} key={product.id}>
    <div className={styles.catalogCardMain}><div className={styles.catalogCardMedia}><Link href={"/product/"+encodeURIComponent(product.slug)} className={styles.catalogCoverLink} aria-label={"Lihat detail "+product.title}><div className={styles.cover}>{product.cover_image_url?<img src={product.cover_image_url} alt={"Cover "+product.title} loading="lazy"/>:<div className={styles.coverFallback}><span>DV / DIGITAL</span><b>{product.title}</b></div>}</div></Link><div className={styles.catalogPrice}><strong>{rupiah(product.price)}</strong>{product.compare_at_price?<del>{rupiah(product.compare_at_price)}</del>:null}</div></div>
     <div className={styles.catalogCardBody}><div className={styles.catalogCardBodyTop}><span className={styles.productType}>{String(product.product_type||"ebook").toUpperCase()}</span>{product.catalog_label && product.catalog_label !== "none" ? <span className={styles.catalogBadge+" "+styles["catalogBadge_"+product.catalog_label]}>{({featured:"FEATURED",promo:"PROMO",limited:"LIMITED",bundle:"BUNDLE"})[product.catalog_label]}</span> : product.featured ? <span className={styles.catalogBadge+" "+styles.catalogBadge_featured}>FEATURED</span> : null}</div><Link href={"/product/"+encodeURIComponent(product.slug)} className={styles.catalogTitleLink}><h3>{product.title}</h3></Link>{categoriesOf(product).length?<p className={styles.catalogCategory}>{categoriesOf(product).join(" · ")}</p>:null}{(product.tagline||product.content_summary)?<p className={styles.tagline}>{product.tagline||product.content_summary}</p>:<p className={styles.description}>Deskripsi produk belum tersedia.</p>}</div>
    </div>
    <div className={styles.catalogCardActions}><Link href={"/product/"+encodeURIComponent(product.slug)} className={styles.catalogDetailsButton}><SvgIcon name="eye" size="18px"/>Details</Link><button type="button" className={styles.catalogAddButton+" "+(productAccess[product.id]==="paid"?"ownedProductButton":"")} disabled={productAccessLoading} title={productAccessError||undefined} onClick={()=>add(product)}>{productAccess[product.id]==="paid"?"Sudah Dimiliki":productAccess[product.id]==="pending"?"Menunggu Pembayaran":productAccessLoading?"Memeriksa...":productAccessError?"Cek Status":"Add to cart"}</button></div>
   </article>)}</div>:null}
   {!catalogLoading&&!catalogError&&!products.length?<div className={styles.empty}><SvgIcon name="book-open" size="30px"/><h3>{searchQuery?"Produk tidak ditemukan":activeLabel==="all"?"Koleksi pertama sedang disiapkan":"Belum ada produk dalam kategori ini"}</h3><p>{searchQuery?"Coba kata kunci lain atau hapus pencarian.":"Produk digital pilihan akan ditampilkan di sini setelah diterbitkan."}</p></div>:null}
   {!catalogLoading&&products.length<totalCount?<div className={styles.catalogMoreWrap}>{moreError?<p className={styles.catalogMoreError} role="alert">{moreError}</p>:null}<button type="button" className={styles.catalogMoreButton} onClick={loadMore} disabled={loadingMore}>{loadingMore?<><span className={styles.catalogButtonSpinner}/>Memuat...</>:moreError?<>Coba Muat Lagi <SvgIcon name="refresh-cw" size="15px"/></>:<>Muat Produk Lainnya <SvgIcon name="chevron-down" size="16px"/></>}</button></div>:null}
  </section>
  <section className={styles.bottomNote}><span className={styles.eyebrow}>SIMPLE · SECURE · DIGITAL</span><h2>One purchase.<br/><em>Instant access.</em></h2><p>Pembayaran diverifikasi oleh penyedia pembayaran. File produk tersedia di menu Pesanan Saya setelah pesanan dinyatakan lunas.</p></section>
 </main>;
}
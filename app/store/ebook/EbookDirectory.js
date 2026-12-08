"use client";
import { useEffect,useRef,useState } from "react";
import Link from "next/link";
import SvgIcon from "@/app/components/ui/SvgIcon";
import { addCartProduct,getCart } from "../store-orders-db";
import { notifyStore } from "@/app/components/ui/StoreToast";
import styles from "../store.module.css";
import {useStoreProductAccess} from "../useStoreProductAccess";
import StoreSupportPanel from "../StoreSupportPanel";
import StoreTestimonials from "../StoreTestimonials";

const PAGE_SIZE=8;
const money=value=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(value||0));
function categoriesOf(product){const value=product.category_tags??product.categories??[];if(Array.isArray(value))return value.map(item=>typeof item==="string"?item:item?.name||item?.label).filter(Boolean);if(typeof value==="string")return value.split(",").map(item=>item.trim()).filter(Boolean);return [];}
export default function EbookDirectory({products:initialProducts=[],totalCount:initialTotal=0,categoryCounts=[],testimonials=[]}){
 const [tab,setTab]=useState("all");
 const [searchInput,setSearchInput]=useState("");
 const [searchQuery,setSearchQuery]=useState("");
 const [products,setProducts]=useState(initialProducts);
 const [totalCount,setTotalCount]=useState(initialTotal);
 const [catalogLoading,setCatalogLoading]=useState(false);
 const [loadingMore,setLoadingMore]=useState(false);
 const [catalogError,setCatalogError]=useState("");
 const [moreError,setMoreError]=useState("");
 const [reloadCatalog,setReloadCatalog]=useState(0);
 const [cartCount,setCartCount]=useState(0);
 const firstFilterRun=useRef(true);
 const requestSequence=useRef(0);
 const categories=categoryCounts;
 const activeCategory=categories.find(item=>item.key===tab)?.label||"";
 const {productAccess,productAccessLoading,productAccessError,refreshProductAccess}=useStoreProductAccess(products);

 useEffect(()=>{
  let active=true;
  const refresh=()=>getCart().then(items=>{if(active)setCartCount(items.length)}).catch(()=>{});
  refresh();
  window.addEventListener("df-store-cart-changed",refresh);
  window.addEventListener("focus",refresh);
  let channel;
  try{channel=new BroadcastChannel("df-store-cart");channel.onmessage=refresh;}catch{}
  return()=>{active=false;window.removeEventListener("df-store-cart-changed",refresh);window.removeEventListener("focus",refresh);channel?.close()};
 },[]);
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
  setMoreError("");
  setCatalogLoading(true);
  const params=new URLSearchParams({limit:String(PAGE_SIZE),offset:"0",type:"ebook"});
  if(activeCategory)params.set("category",activeCategory);
  if(searchQuery)params.set("q",searchQuery);
  fetch("/api/store/catalog?"+params.toString(),{cache:"no-store",signal:controller.signal})
   .then(async response=>{const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"Katalog ebook gagal dimuat.");return data;})
   .then(data=>{if(requestId!==requestSequence.current)return;setProducts(data.products||[]);setTotalCount(Number(data.total||0));})
   .catch(error=>{if(error.name!=="AbortError"&&requestId===requestSequence.current)setCatalogError(error.message||"Katalog ebook gagal dimuat.");})
   .finally(()=>{if(requestId===requestSequence.current)setCatalogLoading(false);});
  return()=>controller.abort();
 },[tab,activeCategory,searchQuery,reloadCatalog]);

 useEffect(()=>{if(tab!=="all"&&!categories.some(item=>item.key===tab))setTab("all");},[categories,tab]);

 async function loadMore(){
  if(loadingMore||catalogLoading||products.length>=totalCount)return;
  setLoadingMore(true);
  setMoreError("");
  const requestId=requestSequence.current;
  const params=new URLSearchParams({limit:String(PAGE_SIZE),offset:String(products.length),type:"ebook"});
  if(activeCategory)params.set("category",activeCategory);
  if(searchQuery)params.set("q",searchQuery);
  try{
   const response=await fetch("/api/store/catalog?"+params.toString(),{cache:"no-store"});
   const data=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(data.error||"Ebook berikutnya gagal dimuat.");
   if(requestId!==requestSequence.current)return;
   setProducts(current=>{
    const seen=new Set(current.map(item=>item.id));
    return [...current,...(data.products||[]).filter(item=>!seen.has(item.id))];
   });
   setTotalCount(Number(data.total||0));
  }catch(error){setMoreError(error.message||"Ebook berikutnya gagal dimuat.");}
  finally{setLoadingMore(false);}
 }

 async function add(product){
  if(productAccessLoading)return;
  if(productAccessError){await refreshProductAccess();notifyStore("Status kepemilikan sedang diperiksa ulang.");return;}
  if(productAccess[product.id]==="paid"){notifyStore("Kamu sudah memiliki produk ini. Produk tersedia di riwayat pesanan.","info",{duration:3000,link:{href:"/orders",label:"Lihat Pesanan Saya"}});return;}
  if(productAccess[product.id]==="pending"){notifyStore("Pembayaran produk ini belum diselesaikan. Kamu dapat melanjutkannya dari riwayat pesanan.","warning",{duration:3000,link:{href:"/orders",label:"Lanjutkan Pembayaran"}});return;}
  try{await addCartProduct(product);const items=await getCart();setCartCount(items.length);notifyStore("Berhasil ditambahkan ke keranjang");}
  catch(error){notifyStore(error.message||"Keranjang tidak dapat diperbarui.","error");}
 }

 return <main className={styles.store}>
  <header className={styles.topline}><Link className={styles.brand} href="/"><img className={styles.brandLogo} src="/store/logo-dv-store.png" alt="DV FAMILY STORE"/><span>FAMILY <b>STORE</b></span></Link><Link href="/cart" aria-label={"Keranjang saya, "+cartCount+" produk"} className={styles.storeCartLink}><SvgIcon name="shopping-cart" size="20px"/><span>Keranjang saya ({cartCount})</span></Link></header>
  <section className={styles.directoryHero}><span className={styles.eyebrow}>DIGITAL LIBRARY</span><h1>Koleksi <em>Ebook.</em></h1><p>Temukan bacaan digital pilihan untuk membuka perspektif dan memperkaya wawasan.</p></section>
  <section className={styles.catalog+" "+styles.catalogAtmosphere}>
   <div className={styles.catalogSearchWrap}><label className={styles.catalogSearch}><SvgIcon name="search" size="18px"/><input type="search" value={searchInput} onChange={event=>setSearchInput(event.target.value)} placeholder="Cari judul atau topik ebook..." aria-label="Cari ebook"/>{searchInput?<button type="button" onClick={()=>setSearchInput("")} aria-label="Hapus pencarian"><SvgIcon name="x" size="16px"/></button>:null}</label></div>
   <div className={styles.sectionHead}><div><span className={styles.eyebrow}>EXPLORE THE COLLECTION</span><h2>Jelajahi koleksi</h2></div><span className={styles.count}>{products.length} DARI {totalCount} EBOOK</span></div>
   <div className={styles.catalogTabs} role="tablist" aria-label="Filter kategori ebook">
    <button type="button" role="tab" aria-selected={tab==="all"} className={tab==="all"?styles.catalogTabActive:styles.catalogTab} onClick={()=>setTab("all")}>Semua</button>
    {categories.map(item=><button key={item.key} type="button" role="tab" aria-selected={tab===item.key} className={tab===item.key?styles.catalogTabActive:styles.catalogTab} onClick={()=>setTab(item.key)}>{item.label}</button>)}
   </div>
   {catalogLoading?<div className={styles.catalogLoadingGrid} role="status" aria-label="Memuat ebook">{Array.from({length:PAGE_SIZE},(_,index)=><div className={styles.catalogSkeleton} key={index}><span/><i/><b/><em/></div>)}</div>:null}
   {catalogError?<div className={styles.catalogLoadError} role="alert"><p>{catalogError}</p><button type="button" onClick={()=>setReloadCatalog(value=>value+1)}><SvgIcon name="refresh-cw" size="15px"/> Coba Lagi</button></div>:null}
   {!catalogLoading&&!catalogError&&products.length?<div className={styles.grid}>{products.map(product=><article className={styles.card+" "+styles.catalogCard} key={product.id}>
    <div className={styles.catalogCardMain}><div className={styles.catalogCardMedia}><Link href={"/product/"+encodeURIComponent(product.slug)} className={styles.catalogCoverLink} aria-label={"Lihat detail "+product.title}><div className={styles.cover}>{product.cover_image_url?<img src={product.cover_image_url} alt={"Cover "+product.title} loading="lazy"/>:<div className={styles.coverFallback}><span>DV / DIGITAL</span><b>{product.title}</b></div>}</div></Link><div className={styles.catalogPrice}><strong>{money(product.price)}</strong>{product.compare_at_price?<del>{money(product.compare_at_price)}</del>:null}</div></div>
     <div className={styles.catalogCardBody}><div className={styles.catalogCardBodyTop}><span className={styles.productType}>{String(product.product_type||"ebook").toUpperCase()}</span>{product.catalog_label&&product.catalog_label!=="none"?<span className={styles.catalogBadge+" "+styles["catalogBadge_"+product.catalog_label]}>{({featured:"FEATURED",promo:"PROMO",limited:"LIMITED",bundle:"BUNDLE"})[product.catalog_label]}</span>:product.featured?<span className={styles.catalogBadge+" "+styles.catalogBadge_featured}>FEATURED</span>:null}</div><Link href={"/product/"+encodeURIComponent(product.slug)} className={styles.catalogTitleLink}><h3>{product.title}</h3></Link>{categoriesOf(product).length?<p className={styles.catalogCategory}>{categoriesOf(product).join(" · ")}</p>:null}{(product.tagline||product.content_summary)?<p className={styles.tagline}>{product.tagline||product.content_summary}</p>:<p className={styles.description}>{product.description||"Deskripsi produk belum tersedia."}</p>}</div>
    </div>
    <div className={styles.catalogCardActions}><Link href={"/product/"+encodeURIComponent(product.slug)} className={styles.catalogDetailsButton}><SvgIcon name="eye" size="18px"/>Details</Link><button type="button" className={styles.catalogAddButton+" "+(productAccess[product.id]==="paid"?"ownedProductButton":"")} disabled={productAccessLoading} title={productAccessError||undefined} onClick={()=>add(product)}>{productAccess[product.id]==="paid"?"Sudah Dimiliki":productAccess[product.id]==="pending"?"Menunggu Pembayaran":productAccessLoading?"Memeriksa...":productAccessError?"Cek Status":"Add to cart"}</button></div>
   </article>)}</div>:null}
   {!catalogLoading&&!catalogError&&!products.length?<div className={styles.empty}><SvgIcon name="book-open" size="30px"/><h3>{searchQuery?"Ebook tidak ditemukan":tab!=="all"?"Tidak ada ebook dalam kategori ini":"Koleksi ebook sedang disiapkan"}</h3><p>{searchQuery?"Coba kata kunci atau kategori lain.":"Produk ebook pilihan akan segera hadir."}</p></div>:null}
   {!catalogLoading&&!catalogError&&products.length<totalCount?<div className={styles.catalogMoreWrap}>{moreError?<p className={styles.catalogMoreError} role="alert">{moreError}</p>:null}<button type="button" className={styles.catalogMoreButton} onClick={loadMore} disabled={loadingMore}>{loadingMore?<><span className={styles.catalogButtonSpinner}/>Memuat...</>:moreError?<>Coba Muat Lagi <SvgIcon name="refresh-cw" size="15px"/></>:<>Muat Ebook Lainnya <SvgIcon name="chevron-down" size="16px"/></>}</button></div>:null}
  </section>
  <StoreTestimonials testimonials={testimonials}/>
  <StoreSupportPanel/>
 </main>;
}

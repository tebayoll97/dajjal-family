"use client";
import {useEffect,useState} from "react";
import {Dialog} from "@/app/components/ui/Dialog";
import Link from "next/link";
import {addCartProduct} from "../../store-orders-db";
import styles from "../../store.module.css";
import SvgIcon from "@/app/components/ui/SvgIcon";
import {notifyStore} from "@/app/components/ui/StoreToast";
import CheckoutClient from "../../CheckoutClient";
import {useStoreProductAccess} from "../../useStoreProductAccess";
import StoreSupportPanel from "../../StoreSupportPanel";
import StoreTestimonials from "../../StoreTestimonials";
const labelMap={featured:"FEATURED",promo:"PROMO",limited:"LIMITED",bundle:"BUNDLE"};
const money=v=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(v||0));
function productTags(product){const value=product.category_tags??product.tags??product.categories??[];if(Array.isArray(value))return value.map(x=>typeof x==="string"?x:x?.name||x?.label).filter(Boolean);if(typeof value==="string")return value.split(",").map(x=>x.trim()).filter(Boolean);return [];}
function DescriptionContent({value}){
 const source=String(value||"").replace(/\r\n?/g,"\n").replace(/\u00a0/g," ");
 const normalized=source.replace(/\s+-\s+(?=[A-ZÀ-Ý][^\n:]{1,90}:)/g,"\n• ");
 const lines=normalized.split("\n");
 const blocks=[];let bullets=[];
 const flush=()=>{if(bullets.length){blocks.push({type:"list",items:bullets});bullets=[];}};
 for(const raw of lines){
  const line=raw.trim();
  if(!line){flush();continue;}
  const match=line.match(/^(?:[-•*]|\d+[.)])\s+(.+)$/);
  if(match){bullets.push(match[1].trim());continue;}
  flush();
  blocks.push({type:line.endsWith(":")?"heading":"paragraph",text:line});
 }
 flush();
 return <div className={styles.productDescriptionText}>{blocks.map((block,index)=>block.type==="list"?<ul key={index}>{block.items.map((item,i)=><li key={i}>{item}</li>)}</ul>:block.type==="heading"?<h3 key={index}>{block.text}</h3>:<p key={index}>{block.text}</p>)}</div>;
}
export default function ProductDetailClient({product,testimonials=[]}){
 const [showCheckout,setShowCheckout]=useState(false);
 const {productAccess,productAccessLoading,productAccessError,refreshProductAccess}=useStoreProductAccess([product]);
 const ownership=productAccess[product.id]||"";
 const [isMobile,setIsMobile]=useState(false);
 const [showBackTop,setShowBackTop]=useState(false);
 useEffect(()=>{const media=window.matchMedia("(max-width: 760px)");const update=()=>setIsMobile(media.matches);update();media.addEventListener?.("change",update);return()=>media.removeEventListener?.("change",update);},[]);
 useEffect(()=>{const update=()=>setShowBackTop(window.scrollY>320);update();window.addEventListener("scroll",update,{passive:true});return()=>window.removeEventListener("scroll",update);},[]);
 useEffect(()=>{if(!showCheckout||!isMobile)return;const previous=document.body.style.overflow;document.body.style.overflow="hidden";const onKeyDown=e=>{if(e.key==="Escape")setShowCheckout(false);};window.addEventListener("keydown",onKeyDown);return()=>{document.body.style.overflow=previous;window.removeEventListener("keydown",onKeyDown);};},[showCheckout,isMobile]);
 async function add(){if(productAccessLoading)return;if(productAccessError){await refreshProductAccess();notifyStore("Status kepemilikan sedang diperiksa ulang.");return;}if(ownership==="paid"){notifyStore("Kamu sudah memiliki produk ini. Produk tersedia di riwayat pesanan.", "info", {duration:3000,link:{href:"/orders",label:"Lihat Pesanan Saya"}});return;}if(ownership==="pending"){notifyStore("Pembayaran produk ini belum diselesaikan. Kamu dapat melanjutkannya dari riwayat pesanan.", "warning", {duration:3000,link:{href:"/orders",label:"Lanjutkan Pembayaran"}});return;}try{await addCartProduct(product);notifyStore("Berhasil ditambahkan ke keranjang.");}catch(error){notifyStore(error.message||"Keranjang tidak dapat diperbarui.","error");}}
 const tags=productTags(product);
 const pages=product.page_count??product.pages??product.total_pages??null;
 const formatLabel=String(product.format_label||"").trim();
 const languageLabels={id:"Bahasa Indonesia",en:"English",id_en:"Bilingual (Indonesia & English)",other:"Bahasa lainnya"};
 const language=String(product.language||"").trim();
 return <section className={styles.catalog+" "+styles.productDetail}>
  <Link href="/ebook" className={styles.secure}><SvgIcon name="arrow-left" size="16px"/> Kembali ke katalog</Link>
  <div className={styles.productDetailCoverWrap}>
   <div className={styles.productDetailCover}>
    {product.cover_image_url?<img src={product.cover_image_url} alt={"Cover "+product.title}/>:<div className={styles.coverFallback}><span>DV DIGITAL EDITION</span><b>{product.title}</b></div>}
    {labelMap[product.catalog_label] ? <span className={styles.productDetailRibbon+" "+styles["catalogBadge_"+product.catalog_label]}>{labelMap[product.catalog_label]}</span> : null}
   </div>
  </div>
  <div className={styles.productDetailInfo}>
   <h1>{product.title}</h1>
   {product.tagline ? <p className={styles.productDetailTagline}>{product.tagline}</p> : null}
   <dl className={styles.productSpecs}>
    <div><dt><SvgIcon name="book-open" size="15px"/> Jenis produk</dt><dd>{String(product.product_type||"ebook").toLowerCase()==="ebook"?"E-book":product.product_type}</dd></div>
    {String(product.product_type||"").toLowerCase()==="ebook" ? <>
      <div className={styles.specGrid}>
       <section><dt><SvgIcon name="info" size="15px"/> Harga</dt><dd><strong>{money(product.price)}</strong>{Number(product.compare_at_price)>Number(product.price)?<del>{money(product.compare_at_price)}</del>:null}</dd></section>
       {product.ebookDetails?.author ? <section><dt><SvgIcon name="user" size="15px"/> Penulis / Penerbit</dt><dd>{product.ebookDetails.author}</dd></section> : null}
       {pages!==null&&pages!==undefined&&Number.isFinite(Number(pages))&&Number(pages)>0 ? <section><dt><SvgIcon name="file" size="15px"/> Jumlah halaman</dt><dd>{Number(pages).toLocaleString("id-ID")} halaman</dd></section> : null}
       {language ? <section><dt><SvgIcon name="globe" size="15px"/> Bahasa</dt><dd>{languageLabels[language]||language}</dd></section> : null}
       {formatLabel ? <section><dt><SvgIcon name="files" size="15px"/> Format file</dt><dd>{formatLabel}</dd></section> : null}
      </div>
      {tags.length ? <div className={styles.specLong}><dt><SvgIcon name="layers" size="15px"/> Kategori</dt><dd className={styles.productTagList}>{tags.map((tag,i)=><span key={tag+"-"+i}>{tag}</span>)}</dd></div> : null}
    </> : <div><dt><SvgIcon name="info" size="15px"/> Harga</dt><dd><strong>{money(product.price)}</strong>{Number(product.compare_at_price)>Number(product.price)?<del>{money(product.compare_at_price)}</del>:null}</dd></div>}
    {product.content_summary ? <div className={styles.specLong}><dt><SvgIcon name="info" size="15px"/> Informasi produk</dt><dd><DescriptionContent value={product.content_summary}/></dd></div> : null}
    {product.description ? <div className={styles.specLong}><dt><SvgIcon name="file" size="15px"/> Cuplikan isi ebook</dt><dd><DescriptionContent value={product.description}/></dd></div> : null}
   </dl>
   <div className={styles.productDetailActions}>
    <button type="button" className={styles.buyNowButton} onClick={()=>setShowCheckout(true)}><SvgIcon name="credit-card" size="19px"/> Checkout</button>
    <button type="button" className={styles.addCartButton+" "+(ownership==="paid"?"ownedProductButton":"")} disabled={productAccessLoading} title={productAccessError||undefined} onClick={add}>{ownership==="paid"?"Sudah Dimiliki":ownership==="pending"?"Menunggu Pembayaran":productAccessLoading?"Memeriksa...":productAccessError?"Cek Status":<><SvgIcon name="shopping-cart" size="19px"/> Add to cart</>}</button>
   </div>
  </div>
  <StoreTestimonials testimonials={testimonials}/>
  <StoreSupportPanel compact/>
  {isMobile&&showBackTop?<button type="button" className={styles.productDetailBackTop} aria-label="Kembali ke atas" title="Kembali ke atas" onClick={()=>window.scrollTo({top:0,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})}><SvgIcon name="arrow-up" size="20px"/></button>:null}
  <div className={styles.productDetailStickyActions}>
   <button type="button" className={styles.addCartButton+" "+(ownership==="paid"?"ownedProductButton":"")} disabled={productAccessLoading} title={productAccessError||undefined} onClick={add}>{ownership==="paid"?"Sudah Dimiliki":ownership==="pending"?"Menunggu Pembayaran":productAccessLoading?"Memeriksa...":productAccessError?"Cek Status":<><SvgIcon name="shopping-cart" size="18px"/> Add to Cart</>}</button>
   <button type="button" className={styles.buyNowButton} onClick={()=>setShowCheckout(true)}><SvgIcon name="credit-card" size="18px"/> Checkout</button>
  </div>
  {isMobile?(
   <div className={styles.checkoutSheetBackdrop} data-open={showCheckout?"true":"false"} onClick={e=>{if(e.target===e.currentTarget)setShowCheckout(false);}} aria-hidden={!showCheckout}>
    <section className={styles.checkoutSheet} role="dialog" aria-modal="true" aria-label="Ringkasan Pembelian">
     <div className={styles.checkoutSheetHeader}><h2>Ringkasan Pembelian</h2><button type="button" aria-label="Tutup checkout" onClick={()=>setShowCheckout(false)}><SvgIcon name="x" size="22px"/></button></div>
     <div className={styles.checkoutSheetBody}><CheckoutClient key={showCheckout?"checkout-open":"checkout-closed"} products={[product]} mode="direct" embedded compact/></div>
    </section>
   </div>
  ):<Dialog open={showCheckout} onClose={()=>setShowCheckout(false)} title="Ringkasan Pembelian" closeOnEscape closeOnBackdrop className={styles.productCheckoutDialog}>
    <CheckoutClient products={[product]} mode="direct" embedded compact/>
   </Dialog>}
 </section>;
}

"use client";
import {useCallback,useEffect,useState} from "react";
import Link from "next/link";
import styles from "../store.module.css";
import { notifyStore } from "@/app/components/ui/StoreToast";
import SvgIcon from "@/app/components/ui/SvgIcon";
import {getLocalOrders,updateLocalOrder} from "../store-orders-db";
const tabs=[{id:"all",label:"Semua"},{id:"pending",label:"Menunggu"},{id:"paid",label:"Berhasil"},{id:"other",label:"Lainnya"}];
const labels={pending:"Menunggu pembayaran",paid:"Pembayaran sukses",failed:"Pembayaran gagal",expired:"Kedaluwarsa",cancelled:"Dibatalkan"};
const money=v=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(v||0));
export default function StoreOrders(){
 const [orders,setOrders]=useState([]);const [tab,setTab]=useState("all");const [loading,setLoading]=useState(true);const [busy,setBusy]=useState("");const [error,setError]=useState("");const [downloads,setDownloads]=useState({});
 const refresh=useCallback(async()=>{
  try{
   const local=await getLocalOrders();
   const fresh=await Promise.all(local.map(async order=>{
    try{const r=await fetch("/api/store/orders/"+encodeURIComponent(order.order_code),{cache:"no-store"});const d=await r.json();if(r.ok&&d.order){const merged={...order,...d.order,customer_email:order.customer_email,customer_name:order.customer_name};await updateLocalOrder(order.order_code,merged);return merged;}}catch(_){}
    return order;
   }));
   setOrders(fresh);
  }catch(e){setError("Riwayat pesanan belum dapat dimuat. Coba muat ulang halaman.");}
  finally{setLoading(false);}
 },[]);
 useEffect(()=>{refresh();const timer=window.setInterval(refresh,8000);return()=>window.clearInterval(timer)},[refresh]);
 async function cancel(order){
  if(!window.confirm("Batalkan pesanan "+order.order_code+"?"))return;
  setBusy(order.order_code);setError("");
  try{const r=await fetch("/api/store/orders/cancel",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({orderCode:order.order_code,email:order.customer_email})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Pesanan gagal dibatalkan.");await updateLocalOrder(order.order_code,{payment_status:"cancelled"});await refresh();notifyStore("Pesanan berhasil dibatalkan.");}
  catch(e){notifyStore(e.message,"error");}finally{setBusy("");}
 }
 async function loadDownloads(order){
  setBusy(order.order_code);setError("");
  try{const r=await fetch("/api/store/download",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({orderCode:order.order_code}),cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Unduhan belum tersedia.");setDownloads(old=>({...old,[order.order_code]:d.downloads||[]}));notifyStore("Link produk siap diakses.");}
  catch(e){notifyStore(e.message,"error");}finally{setBusy("");}
 }
 useEffect(()=>{
  let active=true;
  const pending=orders.filter(o=>o.payment_status==="paid"&&!downloads[o.order_code]);
  if(!pending.length)return;
  Promise.all(pending.map(async order=>{
   try{const r=await fetch("/api/store/download",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({orderCode:order.order_code}),cache:"no-store"});const d=await r.json();if(r.ok)return [order.order_code,d.downloads||[]];}
   catch(_){}
   return [order.order_code,[]];
  })).then(rows=>{if(active)setDownloads(old=>{const next={...old};for(const [code,files] of rows)if(next[code]===undefined)next[code]=files;return next;});});
  return()=>{active=false;};
 },[orders,downloads]);
 const visible=orders.filter(o=>tab==="all"||(tab==="other"?["failed","expired","cancelled"].includes(o.payment_status):o.payment_status===tab));
 const grouped=items=>items.reduce((acc,file)=>{const key=file.product_title||"Produk digital";(acc[key] ||= []).push(file);return acc;},{});
 return <main className={styles.store}>
  <div className={styles.topline}><Link className={styles.brand} href="/"><span className={styles.brandMark}>DV</span><span>FAMILY <b>STORE</b></span></Link><Link className={styles.secure} href="/cart"><SvgIcon name="shopping-cart" size="17px"/> KERANJANG</Link></div>
  <section className={styles.catalog} style={{paddingTop:34,minHeight:"65vh"}}>
   <div className={styles.sectionHead}><div><span className={styles.eyebrow}>PURCHASE HISTORY</span><h1>Pesanan saya</h1></div><Link className={styles.heroButton} href="/">Belanja lagi</Link></div>
   <div className={styles.orderTabs}>{tabs.map(t=><button key={t.id} type="button" onClick={()=>setTab(t.id)} aria-pressed={tab===t.id} className={tab===t.id?styles.orderTabActive:styles.orderTab}>{t.label}</button>)}</div>
   {error?<p className={styles.error}>{error}</p>:null}
   {loading?<p>Memuat pesanan...</p>:visible.length?<div style={{display:"grid",gap:14}}>{visible.map(order=><article key={order.order_code} className={styles.orderCard}>
    <div className={styles.orderCardHead}><b>{order.order_code}</b><strong>{labels[order.payment_status]||order.payment_status}</strong></div>
    {(order.items||[]).map((item,i)=><div key={i} className={styles.orderProductRow}>
      <div className={styles.orderProductCover}>{item.cover_image_url?<img src={item.cover_image_url} alt="" loading="lazy"/>:<SvgIcon name="file" size="22px"/>}</div>
      <div className={styles.orderProductInfo}><b>{item.product_title||"Produk digital"}</b><strong>{money(item.line_total)}</strong>
       {order.payment_status==="paid"?<div className={styles.orderProductDownloads}>{(downloads[order.order_code]||[]).filter(file=>file.product_title===(item.product_title||"Produk digital")).map((file,j)=><a key={j} className={styles.orderDownloadButton} href={file.url} target="_blank" rel="noopener noreferrer"><SvgIcon name="download" size="15px"/>{file.title}</a>)}</div>:null}
      </div>
    </div>)}
    <p className={styles.orderMeta}>{money(order.amount)} · {order.created_at?new Date(order.created_at).toLocaleString("id-ID"):"Tanggal tidak tersedia"}</p>
    {order.payment_status==="pending"&&order.redirect_url?<a className={styles.payButton} href={order.redirect_url}>Lanjutkan pembayaran</a>:null}
    {order.payment_status==="pending"?<button type="button" disabled={busy===order.order_code} onClick={()=>cancel(order)} style={{margin:"8px 0 0",padding:"10px 14px"}}>{busy===order.order_code?"Memproses...":"Batalkan pesanan"}</button>:null}
    {order.payment_status==="paid"?<section className={styles.orderFiles}><div className={styles.orderFilesHead}><strong>File produk</strong><button type="button" className={styles.payButton} disabled={busy===order.order_code} onClick={()=>loadDownloads(order)}>{busy===order.order_code?"Menyiapkan...":downloads[order.order_code]?"Perbarui link":"Tampilkan link download"}</button></div>
     {Object.entries(grouped(downloads[order.order_code]||[])).map(([product,files])=><div key={product} className={styles.orderFileGroup}><b>{product}</b>{files.map((file,i)=><div key={i} className={styles.orderFileRow}><span>{file.title}</span><a className={styles.orderDownloadButton} href={file.url} target="_blank" rel="noopener noreferrer"><SvgIcon name="download" size="16px"/>{file.action==="download"?"Unduh":"Buka"}<SvgIcon name="external" size="13px"/></a></div>)}</div>)}
    </section>:null}
   </article>)}</div>:<div className={styles.empty}><h3>Belum ada riwayat di browser ini</h3><p>Pesanan yang dibuat akan muncul di sini. Mulai jelajahi koleksi produk digital kami.</p><Link className={styles.heroButton} href="/">Jelajahi produk</Link></div>}
  </section>
  
 </main>;
}

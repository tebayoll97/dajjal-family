"use client";
import {useCallback,useEffect,useState} from "react";
import Link from "next/link";
import styles from "../store.module.css";
import { notifyStore } from "@/app/components/ui/StoreToast";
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
  <div className={styles.topline}><Link className={styles.brand} href="/"><span className={styles.brandMark}>DV</span><span>FAMILY <b>STORE</b></span></Link><Link className={styles.secure} href="/cart">KERANJANG</Link></div>
  <section className={styles.catalog} style={{paddingTop:34,minHeight:"65vh"}}>
   <div className={styles.sectionHead}><div><span className={styles.eyebrow}>PURCHASE HISTORY</span><h1>Pesanan saya</h1></div><Link className={styles.heroButton} href="/">Belanja lagi</Link></div>
   <div style={{display:"flex",gap:7,overflowX:"auto",padding:"8px 0 16px"}}>{tabs.map(t=><button key={t.id} type="button" onClick={()=>setTab(t.id)} aria-pressed={tab===t.id} style={{whiteSpace:"nowrap",border:"1px solid var(--df-border)",borderRadius:8,padding:"9px 13px",background:tab===t.id?"var(--df-primary)":"var(--df-surface)",color:tab===t.id?"var(--df-button-primary-text)":"var(--df-text)"}}>{t.label}</button>)}</div>
   {error?<p className={styles.error}>{error}</p>:null}
   {loading?<p>Memuat pesanan...</p>:visible.length?<div style={{display:"grid",gap:14}}>{visible.map(order=><article key={order.order_code} className={styles.bottomNote} style={{margin:0,padding:18}}>
    <div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap"}}><b>{order.order_code}</b><strong>{labels[order.payment_status]||order.payment_status}</strong></div>
    {(order.items||[]).map((item,i)=><div key={i} style={{display:"flex",justifyContent:"space-between",gap:12,marginTop:10}}><span>{item.product_title||"Produk digital"}</span><span>{money(item.line_total)}</span></div>)}
    <p style={{margin:"10px 0",fontSize:13}}>{money(order.amount)} · {order.created_at?new Date(order.created_at).toLocaleString("id-ID"):"Tanggal tidak tersedia"}</p>
    {order.payment_status==="pending"&&order.redirect_url?<a className={styles.payButton} href={order.redirect_url}>Lanjutkan pembayaran</a>:null}
    {order.payment_status==="pending"?<button type="button" disabled={busy===order.order_code} onClick={()=>cancel(order)} style={{margin:"8px 0 0",padding:"10px 14px"}}>{busy===order.order_code?"Memproses...":"Batalkan pesanan"}</button>:null}
    {order.payment_status==="paid"?<section style={{marginTop:14,borderTop:"1px solid var(--s-line)",paddingTop:14}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10}}><strong>File produk</strong><button type="button" className={styles.payButton} disabled={busy===order.order_code} onClick={()=>loadDownloads(order)}>{busy===order.order_code?"Menyiapkan...":downloads[order.order_code]?"Perbarui link":"Tampilkan link download"}</button></div>
     {Object.entries(grouped(downloads[order.order_code]||[])).map(([product,files])=><div key={product} style={{marginTop:12,padding:12,border:"1px solid var(--s-line)",borderRadius:9}}><b>{product}</b>{files.map((file,i)=><div key={i} style={{display:"flex",justifyContent:"space-between",gap:10,alignItems:"center",paddingTop:10}}><span style={{fontSize:13}}>{file.title}</span><a className={styles.heroButton} href={file.url} target="_blank" rel="noopener noreferrer">{file.action==="download"?"Unduh":"Buka"} ↗</a></div>)}</div>)}
    </section>:null}
   </article>)}</div>:<div className={styles.empty}><h3>Belum ada riwayat di browser ini</h3><p>Pesanan yang dibuat akan muncul di sini. Mulai jelajahi koleksi produk digital kami.</p><Link className={styles.heroButton} href="/">Jelajahi produk</Link></div>}
  </section>
  <footer className={styles.footer}><span>© {new Date().getFullYear()} DV FAMILY STORE</span><span><a href={"https://wa.me/6285141320943?text="+encodeURIComponent("Halo DV FAMILY STORE, saya membutuhkan bantuan terkait pesanan toko.")} target="_blank" rel="noopener noreferrer">WhatsApp</a> · <a href="https://t.me/dajjalf4mily" target="_blank" rel="noopener noreferrer">Telegram</a></span></footer>
 </main>;
}

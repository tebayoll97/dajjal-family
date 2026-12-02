"use client";
import {useCallback,useEffect,useState} from "react";
import Link from "next/link";
import {supabase} from "@/lib/supabase";
import styles from "../store.module.css";
import {notifyStore} from "@/app/components/ui/StoreToast";
import SvgIcon from "@/app/components/ui/SvgIcon";
import {getLocalOrders,updateLocalOrder,mergeGuestCart} from "../store-orders-db";
const tabs=[{id:"all",label:"Semua"},{id:"pending",label:"Menunggu"},{id:"paid",label:"Berhasil"},{id:"other",label:"Lainnya"}];
const labels={pending:"Menunggu pembayaran",paid:"Pembayaran sukses",failed:"Pembayaran gagal",expired:"Kedaluwarsa",cancelled:"Dibatalkan"};
const money=v=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(v||0));
export default function StoreOrders(){
 const [orders,setOrders]=useState([]);const [tab,setTab]=useState("all");const [loading,setLoading]=useState(true);const [busy,setBusy]=useState("");const [error,setError]=useState("");const [downloads,setDownloads]=useState({});const [user,setUser]=useState(null);const [guestPhone,setGuestPhone]=useState("");const [phoneFilter,setPhoneFilter]=useState("");
 const refresh=useCallback(async()=>{
  try{
   const {data:{session}}=await supabase.auth.getSession();const current=session?.user&&!session.user.is_anonymous?session.user:null;setUser(current);
   if(current){await mergeGuestCart().catch(()=>{});
    const r=await fetch("/api/store/orders",{headers:{Authorization:"Bearer "+session.access_token},cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Riwayat akun gagal dimuat.");setOrders(d.orders||[]);
   }else{
    const local=await getLocalOrders();const phone=phoneFilter.trim();const fresh=await Promise.all(local.map(async order=>{
     try{const params=new URLSearchParams();if(order.customer_phone)params.set("phone",order.customer_phone);else if(order.customer_email)params.set("email",order.customer_email);const r=await fetch("/api/store/orders/"+encodeURIComponent(order.order_code)+"?"+params.toString(),{cache:"no-store"});const d=await r.json();if(r.ok&&d.order){const merged={...order,...d.order,customer_phone:order.customer_phone,customer_email:order.customer_email,customer_name:order.customer_name};await updateLocalOrder(order.order_code,merged);return merged;}}catch(_){}return order;
    }));
    setOrders(phone?fresh.filter(o=>String(o.customer_phone||"").replace(/\D/g,"").endsWith(phone.replace(/\D/g,""))):fresh);
   }
   setError("");
  }catch(e){setError(e.message||"Riwayat pesanan belum dapat dimuat.");}
  finally{setLoading(false);}
 },[phoneFilter]);
 useEffect(()=>{refresh();const {data:listener}=supabase.auth.onAuthStateChange(async(_event,session)=>{if(session?.user&&!session.user.is_anonymous){await mergeGuestCart().catch(()=>{});}refresh();});const timer=window.setInterval(refresh,12000);return()=>{listener.subscription.unsubscribe();window.clearInterval(timer);};},[refresh]);
 async function authHeaders(){const {data:{session}}=await supabase.auth.getSession();return session?.access_token?{Authorization:"Bearer "+session.access_token}:{};}
 async function cancel(order){if(!window.confirm("Batalkan pesanan "+order.order_code+"?"))return;setBusy(order.order_code);try{const headers={"Content-Type":"application/json",...await authHeaders()};const r=await fetch("/api/store/orders/cancel",{method:"POST",headers,body:JSON.stringify({orderCode:order.order_code,phone:order.customer_phone,email:order.customer_email})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Pesanan gagal dibatalkan.");await updateLocalOrder(order.order_code,{payment_status:"cancelled"});await refresh();notifyStore("Pesanan berhasil dibatalkan.");}catch(e){notifyStore(e.message,"error");}finally{setBusy("");}}
 async function loadDownloads(order){setBusy(order.order_code);try{const headers={"Content-Type":"application/json",...await authHeaders()};const r=await fetch("/api/store/download",{method:"POST",headers,body:JSON.stringify({orderCode:order.order_code,phone:order.customer_phone,email:order.customer_email}),cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Unduhan belum tersedia.");setDownloads(old=>({...old,[order.order_code]:d.downloads||[]}));}catch(e){notifyStore(e.message,"error");}finally{setBusy("");}}
 useEffect(()=>{let active=true;const pending=orders.filter(o=>o.payment_status==="paid"&&!downloads[o.order_code]);if(!pending.length)return;Promise.all(pending.map(async order=>{try{const headers={"Content-Type":"application/json",...await authHeaders()};const r=await fetch("/api/store/download",{method:"POST",headers,body:JSON.stringify({orderCode:order.order_code,phone:order.customer_phone,email:order.customer_email}),cache:"no-store"});const d=await r.json();if(r.ok)return[order.order_code,d.downloads||[]];}catch(_){}return[order.order_code,[]];})).then(rows=>{if(active)setDownloads(old=>{const next={...old};for(const [code,files] of rows)if(next[code]===undefined)next[code]=files;return next;});});return()=>{active=false;};},[orders,downloads]);
 const visible=orders.filter(o=>tab==="all"||(tab==="other"?["failed","expired","cancelled"].includes(o.payment_status):o.payment_status===tab));
 async function login(){const {error}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:new URL("/login",window.location.origin).toString(),queryParams:{prompt:"select_account"}}});if(error)notifyStore("Login Google belum dapat dibuka.","error");}
 return <main className={styles.store}>
  <div className={styles.topline}><Link className={styles.brand} href="/"><span className={styles.brandMark}>DV</span><span>FAMILY <b>STORE</b></span></Link><Link className={styles.secure} href="/cart"><SvgIcon name="shopping-cart" size="17px"/> KERANJANG</Link></div>
  <section className={styles.catalog} style={{paddingTop:34,minHeight:"65vh"}}>
   <div className={styles.sectionHead}><div><span className={styles.eyebrow}>PURCHASE HISTORY</span><h1>Pesanan saya</h1></div><Link className={styles.heroButton} href="/">Belanja lagi</Link></div>
   {!user?<div className={styles.bottomNote} style={{padding:20,marginBottom:20}}><h2 style={{fontSize:21,margin:"0 0 8px"}}>Simpan pesanan di akun Google</h2><p>Masuk dengan akun DAJJAL FAMILY agar riwayat pembelian dan keranjang tersinkronisasi di perangkat lain.</p><button className={styles.payButton} type="button" onClick={login} style={{marginTop:15}}>Masuk dengan Google</button><label style={{display:"grid",gap:7,marginTop:16,fontSize:12}}>Cari pesanan guest dengan nomor HP<input value={guestPhone} onChange={e=>setGuestPhone(e.target.value)} placeholder="Nomor HP saat checkout" inputMode="tel" type="tel" style={{minHeight:42,padding:10,borderRadius:6,border:"1px solid var(--s-line)",background:"var(--s-card)",color:"var(--s-text)"}}/><button type="button" onClick={()=>setPhoneFilter(guestPhone)} className={styles.payButton}>Cari pesanan</button></label></div>:<div className={styles.bottomNote} style={{padding:16,marginBottom:20}}><p>Login sebagai <strong>{user.email}</strong>. Riwayat pembelian dan keranjang tersimpan di akunmu.</p></div>}
   <div className={styles.orderTabs}>{tabs.map(t=><button key={t.id} type="button" onClick={()=>setTab(t.id)} aria-pressed={tab===t.id} className={tab===t.id?styles.orderTabActive:styles.orderTab}>{t.label}</button>)}</div>
   {error?<p className={styles.error}>{error}</p>:null}
   {loading?<p>Memuat pesanan...</p>:visible.length?<div style={{display:"grid",gap:14}}>{visible.map(order=><article key={order.order_code} className={styles.orderCard}>
    <div className={styles.orderCardHead}><b>{order.order_code}</b><strong>{labels[order.payment_status]||order.payment_status}</strong></div>
    {(order.items||[]).map((item,i)=><div key={i} className={styles.orderProductRow}><div className={styles.orderProductCover}>{item.cover_image_url?<img src={item.cover_image_url} alt="" loading="lazy"/>:<SvgIcon name="file" size="22px"/>}</div><div className={styles.orderProductInfo}><b>{item.product_title||"Produk digital"}</b><strong>{money(item.line_total)}</strong>{order.payment_status==="paid"?<div className={styles.orderProductDownloads}>{(downloads[order.order_code]||[]).filter(file=>file.product_title===(item.product_title||"Produk digital")).map((file,j)=><a key={j} className={styles.orderDownloadButton} href={file.url} target="_blank" rel="noopener noreferrer"><SvgIcon name="download" size="15px"/>{file.title}</a>)}</div>:null}</div></div>)}
    <p className={styles.orderMeta}>{money(order.amount)} · {order.created_at?new Date(order.created_at).toLocaleString("id-ID"):"Tanggal tidak tersedia"}</p>
    {order.payment_status==="pending"&&order.redirect_url?<a className={styles.payButton} href={order.redirect_url}>Lanjutkan pembayaran</a>:null}
    {order.payment_status==="pending"?<button type="button" disabled={busy===order.order_code} onClick={()=>cancel(order)} style={{margin:"8px 0 0",padding:"10px 14px"}}>{busy===order.order_code?"Memproses...":"Batalkan pesanan"}</button>:null}
    {order.payment_status==="paid"&&!(downloads[order.order_code]||[]).length?<button type="button" className={styles.payButton} disabled={busy===order.order_code} onClick={()=>loadDownloads(order)}>{busy===order.order_code?"Menyiapkan...":"Tampilkan file download"}</button>:null}
   </article>)}</div>:<div className={styles.empty}><h3>{user?"Belum ada pesanan di akun ini":"Belum ada riwayat pesanan"}</h3><p>{user?"Pesanan yang dibuat setelah login akan otomatis tersimpan di sini.":"Masukkan nomor HP yang digunakan saat checkout guest untuk mencari pesanan."}</p><Link className={styles.heroButton} href="/">Jelajahi produk</Link></div>}
  </section>
 </main>;
}

"use client";
import {useCallback,useEffect,useState} from "react";
import Link from "next/link";
import {supabase} from "@/lib/supabase";
import styles from "../store.module.css";
import {notifyStore} from "@/app/components/ui/StoreToast";
import SvgIcon from "@/app/components/ui/SvgIcon";
import {mergeGuestCart,getLocalOrders,updateLocalOrder} from "../store-orders-db";

const tabs=[{id:"all",label:"Semua"},{id:"pending",label:"Menunggu"},{id:"paid",label:"Berhasil"},{id:"other",label:"Lainnya"}];
const labels={pending:"Menunggu pembayaran",paid:"Pembayaran sukses",failed:"Pembayaran gagal",expired:"Kedaluwarsa",cancelled:"Dibatalkan"};
const statusStyles={pending:"pending",paid:"paid",failed:"failed",expired:"expired",cancelled:"cancelled"};
const money=v=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(v||0));

export default function StoreOrders(){
 const [orders,setOrders]=useState([]);
 const [tab,setTab]=useState("all");
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState("");
 const [error,setError]=useState("");
 const [downloads,setDownloads]=useState({});
 const [user,setUser]=useState(null);
 const [authReady,setAuthReady]=useState(false);
 const [cancelTarget,setCancelTarget]=useState(null);

 const refresh=useCallback(async()=>{
  try{
   const {data:{session}}=await supabase.auth.getSession();
   const current=session?.user&&!session.user.is_anonymous?session.user:null;
   setUser(current);
   if(current){
    await mergeGuestCart().catch(()=>{});
    const response=await fetch("/api/store/orders",{
     headers:{Authorization:"Bearer "+session.access_token},
     cache:"no-store"
    });
    const data=await response.json();
    if(!response.ok)throw new Error(data.error||"Riwayat akun gagal dimuat.");
    setOrders(data.orders||[]);
    setError("");
   }else{
    // Guest orders are device-local first; refresh their authoritative status from the server.
    const localOrders=await getLocalOrders();
    const synced=await Promise.all(localOrders.map(async localOrder=>{
     try{
      const params=new URLSearchParams();
      if(localOrder.customer_phone)params.set("phone",localOrder.customer_phone);
      else if(localOrder.customer_email)params.set("email",localOrder.customer_email);
      const response=await fetch("/api/store/orders/"+encodeURIComponent(localOrder.order_code)+(params.size?"?"+params.toString():""),{cache:"no-store"});
      const data=await response.json();
      if(!response.ok||!data.order)return localOrder;
      const updated={...localOrder,...data.order,items:data.order.items?.length?data.order.items:localOrder.items};
      await updateLocalOrder(localOrder.order_code,updated).catch(()=>{});
      return updated;
     }catch(_){return localOrder;}
    }));
    setOrders(synced);
    setError("");
   }
  }catch(e){
   setError(e.message||"Riwayat pesanan belum dapat dimuat.");
  }finally{
   setLoading(false);
   setAuthReady(true);
  }
 },[]);

 useEffect(()=>{
  refresh();
  const {data:listener}=supabase.auth.onAuthStateChange(()=>{window.setTimeout(()=>refresh(),0);});
  const timer=window.setInterval(refresh,12000);
  return()=>{
   listener.subscription.unsubscribe();
   window.clearInterval(timer);
  };
 },[refresh]);

 async function authHeaders(){
  const {data:{session}}=await supabase.auth.getSession();
  return session?.access_token?{Authorization:"Bearer "+session.access_token}:{};
 }

 async function login(){
  const {error}=await supabase.auth.signInWithOAuth({
   provider:"google",
   options:{
    redirectTo:new URL("/login",window.location.origin).toString(),
    queryParams:{prompt:"select_account"}
   }
  });
  if(error)notifyStore("Login Google belum dapat dibuka.","error");
 }

 async function logout(){
  const {error}=await supabase.auth.signOut();
  if(error){
   notifyStore("Akun belum berhasil dikeluarkan.","error");
   return;
  }
  setUser(null);
  setOrders([]);
  setDownloads({});
  setTab("all");
  notifyStore("Berhasil keluar dari akun Google.");
 }

 async function cancel(order){
  setBusy(order.order_code);
  try{
   const headers={"Content-Type":"application/json",...await authHeaders()};
   const response=await fetch("/api/store/orders/cancel",{
    method:"POST",
    headers,
    body:JSON.stringify({orderCode:order.order_code,phone:order.customer_phone,email:order.customer_email})
   });
   const data=await response.json();
   if(!response.ok)throw new Error(data.error||"Pesanan gagal dibatalkan.");
   await updateLocalOrder(order.order_code,{payment_status:"cancelled"}).catch(()=>{});
   await refresh();
   notifyStore("Pesanan berhasil dibatalkan.");
  }catch(e){
   notifyStore(e.message,"error");
  }finally{
   setBusy("");
   setCancelTarget(null);
  }
 }

 async function loadDownloads(order){
  setBusy(order.order_code);
  try{
   const headers={"Content-Type":"application/json",...await authHeaders()};
   const response=await fetch("/api/store/download",{
    method:"POST",
    headers,
    body:JSON.stringify({orderCode:order.order_code,phone:order.customer_phone,email:order.customer_email}),
    cache:"no-store"
   });
   const data=await response.json();
   if(!response.ok)throw new Error(data.error||"Unduhan belum tersedia.");
   setDownloads(old=>({...old,[order.order_code]:data.downloads||[]}));
  }catch(e){
   notifyStore(e.message,"error");
  }finally{
   setBusy("");
  }
 }

 useEffect(()=>{
  let active=true;
  const pending=orders.filter(order=>order.payment_status==="paid"&&downloads[order.order_code]===undefined);
  if(!pending.length)return;
  Promise.all(pending.map(async order=>{
   try{
    const headers={"Content-Type":"application/json",...await authHeaders()};
    const response=await fetch("/api/store/download",{
     method:"POST",
     headers,
     body:JSON.stringify({orderCode:order.order_code,phone:order.customer_phone,email:order.customer_email}),
     cache:"no-store"
    });
    const data=await response.json();
    if(response.ok)return[order.order_code,data.downloads||[]];
   }catch(_){}
   return[order.order_code,[]];
  })).then(rows=>{
   if(active)setDownloads(old=>{
    const next={...old};
    for(const [code,files] of rows)if(next[code]===undefined)next[code]=files;
    return next;
   });
  });
  return()=>{active=false;};
 },[orders,downloads]);

 const visible=orders.filter(order=>
  tab==="all"||
  (tab==="other"?["failed","expired","cancelled"].includes(order.payment_status):order.payment_status===tab)
 );
 const avatar=user?.user_metadata?.avatar_url||user?.user_metadata?.picture||user?.user_metadata?.photo_url||"";
 const accountName=user?.user_metadata?.full_name||user?.user_metadata?.name||"Akun Google";

 return <main className={styles.store}>
  <div className={styles.topline}>
   <Link className={styles.brand} href="/"><img className={styles.brandLogo} src="/store/logo-dv-store.png" alt="DV FAMILY STORE"/><span>FAMILY <b>STORE</b></span></Link>
   <Link className={styles.secure} href="/cart"><SvgIcon name="shopping-cart" size="17px"/> KERANJANG</Link>
  </div>
  <section className={styles.catalog} style={{paddingTop:34,minHeight:"65vh"}}>
   <div className={styles.sectionHead}>
    <div><span className={styles.eyebrow}>PURCHASE HISTORY</span><h1>Pesanan saya</h1></div>
    <Link className={styles.heroButton} href="/">Belanja lagi</Link>
   </div>

   {!authReady?
    <div className={styles.bottomNote} style={{padding:16,marginBottom:20}} aria-live="polite">Memeriksa status akun Google...</div>
    :!user?
    <div className={styles.bottomNote} style={{padding:20,marginBottom:20}}>
     <h2 style={{fontSize:21,margin:"0 0 8px"}}>Belanja sebagai tamu</h2>
     <p>Riwayat pesanan guest tersimpan di perangkat dan browser ini melalui IndexedDB. Login Google bersifat opsional untuk menyinkronkan keranjang dan riwayat akun ke perangkat lain.</p>
     <button className={styles.payButton} type="button" onClick={login} style={{marginTop:15}}>
      <SvgIcon name="user" size="18px"/> Login Google untuk sinkronisasi
     </button>
    </div>
    :
    <section className={styles.accountInfoPanel} aria-labelledby="store-account-heading">
     <h2 id="store-account-heading" className={styles.accountInfoTitle}>Informasi Akun</h2>
     <div className={styles.accountInfoCard}>
      <div className={styles.accountAvatar}>
       {avatar?<img src={avatar} alt={"Foto profil "+accountName} referrerPolicy="no-referrer"/>:<SvgIcon name="user" size="25px"/>}
      </div>
      <div className={styles.accountIdentity}>
       <strong>{user.email||"Email Google tidak tersedia"}</strong>
       <span className={styles.accountConnected}><SvgIcon name="check-circle" size="13px"/> Terhubung</span>
      </div>
     </div>
     <button className={styles.accountLogout} type="button" onClick={logout}>
      <SvgIcon name="log-out" size="17px"/> Keluar
     </button>
    </section>
   }

   <div className={styles.orderTabs}>
    {tabs.map(item=><button key={item.id} type="button" onClick={()=>setTab(item.id)} aria-pressed={tab===item.id} className={tab===item.id?styles.orderTabActive:styles.orderTab}>{item.label}</button>)}
   </div>
   {error?<p className={styles.error}>{error}</p>:null}
   {loading?<p>Memuat pesanan...</p>:visible.length?
    <div style={{display:"grid",gap:14}}>
     {visible.map(order=><article key={order.order_code} className={styles.orderCard}>
      <div className={styles.orderCardHead}><b>{order.order_code}</b><span className={styles.orderStatus+" "+styles["orderStatus_"+(statusStyles[order.payment_status]||"unknown")]}>{labels[order.payment_status]||order.payment_status}</span></div>
      {(order.items||[]).map((item,index)=><div key={index} className={styles.orderProductRow}>
       <div className={styles.orderProductCover}>{item.cover_image_url?<img src={item.cover_image_url} alt="" loading="lazy"/>:<SvgIcon name="file" size="22px"/>}</div>
       <div className={styles.orderProductInfo}>
        <div className={styles.orderProductField}><span className={styles.orderFieldLabel}>Nama produk</span><b>{item.product_title||"Produk digital"}</b></div>
        <div className={styles.orderProductField}><span className={styles.orderFieldLabel}>Harga</span><strong>{money(item.line_total)}</strong></div>
        {order.payment_status==="paid"?<div className={styles.orderProductDownloads}>
         {(downloads[order.order_code]||[]).filter(file=>file.product_title===(item.product_title||"Produk digital")).map((file,index)=><a key={index} className={styles.orderDownloadButton} href={file.url} target="_blank" rel="noopener noreferrer"><SvgIcon name="download" size="15px"/>{file.title}</a>)}
        </div>:null}
       </div>
      </div>)}
      <p className={styles.orderMeta}>{money(order.amount)} · {order.created_at?new Date(order.created_at).toLocaleString("id-ID"):"Tanggal tidak tersedia"}</p>
      {order.payment_status==="pending"&&order.redirect_url?<a className={styles.payButton} href={order.redirect_url}>Lanjutkan pembayaran</a>:null}
      {order.payment_status==="pending"?<button type="button" disabled={busy===order.order_code} onClick={()=>setCancelTarget(order)} style={{margin:"8px 0 0",padding:"10px 14px"}}>{busy===order.order_code?"Memproses...":"Batalkan pesanan"}</button>:null}
      {order.payment_status==="paid"&&!(downloads[order.order_code]||[]).length?<button type="button" className={styles.payButton} disabled={busy===order.order_code} onClick={()=>loadDownloads(order)}>{busy===order.order_code?"Menyiapkan...":"Tampilkan file download"}</button>:null}
     </article>)}
    </div>
    :
    <div className={styles.empty}>
     <h3>{user?"Belum ada pesanan di akun ini":"Belum ada pesanan di perangkat ini"}</h3>
     <p>{user?"Pesanan yang dibuat setelah login akan otomatis tersimpan di sini.":"Pesanan guest akan tersimpan di perangkat ini. Gunakan perangkat dan browser yang sama untuk melihatnya kembali."}</p>
     <Link className={styles.heroButton} href="/">Jelajahi produk</Link>
    </div>
   }
  </section>

  {cancelTarget?<div className={styles.cancelDialogBackdrop} role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget&&busy!==cancelTarget.order_code)setCancelTarget(null);}}>
   <section className={styles.cancelDialog} role="dialog" aria-modal="true" aria-labelledby="cancel-order-title" aria-describedby="cancel-order-description">
    <div className={styles.cancelDialogIcon}><SvgIcon name="alert-circle" size="23px"/></div>
    <h2 id="cancel-order-title">Batalkan pesanan?</h2>
    <p id="cancel-order-description">Kamu yakin ingin membatalkan pesanan <strong>{cancelTarget.order_code}</strong>?</p>
    <div className={styles.cancelDialogActions}>
     <button type="button" className={styles.cancelDialogNo} disabled={busy===cancelTarget.order_code} onClick={()=>setCancelTarget(null)}>Tidak</button>
     <button type="button" className={styles.cancelDialogYes} disabled={busy===cancelTarget.order_code} onClick={()=>cancel(cancelTarget)}>{busy===cancelTarget.order_code?"Memproses...":"Ya, batalkan"}</button>
    </div>
   </section>
  </div>:null}
 </main>;
}

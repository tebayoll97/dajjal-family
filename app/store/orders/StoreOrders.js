"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import Link from "next/link";
import {supabase} from "@/lib/supabase";
import styles from "../store.module.css";
import {notifyStore} from "@/app/components/ui/StoreToast";
import SvgIcon from "@/app/components/ui/SvgIcon";
import {ConfirmDialog} from "@/app/components/ui/ConfirmDialog";
import {syncGuestOrders,getLocalOrders,updateLocalOrder,removeLocalOrder,removeCartProducts} from "../store-orders-db";
import StoreSupportPanel from "../StoreSupportPanel";

const tabs=[{id:"all",label:"Semua"},{id:"pending",label:"Menunggu"},{id:"paid",label:"Berhasil"},{id:"other",label:"Lainnya"}];
const labels={pending:"Menunggu pembayaran",paid:"Pembayaran sukses",failed:"Pembayaran gagal",expired:"Kedaluwarsa",cancelled:"Dibatalkan"};
const statusStyles={pending:"pending",paid:"paid",failed:"failed",expired:"expired",cancelled:"cancelled"};
function sourceLabel(provider){return provider==="dropbox"?"Download File (Dropbox)":provider==="google_drive"?"Download File (Google Drive)":"Download File";}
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
 const [deleteTarget,setDeleteTarget]=useState(null);
 const [logoutConfirm,setLogoutConfirm]=useState(false);
 const [expandedOrders,setExpandedOrders]=useState({});
 const refreshSequence=useRef(0);
 const guestSyncUser=useRef("");

 const refresh=useCallback(async()=>{
  const sequence=++refreshSequence.current;
  try{
   const {data:{session}}=await supabase.auth.getSession();
   if(sequence!==refreshSequence.current)return;
   const current=session?.user&&!session.user.is_anonymous?session.user:null;
   setUser(current);
   if(current){
    if(guestSyncUser.current!==current.id){
     const syncResult=await syncGuestOrders().catch(error=>{
      console.warn("Store guest order sync deferred:",error);
      return{remaining:1};
     });
     // Keep retrying on later refreshes while any local guest order remains unclaimed.
     guestSyncUser.current=syncResult?.remaining===0?current.id:"";
    }
    const response=await fetch("/api/store/orders",{
     headers:{Authorization:"Bearer "+session.access_token},
     cache:"no-store"
    });
    const data=await response.json();
    if(sequence!==refreshSequence.current)return;
    if(!response.ok)throw new Error(data.error||"Riwayat akun gagal dimuat.");
    setOrders(data.orders||[]);const paidProductIds=(data.orders||[]).filter(order=>order.payment_status==="paid").flatMap(order=>(order.items||[]).map(item=>item.product_id).filter(Boolean));if(paidProductIds.length)await removeCartProducts(paidProductIds).catch(()=>{});
    setError("");
   }else{
    guestSyncUser.current="";
    // Guest orders are device-local first; refresh their authoritative status from the server.
    const storedOrders=await getLocalOrders();
    // Only guest orders belong in the logged-out view. Legacy account snapshots had a non-empty email.
    const localOrders=storedOrders.filter(order=>order?.order_type==="guest"||(!order?.order_type&&!String(order?.customer_email||"").trim()));
    const synced=await Promise.all(localOrders.map(async localOrder=>{
     try{
      const params=new URLSearchParams();
      const headers={};
      if(localOrder.guest_access_token)headers["x-store-guest-token"]=localOrder.guest_access_token;else if(localOrder.customer_email)headers["x-store-order-email"]=localOrder.customer_email;
      else if(localOrder.customer_phone)params.set("phone",localOrder.customer_phone);
      const response=await fetch("/api/store/orders/"+encodeURIComponent(localOrder.order_code)+(params.size?"?"+params.toString():""),{headers,cache:"no-store"});
      const data=await response.json();
      if(!response.ok||!data.order)return localOrder;
      const updated={...localOrder,...data.order,items:data.order.items?.length?data.order.items:localOrder.items};if(updated.payment_status==="paid")await removeCartProducts((updated.items||[]).map(item=>item.product_id).filter(Boolean)).catch(()=>{});
      await updateLocalOrder(localOrder.order_code,updated).catch(()=>{});
      return updated;
     }catch(_){return localOrder;}
    }));
    if(sequence!==refreshSequence.current)return;
    setOrders(synced);
    setError("");
   }
  }catch(e){
   if(sequence===refreshSequence.current)setError(e.message||"Riwayat pesanan belum dapat dimuat.");
  }finally{
   if(sequence===refreshSequence.current){
    setLoading(false);
    setAuthReady(true);
   }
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
    redirectTo:new URL("/orders",window.location.origin).toString(),
    queryParams:{prompt:"select_account"}
   }
  });
  if(error)notifyStore("Login Google belum dapat dibuka.","error");
 }

 async function logout(){
  setBusy("logout");
  try{
   const {error}=await supabase.auth.signOut();
   if(error)throw error;
   setLogoutConfirm(false);
   setUser(null);
   setOrders([]);
   setDownloads({});
   setTab("all");
   notifyStore("Berhasil keluar dari akun Google.");
  }catch(error){notifyStore("Akun belum berhasil dikeluarkan.","error");}
  finally{setBusy("");}
 }

 async function cancel(order){
  setBusy(order.order_code);
  try{
   const headers={"Content-Type":"application/json",...await authHeaders(),...(order.guest_access_token?{"x-store-guest-token":order.guest_access_token}:{})};
   const response=await fetch("/api/store/orders/cancel",{
    method:"POST",
    headers,
    body:JSON.stringify({orderCode:order.order_code,email:order.customer_email,phone:order.customer_email?undefined:order.customer_phone})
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

 function continuePayment(order){
  if(!order.redirect_url&&!order.snap_token){notifyStore("Tautan pembayaran tidak tersedia. Coba muat ulang pesanan.", "error");return;}
  const production=!!order.is_production;
  const url=order.redirect_url||((production?"https://app.midtrans.com":"https://app.sandbox.midtrans.com")+"/snap/v2/vtweb/"+encodeURIComponent(order.snap_token));
  window.location.assign(url);
 }
 async function retryPayment(order,changeMethod=false){
  setBusy(order.order_code);
  try{
   const headers={"Content-Type":"application/json",...await authHeaders(),...(order.guest_access_token?{"x-store-guest-token":order.guest_access_token}:{})};
   const response=await fetch("/api/store/orders/"+encodeURIComponent(order.order_code)+"/retry",{
    method:"POST",headers,
    body:JSON.stringify({email:order.customer_email,phone:order.customer_email?undefined:order.customer_phone,changeMethod}),
    cache:"no-store"
   });
   const data=await response.json();
   if(!response.ok)throw new Error(data.error||"Pembayaran ulang belum dapat dibuat.");
   if(!data.redirect_url&&!data.snap_token)throw new Error("Sesi pembayaran baru belum tersedia. Muat ulang pesanan.");
   const production=!!data.is_production;
   const url=data.redirect_url||((production?"https://app.midtrans.com":"https://app.sandbox.midtrans.com")+"/snap/v2/vtweb/"+encodeURIComponent(data.snap_token));
   window.location.assign(url);
  }catch(e){notifyStore(e.message,"error");}
  finally{setBusy("");}
 }

 async function deleteOrder(order){
  setBusy("delete:"+order.order_code);
  try{
   const headers={"Content-Type":"application/json",...await authHeaders(),...(order.guest_access_token?{"x-store-guest-token":order.guest_access_token}:{})};
   const response=await fetch("/api/store/orders/delete",{method:"POST",headers,body:JSON.stringify({orderCode:order.order_code,email:order.customer_email,phone:order.customer_email?undefined:order.customer_phone}),cache:"no-store"});
   const data=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(data.error||"Riwayat pesanan gagal dihapus.");
   if(data.is_guest)await removeLocalOrder(order.order_code);
   setOrders(current=>current.filter(item=>item.order_code!==order.order_code));
   setExpandedOrders(current=>{const next={...current};delete next[order.order_code];return next;});
   setDeleteTarget(null);
   notifyStore("Riwayat pesanan berhasil dihapus.","success",{duration:2000});
  }catch(e){notifyStore(e.message||"Riwayat pesanan gagal dihapus.","error");}
  finally{setBusy("");}
 }

 async function loadDownloads(order){
  setBusy(order.order_code);
  try{
   const headers={"Content-Type":"application/json",...await authHeaders(),...(order.guest_access_token?{"x-store-guest-token":order.guest_access_token}:{})};
   const response=await fetch("/api/store/download",{
    method:"POST",
    headers,
    body:JSON.stringify({orderCode:order.order_code,email:order.customer_email,phone:order.customer_email?undefined:order.customer_phone}),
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
    const headers={"Content-Type":"application/json",...await authHeaders(),...(order.guest_access_token?{"x-store-guest-token":order.guest_access_token}:{})};
    const response=await fetch("/api/store/download",{
     method:"POST",
     headers,
     body:JSON.stringify({orderCode:order.order_code,email:order.customer_email,phone:order.customer_email?undefined:order.customer_phone}),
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
  <div className={styles.topline}><Link className={styles.brand} href="/"><img className={styles.brandLogo} src="/store/logo-dv-store.png" alt="DV FAMILY STORE"/><span>FAMILY <b>STORE</b></span></Link><div className="df-store-header-actions"><Link href="/cart" aria-label="Keranjang saya"><SvgIcon name="shopping-cart" size="20px"/><span>Keranjang saya</span></Link></div></div>
  <section className={styles.catalog} style={{paddingTop:34,minHeight:"65vh"}}>
   <div className={styles.sectionHead}>
    <div><span className={styles.eyebrow}>PURCHASE HISTORY</span><h1>Pesanan saya</h1></div>
    <Link className={styles.heroButton} href="/">Belanja lagi</Link>
   </div>

   {!authReady?
    <div className={styles.accountCheckCard} role="status" aria-live="polite">
     <span className={styles.accountCheckIcon}><SvgIcon name="shield" size="21px"/></span>
     <span className={styles.accountCheckCopy}><strong>Memeriksa akun</strong><small>Menghubungkan sesi Google Anda...</small></span>
     <span className={styles.loadingSpinner} aria-hidden="true"/>
    </div>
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
     <button className={styles.accountLogout} type="button" onClick={()=>setLogoutConfirm(true)}>
      <SvgIcon name="log-out" size="17px"/> Keluar
     </button>
    </section>
   }

   <div className={styles.orderTabs}>
    {tabs.map(item=><button key={item.id} type="button" onClick={()=>setTab(item.id)} aria-pressed={tab===item.id} className={tab===item.id?styles.orderTabActive:styles.orderTab}>{item.label}</button>)}
   </div>
   {error?<div className={styles.ordersLoadError} role="alert"><p className={styles.error}>{error}</p><button type="button" onClick={refresh} className={styles.ordersRetryButton}><SvgIcon name="refresh-cw" size="15px"/> Coba Lagi</button></div>:null}
   {loading?<div className={styles.ordersSkeletonList} role="status" aria-label="Memuat daftar pesanan">
    {[0,1].map(item=><div className={styles.orderSkeletonCard} key={item} aria-hidden="true">
     <div className={styles.orderSkeletonHead}><span/><i/></div>
     <div className={styles.orderSkeletonAction}/>
     <div className={styles.orderSkeletonDetails}><span/><div><i/><i/></div></div>
    </div>)}
    <span className={styles.ordersLoadingCaption}>Menyiapkan riwayat pesanan...</span>
   </div>:visible.length?
    <div style={{display:"grid",gap:14}}>
     {visible.map((order,index)=>{
      const expanded=!!expandedOrders[order.order_code];
      const status=order.payment_status;
      const isPending=status==="pending";
      const isPaid=status==="paid";
      return <article key={order.order_code} className={styles.orderCard}>
       <div className={styles.orderCompactHead}>
        <div className={styles.orderCompactIdentity}>
         <span className={styles.orderIndex}>{index+1}.</span>
         <b>{order.order_code}</b>
        </div>
        <span className={styles.orderStatus+" "+styles["orderStatus_"+(statusStyles[status]||"unknown")]}>{labels[status]||status}</span>
       </div>
       {isPending?<div className={styles.pendingOrderActions}>
        <button className={styles.orderCardPaymentAction} type="button" disabled={busy===order.order_code} onClick={()=>continuePayment(order)}><SvgIcon name="credit-card" size="16px"/>Lanjutkan Pembayaran</button>
        {order.has_midtrans_transaction===true?<button className={styles.orderCardChangePaymentAction} type="button" disabled={busy===order.order_code} onClick={()=>retryPayment(order,true)}><SvgIcon name="refresh-cw" size="15px"/>{busy===order.order_code?"Memproses...":"Ubah Metode Pembayaran"}</button>:null}
       </div>:null}
       {!expanded?<div className={styles.orderDetailToggleRow}>
        <button type="button" className={styles.orderDetailToggle} aria-expanded="false" aria-controls={"order-detail-"+order.order_code} onClick={()=>setExpandedOrders(old=>({...old,[order.order_code]:true}))}>
         Tampilkan Detail <SvgIcon name="chevron-down" size="16px"/>
        </button>
       </div>:null}
       <div id={"order-detail-"+order.order_code} className={styles.orderDetailPanel} data-expanded={expanded?"true":"false"}>
        <div className={styles.orderDetailInner}>
         {(order.items||[]).map((item,itemIndex)=><div key={itemIndex} className={styles.orderProductBlock}>
          <div className={styles.orderProductRow}>
           <div className={styles.orderProductCover}>{item.cover_image_url?<img src={item.cover_image_url} alt="" loading="lazy"/>:<SvgIcon name="file" size="22px"/>}</div>
           <div className={styles.orderProductInfo}>
            <div className={styles.orderProductField}><span className={styles.orderFieldLabel}>Nama produk</span><b>{item.product_title||"Produk digital"}</b></div>
            <div className={styles.orderProductField}><span className={styles.orderFieldLabel}>Harga</span><strong>{money(item.line_total)}</strong></div>
            {["failed","expired","cancelled"].includes(status)&&item.product_slug?<Link className={styles.orderViewProductInline} href={"/product/"+encodeURIComponent(item.product_slug)}><SvgIcon name="external-link" size="13px"/> Lihat Produk</Link>:null}
           </div>
          </div>
          {isPaid?<div className={styles.orderProductDownloads}>
           {(downloads[order.order_code]||[]).filter(file=>file.product_title===(item.product_title||"Produk digital")).map((file,fileIndex)=><a key={fileIndex} className={styles.orderDownloadButton} data-provider={file.provider} href={file.url} target="_blank" rel="noopener noreferrer"><SvgIcon name="download" size="16px"/><span className={styles.orderDownloadLabel}>{sourceLabel(file.provider)}<small>{file.title || file.file_name || "File"}</small></span></a>)}
          </div>:null}
         </div>)}
         <p className={styles.orderMeta}>{money(order.amount)} · {order.created_at?new Date(order.created_at).toLocaleString("id-ID"):"Tanggal tidak tersedia"}</p>
         {isPending?<button type="button" className={styles.orderCancelAction} disabled={busy===order.order_code} onClick={()=>setCancelTarget(order)}>{busy===order.order_code?"Memproses...":"Batalkan Pesanan"}</button>:null}
         {isPaid&&!(downloads[order.order_code]||[]).length?<button type="button" className={styles.orderDownloadAction} disabled={busy===order.order_code} onClick={()=>loadDownloads(order)}><SvgIcon name="download" size="17px"/>{busy===order.order_code?"Menyiapkan file...":"Download File"}</button>:null}
        </div>
        </div>
       {expanded?<div className={styles.orderDetailToggleRow+" "+styles.orderDetailToggleBottom}>
        <button type="button" className={styles.orderDetailToggle} aria-expanded="true" aria-controls={"order-detail-"+order.order_code} onClick={()=>setExpandedOrders(old=>({...old,[order.order_code]:false}))}>
         Tutup Detail <SvgIcon name="chevron-down" size="16px" className={styles.chevronExpanded}/>
        </button>
       </div>:null}
       {["failed","expired","cancelled"].includes(status)?<div className={styles.orderHistoryDeleteRow}><button type="button" className={styles.orderHistoryDelete} disabled={busy==="delete:"+order.order_code} onClick={()=>setDeleteTarget(order)}><SvgIcon name="trash" size="15px"/> Hapus Riwayat</button></div>:null}
      </article>;
     })}
    </div>
    :
    <div className={styles.empty}>
     <h3>{user?"Belum ada pesanan di akun ini":"Belum ada pesanan di perangkat ini"}</h3>
     <p>{user?"Pesanan yang dibuat setelah login akan otomatis tersimpan di sini.":"Pesanan guest akan tersimpan di perangkat ini. Gunakan perangkat dan browser yang sama untuk melihatnya kembali."}</p>
     <Link className={styles.heroButton} href="/">Jelajahi produk</Link>
    </div>
   }
   <StoreSupportPanel compact/>
  </section>

  <ConfirmDialog open={!!cancelTarget} onClose={()=>{if(!busy)setCancelTarget(null);}} onConfirm={()=>cancelTarget&&cancel(cancelTarget)} title="Batalkan pesanan?" description={cancelTarget?("Apakah kamu yakin ingin membatalkan pesanan "+cancelTarget.order_code+"?"):""} confirmLabel="Ya, Batalkan" cancelLabel="Tidak" confirmVariant="danger" className="store-order-confirm-dialog" loading={!!cancelTarget&&busy===cancelTarget.order_code}/>
  <ConfirmDialog open={!!deleteTarget} onClose={()=>{if(!busy.startsWith("delete:"))setDeleteTarget(null);}} onConfirm={()=>deleteTarget&&deleteOrder(deleteTarget)} title="Hapus riwayat pesanan?" description={deleteTarget?("Riwayat "+deleteTarget.order_code+" akan dihapus permanen."): ""} confirmLabel="Ya, Hapus" cancelLabel="Tidak" confirmVariant="danger" className="store-order-confirm-dialog" loading={!!deleteTarget&&busy==="delete:"+deleteTarget.order_code}/>
  <ConfirmDialog open={logoutConfirm} onClose={()=>{if(busy!=="logout")setLogoutConfirm(false);}} onConfirm={logout} title="Keluar dari akun?" description="Kamu akan keluar dari akun Google DV FAMILY STORE pada perangkat ini. Riwayat pesanan di akun tetap tersimpan." confirmLabel="Ya, Keluar" cancelLabel="Tidak" confirmVariant="danger" className="store-order-confirm-dialog" loading={busy==="logout"}/>

 </main>;
}

"use client";
import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {supabase} from "@/lib/supabase";
import {clearCart,getBuyerProfile,saveBuyerProfile,saveLocalOrder} from "./store-orders-db";
import styles from "./store.module.css";
import {notifyStore} from "@/app/components/ui/StoreToast";
import SvgIcon from "@/app/components/ui/SvgIcon";
const money=v=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(v||0));
function loadSnap(clientKey,production){
 const src=production?"https://app.midtrans.com/snap/snap.js":"https://app.sandbox.midtrans.com/snap/snap.js";
 if(window.snap?.embed)return Promise.resolve(window.snap);
 return new Promise((resolve,reject)=>{
  const existing=document.querySelector('script[data-df-midtrans-snap="true"]');
  if(existing){existing.addEventListener("load",()=>window.snap?.embed?resolve(window.snap):reject(new Error("Snap belum siap.")),{once:true});existing.addEventListener("error",()=>reject(new Error("Gagal memuat pembayaran Midtrans.")),{once:true});return;}
  const script=document.createElement("script");script.src=src;script.dataset.clientKey=clientKey;script.dataset.dfMidtransSnap="true";script.async=true;
  script.onload=()=>window.snap?.embed?resolve(window.snap):reject(new Error("Snap belum siap."));
  script.onerror=()=>reject(new Error("Gagal memuat pembayaran Midtrans."));document.head.appendChild(script);
 });
}
export default function CheckoutClient({products=[],mode="cart",embedded=false}){
 const [name,setName]=useState("");const [phone,setPhone]=useState("");const [email,setEmail]=useState("");const [user,setUser]=useState(null);
 const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [profileReady,setProfileReady]=useState(false);
 const [payment,setPayment]=useState(null);const [paymentState,setPaymentState]=useState("");
 
 const total=useMemo(()=>products.reduce((sum,p)=>sum+Number(p.price||0),0),[products]);
 useEffect(()=>{let live=true;Promise.all([getBuyerProfile(),supabase.auth.getSession()]).then(([p,{data}])=>{if(!live)return;const current=data?.session?.user&&!data.session.user.is_anonymous?data.session.user:null;setUser(current);setName(p.name||current?.user_metadata?.full_name||"");setPhone(p.phone||"");setEmail(current?.email||"");setProfileReady(true);}).catch(()=>setProfileReady(true));const {data:listener}=supabase.auth.onAuthStateChange((_event,session)=>{if(live){const current=session?.user&&!session.user.is_anonymous?session.user:null;setUser(current);setEmail(current?.email||"");}});return()=>{live=false;listener.subscription.unsubscribe();};},[]);
 useEffect(()=>{if(!payment?.token||!payment?.client_key)return;let active=true;
  loadSnap(payment.client_key,payment.is_production).then(snap=>{if(!active)return;const mount=()=>{if(!active||!document.getElementById("df-midtrans-snap-container"))return;snap.embed(payment.token,{embedId:"df-midtrans-snap-container",onSuccess:()=>setPaymentState("Pembayaran berhasil dikirim. Status akhir akan diperbarui setelah verifikasi Midtrans."),onPending:()=>setPaymentState("Menunggu pembayaran. Ikuti instruksi yang tampil di atas."),onError:()=>setPaymentState("Pembayaran belum berhasil. Silakan periksa metode pembayaran dan coba kembali."),onClose:()=>setPaymentState("Panel pembayaran ditutup. Kamu dapat melanjutkannya kembali dari halaman pesanan.")});};mount();}).catch(e=>{if(active)setError(e.message||"Snap gagal dimuat.");});
  return()=>{active=false;};
 },[payment]);
 useEffect(()=>{if(payment)document.getElementById("df-midtrans-payment")?.scrollIntoView({behavior:"smooth",block:"start"});},[payment]);
 async function submit(e){
  e.preventDefault();if(busy||!products.length||payment)return;setBusy(true);setError("");
  const cleanName=name.trim(),cleanPhone=phone.replace(/[\s().-]/g,"");
  try{
   if(cleanName.length<2)throw new Error("Periksa nama lengkap.");
   if(!user&&!/^\+?[0-9]{9,15}$/.test(cleanPhone))throw new Error("Masukkan nomor HP aktif, 9–15 digit.");
   await saveBuyerProfile({name:cleanName,phone:cleanPhone}).catch(()=>{});
   const {data:{session}}=await supabase.auth.getSession();
   const headers={"Content-Type":"application/json"};if(session?.access_token&&!session.user?.is_anonymous)headers.Authorization="Bearer "+session.access_token;
   const response=await fetch("/api/store/checkout",{method:"POST",headers,body:JSON.stringify({productIds:products.map(p=>p.id),customerName:cleanName,customerPhone:cleanPhone})});
   const result=await response.json();if(!response.ok||!result.snap_token||!result.client_key)throw new Error(result.error||"Checkout belum dapat diproses.");
   try{await saveLocalOrder({order_code:result.order_code,customer_name:cleanName,customer_phone:cleanPhone,customer_email:user?.email||"",amount:total,currency:"IDR",payment_status:"pending",created_at:new Date().toISOString(),snap_token:result.snap_token,items:products.map(p=>({product_title:p.title,line_total:Number(p.price)}))});}catch(_){notifyStore("Pesanan dibuat. Simpan kode pesanan: "+result.order_code,"warning");}
   if(mode==="cart")await clearCart().catch(()=>{});
   setPayment({token:result.snap_token,client_key:result.client_key,is_production:result.is_production,order_code:result.order_code});
  }catch(err){setError(err.message||"Terjadi kesalahan.");}
  finally{setBusy(false);}
 }
 return <section className={embedded?styles.embeddedCheckout:styles.store}>
  {!embedded?<div className={styles.topline}><Link className={styles.brand} href="/"><span className={styles.brandMark}>DV</span><span>FAMILY <b>STORE</b></span></Link><Link className={styles.secure} href="/orders">Pesanan saya</Link></div>:null}
  <div className={embedded?styles.embeddedCheckoutInner:styles.catalog} style={!embedded?{maxWidth:760,margin:"auto",paddingTop:42,minHeight:"70vh"}:undefined}>
   <span className={styles.eyebrow}>CHECKOUT / {mode==="cart"?"KERANJANG":"PEMBELIAN LANGSUNG"}</span>
   <h2 className={styles.checkoutHeading}>Periksa pesanan</h2>
   <fieldset className={styles.checkoutFieldset+" "+styles.checkoutSummary}><legend>Ringkasan pembelian</legend>{products.map(p=><div key={p.id} className={styles.checkoutSummaryRow}><span>{p.title}</span><strong>{money(p.price)}</strong></div>)}<div className={styles.checkoutTotal}><strong>Total pembayaran</strong><strong>{money(total)}</strong></div></fieldset>
   {!payment&&products.length?<form className={styles.checkoutForm} onSubmit={submit}>
    <fieldset className={styles.checkoutFieldset}><legend>Data pembeli</legend>
    {user?<p className={styles.emailHint}>Login sebagai <strong>{email}</strong>. Riwayat pesanan tersimpan di akun dan dapat dibuka dari perangkat lain.</p>:<p className={styles.emailHint}>Belanja sebagai tamu. Nomor HP digunakan bersama kode pesanan untuk akses pesanan.</p>}
    <label>Nama lengkap<input value={name} onChange={e=>{setName(e.target.value);saveBuyerProfile({name:e.target.value,phone}).catch(()=>{});}} required minLength={2} maxLength={100} autoComplete="name" placeholder="Nama lengkap"/></label>
    <label>Nomor HP aktif<input type="tel" inputMode="tel" value={phone} onChange={e=>{setPhone(e.target.value);saveBuyerProfile({name,phone:e.target.value}).catch(()=>{});}} required={!user} maxLength={18} autoComplete="tel" placeholder="Contoh: 081234567890"/></label>
    {user?<small className={styles.paymentNote}>Email akun: {email}</small>:null}
    {error?<p className={styles.error} role="alert">{error}</p>:null}
    <button className={styles.payButton} disabled={busy||!profileReady}>{busy?"Menyiapkan pembayaran...":"Lanjut ke metode pembayaran"}</button>
    <small className={styles.paymentNote}>Pembayaran diproses aman oleh Midtrans. Produk digital tersedia setelah pembayaran terverifikasi.</small>
    </fieldset>
   </form>:null}
   {payment?<fieldset id="df-midtrans-payment" className={styles.checkoutFieldset+" "+styles.midtransPanel}><legend>Metode pembayaran</legend>
    <div className={styles.midtransPanelHead}><div><SvgIcon name="shield" size="19px"/><div><strong>Metode Pembayaran</strong><small>Secure payment by Midtrans</small></div></div><span>{payment.order_code}</span></div>
    {paymentState?<p className={styles.paymentStatus} role="status">{paymentState}</p>:null}
    {error?<p className={styles.error} role="alert">{error}</p>:null}
    <div id="df-midtrans-snap-container" className={styles.midtransSnapContainer}/>
    <p className={styles.paymentNote}>Jangan tutup halaman sebelum instruksi pembayaran selesai. Status pesanan akan mengikuti notifikasi resmi Midtrans.</p>
    <Link className={styles.orderLink} href={"/order/"+encodeURIComponent(payment.order_code)}>Lihat detail pesanan <SvgIcon name="arrow-left" size="15px"/></Link>
   </fieldset>:null}
   {!products.length?<div className={styles.empty}><h3>Produk tidak ditemukan</h3><Link href="/" className={styles.heroButton}>Kembali ke toko</Link></div>:null}
  </div>
 </section>;
}

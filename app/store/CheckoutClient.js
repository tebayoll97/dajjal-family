"use client";
import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {supabase} from "@/lib/supabase";
import {clearCart,getBuyerProfile,saveBuyerProfile,saveLocalOrder} from "./store-orders-db";
import styles from "./store.module.css";
import {notifyStore} from "@/app/components/ui/StoreToast";
import SvgIcon from "@/app/components/ui/SvgIcon";
const money=v=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(v||0));
export default function CheckoutClient({products=[],mode="cart",embedded=false,compact=false}){
 const [name,setName]=useState("");const [phone,setPhone]=useState("");const [email,setEmail]=useState("");const [user,setUser]=useState(null);
 const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [profileReady,setProfileReady]=useState(false);
 
 
 const total=useMemo(()=>products.reduce((sum,p)=>sum+Number(p.price||0),0),[products]);
 useEffect(()=>{let live=true;Promise.all([getBuyerProfile(),supabase.auth.getSession()]).then(([p,{data}])=>{if(!live)return;const current=data?.session?.user&&!data.session.user.is_anonymous?data.session.user:null;setUser(current);setName(p.name||current?.user_metadata?.full_name||"");setPhone(p.phone||"");setEmail(current?.email||"");setProfileReady(true);}).catch(()=>setProfileReady(true));const {data:listener}=supabase.auth.onAuthStateChange((_event,session)=>{if(live){const current=session?.user&&!session.user.is_anonymous?session.user:null;setUser(current);setEmail(current?.email||"");}});return()=>{live=false;listener.subscription.unsubscribe();};},[]);
 async function submit(e){
  e.preventDefault();if(busy||!products.length)return;setBusy(true);setError("");
  const cleanName=name.trim(),cleanPhone=phone.replace(/[\s().-]/g,"");
  try{
   if(cleanName.length<2)throw new Error("Periksa nama lengkap.");
   if(!user&&!/^\+?[0-9]{9,15}$/.test(cleanPhone))throw new Error("Masukkan nomor HP aktif, 9–15 digit.");
   await saveBuyerProfile({name:cleanName,phone:cleanPhone}).catch(()=>{});
   const {data:{session}}=await supabase.auth.getSession();
   const accountUser=session?.user&&!session.user.is_anonymous?session.user:null;const headers={"Content-Type":"application/json"};if(session?.access_token&&accountUser)headers.Authorization="Bearer "+session.access_token;
   const response=await fetch("/api/store/checkout",{method:"POST",headers,body:JSON.stringify({productIds:products.map(p=>p.id),customerName:cleanName,customerPhone:cleanPhone})});
   const result=await response.json();if(!response.ok||!result.snap_token)throw new Error(result.error||"Checkout belum dapat diproses.");
   const midtransUrl=result.redirect_url||((result.is_production?"https://app.midtrans.com":"https://app.sandbox.midtrans.com")+"/snap/v2/vtweb/"+encodeURIComponent(result.snap_token));
   if(!accountUser){try{await saveLocalOrder({order_type:"guest",order_code:result.order_code,customer_name:cleanName,customer_phone:cleanPhone,customer_email:"",amount:total,currency:"IDR",payment_status:"pending",created_at:new Date().toISOString(),snap_token:result.snap_token,items:products.map(p=>({product_title:p.title,line_total:Number(p.price),cover_image_url:p.cover_image_url||null}))});}catch(_){notifyStore("Pesanan dibuat. Simpan kode pesanan: "+result.order_code,"warning");}}
   if(mode==="cart")await clearCart().catch(()=>{});
   window.location.assign(midtransUrl);
  }catch(err){setError(err.message||"Terjadi kesalahan.");}
  finally{setBusy(false);}
 }
 return <section className={embedded?styles.embeddedCheckout:styles.store}>
  {!embedded?<div className={styles.topline}><Link className={styles.brand} href="/"><span className={styles.brandMark}>DV</span><span>FAMILY <b>STORE</b></span></Link><Link className={styles.secure} href="/orders">Pesanan saya</Link></div>:null}
  <div className={embedded?styles.embeddedCheckoutInner:styles.catalog} style={!embedded?{maxWidth:760,margin:"auto",paddingTop:42,minHeight:"70vh"}:undefined}>
   {!compact?<><span className={styles.eyebrow}>CHECKOUT / {mode==="cart"?"KERANJANG":"PEMBELIAN LANGSUNG"}</span><h2 className={styles.checkoutHeading}>Periksa pesanan</h2></>:null}
   {compact?<div className={styles.checkoutProductCard}>{products.map(p=><div className={styles.checkoutProductRow} key={p.id}>
    <div className={styles.checkoutProductCover}>{p.cover_image_url?<img src={p.cover_image_url} alt={"Cover "+p.title}/>:<span><SvgIcon name="book-open" size="24px"/></span>}</div>
    <div className={styles.checkoutProductName}><strong>{p.title}</strong><small>{String(p.product_type||"ebook").toLowerCase()==="ebook"?"E-book · Digital":p.product_type}</small><strong className={styles.checkoutProductPrice}>{money(p.price)}</strong>{Number(p.compare_at_price)>Number(p.price)?<del className={styles.checkoutProductComparePrice}>{money(p.compare_at_price)}</del>:null}</div>
   </div>)}{products.length>1?<div className={styles.checkoutProductTotal}><span>Total</span><strong>{money(total)}</strong></div>:null}</div>
   :<fieldset className={styles.checkoutFieldset+" "+styles.checkoutSummary}><legend>Ringkasan pembelian</legend>{products.map(p=><div key={p.id} className={styles.checkoutSummaryRow}><span>{p.title}</span><strong>{money(p.price)}</strong></div>)}<div className={styles.checkoutTotal}><strong>Total pembayaran</strong><strong>{money(total)}</strong></div></fieldset>}
   {products.length?<form className={styles.checkoutForm+(compact?" "+styles.checkoutFormCompact:"")} onSubmit={submit}>
    <fieldset className={styles.checkoutFieldset}><legend>Data pembeli</legend>
    {!compact?(user?<p className={styles.emailHint}>Login sebagai <strong>{email}</strong>. Riwayat pesanan tersimpan di akun dan dapat dibuka dari perangkat lain.</p>:<p className={styles.emailHint}>Belanja sebagai tamu. Nomor HP digunakan bersama kode pesanan untuk akses pesanan.</p>):null}
    <label>Nama lengkap<input value={name} onChange={e=>{setName(e.target.value);saveBuyerProfile({name:e.target.value,phone}).catch(()=>{});}} required minLength={2} maxLength={100} autoComplete="name" placeholder="Nama lengkap"/></label>
    <label>Nomor WhatsApp<input type="tel" inputMode="tel" value={phone} onChange={e=>{setPhone(e.target.value);saveBuyerProfile({name,phone:e.target.value}).catch(()=>{});}} required={!user} maxLength={18} autoComplete="tel" placeholder="Nomor WhatsApp"/></label>
    {user&&!compact?<small className={styles.paymentNote}>Email akun: {email}</small>:null}
    {error?<p className={styles.error} role="alert">{error}</p>:null}
    <button className={styles.payButton} disabled={busy||!profileReady}>{busy?"Menyiapkan pembayaran...":compact?"Lanjut Bayar":"Lanjut ke metode pembayaran"}</button>
    {!compact?<small className={styles.paymentNote}>Pembayaran diproses aman oleh Midtrans. Produk digital tersedia setelah pembayaran terverifikasi.</small>:null}
    </fieldset>
   </form>:null}
   {!products.length?<div className={styles.empty}><h3>Produk tidak ditemukan</h3><Link href="/" className={styles.heroButton}>Kembali ke toko</Link></div>:null}
  </div>
 </section>;
}

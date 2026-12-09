"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import Link from "next/link";
import {supabase} from "@/lib/supabase";
import {getBuyerProfile,saveBuyerProfile,saveLocalOrder} from "./store-orders-db";
import styles from "./store.module.css";
import {notifyStore} from "@/app/components/ui/StoreToast";
import SvgIcon from "@/app/components/ui/SvgIcon";
const money=v=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(v||0));
export default function CheckoutClient({products=[],mode="cart",embedded=false,compact=false}){
 const [name,setName]=useState("");const [email,setEmail]=useState("");const [user,setUser]=useState(null);
 const [busy,setBusy]=useState(false);const [termsAccepted,setTermsAccepted]=useState(false);const [error,setError]=useState("");const [errorLink,setErrorLink]=useState(null);const [profileReady,setProfileReady]=useState(false);const checkoutSessionRef=useRef(null);const guestTokenRef=useRef(null);
 
 
 const total=useMemo(()=>products.reduce((sum,p)=>sum+Number(p.price||0),0),[products]);
 useEffect(()=>{let live=true;Promise.all([getBuyerProfile(),supabase.auth.getSession()]).then(([p,{data}])=>{if(!live)return;const current=data?.session?.user&&!data.session.user.is_anonymous?data.session.user:null;setUser(current);setName(current?(current.user_metadata?.full_name||current.user_metadata?.name||current.user_metadata?.display_name||p.name||""):p.name||"");setEmail(current?.email?.trim().toLowerCase()||p.email||"");setProfileReady(true);}).catch(()=>setProfileReady(true));const {data:listener}=supabase.auth.onAuthStateChange((_event,session)=>{if(live){const current=session?.user&&!session.user.is_anonymous?session.user:null;setUser(current);setName(current?(current.user_metadata?.full_name||current.user_metadata?.name||current.user_metadata?.display_name||""):"");setEmail(current?.email?.trim().toLowerCase()||"");}});return()=>{live=false;listener.subscription.unsubscribe();};},[]);
 async function submit(e){
  e.preventDefault();if(busy||!products.length)return;if(!termsAccepted){notifyStore("Centang persetujuan ketentuan & layanan terlebih dahulu.","warning");return;}setBusy(true);setError("");setErrorLink(null);
  const cleanName=name.trim(),cleanEmail=email.trim().toLowerCase();
  try{
   if(cleanName.length<2)throw new Error("Periksa nama lengkap.");
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)||cleanEmail.length>254)throw new Error("Masukkan alamat email yang valid.");
   if(user&&cleanEmail!==(user.email||"").trim().toLowerCase())throw new Error("Email akun tidak sesuai dengan sesi login.");
   await saveBuyerProfile({name:cleanName,email:cleanEmail}).catch(()=>{});
   const {data:{session}}=await supabase.auth.getSession();
   const accountUser=session?.user&&!session.user.is_anonymous?session.user:null;
   if(!checkoutSessionRef.current)checkoutSessionRef.current=crypto.randomUUID();
   if(!accountUser&&!guestTokenRef.current)guestTokenRef.current=crypto.randomUUID()+crypto.randomUUID();
   const headers={"Content-Type":"application/json"};if(session?.access_token&&accountUser)headers.Authorization="Bearer "+session.access_token;
   const response=await fetch("/api/store/checkout",{method:"POST",headers,body:JSON.stringify({checkoutSessionId:checkoutSessionRef.current,productIds:products.map(p=>p.id),customerName:cleanName,customerEmail:cleanEmail,guestAccessToken:accountUser?undefined:guestTokenRef.current,termsAccepted:true})});
   const result=await response.json();if(!response.ok){if(result.order_code)setErrorLink({href:result.orders_url||"/orders",label:"Lihat Pesanan Saya",orderHref:result.order_url||null,products:result.conflicting_products||[]});throw new Error(result.message||result.error||"Checkout belum dapat diproses.");}if(!result.snap_token)throw new Error(result.error||"Sesi pembayaran belum tersedia.");
   const midtransUrl=result.redirect_url||((result.is_production?"https://app.midtrans.com":"https://app.sandbox.midtrans.com")+"/snap/v2/vtweb/"+encodeURIComponent(result.snap_token));
   if(!accountUser){try{await saveLocalOrder({order_type:"guest",order_code:result.order_code,guest_access_token:guestTokenRef.current,customer_name:cleanName,customer_email:cleanEmail,amount:total,currency:"IDR",payment_status:"pending",created_at:new Date().toISOString(),snap_token:result.snap_token,items:products.map(p=>({product_title:p.title,line_total:Number(p.price),cover_image_url:p.cover_image_url||null}))});}catch(_){throw new Error("Kunci akses pesanan belum dapat disimpan di perangkat ini. Aktifkan penyimpanan browser lalu coba kembali. Pembayaran belum dibuka agar pesanan tetap dapat diakses.");}}
   // Do not clear the cart when Snap opens. Remove purchased items only after payment is verified.
   window.location.replace(midtransUrl);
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
    {!compact?(user?<p className={styles.emailHint}>Login sebagai <strong>{email}</strong>. Riwayat pesanan tersimpan di akun dan dapat dibuka dari perangkat lain.</p>:<p className={styles.emailHint}>Belanja sebagai tamu. Email digunakan bersama kode pesanan untuk akses pesanan.</p>):null}
    <label>Nama lengkap<input value={name} onChange={e=>{if(!user||!name){setName(e.target.value);if(!user)saveBuyerProfile({name:e.target.value,email}).catch(()=>{});}}} readOnly={!!user&&!!name} required minLength={2} maxLength={100} autoComplete="name" placeholder="Nama lengkap"/></label>
    {user?<small className={styles.checkoutAccountEmail}>Email akun: <strong>{email}</strong></small>:<label>Email<input type="email" inputMode="email" value={email} onChange={e=>{setEmail(e.target.value);saveBuyerProfile({name,email:e.target.value}).catch(()=>{});}} required maxLength={254} autoComplete="email" placeholder="nama@email.com"/></label>}
    {error?<div className={styles.error+ " "+styles.checkoutFeedback} role="alert" aria-live="polite">
     <p className={styles.checkoutFeedbackMessage}>{error}</p>
     {errorLink?<>
      <nav className={styles.checkoutFeedbackLinks} aria-label="Tautan pesanan">
       <Link href={errorLink.href}>{errorLink.label}</Link>
       {errorLink.orderHref?<Link href={errorLink.orderHref}>Lihat Detail Pesanan</Link>:null}
      </nav>
      {errorLink.products?.length?<div className={styles.checkoutFeedbackProducts}><span>Produk terkait</span><strong>{errorLink.products.join(", ")}</strong></div>:null}
     </>:null}
    </div>:null}
    <label className={styles.checkoutConsent}><input type="checkbox" checked={termsAccepted} onChange={e=>setTermsAccepted(e.target.checked)}/> <span>Setuju dengan <Link href="/syarat-ketentuan" target="_blank" rel="noopener noreferrer">ketentuan & layanan</Link> dan lanjutkan membuka metode pembayaran.</span></label>
    <button className={styles.payButton} disabled={busy||!profileReady||!termsAccepted}>{busy?"Menyiapkan pembayaran...":compact?"Lanjut Bayar":"Lanjut ke metode pembayaran"}</button>
    {!compact?<small className={styles.paymentNote}>Pembayaran diproses aman oleh Midtrans. Produk digital tersedia setelah pembayaran terverifikasi.</small>:null}
    </fieldset>
   </form>:null}
   {!products.length?<div className={styles.empty}><h3>Produk tidak ditemukan</h3><Link href="/" className={styles.heroButton}>Kembali ke toko</Link></div>:null}
  </div>
 </section>;
}

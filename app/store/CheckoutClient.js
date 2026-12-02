"use client";
import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {supabase} from "@/lib/supabase";
import {clearCart,getBuyerProfile,saveBuyerProfile,saveLocalOrder} from "./store-orders-db";
import styles from "./store.module.css";
import {notifyStore} from "@/app/components/ui/StoreToast";
const money=v=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(v||0));
export default function CheckoutClient({products=[],mode="direct"}){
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
   const headers={"Content-Type":"application/json"};if(session?.access_token&&!session.user?.is_anonymous)headers.Authorization="Bearer "+session.access_token;
   const response=await fetch("/api/store/checkout",{method:"POST",headers,body:JSON.stringify({productIds:products.map(p=>p.id),customerName:cleanName,customerPhone:cleanPhone})});
   const result=await response.json();if(!response.ok||!result.redirect_url)throw new Error(result.error||"Checkout belum dapat diproses.");
   try{await saveLocalOrder({order_code:result.order_code,customer_name:cleanName,customer_phone:cleanPhone,customer_email:user?.email||"",amount:total,currency:"IDR",payment_status:"pending",created_at:new Date().toISOString(),redirect_url:result.redirect_url,items:products.map(p=>({product_title:p.title,line_total:Number(p.price)}))});}catch(_){notifyStore("Pesanan dibuat. Simpan kode pesanan: "+result.order_code,"warning");}
   if(mode==="cart")await clearCart().catch(()=>{});window.location.assign(result.redirect_url);
  }catch(err){setError(err.message||"Terjadi kesalahan.");setBusy(false);}
 }
 return <main className={styles.store}>
  <div className={styles.topline}><Link className={styles.brand} href="/"><span className={styles.brandMark}>DV</span><span>FAMILY <b>STORE</b></span></Link><Link className={styles.secure} href="/orders">Pesanan saya</Link></div>
  <section className={styles.catalog} style={{maxWidth:760,margin:"auto",paddingTop:42,minHeight:"70vh"}}>
   <span className={styles.eyebrow}>CHECKOUT</span><h1 style={{fontSize:"clamp(30px,7vw,48px)",margin:"10px 0 22px"}}>Periksa pesanan</h1>
   <div className={styles.bottomNote} style={{padding:20,marginBottom:18}}><h2 style={{fontSize:20,margin:"0 0 12px"}}>Ringkasan pembelian</h2>{products.map(p=><div key={p.id} style={{display:"flex",justifyContent:"space-between",gap:12,padding:"10px 0",borderBottom:"1px solid var(--s-line)"}}><span>{p.title}</span><strong>{money(p.price)}</strong></div>)}<div style={{display:"flex",justifyContent:"space-between",paddingTop:15,fontSize:17}}><strong>Total</strong><strong>{money(total)}</strong></div></div>
   {products.length?<form className={styles.modal} onSubmit={submit} style={{position:"static",width:"100%",boxShadow:"none"}}>
    <h2 style={{marginTop:0}}>Data pembeli</h2>
    {user?<p className={styles.emailHint}>Login sebagai <strong>{email}</strong>. Riwayat pesanan akan tersimpan di akun DAJJAL FAMILY dan dapat dibuka dari perangkat lain.</p>:<p className={styles.emailHint}>Belanja sebagai tamu. Nomor HP digunakan untuk menemukan pesanan kembali.</p>}
    <label>Nama lengkap<input value={name} onChange={e=>{setName(e.target.value);saveBuyerProfile({name:e.target.value,phone}).catch(()=>{});}} required minLength={2} maxLength={100} autoComplete="name" placeholder="Nama lengkap"/></label>
    <label>Nomor HP aktif<input type="tel" inputMode="tel" value={phone} onChange={e=>{setPhone(e.target.value);saveBuyerProfile({name,phone:e.target.value}).catch(()=>{});}} required={!user} maxLength={18} autoComplete="tel" placeholder="Contoh: 081234567890"/></label>
    {user?<small className={styles.paymentNote}>Email akun: {email}</small>:null}
    {error?<p className={styles.error}>{error}</p>:null}
    <button className={styles.payButton} disabled={busy||!profileReady}>{busy?"Menyiapkan pembayaran...":"Bayar "+money(total)}</button>
    <small className={styles.paymentNote}>Pembayaran diproses aman oleh Midtrans. Produk digital tersedia setelah pembayaran terverifikasi.</small>
   </form>:<div className={styles.empty}><h3>Produk tidak ditemukan</h3><Link href="/" className={styles.heroButton}>Kembali ke toko</Link></div>}
  </section>
 </main>;
}

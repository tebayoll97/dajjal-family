"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { clearCart, getBuyerProfile, saveBuyerProfile, saveLocalOrder } from "./store-orders-db";
import styles from "./store.module.css";
const money = (v) => new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(v||0));
export default function CheckoutClient({ products = [], mode = "direct" }) {
  const [name,setName]=useState(""); const [email,setEmail]=useState("");
  const [busy,setBusy]=useState(false); const [error,setError]=useState(""); const [profileReady,setProfileReady]=useState(false);
  const total=useMemo(()=>products.reduce((sum,p)=>sum+Number(p.price||0),0),[products]);
  useEffect(()=>{let live=true;getBuyerProfile().then(p=>{if(live){setName(p.name||"");setEmail(p.email||"");setProfileReady(true);}}).catch(()=>setProfileReady(true));return()=>{live=false};},[]);
  async function submit(e){
    e.preventDefault(); if(busy||!products.length)return;
    setBusy(true);setError("");
    const cleanName=name.trim(),cleanEmail=email.trim().toLowerCase();
    try{
      if(cleanName.length<2||!/^\S+@\S+\.\S+$/.test(cleanEmail))throw new Error("Periksa nama dan alamat email.");
      await saveBuyerProfile({name:cleanName,email:cleanEmail}).catch(error=>console.warn("Buyer profile could not be saved locally:",error));
      const response=await fetch("/api/store/checkout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({productIds:products.map(p=>p.id),customerName:cleanName,customerEmail:cleanEmail})});
      const result=await response.json();
      if(!response.ok||!result.redirect_url)throw new Error(result.error||"Checkout belum dapat diproses.");
      try { await saveLocalOrder({order_code:result.order_code,customer_name:cleanName,customer_email:cleanEmail,amount:total,currency:"IDR",payment_status:"pending",created_at:new Date().toISOString(),redirect_url:result.redirect_url,items:products.map(p=>({product_title:p.title,line_total:Number(p.price)}))}); }
      catch(storageError) { window.alert("Pesanan berhasil dibuat, tetapi riwayat lokal gagal disimpan. Simpan kode pesanan: "+result.order_code); }
      if(mode==="cart")await clearCart().catch(()=>{});
      window.location.assign(result.redirect_url);
    }catch(err){setError(err.message||"Terjadi kesalahan.");setBusy(false);}
  }
  return <main className={styles.store}>
    <div className={styles.topline}><Link className={styles.brand} href="/"><span className={styles.brandMark}>DV</span><span>FAMILY <b>STORE</b></span></Link><Link className={styles.secure} href="/orders">Pesanan saya</Link></div>
    <section className={styles.catalog} style={{maxWidth:760,margin:"auto",paddingTop:42,minHeight:"70vh"}}>
      <span className={styles.eyebrow}>CHECKOUT</span><h1 style={{fontSize:"clamp(30px,7vw,48px)",margin:"10px 0 22px"}}>Periksa pesanan</h1>
      <div className={styles.bottomNote} style={{padding:20,marginBottom:18}}>
        <h2 style={{fontSize:20,margin:"0 0 12px"}}>Ringkasan pembelian</h2>
        {products.map(p=><div key={p.id} style={{display:"flex",justifyContent:"space-between",gap:12,padding:"10px 0",borderBottom:"1px solid var(--s-line)"}}><span>{p.title}</span><strong>{money(p.price)}</strong></div>)}
        <div style={{display:"flex",justifyContent:"space-between",paddingTop:15,fontSize:17}}><strong>Total</strong><strong>{money(total)}</strong></div>
      </div>
      {products.length? <form className={styles.modal} onSubmit={submit} style={{position:"static",width:"100%",boxShadow:"none"}}>
        <h2 style={{marginTop:0}}>Data pembeli</h2>
        <label>Nama lengkap<input value={name} onChange={e=>{setName(e.target.value);saveBuyerProfile({name:e.target.value,email}).catch(()=>{});}} required minLength={2} maxLength={100} autoComplete="name" placeholder="Nama lengkap"/></label>
        <label>Email aktif<input type="email" value={email} onChange={e=>{setEmail(e.target.value);saveBuyerProfile({name,email:e.target.value}).catch(()=>{});}} required maxLength={254} autoComplete="email" placeholder="nama@email.com"/></label>
        <p className={styles.emailHint}>Data ini tersimpan di perangkat agar pembelian berikutnya lebih mudah. Kamu tetap bisa mengubahnya kapan saja.</p>
        {error?<p className={styles.error}>{error}</p>:null}
        <button className={styles.payButton} disabled={busy||!profileReady}>{busy?"Menyiapkan pembayaran...":"Bayar "+money(total)}</button>
        <small className={styles.paymentNote}>Pembayaran diproses aman oleh Midtrans. Produk digital tersedia setelah pembayaran terverifikasi.</small>
      </form>:<div className={styles.empty}><h3>Produk tidak ditemukan</h3><Link href="/" className={styles.heroButton}>Kembali ke toko</Link></div>}
    </section>
  </main>;
}

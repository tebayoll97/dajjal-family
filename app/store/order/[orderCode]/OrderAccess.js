"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {supabase} from "@/lib/supabase";
import {getLocalOrders,removeCartProducts} from "../../store-orders-db";
import styles from "../../store.module.css";
const labels={pending:"Menunggu pembayaran",paid:"Pembayaran terverifikasi",failed:"Pembayaran gagal",expired:"Waktu pembayaran berakhir",cancelled:"Pesanan dibatalkan"};
function sourceLabel(provider){return provider==="dropbox"?"Download File (Dropbox)":provider==="google_drive"?"Download File (Google Drive)":"Download File";}
const money=v=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(v||0));
export default function OrderAccess({orderCode}){
 const [order,setOrder]=useState(null);const [downloads,setDownloads]=useState([]);const [error,setError]=useState("");const [loading,setLoading]=useState(false);const [loaded,setLoaded]=useState(false);const [paymentBusy,setPaymentBusy]=useState(false);const [actionError,setActionError]=useState("");
 useEffect(()=>{let active=true;let timer;
 async function refresh(){try{
  const [{data:{session}},local]=await Promise.all([supabase.auth.getSession(),getLocalOrders()]);
  const current=session?.user&&!session.user.is_anonymous?session.user:null;
  const localOrder=(local||[]).find(x=>x.order_code===orderCode);
  const params=new URLSearchParams();
  const headers={};if(current&&session?.access_token)headers.Authorization="Bearer "+session.access_token;
  if(localOrder?.guest_access_token)headers["x-store-guest-token"]=localOrder.guest_access_token;else if(localOrder?.customer_email)headers["x-store-order-email"]=localOrder.customer_email;else if(localOrder?.customer_phone)params.set("phone",localOrder.customer_phone);
  const r=await fetch("/api/store/orders/"+encodeURIComponent(orderCode)+(params.size?"?"+params.toString():""),{headers,cache:"no-store"});const d=await r.json();
  if(!r.ok)throw new Error(d.error||"Pesanan tidak ditemukan.");
  if(!active)return;setOrder(d.order);setError("");if(d.order.payment_status==="paid"){removeCartProducts((d.order.items||[]).map(item=>item.product_id).filter(Boolean)).catch(()=>{});}
  if(d.order.payment_status==="paid"&&!loaded){setLoading(true);const dl=await fetch("/api/store/download",{method:"POST",headers:{"Content-Type":"application/json",...headers},body:JSON.stringify({orderCode,email:localOrder?.customer_email,phone:localOrder?.customer_email?undefined:localOrder?.customer_phone}),cache:"no-store"});const result=await dl.json();if(active){if(dl.ok)setDownloads(result.downloads||[]);else setError(result.error||"File belum tersedia.");setLoaded(true);setLoading(false);}}
 }catch(e){if(active)setError(e.message||"Informasi pesanan belum dapat dimuat.");}}
 refresh();timer=window.setInterval(refresh,7000);return()=>{active=false;window.clearInterval(timer);};
 },[orderCode,loaded]);
 async function changePaymentMethod(){
  if(!order||paymentBusy)return;
  setActionError("");setPaymentBusy(true);
  try{
   const [{data:{session}},local]=await Promise.all([supabase.auth.getSession(),getLocalOrders()]);
   const current=session?.user&&!session.user.is_anonymous?session.user:null;
   const localOrder=(local||[]).find(x=>x.order_code===orderCode);
   const headers={"Content-Type":"application/json"};
   if(current&&session?.access_token)headers.Authorization="Bearer "+session.access_token;
   if(localOrder?.guest_access_token)headers["x-store-guest-token"]=localOrder.guest_access_token;
   const response=await fetch("/api/store/orders/"+encodeURIComponent(orderCode)+"/retry",{
    method:"POST",headers,
    body:JSON.stringify({email:localOrder?.customer_email,phone:localOrder?.customer_email?undefined:localOrder?.customer_phone,changeMethod:true}),
    cache:"no-store"
   });
   const result=await response.json();
   if(!response.ok)throw new Error(result.error||"Metode pembayaran belum dapat diubah.");
   if(!result.redirect_url)throw new Error("Sesi pembayaran baru belum memiliki tautan tujuan.");
   window.location.assign(result.redirect_url);
  }catch(e){setActionError(e.message||"Tidak dapat mengubah metode pembayaran.");setPaymentBusy(false);}
 }
 async function continuePayment(){
  if(!order||paymentBusy)return;
  setActionError("");setPaymentBusy(true);
  try{
   if(order.payment_status==="pending"){
    const url=order.redirect_url||(order.snap_token?((order.is_production?"https://app.midtrans.com":"https://app.sandbox.midtrans.com")+"/snap/v2/vtweb/"+encodeURIComponent(order.snap_token)):null);
    if(!url)throw new Error("Tautan pembayaran belum tersedia. Muat ulang halaman beberapa saat lagi.");
    window.location.assign(url);return;
   }
   if(!["failed","expired"].includes(order.payment_status))throw new Error("Pembayaran ulang tidak tersedia untuk status pesanan ini.");
   const [{data:{session}},local]=await Promise.all([supabase.auth.getSession(),getLocalOrders()]);
   const current=session?.user&&!session.user.is_anonymous?session.user:null;
   const localOrder=(local||[]).find(x=>x.order_code===orderCode);
   const headers={"Content-Type":"application/json"};if(current&&session?.access_token)headers.Authorization="Bearer "+session.access_token;if(localOrder?.guest_access_token)headers["x-store-guest-token"]=localOrder.guest_access_token;
   const response=await fetch("/api/store/orders/"+encodeURIComponent(orderCode)+"/retry",{method:"POST",headers,body:JSON.stringify({email:localOrder?.customer_email,phone:localOrder?.customer_email?undefined:localOrder?.customer_phone}),cache:"no-store"});
   const result=await response.json();if(!response.ok)throw new Error(result.error||"Pembayaran ulang belum dapat dibuat.");
   if(!result.redirect_url)throw new Error("Sesi pembayaran baru tidak memiliki tautan tujuan.");
   window.location.assign(result.redirect_url);
  }catch(e){setActionError(e.message||"Tidak dapat melanjutkan pembayaran.");setPaymentBusy(false);}
 }
 const grouped=downloads.reduce((acc,file)=>{const key=file.product_title||"Produk digital";(acc[key]||=[]).push(file);return acc;},{});
 const canPay=order&&["pending","failed","expired"].includes(order.payment_status);
 return <main className={styles.store}><div className={styles.topline}><Link className={styles.brand} href="/"><span className={styles.brandMark}>DV</span><span>FAMILY <b>STORE</b></span></Link><Link className={styles.secure} href="/orders">PESANAN SAYA</Link></div>
 <section className={styles.bottomNote} style={{maxWidth:760,margin:"70px auto",padding:28}}><span className={styles.eyebrow}>ORDER CONFIRMATION</span><h1 style={{fontSize:"clamp(32px,7vw,48px)",margin:"12px 0"}}>Status <em>pesanan</em></h1><p>Kode pesanan: <strong style={{color:"white",overflowWrap:"anywhere"}}>{orderCode}</strong></p>
 {order?<><h2 style={{marginTop:24,fontSize:20}}>{labels[order.payment_status]||"Status belum diketahui"}</h2><p style={{marginTop:8}}>Total: <strong style={{color:"white"}}>{money(order.amount)}</strong></p>
 {order.payment_status==="paid"?<section style={{marginTop:24}}><h3>Produk dan file unduhan</h3>{loading?<p>Menyiapkan file...</p>:Object.entries(grouped).map(([name,files])=><div key={name} style={{border:"1px solid var(--s-line)",borderRadius:10,padding:15,marginTop:12}}><strong>{name}</strong><div className={styles.orderDownloadGrid}>{files.map((file,i)=><a key={i} className={styles.orderDownloadButton} data-provider={file.provider} href={file.url} target="_blank" rel="noopener noreferrer"><span className={styles.orderDownloadLabel}>{sourceLabel(file.provider)}<small>{file.title||file.file_name||"File"}</small></span></a>)}</div></div>)}{!loading&&!downloads.length&&!error?<p>File produk sedang disiapkan. Silakan periksa kembali beberapa saat lagi.</p>:null}{error?<p className={styles.error}>{error}</p>:null}</section>:<p style={{marginTop:20}}>{order.payment_status==="pending"?"Status pembayaran diperbarui otomatis. Setelah pembayaran terverifikasi, file produk akan muncul di sini dan di menu Pesanan Saya.":order.payment_status==="failed"?"Pembayaran sebelumnya gagal. Kamu dapat membuat sesi pembayaran baru melalui tombol di bawah.":order.payment_status==="expired"?"Sesi pembayaran sebelumnya telah berakhir. Buat sesi pembayaran baru untuk menyelesaikan pesanan.":"Pesanan ini tidak lagi menunggu pembayaran. Periksa riwayat pesanan untuk informasi selanjutnya."}</p>}
 <fieldset className={styles.orderActionFieldset}><legend>{canPay?"Selesaikan pesanan":"Aksi pesanan"}</legend>
 {canPay?<div className={styles.orderActionButtons}><button type="button" className={styles.orderContinuePayment} onClick={continuePayment} disabled={paymentBusy}><span aria-hidden="true">▣</span>{paymentBusy?(order.payment_status==="pending"?"Membuka pembayaran...":"Menyiapkan pembayaran..."):(order.payment_status==="pending"?"Lanjutkan Pembayaran":"Bayar Kembali")}</button>{order.payment_status==="pending"&&order.has_midtrans_transaction===true?<button type="button" className={styles.orderChangePayment} onClick={changePaymentMethod} disabled={paymentBusy}><span aria-hidden="true">↻</span>{paymentBusy?"Memproses perubahan...":"Ubah Metode Pembayaran"}</button>:null}</div>:null}
 {actionError?<p className={styles.orderActionError} role="alert">{actionError}</p>:null}
 <nav className={styles.orderActionLinks} aria-label="Navigasi pesanan"><Link href="/orders">Pesanan Saya</Link><span aria-hidden="true">·</span><Link href="/">Kembali ke Toko</Link></nav>
 </fieldset>
 </>:<><p>{error||"Memuat informasi pesanan..."}</p><fieldset className={styles.orderActionFieldset}><legend>Navigasi</legend><nav className={styles.orderActionLinks}><Link href="/orders">Pesanan Saya</Link><span aria-hidden="true">·</span><Link href="/">Kembali ke Toko</Link></nav></fieldset></>}
 </section></main>;
}

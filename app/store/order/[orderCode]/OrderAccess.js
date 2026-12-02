"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {supabase} from "@/lib/supabase";
import {getLocalOrders} from "../../store-orders-db";
import styles from "../../store.module.css";
const labels={pending:"Menunggu pembayaran",paid:"Pembayaran terverifikasi",failed:"Pembayaran gagal",expired:"Waktu pembayaran berakhir",cancelled:"Pesanan dibatalkan"};
const money=v=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(v||0));
export default function OrderAccess({orderCode}){
 const [order,setOrder]=useState(null);const [downloads,setDownloads]=useState([]);const [error,setError]=useState("");const [loading,setLoading]=useState(false);const [loaded,setLoaded]=useState(false);
 useEffect(()=>{let active=true;let timer;
 async function refresh(){try{
  const [{data:{session}},local]=await Promise.all([supabase.auth.getSession(),getLocalOrders()]);
  const current=session?.user&&!session.user.is_anonymous?session.user:null;
  const localOrder=(local||[]).find(x=>x.order_code===orderCode);
  const params=new URLSearchParams();if(localOrder?.customer_phone)params.set("phone",localOrder.customer_phone);else if(localOrder?.customer_email)params.set("email",localOrder.customer_email);
  const headers={};if(current&&session?.access_token)headers.Authorization="Bearer "+session.access_token;
  const r=await fetch("/api/store/orders/"+encodeURIComponent(orderCode)+(params.size?"?"+params.toString():""),{headers,cache:"no-store"});const d=await r.json();
  if(!r.ok)throw new Error(d.error||"Pesanan tidak ditemukan.");
  if(!active)return;setOrder(d.order);
  if(d.order.payment_status==="paid"&&!loaded){setLoading(true);const dl=await fetch("/api/store/download",{method:"POST",headers:{"Content-Type":"application/json",...headers},body:JSON.stringify({orderCode,phone:localOrder?.customer_phone,email:localOrder?.customer_email}),cache:"no-store"});const result=await dl.json();if(active){if(dl.ok)setDownloads(result.downloads||[]);else setError(result.error||"File belum tersedia.");setLoaded(true);setLoading(false);}}
 }catch(e){if(active)setError(e.message||"Informasi pesanan belum dapat dimuat.");}}
 refresh();timer=window.setInterval(refresh,7000);return()=>{active=false;window.clearInterval(timer);};
 },[orderCode,loaded]);
 const grouped=downloads.reduce((acc,file)=>{const key=file.product_title||"Produk digital";(acc[key]||=[]).push(file);return acc;},{});
 return <main className={styles.store}><div className={styles.topline}><Link className={styles.brand} href="/"><span className={styles.brandMark}>DV</span><span>FAMILY <b>STORE</b></span></Link><Link className={styles.secure} href="/orders">PESANAN SAYA</Link></div>
 <section className={styles.bottomNote} style={{maxWidth:760,margin:"70px auto",padding:28}}><span className={styles.eyebrow}>ORDER CONFIRMATION</span><h1 style={{fontSize:"clamp(32px,7vw,48px)",margin:"12px 0"}}>Status <em>pesanan</em></h1><p>Kode pesanan: <strong style={{color:"white"}}>{orderCode}</strong></p>
 {order?<><h2 style={{marginTop:24,fontSize:20}}>{labels[order.payment_status]||"Status belum diketahui"}</h2><p style={{marginTop:8}}>Total: <strong style={{color:"white"}}>{money(order.amount)}</strong></p>{order.payment_status==="paid"?<section style={{marginTop:24}}><h3>Produk dan file unduhan</h3>{loading?<p>Menyiapkan file...</p>:Object.entries(grouped).map(([name,files])=><div key={name} style={{border:"1px solid var(--s-line)",borderRadius:10,padding:15,marginTop:12}}><strong>{name}</strong>{files.map((file,i)=><p key={i} style={{margin:"12px 0 0"}}><a className={styles.heroButton} href={file.url} target="_blank" rel="noopener noreferrer">{file.action==="download"?"Unduh ":"Buka "}{file.title}</a></p>)}</div>)}{error?<p className={styles.error}>{error}</p>:null}</section>:<p style={{marginTop:20}}>Status pembayaran diperbarui otomatis. Setelah pembayaran terverifikasi, file produk akan muncul di sini dan di menu Pesanan Saya.</p>}</>:<p>{error||"Memuat informasi pesanan..."}</p>}
 <p style={{marginTop:28,display:"flex",gap:18,flexWrap:"wrap"}}><Link href="/orders" style={{color:"#f17b89"}}>Lihat Pesanan Saya</Link><Link href="/" style={{color:"#f17b89"}}>Kembali ke toko</Link></p></section></main>;
}

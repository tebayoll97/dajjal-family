"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import styles from "../store.module.css";
import { getLocalOrders, updateLocalOrder } from "../store-orders-db";
const tabs = [
  { id: "all", label: "Semua" }, { id: "pending", label: "Menunggu" },
  { id: "paid", label: "Berhasil" }, { id: "other", label: "Lainnya" },
];
const labels = { pending: "Menunggu pembayaran", paid: "Pembayaran sukses", failed: "Pembayaran gagal", expired: "Kedaluwarsa", cancelled: "Dibatalkan" };
const rupiah = (v) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(v || 0));
export default function StoreOrders() {
  const [orders,setOrders] = useState([]); const [tab,setTab] = useState("all");
  const [loading,setLoading] = useState(true); const [busy,setBusy] = useState("");
  const [error,setError] = useState(""); const [downloads,setDownloads] = useState({});
  const refresh = useCallback(async () => {
    try {
      const local = await getLocalOrders();
      const fresh = await Promise.all(local.map(async (order) => {
        try {
          const response = await fetch("/api/store/orders/" + encodeURIComponent(order.order_code), { cache: "no-store" });
          const data = await response.json();
          if (response.ok && data.order) {
            const merged = { ...order, ...data.order, customer_email: order.customer_email, customer_name: order.customer_name };
            await updateLocalOrder(order.order_code, merged);
            return merged;
          }
        } catch (_) {}
        return order;
      }));
      setOrders(fresh);
    } catch (e) { setError("Riwayat lokal tidak dapat dibaca. " + e.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); const timer = window.setInterval(refresh, 5000); return () => window.clearInterval(timer); }, [refresh]);
  async function cancel(order) {
    if (!window.confirm("Batalkan pesanan " + order.order_code + "?")) return;
    setBusy(order.order_code); setError("");
    try {
      const response = await fetch("/api/store/orders/cancel", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({orderCode:order.order_code,email:order.customer_email}) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || "Pesanan gagal dibatalkan.");
      await updateLocalOrder(order.order_code,{payment_status:"cancelled"});
      await refresh();
    } catch(e) { setError(e.message); }
    finally { setBusy(""); }
  }
  async function download(order) {
    setBusy(order.order_code); setError("");
    try {
      const response = await fetch("/api/store/download",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({orderCode:order.order_code,email:order.customer_email})});
      const result=await response.json(); if(!response.ok) throw new Error(result.error || "Unduhan belum tersedia.");
      setDownloads((old)=>({...old,[order.order_code]:result.downloads || []}));
    } catch(e){setError(e.message);}
    finally{setBusy("");}
  }
  const visible=orders.filter(o=>tab==="all" || (tab==="other" ? ["failed","expired","cancelled"].includes(o.payment_status) : o.payment_status===tab));
  return <main className={styles.store}>
    <div className={styles.topline}><Link className={styles.brand} href="https://store.dajjalfamily.com/"><span className={styles.brandMark}>DF</span><span>DAJJAL <b>STORE</b></span></Link><span className={styles.secure}>ORDER CENTER</span></div>
    <section className={styles.catalog} style={{paddingTop:34,minHeight:"65vh"}}>
      <div className={styles.sectionHead}><div><span className={styles.eyebrow}>GUEST PURCHASES</span><h2>Pesanan saya</h2></div><Link className={styles.heroButton} href="/store">Belanja lagi</Link></div>
      <div style={{display:"flex",gap:7,overflowX:"auto",padding:"8px 0 16px"}}>{tabs.map(t=><button key={t.id} type="button" onClick={()=>setTab(t.id)} aria-pressed={tab===t.id} style={{whiteSpace:"nowrap",border:"1px solid var(--df-border)",borderRadius:8,padding:"9px 13px",background:tab===t.id?"var(--df-primary)":"var(--df-surface)",color:tab===t.id?"var(--df-button-primary-text)":"var(--df-text)"}}>{t.label}</button>)}</div>
      {error?<p className={styles.error}>{error}</p>:null}
      {loading?<p>Memuat riwayat lokal...</p>:visible.length?<div style={{display:"grid",gap:12}}>{visible.map(order=><article key={order.order_code} className={styles.bottomNote} style={{margin:0,padding:18}}>
        <div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap"}}><b>{order.order_code}</b><strong>{labels[order.payment_status] || order.payment_status}</strong></div>
        {(order.items || []).map((item,i)=><p key={i} style={{margin:"10px 0 4px"}}>{item.product_title || "Produk digital"}</p>)}
        <p style={{margin:"5px 0",fontSize:13}}>{rupiah(order.amount)} · {order.created_at ? new Date(order.created_at).toLocaleString("id-ID") : "Tanggal tidak tersedia"}</p>
        {order.payment_status==="pending" && order.redirect_url ? <a className={styles.payButton} href={order.redirect_url}>Lanjutkan pembayaran</a>:null}
        {order.payment_status==="pending"?<button type="button" disabled={busy===order.order_code} onClick={()=>cancel(order)} style={{margin:"8px 0 0",padding:"10px 14px"}}>{busy===order.order_code?"Memproses...":"Batalkan pesanan"}</button>:null}
        {order.payment_status==="paid"?<><button type="button" className={styles.payButton} disabled={busy===order.order_code} onClick={()=>download(order)}>{busy===order.order_code?"Menyiapkan...":"Buka produk & download"}</button>{(downloads[order.order_code]||[]).map((d,i)=><a key={i} className={styles.heroButton} href={d.url} target="_blank" rel="noreferrer">Unduh {d.title}</a>)}</>:null}
      </article>)}</div>:<div className={styles.empty}><h3>Belum ada riwayat di browser ini</h3><p>Pesanan hanya tersimpan pada browser dan perangkat yang digunakan saat pembelian. Jika riwayat hilang, hubungi kami melalui halaman Contact Us dengan kode pesanan atau email transaksi.</p><Link className={styles.heroButton} href="/store">Jelajahi produk</Link></div>}
    </section>
    <footer className={styles.footer}><span>Riwayat tersimpan di browser ini (IndexedDB).</span><span><Link href="https://dajjalfamily.com/id/contact">Contact Us</Link> · <a href={"https://wa.me/6285141320943?text="+encodeURIComponent("Halo DAJJAL FAMILY, saya membutuhkan bantuan terkait pesanan toko.")} target="_blank" rel="noopener noreferrer">WhatsApp</a> · <a href="https://t.me/dajjalf4mily" target="_blank" rel="noopener noreferrer">Telegram</a></span></footer>
  </main>;
}

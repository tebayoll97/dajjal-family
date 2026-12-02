"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import styles from "../../store.module.css";
const labels = { pending: "Menunggu pembayaran", paid: "Pembayaran terverifikasi", failed: "Pembayaran gagal", expired: "Waktu pembayaran berakhir", cancelled: "Pesanan dibatalkan" };
export default function OrderAccess({ orderCode }) {
  const [order, setOrder] = useState(null);
  const [email, setEmail] = useState("");
  const [downloads, setDownloads] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const response = await fetch("/api/store/orders/" + encodeURIComponent(orderCode), { cache: "no-store" });
        const result = await response.json();
        if (active && response.ok) setOrder(result.order);
      } catch (_) {}
    }
    refresh();
    const timer = window.setInterval(refresh, 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [orderCode]);
  async function getDownloads(event) {
    event.preventDefault(); setLoading(true); setError(""); setDownloads([]);
    try {
      const response = await fetch("/api/store/download", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderCode, email }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unduhan belum tersedia.");
      setDownloads(result.downloads || []);
    } catch (downloadError) { setError(downloadError.message); }
    finally { setLoading(false); }
  }
  return (
    <main className={styles.store}>
      <div className={styles.topline}><Link className={styles.brand} href="/"><span className={styles.brandMark}>DF</span><span>DAJJAL <b>STORE</b></span></Link><span className={styles.secure}><span /> ORDER CENTER</span></div>
      <section className={styles.bottomNote} style={{ maxWidth: 650, margin: "90px auto", padding: 32 }}>
        <span className={styles.eyebrow}>ORDER CONFIRMATION</span><h2>Status <em>pesanan</em></h2>
        <p>Kode pesanan: <strong style={{ color: "white" }}>{orderCode}</strong></p>
        {order ? <>
          <h3 style={{ marginTop: 24, fontSize: 17 }}>{labels[order.payment_status] || "Status belum diketahui"}</h3>
          <p style={{ marginTop: 8 }}>Total: <strong style={{ color: "white" }}>{new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(order.amount)}</strong></p>
          {order.payment_status === "paid" ? <form onSubmit={getDownloads} style={{ display: "grid", gap: 12, marginTop: 25 }}>
            <label style={{ display: "grid", gap: 7, fontSize: 12 }}>Email saat checkout
              <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nama@email.com" style={{ minHeight: 44, padding: 10, borderRadius: 6, background: "#0c0b10", border: "1px solid #45404a", color: "white" }} />
            </label>
            <button className={styles.payButton} disabled={loading}>{loading ? "Memeriksa pesanan..." : "Verifikasi & akses unduhan"}</button>
            {error ? <p style={{ color: "#ff8b98", fontSize: 12 }}>{error}</p> : null}
            {downloads.map((item, index) => <a key={index} className={styles.heroButton} href={item.url} target="_blank" rel="noreferrer">Unduh {item.title} ↗</a>)}
          </form> : <p style={{ marginTop: 20 }}>Halaman ini memperbarui status otomatis setiap beberapa detik. Jangan tutup halaman jika pembayaran sedang diproses.</p>}
        </> : <p style={{ marginTop: 20 }}>Memuat informasi pesanan...</p>}
        <p style={{ marginTop: 28 }}><Link href="/" style={{ color: "#f17b89" }}>Kembali ke toko ↗</Link></p>
      </section>
    </main>
  );
}

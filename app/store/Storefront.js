"use client";
import { useState } from "react";
import Link from "next/link";
import { saveLocalOrder } from "./store-orders-db";
import styles from "./store.module.css";
function rupiah(value) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value || 0));
}
export default function Storefront({ products = [] }) {
  const [selected, setSelected] = useState(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function startCheckout(event) {
    event.preventDefault();
    if (!selected || busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/store/checkout", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: selected.id, customerName: name.trim(), customerEmail: email.trim() }),
      });
      const result = await response.json();
      if (!response.ok || !result.redirect_url) throw new Error(result.error || "Checkout belum dapat diproses. Silakan coba lagi.");
      try {
        await saveLocalOrder({ order_code: result.order_code, customer_name: name.trim(), customer_email: email.trim().toLowerCase(), amount: Number(selected.price), currency: "IDR", payment_status: "pending", created_at: new Date().toISOString(), redirect_url: result.redirect_url, items: [{ product_title: selected.title, quantity: 1, line_total: Number(selected.price) }] });
      } catch (storageError) {
        console.warn("DAJJAL STORE local order history could not be saved:", storageError);
        window.alert("Pembayaran tetap dapat dilanjutkan, tetapi riwayat pesanan tidak berhasil disimpan di browser ini. Simpan kode pesanan: " + result.order_code);
      }
      window.location.assign(result.redirect_url);
    } catch (checkoutError) {
      setError(checkoutError.message || "Terjadi kesalahan saat membuat pembayaran."); setBusy(false);
    }
  }
  return (
    <main className={styles.store}>
      <div className={styles.topline}>
        <a className={styles.brand} href="https://dajjalfamily.com"><span className={styles.brandMark}>DF</span><span>DAJJAL <b>STORE</b></span></a>
        <Link className={styles.secure} href="https://store.dajjalfamily.com/orders">Pesanan saya ↗</Link>
      </div>
      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <span className={styles.eyebrow}>DAJJAL FAMILY · DIGITAL COLLECTION</span>
          <h1>Knowledge that moves you <em>forward.</em></h1>
          <p>Temukan panduan, e-book, dan sumber digital yang dirancang untuk memberi manfaat nyata. Pilih produk, bayar dengan aman, lalu akses secara digital.</p>
          <a href="#catalog" className={styles.heroButton}>Jelajahi produk <span>↓</span></a>
        </div>
        <div className={styles.heroVisual} aria-hidden="true">
          <div className={styles.orbit + " " + styles.orbitOne} /><div className={styles.orbit + " " + styles.orbitTwo} />
          <div className={styles.book}><span className={styles.bookKicker}>DF DIGITAL EDITION</span><span className={styles.bookTitle}>IDEAS<br />INTO<br /><i>ACTION.</i></span><span className={styles.bookFoot}>DAJJAL FAMILY</span></div>
          <div className={styles.visualGlow} />
        </div>
      </section>
      <section className={styles.trustStrip} aria-label="Keunggulan toko">
        <div><span>01</span><b>Produk digital</b><small>Tanpa pengiriman fisik</small></div>
        <div><span>02</span><b>Pembayaran aman</b><small>Diproses payment gateway</small></div>
        <div><span>03</span><b>Akses praktis</b><small>Unduh setelah pembayaran terverifikasi</small></div>
      </section>
      <section className={styles.catalog} id="catalog">
        <div className={styles.sectionHead}><div><span className={styles.eyebrow}>THE COLLECTION</span><h2>Produk pilihan</h2></div><span className={styles.count}>{products.length} PRODUK</span></div>
        {products.length ? <div className={styles.grid}>{products.map((product) => (
          <article className={styles.card} key={product.id}>
            <div className={styles.cover}>
              {product.cover_image_url ? <img src={product.cover_image_url} alt={"Cover " + product.title} loading="lazy" /> : <div className={styles.coverFallback}><span>DF / DIGITAL</span><b>{product.title}</b></div>}
              {product.featured ? <span className={styles.featured}>FEATURED</span> : null}
            </div>
            <div className={styles.cardBody}>
              <span className={styles.productType}>{String(product.product_type || "ebook").toUpperCase()}</span>
              <h3>{product.title}</h3>{product.tagline ? <p className={styles.tagline}>{product.tagline}</p> : null}
              <p className={styles.description}>{product.content_summary || product.description}</p>
              <div className={styles.priceRow}><div><strong>{rupiah(product.price)}</strong>{product.compare_at_price ? <del>{rupiah(product.compare_at_price)}</del> : null}</div>
                <button type="button" onClick={() => { setSelected(product); setError(""); }}>Beli sekarang <span>↗</span></button>
              </div>
            </div>
          </article>
        ))}</div> : <div className={styles.empty}><span className={styles.emptyIcon}>＋</span><h3>Koleksi pertama sedang disiapkan</h3><p>Produk digital DAJJAL FAMILY akan ditampilkan di sini setelah diterbitkan.</p></div>}
      </section>
      <section className={styles.bottomNote}><span className={styles.eyebrow}>SIMPLE · SECURE · DIGITAL</span><h2>One purchase.<br /><em>Instant access.</em></h2><p>Pembayaran diverifikasi oleh penyedia pembayaran. File produk disimpan secara privat dan hanya dapat diakses setelah pesanan dinyatakan lunas.</p></section>
      <footer className={styles.footer}><span>© {new Date().getFullYear()} DAJJAL FAMILY</span><span><a href="https://store.dajjalfamily.com/orders">Pesanan saya</a> · <a href="https://dajjalfamily.com/id/contact">Hubungi kami</a> · <a href="https://dajjalfamily.com">DAJJAL FAMILY ↗</a></span></footer>
      {selected ? <div className={styles.modalBackdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setSelected(null); }}>
        <section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="checkout-title">
          <button className={styles.close} type="button" aria-label="Tutup" onClick={() => setSelected(null)} disabled={busy}>×</button>
          <span className={styles.eyebrow}>SECURE CHECKOUT</span><h2 id="checkout-title">Selesaikan pesanan</h2>
          <div className={styles.orderSummary}><span>{selected.title}</span><strong>{rupiah(selected.price)}</strong></div>
          <form onSubmit={startCheckout}>
            <label>Nama lengkap<input value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} autoComplete="name" placeholder="Nama kamu" /></label>
            <label>Email aktif<input value={email} onChange={(event) => setEmail(event.target.value)} required type="email" maxLength={254} autoComplete="email" placeholder="nama@email.com" /></label>
            <p className={styles.emailHint}>Email digunakan sebagai identitas pesanan dan verifikasi akses unduhan. Pastikan alamatnya benar.</p>
            {error ? <p className={styles.error}>{error}</p> : null}
            <button className={styles.payButton} type="submit" disabled={busy}>{busy ? "Menyiapkan pembayaran..." : "Lanjut ke pembayaran · " + rupiah(selected.price)}</button>
            <small className={styles.paymentNote}>Pembayaran diproses secara aman oleh Midtrans. Produk digital tersedia setelah pembayaran terverifikasi.</small>
          </form>
        </section>
      </div> : null}
    </main>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import CheckoutClient from "../CheckoutClient";
import styles from "./bundle.module.css";

const money = (value) => new Intl.NumberFormat("id-ID", {
  style: "currency", currency: "IDR", maximumFractionDigits: 0,
}).format(Number(value || 0));

function ProductCover({ product, compact = false }) {
  return (
    <div className={compact ? styles.coverCompact : styles.cover}>
      {product.cover_image_url
        ? <img src={product.cover_image_url} alt={"Cover " + product.title} loading="lazy" />
        : <div className={styles.coverFallback}><span>DV DIGITAL EDITION</span><strong>{product.title}</strong></div>}
    </div>
  );
}

function ProductCard({ product, onOpen, featured = false }) {
  const description = product.tagline || product.content_summary || product.description || "";
  return (
    <article className={featured ? styles.featuredCard : styles.card}>
      <div className={styles.cardTopline}>
        <span className={featured ? styles.featuredLabel : styles.bundleLabel}>{featured ? "PILIHAN UNGGULAN" : "OSHO BUNDLE"}</span>
        {!featured ? <span className={styles.digitalLabel}>EBOOK DIGITAL</span> : null}
      </div>
      <div className={styles.cardContent}>
        <div className={styles.cardCopy}>
          <h3>{product.title}</h3>
          {description ? <p>{description}</p> : null}
          {product.delivery_files?.length ? <span className={styles.fileCount}>{product.delivery_files.length} file akses tersedia</span> : null}
        </div>
        <div className={styles.priceBlock}>
          <strong>{money(product.price)}</strong>
          {Number(product.compare_at_price) > Number(product.price)
            ? <del>{money(product.compare_at_price)}</del> : null}
        </div>
      </div>
      <button type="button" className={featured ? styles.featuredButton : styles.cardButton} onClick={() => onOpen(product)}>
        {featured ? "Lihat Produk" : "Lihat Paket"} <span aria-hidden="true">↗</span>
      </button>
    </article>
  );
}

export default function BundleLanding({ bundles = [], featured = [] }) {
  const [selected, setSelected] = useState(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  function openProduct(product) {
    setSelected(product);
    setCheckoutOpen(false);
  }

  useEffect(() => {
    if (!selected) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event) => {
      if (event.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [selected]);

  const description = selected?.tagline || selected?.content_summary || selected?.description || "";

  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.heroGlow} aria-hidden="true" />
        <div className={styles.heroInner}>
          <span className={styles.eyebrow}>DV FAMILY STORE <i /> DIGITAL COLLECTION</span>
          <h1>Jelajahi gagasan.<br /><em>Perluas kesadaran.</em></h1>
          <p>Koleksi ebook Osho dalam paket pilihan. Temukan bacaan yang ingin kamu dalami, lalu akses secara digital setelah pembayaran terverifikasi.</p>
          <a className={styles.heroCta} href="#koleksi-bundle">Jelajahi Bundle <span aria-hidden="true">↓</span></a>
          <div className={styles.heroNote}><span /> SATU PEMBELIAN · AKSES DIGITAL</div>
        </div>
        <div className={styles.heroIndex} aria-hidden="true">OSHO / COLLECTION 01</div>
      </section>

      <section className={styles.collection} id="koleksi-bundle">
        <div className={styles.sectionHeading}>
          <div><span className={styles.eyebrow}>THE COLLECTION</span><h2>Paket <em>Osho.</em></h2></div>
          <p>Pilihan koleksi ebook dalam satu paket pembelian.</p>
        </div>
        {bundles.length ? (
          <div className={styles.cardGrid}>
            {bundles.map((product, index) => (
              <div className={styles.cardReveal} style={{ "--card-index": index }} key={product.id}>
                <ProductCard product={product} onOpen={openProduct} />
              </div>
            ))}
          </div>
        ) : (
          <div className={styles.emptyState}><span>COLLECTION IN PROGRESS</span><p>Bundle ebook Osho akan ditampilkan di sini saat tersedia.</p></div>
        )}
      </section>

      {featured.length ? (
        <section className={styles.featuredSection}>
          <div className={styles.featuredHeading}><span className={styles.eyebrow}>A SPECIAL SELECTION</span><h2>Featured <em>edition.</em></h2><p>Satu pilihan unggulan di luar koleksi bundle.</p></div>
          <div className={styles.featuredList}>
            {featured.map((product) => <ProductCard key={product.id} product={product} onOpen={setSelected} featured />)}
          </div>
        </section>
      ) : null}

      <section className={styles.assurance}>
        <span className={styles.eyebrow}>SIMPLE & SECURE</span>
        <p>Pilih paket. Selesaikan pembayaran. Akses file produk melalui Pesanan Saya setelah pembayaran dinyatakan lunas.</p>
        <Link href="/orders">Lihat Pesanan Saya <span aria-hidden="true">↗</span></Link>
      </section>

      {selected ? (
        <div className={styles.modalBackdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
          <section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="bundle-modal-title">
            <div className={styles.modalHeader}><span className={styles.eyebrow}>PRODUCT OVERVIEW</span><button type="button" onClick={() => setSelected(null)} aria-label="Tutup detail">×</button></div>
            <div className={styles.modalBody}>
              {checkoutOpen ? (
                <>
                  <button type="button" className={styles.backToDetail} onClick={() => setCheckoutOpen(false)}>← Kembali ke detail produk</button>
                  <div className={styles.checkoutArea}><CheckoutClient key={selected.id} products={[selected]} mode="direct" embedded compact /></div>
                </>
              ) : (
                <>
                  <div className={styles.modalProduct}>
                    <ProductCover product={selected} />
                    <div className={styles.modalCopy}>
                      <span className={styles.modalLabel}>{selected.catalog_label === "featured" ? "FEATURED EDITION" : "OSHO BUNDLE"}</span>
                      <h2 id="bundle-modal-title">{selected.title}</h2>
                      {description ? <p>{description}</p> : null}
                      {selected.author ? <span className={styles.author}>Penulis: {selected.author}</span> : null}
                    </div>
                  </div>
                  {selected.delivery_files?.length ? (
                    <div className={styles.includedFiles}>
                      <h3>File dalam paket</h3>
                      <ul>{selected.delivery_files.map((file, index) => <li key={file.title + index}><span aria-hidden="true">▤</span>{file.title}</li>)}</ul>
                    </div>
                  ) : null}
                  <div className={styles.modalPrice}><div><span>Total pembelian</span><strong>{money(selected.price)}</strong></div>{Number(selected.compare_at_price) > Number(selected.price) ? <del>{money(selected.compare_at_price)}</del> : null}</div>
                  <button type="button" className={styles.modalBuyButton} onClick={() => setCheckoutOpen(true)}>Beli {selected.catalog_label === "featured" ? "Produk" : "Bundle"} Sekarang <span aria-hidden="true">↗</span></button>
                </>
              )}
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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

function discountPercent(product) { const price=Number(product.price); const compareAt=Number(product.compare_at_price); if (!Number.isFinite(price)||!Number.isFinite(compareAt)||compareAt<=price||compareAt<=0) return 0; return Math.round(((compareAt-price)/compareAt)*100); }

function ProductCard({ product, onOpen, featured = false }) {
  const description = product.tagline || product.content_summary || product.description || "";
  const discount = discountPercent(product);
  return (
    <article className={featured ? styles.featuredCard : styles.card}>
      <div className={styles.cardTopline}>
        <span className={featured ? styles.featuredLabel : styles.bundleLabel}>{featured ? "PILIHAN UNGGULAN" : "OSHO BUNDLE"}</span>
        {!featured ? <span className={styles.digitalLabel}>EBOOK DIGITAL</span> : null}
      </div>
      {!featured ? (
        <>
          <div className={styles.cardArtwork}><ProductCover product={product} compact /></div>
          <div className={styles.bundleCardInfo}>
            <h3>{product.title}</h3>
            <div className={styles.bundlePriceLine}>
              <strong>{money(product.price)}</strong>
              {Number(product.compare_at_price) > Number(product.price) ? <del>{money(product.compare_at_price)}</del> : null}
              {discount > 0 ? <span className={styles.discountBadge}>{discount}% OFF</span> : null}
            </div>
            {description ? <p>{description}</p> : null}
          </div>
          <button type="button" className={styles.cardButton} onClick={() => onOpen(product)}>Lihat Paket <span aria-hidden="true">↗</span></button>
        </>
      ) : (
        <>
          <div className={styles.cardContent}><div className={styles.cardCopy}><h3>{product.title}</h3>{description ? <p>{description}</p> : null}{product.delivery_files?.length ? <span className={styles.fileCount}>{product.delivery_files.length} file akses tersedia</span> : null}</div><div className={styles.priceBlock}><strong>{money(product.price)}</strong>{Number(product.compare_at_price) > Number(product.price) ? <del>{money(product.compare_at_price)}</del> : null}</div></div>
          <button type="button" className={styles.featuredButton} onClick={() => onOpen(product)}>Lihat Produk <span aria-hidden="true">↗</span></button>
        </>
      )}
    </article>
  );
}
function CollectionShowcase({ product, onOpen }) {
  if (!product) return null;
  return (
    <section className={styles.showcase} aria-labelledby="osho-showcase-title">
      <div className={styles.showcaseCopy}>
        <span className={styles.eyebrow}>THE COMPLETE READING COLLECTION</span>
        <span className={styles.showcaseKicker}>SATU PERPUSTAKAAN DIGITAL</span>
        <h2 id="osho-showcase-title">300+ gagasan.<br /><em>Satu perjalanan membaca.</em></h2>
        <p>Jelajahi ratusan ebook Osho berbahasa Indonesia dalam satu koleksi digital. Temukan tema yang menarik perhatianmu, ikuti rasa ingin tahumu, dan pilih bacaan yang ingin kamu dalami.</p>
        <div className={styles.showcaseFacts}>
          <span><strong>300+</strong> E-BOOK</span>
          <i />
          <span><strong>1</strong> KOLEKSI DIGITAL</span>
        </div>
        <div className={styles.showcasePrice}>
          <div><span>HARGA KOLEKSI</span><strong>{money(product.price)}</strong></div>
          {Number(product.compare_at_price) > Number(product.price) ? <del>{money(product.compare_at_price)}</del> : null}
        </div>
        <button type="button" className={styles.showcaseCta} onClick={() => onOpen(product)}>
          <span>LIHAT 300+ KOLEKSI</span><b aria-hidden="true">↗</b>
        </button>
        <small className={styles.showcaseNote}>Akses digital setelah pembayaran terverifikasi.</small>
      </div>
      <button type="button" className={styles.bookStage} onClick={() => onOpen(product)} aria-label="Lihat detail The Osho Collection 300+ ebook">
        <span className={styles.stageHalo} aria-hidden="true" />
        <span className={styles.bookShadow} aria-hidden="true" />
        <span className={`${styles.bookBack} ${styles.bookBackOne}`} aria-hidden="true" />
        <span className={`${styles.bookBack} ${styles.bookBackTwo}`} aria-hidden="true" />
        <span className={styles.bookSpine} aria-hidden="true" />
        <span className={styles.bookFace}>
          {product.cover_image_url
            ? <img src={product.cover_image_url} alt="Cover asli The Osho Collection — 300+ E-book Bahasa Indonesia" />
            : <span className={styles.coverFallback}><span>DV FAMILY STORE</span><strong>THE OSHO COLLECTION</strong></span>}
        </span>
        <span className={styles.bookStageCaption}>300+ E-BOOK · BAHASA INDONESIA</span>
      </button>
    </section>
  );
}

export default function BundleLanding({ bundles = [], featured = [] }) {
  const [selected, setSelected] = useState(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const sliderRef = useRef(null);

  function moveSlider(direction) {
    const slider = sliderRef.current;
    if (!slider) return;
    const firstSlide = slider.querySelector("[data-bundle-slide]");
    const step = firstSlide ? firstSlide.getBoundingClientRect().width + 18 : slider.clientWidth * 0.82;
    slider.scrollBy({ left: direction * step, behavior: "smooth" });
  }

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
  const flagship = bundles.find((product) => /300\+/.test(product.title || ""));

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

      <CollectionShowcase product={flagship} onOpen={openProduct} />

      <section className={styles.collection} id="koleksi-bundle">
        <div className={styles.sectionHeading}>
          <div><span className={styles.eyebrow}>THE COLLECTION</span><h2>Paket <em>Osho.</em></h2></div>
          <p>Pilihan koleksi ebook dalam satu paket pembelian.</p>
        </div>
        {bundles.length ? (
          <>
          <div className={styles.sliderHeader}>
            <span className={styles.sliderHint}>GESER UNTUK MENJELAJAHI PAKET <i aria-hidden="true">→</i></span>
            <div className={styles.sliderControls}>
              <button type="button" onClick={() => moveSlider(-1)} aria-label="Paket sebelumnya">←</button>
              <button type="button" onClick={() => moveSlider(1)} aria-label="Paket berikutnya">→</button>
            </div>
          </div>
          <div className={styles.bundleSlider} ref={sliderRef} aria-label="Daftar paket ebook Osho">
            {bundles.map((product, index) => (
              <div className={styles.bundleSlide} data-bundle-slide key={product.id} style={{ "--card-index": index }}>
                <ProductCard product={product} onOpen={openProduct} />
              </div>
            ))}
          </div>
          </>
        ) : (
          <div className={styles.emptyState}><span>COLLECTION IN PROGRESS</span><p>Bundle ebook Osho akan ditampilkan di sini saat tersedia.</p></div>
        )}
      </section>

      {featured.length ? (
        <section className={styles.featuredSection}>
          <div className={styles.featuredHeading}><span className={styles.eyebrow}>A SPECIAL SELECTION</span><h2>Featured <em>edition.</em></h2><p>Satu pilihan unggulan di luar koleksi bundle.</p></div>
          <div className={styles.featuredList}>
            {featured.map((product) => <ProductCard key={product.id} product={product} onOpen={openProduct} featured />)}
          </div>
        </section>
      ) : null}

      <section className={styles.assurance}>
        <span className={styles.eyebrow}>SIMPLE & SECURE</span>
        <p>Pilih paket. Selesaikan pembayaran. Akses file produk melalui Pesanan Saya setelah pembayaran dinyatakan lunas.</p>
        <Link href="/orders">Lihat Pesanan Saya <span aria-hidden="true">↗</span></Link>
      </section>

      {selected ? createPortal((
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
      ), document.body) : null}
    </main>
  );
}

"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import SvgIcon from "@/app/components/ui/SvgIcon";
import styles from "../store.module.css";
const money = value => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value || 0));
export default function EbookDirectory({ products = [] }) {
  const [tab, setTab] = useState("all");
  const tabs = [{ id: "all", label: "Semua" }, { id: "osho", label: "Osho" }];
  const visible = useMemo(() => tab === "all" ? products : products.filter(product => /osho/i.test([product.title, product.tagline, product.description, product.content_summary].filter(Boolean).join(" "))), [products, tab]);
  return <main className={styles.store}>
    <header className={styles.topline}>
      <Link className={styles.brand} href="/"><span className={styles.brandMark}>DV</span><span>FAMILY <b>STORE</b></span></Link>
      <div className={styles.storeHeaderActions}><Link href="/cart" aria-label="Keranjang"><SvgIcon name="shopping-basket" size="20px"/></Link><a href="https://wa.me/6285141320943" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"><SvgIcon name="message-circle" size="20px"/></a><a href="https://t.me/dajjalf4mily" target="_blank" rel="noopener noreferrer" aria-label="Telegram"><SvgIcon name="send" size="20px"/></a></div>
    </header>
    <section className={styles.directoryHero}>
      <span className={styles.eyebrow}>DIGITAL LIBRARY</span><h1>Koleksi <em>Ebook.</em></h1>
      <p>Temukan bacaan digital pilihan untuk membuka perspektif dan memperkaya wawasan.</p>
    </section>
    <section className={styles.catalog}>
      <div className={styles.sectionHead}><div><span className={styles.eyebrow}>EXPLORE THE COLLECTION</span><h2>Jelajahi koleksi</h2></div><span className={styles.count}>{visible.length} EBOOK</span></div>
      <div className={styles.ebookTabs} role="tablist" aria-label="Jenis koleksi ebook">
        {tabs.map(item => <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} className={tab === item.id ? "is-active" : ""} onClick={() => setTab(item.id)}>{item.label}</button>)}
      </div>
      {visible.length ? <div className={styles.grid}>{visible.map(product => <article className={styles.card} key={product.id}>
        <Link href={"/product/" + encodeURIComponent(product.slug)} className={styles.productCardLink}>
          <div className={styles.cover}>{product.cover_image_url ? <img src={product.cover_image_url} alt={"Cover " + product.title} loading="lazy"/> : <div className={styles.coverFallback}><span>DV DIGITAL EDITION</span><b>{product.title}</b></div>}{product.featured ? <span className={styles.featured}>PILIHAN</span> : null}</div>
          <div className={styles.cardBody}><span className={styles.productType}>EBOOK</span><h3>{product.title}</h3>{product.tagline ? <p className={styles.tagline}>{product.tagline}</p> : null}<p className={styles.description}>{product.content_summary || product.description}</p><div className={styles.priceRow}><strong>{money(product.price)}</strong><span className={styles.secure}>Lihat detail</span></div></div>
        </Link>
      </article>)}</div> : <div className={styles.empty}><SvgIcon name="book-open" size="30px"/><h3>{tab === "osho" ? "Koleksi Osho belum tersedia" : "Koleksi ebook sedang disiapkan"}</h3><p>{tab === "osho" ? "Ebook dengan nama atau keterangan Osho akan muncul di sini." : "Produk ebook pilihan akan segera hadir."}</p></div>}
    </section>
    <footer className={styles.footer}><span>© {new Date().getFullYear()} DV FAMILY STORE</span><span><a href="https://wa.me/6285141320943" target="_blank" rel="noopener noreferrer">WhatsApp</a> · <a href="https://t.me/dajjalf4mily" target="_blank" rel="noopener noreferrer">Telegram</a></span></footer>
  </main>;
}

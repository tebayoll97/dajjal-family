import Link from "next/link";
import styles from "./store.module.css";
import SvgIcon from "@/app/components/ui/SvgIcon";
export default function ComingSoonCategory({ title, description, icon }) {
 return <main className={styles.store}><header className={styles.topline}><Link className={styles.brand} href="/"><span className={styles.brandMark}>DV</span><span>FAMILY <b>STORE</b></span></Link></header><section className={styles.directoryHero}><span className={styles.eyebrow}>DIGITAL COLLECTION</span><div style={{marginTop:18,color:"var(--df-primary)"}}><SvgIcon name={icon} size="36px"/></div><h1>{title}</h1><p>{description}</p><p>Koleksi kategori ini sedang disiapkan. Sementara itu, jelajahi produk digital yang sudah tersedia.</p><Link href="/ebook" className={styles.heroButton}>Jelajahi Ebook</Link></section></main>;
}

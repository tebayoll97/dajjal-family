import Link from "next/link";
import styles from "./store-info.module.css";
import { STORE_WHATSAPP_SUPPORT_URL, STORE_TELEGRAM_URL } from "./store-contact";

const pages = {
  bantuan: { title: "Pusat Bantuan", eyebrow: "CUSTOMER CARE", description: "Temukan panduan dan informasi yang kamu perlukan saat berbelanja di DV FAMILY STORE.", intro: "Kami ingin pengalaman belanjamu terasa jelas dan nyaman. Pilih topik bantuan di bawah ini.", group: "Pusat Bantuan" },
  "cara-pembelian": { title: "Cara Pembelian", eyebrow: "SHOPPING GUIDE", description: "Panduan umum untuk memilih produk dan menyelesaikan pesanan di DV FAMILY STORE.", intro: "Panduan pembelian sedang disusun agar setiap langkah sesuai dengan alur checkout terbaru. Untuk bantuan transaksi yang sedang berlangsung, hubungi tim kami.", group: "Panduan Belanja" },
  "metode-pembayaran": { title: "Metode Pembayaran", eyebrow: "PAYMENT GUIDE", description: "Informasi pembayaran untuk pesanan DV FAMILY STORE.", intro: "Pilihan pembayaran akan ditampilkan pada halaman pembayaran sesuai kanal yang tersedia dari penyedia pembayaran. Ikuti instruksi yang muncul pada halaman tersebut dan pastikan status transaksi telah terverifikasi.", group: "Panduan Belanja" },
  "akses-produk": { title: "Cara Mengakses Produk", eyebrow: "PRODUCT ACCESS", description: "Informasi mengenai akses produk digital setelah pembelian.", intro: "Akses produk mengikuti instruksi yang tersedia pada detail pesanan atau informasi produk. Simpan email yang digunakan saat checkout dan periksa halaman Pesanan Saya untuk informasi pesanan.", group: "Panduan Produk" },
  faq: { title: "Pertanyaan Umum", eyebrow: "FAQ", description: "Jawaban untuk pertanyaan umum seputar belanja di DV FAMILY STORE.", intro: "Halaman ini akan memuat jawaban atas pertanyaan yang paling sering diajukan pembeli. Jika pertanyaanmu belum terjawab, tim dukungan siap membantu.", group: "Pusat Bantuan" },
  "kebijakan-privasi": { title: "Kebijakan Privasi", eyebrow: "PRIVACY", description: "Informasi mengenai pengelolaan data pada DV FAMILY STORE.", intro: "Dokumen kebijakan privasi lengkap sedang disiapkan dan akan menjelaskan data yang diproses, tujuan penggunaan, penyimpanan, serta hak pengguna. Sampai dokumen final diterbitkan, jangan menganggap ringkasan ini sebagai pengganti kebijakan resmi.", group: "Informasi & Legal" },
  "syarat-ketentuan": { title: "Syarat & Ketentuan", eyebrow: "TERMS", description: "Ketentuan penggunaan layanan dan pembelian di DV FAMILY STORE.", intro: "Dokumen syarat dan ketentuan lengkap sedang disiapkan untuk menjelaskan aturan penggunaan toko, pemesanan, pembayaran, akses produk, pembatalan, dan dukungan pelanggan. Dokumen final akan ditampilkan di halaman ini setelah ditinjau.", group: "Informasi & Legal" },
};

const groups = [
  { title: "Belanja & Pembayaran", items: ["cara-pembelian", "metode-pembayaran"] },
  { title: "Produk & Dukungan", items: ["akses-produk", "faq"] },
  { title: "Informasi Legal", items: ["kebijakan-privasi", "syarat-ketentuan"] },
];

export function getStoreInfoMeta(slug) {
  const page = pages[slug] || pages.bantuan;
  return { title: page.title + " — DV FAMILY STORE", description: page.description, alternates: { canonical: "https://store.dajjalfamily.com" + (slug === "bantuan" ? "/bantuan" : "/" + slug) }, robots: { index: slug === "bantuan", follow: true } };
}

export default function StoreInfoPage({ slug = "bantuan" }) {
  const page = pages[slug] || pages.bantuan;
  const isHub = slug === "bantuan";
  return (
    <main className={styles.page}>
      <div className={styles.wrap}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link href="/">Beranda</Link><span aria-hidden="true">/</span>
          {isHub ? <span>Pusat Bantuan</span> : <><Link href="/bantuan">Pusat Bantuan</Link><span aria-hidden="true">/</span><span>{page.title}</span></>}
        </nav>
        <header className={styles.hero}>
          <span className={styles.eyebrow}>{page.eyebrow} <i /></span>
          <h1>{page.title}</h1>
          <p>{page.description}</p>
          <div className={styles.heroNote}><span className={styles.noteIcon}>i</span><span>{isHub ? "Pilih kategori untuk membuka panduan yang kamu butuhkan." : "Informasi ini khusus untuk pelanggan DV FAMILY STORE."}</span></div>
        </header>
        {isHub ? (
          <section className={styles.groups} aria-label="Topik bantuan">
            <div className={styles.sectionHead}><span>SUPPORT DIRECTORY</span><h2>Apa yang ingin kamu cari?</h2><p>Panduan disusun berdasarkan kebutuhan belanja dan penggunaan produk.</p></div>
            <div className={styles.groupGrid}>
              {groups.map((group, index) => (
                <section className={styles.groupCard} key={group.title}>
                  <div className={styles.groupTop}><span>0{index + 1}</span><small>{group.title}</small></div>
                  <div className={styles.linkList}>{group.items.map((key) => <Link href={"/" + key} key={key}><span>{pages[key].title}<small>{pages[key].description}</small></span><b aria-hidden="true">↗</b></Link>)}</div>
                </section>
              ))}
            </div>
          </section>
        ) : (
          <article className={styles.article}>
            <div className={styles.articleTop}><span>{page.group}</span><span className={styles.status}>Pembaruan konten</span></div>
            <h2>{page.title}</h2>
            <p>{page.intro}</p>
            <div className={styles.notice}><strong>Informasi</strong><p>Konten halaman ini akan dilengkapi dan diperiksa sebelum dijadikan panduan atau ketentuan resmi.</p></div>
            <Link className={styles.backLink} href="/bantuan">← Kembali ke Pusat Bantuan</Link>
          </article>
        )}
        <section className={styles.contact}>
          <div><span>NEED MORE HELP?</span><h2>Masih membutuhkan bantuan?</h2><p>Hubungi tim DV FAMILY STORE melalui kanal dukungan resmi.</p></div>
          <div className={styles.contactActions}><a href={STORE_WHATSAPP_SUPPORT_URL} target="_blank" rel="noopener noreferrer">WhatsApp ↗</a><a href={STORE_TELEGRAM_URL} target="_blank" rel="noopener noreferrer">Telegram ↗</a></div>
        </section>
      </div>
    </main>
  );
}

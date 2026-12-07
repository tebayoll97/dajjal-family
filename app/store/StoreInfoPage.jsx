import Link from "next/link";
import styles from "./store-info.module.css";
import { STORE_WHATSAPP_SUPPORT_URL, STORE_TELEGRAM_URL } from "./store-contact";

const pages = {
  bantuan: { title: "Pusat Bantuan", eyebrow: "CUSTOMER CARE", description: "Panduan singkat untuk berbelanja, membayar, dan mengakses produk digital di DV FAMILY STORE.", intro: "Pilih topik yang sesuai dengan kebutuhanmu. Jika kendala belum terjawab, hubungi tim dukungan kami.", group: "Pusat Bantuan" },
  "cara-pembelian": { title: "Cara Pembelian", eyebrow: "SHOPPING GUIDE", description: "Ikuti langkah berikut untuk membeli produk digital di DV FAMILY STORE.", group: "Panduan Belanja",
    sections: [
      { title: "1. Pilih produk", body: "Jelajahi katalog, lalu buka halaman detail produk untuk membaca deskripsi, informasi, dan harga sebelum membeli." },
      { title: "2. Mulai checkout", body: "Tekan Checkout pada halaman produk untuk membeli langsung. Kamu juga bisa menambahkan produk ke keranjang, lalu memilih Lanjut checkout." },
      { title: "3. Periksa data pembeli", body: "Lengkapi nama dan alamat email yang aktif. Pastikan email benar karena data tersebut digunakan dalam informasi pesanan." },
      { title: "4. Selesaikan pembayaran", body: "Lanjutkan ke halaman pembayaran Midtrans, pilih kanal yang tersedia, lalu ikuti instruksi sampai proses pembayaran selesai." },
      { title: "5. Periksa status pesanan", body: "Setelah pembayaran, buka Pesanan Saya atau halaman detail pesanan. Produk digital tersedia setelah status pembayaran terverifikasi." }
    ],
    note: "Jangan melakukan pembayaran berulang jika status pesanan belum berubah. Periksa kembali detail pesanan atau hubungi dukungan dengan kode pesanan."
  },
  "metode-pembayaran": { title: "Metode Pembayaran", eyebrow: "PAYMENT GUIDE", description: "Informasi tentang pilihan pembayaran untuk pesanan DV FAMILY STORE.", group: "Panduan Belanja",
    sections: [
      { title: "Pilihan kanal pembayaran", body: "Pilihan metode yang tersedia ditampilkan langsung pada halaman pembayaran Midtrans. Ketersediaan kanal dapat mengikuti opsi yang ditampilkan saat checkout." },
      { title: "Cara menyelesaikan pembayaran", body: "Pilih metode yang ingin digunakan, kemudian ikuti petunjuk pembayaran yang ditampilkan oleh penyedia pembayaran. Periksa kembali nominal dan informasi transaksi sebelum menyelesaikan pembayaran." },
      { title: "Status pembayaran", body: "Pesanan baru dianggap lunas setelah status pembayaran terverifikasi oleh sistem. Simpan kode pesanan untuk membantu pengecekan jika status belum diperbarui." }
    ],
    note: "Jika halaman pembayaran tertutup atau transaksi belum jelas, buka Pesanan Saya dan periksa status pesanan sebelum mencoba kembali."
  },
  "akses-produk": { title: "Cara Mengakses Produk", eyebrow: "PRODUCT ACCESS", description: "Panduan menemukan produk digital setelah pembayaran berhasil.", group: "Panduan Produk",
    sections: [
      { title: "1. Buka Pesanan Saya", body: "Masuk ke halaman Pesanan Saya dan temukan pesanan yang sudah dibayar. Kamu juga dapat membuka halaman detail menggunakan tautan atau kode pesanan." },
      { title: "2. Pastikan status sudah lunas", body: "Tautan akses produk hanya ditampilkan setelah sistem memverifikasi pembayaran. Jika masih menunggu pembayaran, selesaikan transaksi terlebih dahulu." },
      { title: "3. Buka file produk", body: "Pada pesanan yang telah lunas, pilih tautan file produk. File yang disediakan melalui Google Drive akan terbuka di layanan Google Drive." },
      { title: "4. Simpan informasi pesanan", body: "Simpan kode pesanan dan gunakan email yang sama ketika membutuhkan bantuan terkait pembelian." }
    ],
    note: "Jika tautan file tidak tersedia, tidak dapat dibuka, atau meminta izin akses yang tidak semestinya, jangan membagikan kode pesanan kepada orang lain. Hubungi tim dukungan."
  },
  faq: { title: "Pertanyaan Umum", eyebrow: "FAQ", description: "Jawaban ringkas untuk pertanyaan yang sering muncul saat berbelanja.", group: "Pusat Bantuan",
    faqs: [
      ["Apakah produk di toko ini berbentuk digital?", "Katalog saat ini berfokus pada produk digital seperti e-book. Jenis dan format setiap produk dapat dilihat pada halaman detailnya."],
      ["Bisakah saya membeli langsung dari halaman produk?", "Bisa. Gunakan tombol Checkout pada detail produk. Jika ingin mengumpulkan beberapa produk terlebih dahulu, tambahkan ke keranjang."],
      ["Mengapa pesanan masih menunggu pembayaran?", "Status akan tetap menunggu sampai penyedia pembayaran mengirimkan hasil transaksi dan sistem memverifikasinya. Periksa halaman detail pesanan sebelum mengulangi pembayaran."],
      ["Kapan file produk dapat diakses?", "File ditampilkan setelah pembayaran terverifikasi dan file produk telah tersedia pada pesanan."],
      ["Saya sudah membayar tetapi file belum muncul. Apa yang harus dilakukan?", "Periksa kembali status pesanan. Jika status sudah lunas tetapi file belum tersedia atau tautannya bermasalah, hubungi dukungan dan sertakan kode pesanan."],
      ["Mengapa saya tidak bisa membeli produk yang sama lagi?", "Sistem memeriksa pesanan yang sudah lunas atau masih aktif agar pembelian produk yang sama tidak terduplikasi. Periksa Pesanan Saya untuk melanjutkan atau melihat pesanan sebelumnya."],
      ["Bagaimana cara menghubungi dukungan?", "Gunakan tombol WhatsApp atau Telegram pada bagian bantuan. Sertakan kode pesanan dan jelaskan kendalanya tanpa membagikan kata sandi atau kode rahasia akun."]
    ]
  },
  "kebijakan-privasi": { title: "Kebijakan Privasi", eyebrow: "PRIVACY", description: "Informasi mengenai pengelolaan data pada DV FAMILY STORE.", intro: "Dokumen kebijakan privasi resmi masih dalam proses penyusunan dan peninjauan. Dokumen final perlu menjelaskan secara lengkap jenis data yang diproses, tujuan dan dasar pemrosesan, penyimpanan, pihak penerima data, keamanan, serta hak pengguna.", group: "Informasi & Legal", draft: true },
  "syarat-ketentuan": { title: "Syarat & Ketentuan", eyebrow: "TERMS", description: "Ketentuan penggunaan layanan dan pembelian di DV FAMILY STORE.", intro: "Dokumen syarat dan ketentuan resmi masih dalam proses penyusunan dan peninjauan. Dokumen final perlu memuat aturan penggunaan toko, pemesanan, pembayaran, pengiriman atau akses produk digital, pembatalan, pengembalian dana, batas tanggung jawab, serta mekanisme penyelesaian kendala.", group: "Informasi & Legal", draft: true }
};

const groups = [
  { title: "Belanja & Pembayaran", items: ["cara-pembelian", "metode-pembayaran"] },
  { title: "Produk & Dukungan", items: ["akses-produk", "faq"] },
  { title: "Informasi Legal", items: ["kebijakan-privasi", "syarat-ketentuan"] }
];

export function getStoreInfoMeta(slug) {
  const page = pages[slug] || pages.bantuan;
  return { title: page.title + " — DV FAMILY STORE", description: page.description, alternates: { canonical: "https://store.dajjalfamily.com" + (slug === "bantuan" ? "/bantuan" : "/" + slug) }, robots: { index: slug === "bantuan" || slug === "cara-pembelian" || slug === "metode-pembayaran" || slug === "akses-produk" || slug === "faq", follow: true } };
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
            <div className={styles.articleTop}><span>{page.group}</span><span className={styles.status}>{page.draft ? "Dokumen draf" : "Panduan pelanggan"}</span></div>
            <h2>{page.title}</h2>
            {page.intro ? <p>{page.intro}</p> : null}
            {page.sections ? <div className={styles.steps}>{page.sections.map((item, index) => <section className={styles.step} key={item.title}><span className={styles.stepNumber}>{String(index + 1).padStart(2, "0")}</span><div><h3>{item.title}</h3><p>{item.body}</p></div></section>)}</div> : null}
            {page.faqs ? <div className={styles.faqList}>{page.faqs.map(([question, answer], index) => <details className={styles.faqItem} key={question}><summary><span>{question}</span><b aria-hidden="true">+</b></summary><p>{answer}</p></details>)}</div> : null}
            {page.note ? <div className={styles.notice}><strong>Catatan penting</strong><p>{page.note}</p></div> : null}
            {page.draft ? <div className={styles.notice}><strong>Belum berlaku sebagai dokumen resmi</strong><p>Konten ini merupakan pemberitahuan status penyusunan, bukan kebijakan atau perjanjian final. Ketentuan resmi akan ditampilkan setelah selesai ditinjau.</p></div> : null}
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

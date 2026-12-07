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
  "kebijakan-privasi": { title: "Kebijakan Privasi", eyebrow: "PRIVACY", description: "Penjelasan mengenai data yang diproses saat menggunakan DV FAMILY STORE.", group: "Informasi & Legal",
    intro: "DV FAMILY STORE menghormati privasi pengunjung dan pelanggan. Kebijakan ini menjelaskan data yang diproses ketika kamu menjelajahi toko, membuat pesanan sebagai guest, atau masuk menggunakan akun Google.",
    sections: [
      { title: "1. Pengelola layanan", body: "Layanan toko ini dikelola dengan nama DV FAMILY STORE. Untuk pertanyaan atau permintaan terkait data pribadi, hubungi kami melalui WhatsApp atau Telegram yang tercantum pada halaman ini." },
      { title: "2. Data yang dapat diproses", body: "Untuk pembelian sebagai guest, kami memproses nama dan alamat email yang kamu masukkan saat checkout, serta informasi pesanan seperti kode pesanan, produk, nominal, waktu transaksi, dan status pembayaran. Untuk pengguna yang masuk dengan Google, sistem juga memproses identitas akun yang diperlukan untuk autentikasi, termasuk alamat email dan informasi profil dasar yang tersedia dari akun. Kami juga memproses informasi teknis transaksi yang diterima dari penyedia pembayaran." },
      { title: "3. Keranjang dan penyimpanan pada perangkat", body: "Pada perangkat/browser, DV FAMILY STORE menggunakan IndexedDB untuk menyimpan data keranjang, profil pembeli yang kamu masukkan, dan riwayat pesanan guest agar dapat dibuka kembali pada perangkat yang sama. Data lokal tersebut berada di browser/perangkatmu dan dapat hilang jika data situs atau penyimpanan browser dihapus. Riwayat pesanan guest tertentu dapat disinkronkan ke akun setelah kamu masuk dan proses klaim pesanan berhasil." },
      { title: "4. Tujuan penggunaan data", body: "Data digunakan untuk membuat dan mengelola pesanan, memproses pembayaran, memverifikasi status transaksi, menyediakan akses produk setelah pembayaran terverifikasi, menampilkan riwayat pesanan, mencegah pesanan ganda atau penyalahgunaan, memberikan bantuan pelanggan, serta memenuhi kewajiban hukum yang berlaku." },
      { title: "5. Layanan pihak ketiga", body: "DV FAMILY STORE menggunakan Supabase untuk kebutuhan autentikasi dan penyimpanan data layanan, Midtrans untuk memproses pembayaran, Google sebagai penyedia login Google dan layanan penyimpanan/akses file produk melalui Google Drive, serta Vercel untuk menjalankan situs. Masing-masing penyedia dapat memproses data sesuai fungsi layanannya dan ketentuan privasi mereka. Informasi pembayaran yang diperlukan dikirimkan kepada Midtrans; DV FAMILY STORE tidak meminta kata sandi atau PIN pembayaran milikmu." },
      { title: "6. Akses produk digital", body: "Tautan file produk hanya disediakan melalui sistem pesanan setelah pembayaran dinyatakan lunas/terverifikasi. File tertentu dihosting melalui Google Drive. Saat membuka tautan tersebut, penggunaan layanan Google tunduk pula pada ketentuan dan kebijakan Google." },
      { title: "7. Penyimpanan dan keamanan", body: "Data disimpan selama diperlukan untuk menjalankan pesanan, menyediakan dukungan, menjaga catatan transaksi, menangani sengketa, dan memenuhi kewajiban hukum. Data pada browser guest tersimpan di perangkat sampai dihapus oleh pengguna atau browser. Kami menerapkan pembatasan akses dan langkah pengamanan yang wajar pada sistem yang kami kelola, namun pengiriman dan penyimpanan data melalui internet tidak dapat dijamin bebas dari seluruh risiko." },
      { title: "8. Hak dan pilihan pengguna", body: "Kamu dapat meminta informasi mengenai data pribadi yang diproses, meminta koreksi atas data yang tidak tepat, atau mengajukan permintaan penghapusan/pembatasan pemrosesan sesuai ketentuan hukum. Permintaan dapat memerlukan verifikasi identitas dan dapat dibatasi apabila data masih diperlukan untuk transaksi, keamanan, atau kewajiban hukum. Kamu juga dapat menghapus data lokal browser melalui pengaturan browser, dengan konsekuensi data keranjang atau pesanan guest lokal dapat tidak dapat dipulihkan." },
      { title: "9. Kontak dan perubahan kebijakan", body: "Untuk pertanyaan atau permintaan privasi, hubungi DV FAMILY STORE melalui WhatsApp atau Telegram. Kebijakan ini dapat diperbarui jika fitur, proses, atau ketentuan hukum berubah. Versi terbaru akan ditampilkan pada halaman ini." }
    ],
    note: "Jangan pernah mengirimkan kata sandi Google, kode OTP, PIN, atau informasi rahasia pembayaran kepada siapa pun, termasuk pihak yang mengaku sebagai tim DV FAMILY STORE."
  },
  "syarat-ketentuan": { title: "Syarat & Ketentuan", eyebrow: "TERMS", description: "Ketentuan penggunaan layanan dan pembelian produk digital di DV FAMILY STORE.", group: "Informasi & Legal",
    intro: "Dengan mengakses situs atau melakukan pembelian di DV FAMILY STORE, kamu dianggap telah membaca dan menyetujui ketentuan berikut. Jika tidak menyetujui ketentuan ini, mohon untuk tidak melanjutkan penggunaan layanan.",
    sections: [
      { title: "1. Pengelola dan ruang lingkup", body: "Layanan ini dikelola dengan nama DV FAMILY STORE dan menyediakan katalog serta transaksi produk digital. Ketentuan ini berlaku untuk pengunjung, pelanggan guest, maupun pelanggan yang masuk menggunakan akun Google." },
      { title: "2. Informasi akun dan pembeli", body: "Kamu wajib memberikan nama dan alamat email yang benar, aktif, dan dapat diakses ketika melakukan checkout. Jika menggunakan login Google, pastikan akun yang digunakan adalah akun milikmu dan dapat kamu akses. Kamu bertanggung jawab menjaga keamanan akun serta perangkat yang digunakan." },
      { title: "3. Produk, harga, dan ketersediaan", body: "Informasi, deskripsi, format, dan harga produk ditampilkan pada halaman detail produk. Periksa informasi tersebut sebelum checkout. Ketersediaan produk dan informasi katalog dapat berubah dari waktu ke waktu. Harga yang digunakan untuk transaksi adalah harga yang ditampilkan dan dikonfirmasi pada proses checkout." },
      { title: "4. Pemesanan dan pembayaran", body: "Pesanan dibuat setelah kamu mengirimkan data checkout dan sistem menerima permintaan pemesanan. Pembayaran diproses melalui halaman pembayaran Midtrans. Ikuti instruksi kanal pembayaran yang dipilih dan pastikan nominal serta informasi transaksi sesuai. Pesanan belum dianggap lunas hanya karena halaman pembayaran telah dibuka atau data pesanan telah muncul." },
      { title: "5. Status transaksi", body: "Status pesanan mengikuti informasi transaksi yang diterima dan diverifikasi oleh sistem. Produk digital baru dapat diakses setelah status pembayaran terverifikasi sebagai lunas. Jika status belum berubah, periksa halaman Pesanan Saya atau hubungi dukungan dengan menyertakan kode pesanan." },
      { title: "6. Pengiriman dan akses produk digital", body: "Produk digital tidak dikirim dalam bentuk barang fisik. Setelah pembayaran terverifikasi, tautan atau instruksi akses akan tersedia melalui halaman pesanan sesuai ketersediaan file produk. Sebagian file disimpan melalui Google Drive sehingga kamu mungkin diarahkan ke layanan Google untuk membukanya. Ketersediaan akses bergantung pada ketepatan data pesanan dan kesiapan file yang disediakan." },
      { title: "7. Penggunaan akun guest dan akun Google", body: "Pelanggan guest dapat menyimpan informasi keranjang dan riwayat pesanan pada browser/perangkat yang digunakan. Penyimpanan lokal tersebut tidak otomatis tersedia di perangkat lain. Pelanggan yang masuk dengan Google dapat melihat riwayat yang terkait dengan akun setelah proses autentikasi dan sinkronisasi berhasil. Pastikan menggunakan akun yang sama ketika ingin mengakses riwayat pembelian." },
      { title: "8. Penggunaan layanan secara wajar", body: "Pengguna dilarang melakukan tindakan yang mengganggu keamanan, kestabilan, atau operasional situs; mencoba mengakses data atau pesanan milik orang lain; memanipulasi transaksi; atau memberikan informasi palsu yang dapat merugikan pengguna lain maupun DV FAMILY STORE." },
      { title: "9. Gangguan layanan dan bantuan", body: "Akses situs, layanan pembayaran, autentikasi, atau penyimpanan file dapat mengalami gangguan sementara karena pemeliharaan, kendala jaringan, atau gangguan pada penyedia layanan terkait. Jika mengalami kendala, hubungi tim dukungan dan sertakan kode pesanan serta penjelasan masalah. Jangan sertakan kata sandi, OTP, atau PIN." },
      { title: "10. Perubahan ketentuan dan hukum", body: "DV FAMILY STORE dapat memperbarui ketentuan ini untuk menyesuaikan perubahan layanan atau peraturan. Ketentuan terbaru akan dipublikasikan pada halaman ini. Penggunaan layanan setelah pembaruan berarti kamu menggunakan layanan berdasarkan ketentuan yang berlaku pada saat itu. Ketentuan ini dilaksanakan dengan memperhatikan hukum yang berlaku di Republik Indonesia." }
    ],
    note: "Simpan kode pesanan dan gunakan alamat email yang benar agar proses pemeriksaan transaksi dan bantuan pelanggan dapat dilakukan dengan lebih mudah."
  }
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
            <div className={styles.articleTop}><span>{page.group}</span><span className={styles.status}>{page.draft ? "Dokumen draf" : "Informasi pelanggan"}</span></div>
            <h2>{page.title}</h2>
            {page.intro ? <p>{page.intro}</p> : null}
            {page.sections ? <div className={styles.steps}>{page.sections.map((item, index) => <section className={styles.step} key={item.title}><span className={styles.stepNumber}>{String(index + 1).padStart(2, "0")}</span><div><h3>{item.title}</h3><p>{item.body}</p></div></section>)}</div> : null}
            {page.faqs ? <div className={styles.faqList}>{page.faqs.map(([question, answer], index) => <details className={styles.faqItem} key={question}><summary><span>{question}</span><b aria-hidden="true">+</b></summary><p>{answer}</p></details>)}</div> : null}
            {page.note ? <div className={styles.notice}><strong>Catatan penting</strong><p>{page.note}</p></div> : null}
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

# Tata Cara Upload E-book — DV FAMILY STORE

Dokumen ini menjadi panduan tetap saat menyiapkan produk e-book untuk Admin Store pada repository `tebayoll97/dajjal-family`.

## 1. Alur kerja setiap kali ada e-book baru

1. Pengguna mengunggah file e-book ke percakapan ChatGPT (umumnya PDF).
2. Baca dan analisis file yang benar-benar diunggah. Gunakan isi buku sebagai sumber utama untuk mengenali judul, penulis, bahasa, tema, pokok bahasan, dan jumlah halaman.
3. Jangan mengarang informasi yang tidak didukung file. Jika penulis, penerbit, bahasa, atau jumlah halaman tidak dapat dipastikan, tandai sebagai tidak diketahui dan minta konfirmasi bila kolom perlu diisi.
4. Siapkan nilai untuk setiap kolom pada formulir **Admin Store → Tambah Produk → E-book** sesuai urutan pada bagian 2.
5. Tampilkan hasil dalam bahasa Indonesia. Setiap nilai kolom harus disajikan terpisah dan memiliki tombol **Copy** agar pengguna dapat menyalin satu kolom pada satu waktu. Jangan hanya memberikan satu blok gabungan.
6. Jangan tampilkan atau meminta pengguna mengisi metadata SEO, slug, Open Graph, maupun alt cover. Semua itu dibuat otomatis saat produk diterbitkan.
7. Buat cover e-book berdasarkan isi buku dan spesifikasi pada bagian 3.
8. Jika pengguna meminta AI_WORKSPACE menganalisis atau memproses sebuah e-book, buat cover secara otomatis dalam proses yang sama. Jangan menunggu permintaan cover terpisah dan jangan meminta konfirmasi tambahan untuk membuatnya. Cover wajib mengikuti spesifikasi 3:4 pada bagian 3 dan menjadi bagian dari hasil analisis.
9. Simpan file cover final ke Dropbox pada ` /AI_WORKSPACE/01_PROJECTS/DV_FAMILY_STORE/EBOOK_UPLOAD/03_OUTPUT/[JUDUL-EBOOK]/01_COVER/cover-utama.png` (tanpa spasi setelah backtick pembuka; path sebenarnya diawali `/AI_WORKSPACE`). Buat folder judul dan `01_COVER/` bila belum ada. Gunakan nama folder yang singkat, konsisten, dan aman untuk path; jangan menimpa file yang sudah ada. Pastikan file yang disimpan adalah hasil akhir PNG dengan rasio tepat 3:4, idealnya 1200 × 1600 px.
10. Pengguna mengunggah file PDF ke Google Drive dan mengisi URL Google Drive sendiri pada formulir.
11. ChatGPT mengisi kolom **Nama file / folder** menggunakan nama berkas e-book yang benar-benar diunggah ke percakapan. Jangan meminta pengguna mengirim nama file/folder lagi jika nama berkas unggahan sudah tersedia.
12. Harga jual, harga coret, dan label katalog merupakan keputusan pengguna. ChatGPT tidak perlu menanyakan, meminta konfirmasi, atau menampilkan kolom-kolom tersebut dalam hasil pengisian form.
13. Sebelum diterbitkan, ingatkan pengguna untuk memastikan hak distribusi/penjualan digital atas buku dan terjemahannya.

## 2. Audit formulir Tambah Produk E-book

Berikut kolom yang benar-benar tersedia pada formulir saat diaudit. Urutan mengikuti tampilan formulir.

### Jenis produk
- **Jenis produk:** pilih **E-book**.

### Informasi utama
1. **Judul E-book** — wajib. Ambil dari halaman judul buku. Rapikan kapitalisasi seperlunya tanpa mengubah judul.
2. **Kategori** — wajib. Tulis kategori relevan dalam bahasa Indonesia, dipisahkan koma. Pilih berdasarkan isi buku, bukan dugaan dari judul saja.
3. **Tagline** — opsional. Satu kalimat pendek yang menangkap gagasan utama buku. Jangan membuat klaim yang tidak didukung isi.
4. **Deskripsi singkat** — wajib. Ringkasan ringkas untuk menjelaskan buku kepada calon pembeli. Gunakan bahasa Indonesia yang jelas dan menarik, tetap setia pada isi sumber.
5. **Deskripsi panjang** — wajib. Uraikan isi, tema, pokok bahasan, dan manfaat membaca yang memang dapat disimpulkan dari buku. Boleh memakai paragraf dan daftar topik, tetapi jangan menambahkan fakta yang tidak ada di sumber.

### Informasi tambahan
6. **Penulis / Penerbit** — opsional. Isi nama penulis atau penerbit sesuai informasi yang tercantum pada buku. Jangan menyimpulkan penerbit dari nama seri atau sumber file.
7. **Jumlah halaman** — opsional. Periksa jumlah halaman berkas dan/atau penomoran halaman cetak. Jika keduanya berbeda, jelaskan dasar angka yang dipakai. Jangan menebak.
8. **Bahasa e-book** — pilih salah satu:
   - Bahasa Indonesia
   - English
   - Bilingual (Indonesia & English)
   - Bahasa lainnya

### File dan harga
9. **Format file** — wajib. Umumnya isi `PDF` untuk berkas PDF.
10. **Sumber file utama** — gunakan **Google Drive (file / folder)**.
11. **Nama file / folder** — wajib. Isi menggunakan nama berkas e-book yang diunggah pengguna ke percakapan. Pertahankan nama file dan ekstensi aslinya; jangan mengarang atau mengganti nama.
12. **Cover produk** — wajib. Buat dan siapkan gambar cover sesuai spesifikasi bagian 3. Form menerima JPG, PNG, atau WebP, maksimal 8 MB.

**Kolom yang tidak perlu ditampilkan dalam jawaban ChatGPT:** Harga jual (IDR), Harga coret, Label katalog, dan URL file / folder Google Drive. Kolom-kolom tersebut diisi atau diputuskan sendiri oleh pengguna pada Admin Store.

### Hal yang otomatis
- Slug dibuat otomatis.
- Metadata SEO dibuat otomatis.
- Open Graph dibuat otomatis.
- Alt cover dibuat otomatis.

Jangan tampilkan hal-hal otomatis tersebut sebagai kolom yang perlu diisi pengguna.

## 3. Spesifikasi desain cover e-book

Setiap cover harus dibuat khusus berdasarkan isi e-book, bukan sekadar mengganti judul pada desain lama.

### Teks yang boleh tampil

Hanya tampilkan unsur berikut:
1. **Jenis e-book** — di kiri atas (contoh: `E-BOOK`).
2. **Bahasa Indonesia** — di bagian atas halaman.
3. **Judul** — judul resmi buku.
4. **Penulis** — nama penulis; jika diketahui, tampilkan nama penulis (contoh: `Osho`).
5. **Tagline** — gunakan tagline yang disiapkan untuk kolom produk.
6. **Jumlah halaman** — di kanan bawah (contoh: `166 HALAMAN`).

Jangan menambahkan sinopsis, kalimat promosi, nama toko, subjudul buatan, label dekoratif lain, atau teks tambahan yang tidak diminta. Jika tagline tidak tersedia, minta/siapkan tagline terlebih dahulu; jangan mengisi ruang dengan teks tambahan.

### Penyimpanan file cover

- Simpan cover final di Dropbox: `/AI_WORKSPACE/01_PROJECTS/DV_FAMILY_STORE/EBOOK_UPLOAD/03_OUTPUT/[JUDUL-EBOOK]/01_COVER/cover-utama.png`.
- Satu e-book memiliki folder output sendiri. Buat folder judul dan subfolder `01_COVER/` jika belum tersedia; jangan mencampur aset antarjudul.
- Jangan menimpa file cover yang sudah ada. Jika nama tujuan sudah digunakan, buat nama versi baru atau minta arahan.
- Simpan hanya hasil final yang sudah diperiksa; file sementara/draft tetap berada di `02_WORKING/`.

### Arahan visual
- Rasio wajib 3:4 (lebar:tinggi). Semua cover e-book harus menggunakan kanvas potret dengan perbandingan tepat 3:4, bukan 2:3, 4:5, atau rasio potret lainnya.
- Target ukuran kanvas: **1200 × 1600 px** atau ukuran lain yang mempertahankan rasio tepat 3:4.
- Pastikan hasil akhir tetap 3:4 setelah proses ekspor/pemotongan. Jangan meregangkan gambar untuk memaksakan rasio.
- Sisakan ruang aman di tepi cover untuk seluruh teks penting agar judul, tagline, nama penulis, dan jumlah halaman tidak terpotong saat ditampilkan sebagai thumbnail.
- Rasio dan komposisi berupa cover buku potret.
- Gunakan wajah/karakter penulis jika diminta atau relevan; untuk buku Osho, tampilkan karakter Osho.
- Setiap cover Osho harus memakai ekspresi wajah, arah pandang, pose, sudut kamera, dan komposisi yang berbeda dari cover Osho sebelumnya. Jangan mengulang potret Osho yang menatap ke atas dengan topi rajut gelap dan komposisi wajah besar di sisi kiri seperti cover *Jalan Cinta* sebelumnya.
- Bedakan palet warna dan suasana latar dari cover sebelumnya. Jangan memakai kombinasi merah-crimson/emas yang sama secara otomatis.
- Pilih latar yang mencerminkan tema dan isi buku setelah membaca materi. Contohnya suasana alam, ruang kontemplatif, simbol, atau objek yang memang sesuai dengan isi—bukan ornamen acak.
- Desain sederhana, bersih, mudah dibaca sebagai thumbnail katalog. Utamakan hierarki judul dan keterbacaan.
- Pastikan semua teks tepat ejaan, tidak terpotong, dan tidak tertutup elemen visual.

## 4. Format jawaban ChatGPT untuk setiap e-book

Berikan hasil analisis singkat terlebih dahulu, lalu data formulir satu per satu. Gunakan label yang sama dengan formulir Admin Store.

Untuk setiap kolom yang memiliki nilai, tampilkan:
- Nama kolom.
- Nilai final dalam blok tersendiri.
- Tombol **Copy** yang menyalin hanya nilai kolom tersebut.

Jangan gabungkan semua nilai menjadi satu tombol Copy. Jangan tampilkan atau tanyakan Harga jual (IDR), Harga coret, Label katalog, maupun URL file / folder Google Drive. Pengguna mengurus keempatnya sendiri di Admin Store. Isi kolom Nama file / folder berdasarkan nama file unggahan yang terlihat; jangan meminta pengguna mengonfirmasi ulang jika nama file sudah tersedia.

Setelah seluruh isi form yang menjadi tanggung jawab ChatGPT siap, buat cover sesuai bagian 3. Jangan akhiri jawaban dengan meminta harga, label katalog, atau URL Google Drive.

## 5. Catatan hak distribusi

File yang diunggah ke ChatGPT tidak otomatis berarti pengguna memiliki hak untuk menjual atau mendistribusikannya. Jika buku atau terjemahannya merupakan karya pihak lain, ingatkan pengguna untuk memastikan izin atau hak distribusi digital sebelum menerbitkannya di DV FAMILY STORE.

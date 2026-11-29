"use client";

import { useState } from "react";
import { useLanguage } from "@/app/components/LanguageProvider";
import { Alert, Badge, Button, Card, SectionHeader, SvgIcon, TextField } from "@/app/components/ui";
import styles from "./auto-tap.module.css";

const APK_URL = "https://github.com/tebayoll97/dajjal-family/releases/download/auto-tap-preview/auto-tap.apk";
const APK_RELEASE_PUBLISHED = true;
const BUILD_URL = "https://github.com/tebayoll97/dajjal-family/actions/workflows/build-auto-tap-android.yml";

const COPY = {
  id: {
    eyebrow: "AGENT DAJJAL · ANDROID COMPANION",
    title: "Auto Tap Macro",
    intro: "Kontrol tap mengambang untuk satu titik layar yang kamu pilih sendiri. Atur makro di sini, lalu jalankan dari floating panel di Android.",
    beta: "APK PREVIEW TERSEDIA",
    betaText: "APK preview berhasil dibangun dan diterbitkan dari main. Ini versi debug-signed untuk uji sideload terbatas, belum rilis produksi bertanda tangan resmi.",
    download: "Unduh APK Android",
    buildLink: "Lihat proses build APK",
    unavailable: "APK belum tersedia untuk diunduh.",
    downloadNote: "Link rilis resmi DAJJAL FAMILY · Android 8.0+",
    config: "Konfigurasi makro",
    count: "Jumlah tap",
    countHelp: "Masukkan 1–10.000. Isi 0 untuk tanpa batas.",
    interval: "Interval (ms)",
    intervalHelp: "Jeda antar tap · minimum 250 ms · maksimum 60.000 ms.",
    open: "Kirim pengaturan ke aplikasi",
    openHelp: "Aplikasi pendamping harus sudah terpasang. Jika belum, unduh APK terlebih dahulu.",
    invalid: "Periksa jumlah tap (0–10.000) dan interval (250–60.000 ms).",
    how: "Cara menggunakan",
    steps: [
      "Unduh dan pasang APK DAJJAL FAMILY Auto Tap.",
      "Buka aplikasi, aktifkan izin Display over other apps dan Accessibility.",
      "Kembali ke halaman ini, atur jumlah tap dan interval, lalu kirim pengaturan ke aplikasi.",
      "Buka Darkwar. Geser target silang ke tombol Help, lalu tekan START pada floating panel.",
      "Tekan STOP kapan saja. Makro juga berhenti otomatis setelah jumlah tap tercapai."
    ],
    safety: "Kontrol tetap berada di perangkat. Tap hanya dijalankan setelah kamu mengaktifkan layanan dan menekan START. Gunakan sesuai aturan game dan hentikan jika game menampilkan peringatan.",
    local: "Tidak membutuhkan akun, backend, atau koneksi server untuk menjalankan tap.",
    watermark: "Floating panel aplikasi menampilkan watermark dajjalfamily.com.",
    target: "Titik target",
    targetDesc: "Penanda silang bisa digeser ke posisi tombol Help. Posisi tidak ditentukan otomatis.",
    footer: "DAJJAL FAMILY · FIELD TOOL"
  },
  en: {
    eyebrow: "AGENT DAJJAL · ANDROID COMPANION",
    title: "Auto Tap Macro",
    intro: "A floating tap controller for one screen point you select. Configure the macro here, then run it from the Android floating panel.",
    beta: "APK PREVIEW AVAILABLE",
    betaText: "The preview APK was successfully built and published from main. This is a debug-signed build for controlled sideload testing, not a production-signed release.",
    download: "Download Android APK",
    buildLink: "View APK build workflow",
    unavailable: "The APK is not available for download yet.",
    downloadNote: "Official DAJJAL FAMILY release · Android 8.0+",
    config: "Macro configuration",
    count: "Tap count",
    countHelp: "Enter 1–10,000. Use 0 for unlimited taps.",
    interval: "Interval (ms)",
    intervalHelp: "Delay between taps · minimum 250 ms · maximum 60,000 ms.",
    open: "Send settings to app",
    openHelp: "The companion app must be installed. Download the APK first if needed.",
    invalid: "Check tap count (0–10,000) and interval (250–60,000 ms).",
    how: "How to use",
    steps: [
      "Download and install DAJJAL FAMILY Auto Tap APK.",
      "Open the app and grant Display over other apps and Accessibility permissions.",
      "Return here, configure tap count and interval, then send settings to the app.",
      "Open Darkwar. Drag the crosshair target onto the Help button, then press START on the floating panel.",
      "Press STOP at any time. The macro also stops automatically when the tap limit is reached."
    ],
    safety: "Controls stay on your device. Taps run only after you enable the service and press START. Follow the game's rules and stop if the game displays a warning.",
    local: "No account, backend, or server connection is needed to run taps.",
    watermark: "The floating panel displays the dajjalfamily.com watermark.",
    target: "Tap target",
    targetDesc: "Drag the crosshair marker to the Help button. The target is never detected automatically.",
    footer: "DAJJAL FAMILY · FIELD TOOL"
  }
};

export default function AutoTapClient() {
  const { language } = useLanguage();
  const t = COPY[language] || COPY.id;
  const [count, setCount] = useState("100");
  const [interval, setInterval] = useState("1000");
  const [error, setError] = useState("");

  function sendConfig() {
    const tapCount = Number(count);
    const delay = Number(interval);
    if (!count.trim() || !interval.trim() || !Number.isInteger(tapCount) || tapCount < 0 || tapCount > 10000 ||
        !Number.isInteger(delay) || delay < 250 || delay > 60000) {
      setError(t.invalid);
      return;
    }
    setError("");
    window.location.href = `dajjalautotap://configure?count=${tapCount}&interval=${delay}`;
  }

  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <div className={styles.heroMark}><SvgIcon name="layers" size={25} /></div>
        <div className={styles.heroCopy}>
          <p className="ui-eyebrow">{t.eyebrow}</p>
          <h1 className="ui-heading-h1">{t.title}</h1>
          <p className="ui-subtitle">{t.intro}</p>
        </div>
        <Badge variant="warning">{t.beta}</Badge>
      </header>

      <Alert variant="warning" title={t.beta}>{t.betaText}</Alert>

      <div className={styles.layout}>
        <Card className={styles.configCard}>
          <SectionHeader title={t.config} />
          <div className={styles.fields}>
            <TextField
              label={t.count}
              type="number"
              inputMode="numeric"
              min="0"
              max="10000"
              step="1"
              value={count}
              onChange={(event) => setCount(event.target.value)}
              helpText={t.countHelp}
            />
            <TextField
              label={t.interval}
              type="number"
              inputMode="numeric"
              min="250"
              max="60000"
              step="50"
              value={interval}
              onChange={(event) => setInterval(event.target.value)}
              helpText={t.intervalHelp}
            />
          </div>
          {error ? <Alert variant="danger">{error}</Alert> : null}
          <Button wide onClick={sendConfig}><SvgIcon name="layers" size={17} />{t.open}</Button>
          <p className={styles.helper}>{t.openHelp}</p>
        </Card>

        <Card className={styles.downloadCard}>
          <div className={styles.downloadIcon}><SvgIcon name="download" size={26} /></div>
          <h2>{t.download}</h2>
          <p>{t.downloadNote}</p>
          {APK_RELEASE_PUBLISHED ? (
            <a className={styles.downloadLink} href={APK_URL}>
              {t.download}<SvgIcon name="download" size={16} />
            </a>
          ) : (
            <span className={styles.downloadLink} aria-disabled="true">
              {t.download}<SvgIcon name="download" size={16} />
            </span>
          )}
          <a className={styles.buildLink} href={BUILD_URL} target="_blank" rel="noreferrer">
            {t.buildLink}<SvgIcon name="external" size={14} />
          </a>
          <p className={styles.downloadStatus}>{APK_RELEASE_PUBLISHED ? t.downloadNote : t.unavailable + " " + t.betaText}</p>
        </Card>
      </div>

      <Card className={styles.stepsCard}>
        <SectionHeader title={t.how} />
        <ol className={styles.steps}>
          {t.steps.map((step, index) => <li key={index}><span>{index + 1}</span><p>{step}</p></li>)}
        </ol>
      </Card>

      <div className={styles.infoGrid}>
        <Card className={styles.infoCard}>
          <SvgIcon name="eye" size={21} />
          <h3>{t.target}</h3>
          <p>{t.targetDesc}</p>
        </Card>
        <Card className={styles.infoCard}>
          <SvgIcon name="shield" size={21} />
          <h3>{t.local}</h3>
          <p>{t.safety}</p>
        </Card>
      </div>
      <p className={styles.watermark}>{t.watermark}</p>
      <p className={styles.footer}>{t.footer} · DAJJALFAMILY.COM</p>
    </main>
  );
}

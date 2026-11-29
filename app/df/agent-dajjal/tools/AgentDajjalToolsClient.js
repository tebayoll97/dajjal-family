"use client";

import Link from "next/link";
import { useLanguage } from "@/app/components/LanguageProvider";
import { withLocalePrefix } from "@/lib/localePath";
import { Card, SvgIcon } from "@/app/components/ui";
import styles from "./agent-dajjal-tools.module.css";

const COPY = {
  id: {
    eyebrow: "DAJJAL FAMILY · ON-DEVICE PROCESSING", title: "Agent Dajjal",
    intro: "Kumpulan tools yang berjalan langsung di perangkatmu. File pribadi tidak perlu dikirim ke server.",
    available: "Tersedia", planned: "Segera hadir", beta: "Beta · APK menunggu rilis", open: "Buka tool",
    compressor: "Kompres Gambar", compressorDesc: "Kecilkan ukuran JPG, PNG, dan WebP dengan kontrol kualitas dan dimensi.",
    remover: "Background Remover", removerDesc: "Hapus latar foto orang dengan AI yang berjalan langsung di perangkat.",
    separator: "Pemisah Vokal & Instrumen", separatorDesc: "Pisahkan vokal dan musik pengiring dengan preview hasil sebelum diunduh.",
    autoTap: "Auto Tap Macro", autoTapDesc: "Atur jumlah tap dan interval, lalu jalankan lewat floating control Android.",
    local: "Pemrosesan lokal", privacy: "File tetap di perangkatmu.",
  },
  en: {
    eyebrow: "DAJJAL FAMILY · ON-DEVICE PROCESSING", title: "Agent Dajjal",
    intro: "A collection of tools that run directly on your device. Your private files do not need to be uploaded.",
    available: "Available", planned: "Coming soon", beta: "Beta · APK pending", open: "Open tool",
    compressor: "Image Compressor", compressorDesc: "Reduce JPG, PNG, and WebP file sizes with quality and dimension controls.",
    remover: "Background Remover", removerDesc: "Remove portrait backgrounds with AI running directly on the device.",
    separator: "Vocal & Instrument Separator", separatorDesc: "Separate vocals and backing music, with previews before download.",
    autoTap: "Auto Tap Macro", autoTapDesc: "Set tap count and interval, then run it through the Android floating controller.",
    local: "Local processing", privacy: "Your files stay on your device.",
  },
};

export default function AgentDajjalToolsClient() {
  const { language } = useLanguage();
  const t = COPY[language] || COPY.id;
  const tools = [
    { id: "compressor", icon: "image", title: t.compressor, description: t.compressorDesc, href: withLocalePrefix("/tools/image-compressor", language), ready: true },
    { id: "remover", icon: "image", title: t.remover, description: t.removerDesc, href: withLocalePrefix("/tools/background-remover", language), ready: true },
    { id: "separator", icon: "music", title: t.separator, description: t.separatorDesc, href: withLocalePrefix("/tools/music-separator", language), ready: true },
    { id: "auto-tap", icon: "layers", title: t.autoTap, description: t.autoTapDesc, href: withLocalePrefix("/tools/auto-tap", language), ready: true, status: t.beta },
  ];
  return (
    <main className={styles.page}>
      <header className="ui-page-heading">
        <div className="ui-page-heading-copy">
          <p className="ui-eyebrow">{t.eyebrow}</p>
          <h1 className="ui-heading-h1">{t.title}</h1>
          <p className="ui-subtitle">{t.intro}</p>
        </div>
      </header>
      <div className={styles.grid}>
        {tools.map((tool) => (
          <Link className={styles.link} href={tool.href} key={tool.id}>
            <Card className={styles.toolCard}>
              <div className={styles.toolHead}>
                <span className={styles.toolIcon}><SvgIcon name={tool.icon} size={23} /></span>
                <span className={tool.status ? styles.planned : styles.available}>{tool.status || t.available}</span>
              </div>
              <h2>{tool.title}</h2>
              <p>{tool.description}</p>
              <span className={styles.open}>{t.open}<SvgIcon name="arrow-left" size={15} /></span>
            </Card>
          </Link>
        ))}
      </div>
      <p className={styles.privacy}><SvgIcon name="shield" size={17} />{t.privacy}</p>
    </main>
  );
}

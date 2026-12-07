import SvgIcon from "@/app/components/ui/SvgIcon";
import styles from "./store.module.css";
import { STORE_WHATSAPP_SUPPORT_URL, STORE_TELEGRAM_URL } from "./store-contact";

export default function StoreSupportPanel({ compact = false } = {}) {
  if (compact) {
    return (
      <section className={styles.supportCompact} aria-labelledby="store-support-compact-title">
        <div className={styles.supportCompactHeading}>
          <span className={styles.supportCompactEyebrow}>CUSTOMER SUPPORT</span>
          <strong id="store-support-compact-title">Butuh bantuan pembelian?</strong>
        </div>
        <div className={styles.supportCompactLinks}>
          <a href={STORE_WHATSAPP_SUPPORT_URL} target="_blank" rel="noopener noreferrer" aria-label="Hubungi DV FAMILY STORE melalui WhatsApp"><SvgIcon name="whatsapp" size="18px"/><span>WhatsApp</span></a>
          <a href={STORE_TELEGRAM_URL} target="_blank" rel="noopener noreferrer" aria-label="Hubungi DV FAMILY STORE melalui Telegram"><SvgIcon name="telegram" size="18px"/><span>Telegram</span></a>
        </div>
      </section>
    );
  }
  return (
    <section className={styles.bottomNote} aria-labelledby="store-support-title">
      <span className={styles.eyebrow}>SIMPLE · SECURE · DIGITAL</span>
      <h2 id="store-support-title">One purchase.<br/><em>Instant access.</em></h2>
      <p>Pembayaran diverifikasi oleh penyedia pembayaran. File produk tersedia di menu Pesanan Saya setelah pesanan dinyatakan lunas.</p>
      <div className={styles.supportContact}>
        <div className={styles.supportContactCopy}>
          <strong>Butuh bantuan pembelian?</strong>
          <span>Jika ada kendala dalam pembelian, hubungi akun resmi kami di:</span>
        </div>
        <div className={styles.supportContactLinks}>
          <a className={styles.supportContactWhatsApp} href={STORE_WHATSAPP_SUPPORT_URL} target="_blank" rel="noopener noreferrer">
            <SvgIcon name="whatsapp" size="21px"/>
            <span><strong>WhatsApp</strong><small>Hubungi kami</small></span>
          </a>
          <a className={styles.supportContactTelegram} href={STORE_TELEGRAM_URL} target="_blank" rel="noopener noreferrer">
            <SvgIcon name="telegram" size="21px"/>
            <span><strong>Telegram</strong><small>Hubungi kami</small></span>
          </a>
        </div>
      </div>
    </section>
  );
}

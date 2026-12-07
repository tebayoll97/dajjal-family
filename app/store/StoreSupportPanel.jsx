import SvgIcon from "@/app/components/ui/SvgIcon";
import styles from "./store.module.css";
import { STORE_WHATSAPP_SUPPORT_URL, STORE_TELEGRAM_URL } from "./store-contact";

export default function StoreSupportPanel() {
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

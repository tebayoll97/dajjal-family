import styles from "./store.module.css";

const categoryLabels = {
  service: "Pelayanan",
  osho: "Konten Osho",
  transaction: "Kemudahan Transaksi",
  satisfaction: "Kepuasan Pembeli",
  repeat_purchase: "Pelanggan Berulang",
};

function avatarTone(name) {
  const value = Array.from(String(name || "D")).reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return value % 6;
}

export default function StoreTestimonials({ testimonials = [] }) {
  if (!testimonials.length) return null;

  return (
    <section className={styles.testimonials} aria-labelledby="store-testimonials-title">
      <div className={styles.testimonialsHead}>
        <div>
          <span className={styles.eyebrow}>CUSTOMER REVIEWS</span>
          <h2 id="store-testimonials-title">Ulasan Pelanggan</h2>
          <p>
            Lihat pengalaman pelanggan dalam menggunakan produk dan layanan
          </p>
          <span className={styles.testimonialBrand}>DV FAMILY STORE.</span>
          <span className={styles.testimonialDisclosure}>Konten ulasan ilustratif</span>
        </div>
      </div>
      <div className={styles.testimonialsList}>
        {testimonials.map((item) => (
          <article className={styles.testimonialCard} key={item.id}>
            <div className={styles.testimonialTop}>
              <span className={styles.testimonialAvatar} data-tone={avatarTone(item.name)} aria-hidden="true">
                {String(item.name || "D").trim().charAt(0).toLocaleUpperCase("id-ID")}
              </span>
              <div className={styles.testimonialIdentity}>
                <strong>{item.name}</strong>
                <span>{categoryLabels[item.category] || "Pengalaman"}</span>
              </div>
              <div className={styles.testimonialRating} aria-label={`Rating ${item.rating} dari 5`}>
                {Array.from({ length: 5 }, (_, index) => (
                  <span key={index} data-filled={index < Number(item.rating)} aria-hidden="true">★</span>
                ))}
              </div>
            </div>
            <p className={styles.testimonialContent}>{item.content}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

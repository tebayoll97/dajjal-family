"use client";
import { useCallback, useEffect, useState } from "react";
import styles from "./store-admin.module.css";
const periods = [{ value: 1, label: "1 Hari" }, { value: 7, label: "7 Hari" }, { value: 14, label: "14 Hari" }, { value: 30, label: "30 Hari" }];
const money = value => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value || 0));
const number = value => new Intl.NumberFormat("id-ID").format(Number(value || 0));
const dateLabel = value => new Date(value + "T12:00:00+07:00").toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" });
export default function StoreSalesAnalytics({ token }) {
  const [period, setPeriod] = useState(7); const [data, setData] = useState(null); const [loading, setLoading] = useState(false); const [error, setError] = useState("");
  const load = useCallback(async () => {
    if (!token) return; setLoading(true); setError("");
    try { const response = await fetch("/api/admin/store/analytics?days=" + period, { headers: { Authorization: "Bearer " + token }, cache: "no-store" }); const result = await response.json(); if (!response.ok) throw new Error(result.error || "Analitik penjualan gagal dimuat."); setData(result); }
    catch (err) { setError(err.message || "Analitik penjualan gagal dimuat."); } finally { setLoading(false); }
  }, [token, period]);
  useEffect(() => { load(); }, [load]);
  const summary = data?.summary || {}; const daily = data?.daily || [];
  const maxOrders = Math.max(1, ...daily.map(day => Number(day.success || 0))); const maxRevenue = Math.max(1, ...daily.map(day => Number(day.revenue || 0)));
  return <section className={styles.analytics}>
    <header className={styles.analyticsHero}><span>DV FAMILY STORE</span><h2>Analitik Penjualan</h2><p>Ringkasan performa transaksi dan pendapatan</p>
      <div className={styles.analyticsPeriods} role="group" aria-label="Pilih periode analitik">{periods.map(item => <button key={item.value} type="button" aria-pressed={period === item.value} className={period === item.value ? styles.analyticsPeriodActive : styles.analyticsPeriod} onClick={() => setPeriod(item.value)}>{item.label}</button>)}</div>
      <small>{period === 1 ? "Periode 1 hari terakhir" : "Periode " + period + " hari"} · Waktu Indonesia Barat</small>
    </header>
    {error ? <p className={styles.error}>{error}</p> : null}
    {loading && !data ? <div className={styles.analyticsLoading}>Memuat analitik penjualan...</div> : null}
    {data ? <>
      <section className={styles.analyticsSection}><div className={styles.analyticsSectionHead}><h3>Ringkasan transaksi</h3><button type="button" className={styles.refresh} onClick={load} disabled={loading}>{loading ? "Memuat..." : "Muat ulang"}</button></div>
        <div className={styles.analyticsCards}>
          <article className={styles.analyticsCard} data-tone="success"><div><span className={styles.analyticsIcon}>✓</span> Sukses</div><strong>{number(summary.success)}</strong><small>Pesanan dibayar</small></article>
          <article className={styles.analyticsCard} data-tone="warning"><div><span className={styles.analyticsIcon}>◷</span> Menunggu</div><strong>{number(summary.pending)}</strong><small>Belum dibayar</small></article>
          <article className={styles.analyticsCard} data-tone="danger"><div><span className={styles.analyticsIcon}>×</span> Gagal / Expired</div><strong>{number(summary.failed)}</strong><small>Tidak berhasil</small></article>
          <article className={styles.analyticsCard} data-tone="neutral"><div><span className={styles.analyticsIcon}>▢</span> Total checkout</div><strong>{number(summary.success)}</strong><small>Checkout berhasil</small></article>
        </div>
        <p className={styles.analyticsCancelled}>Pesanan dibatalkan: <b>{number(summary.cancelled)}</b> <span>(ditampilkan terpisah)</span></p>
      </section>
      <section className={styles.analyticsSection}><h3>Pendapatan</h3><div className={styles.analyticsRevenue}><span>Pendapatan dari pesanan sukses</span><strong>{money(summary.revenue)}</strong><small>Rata-rata {money(summary.average_order_value)} per pesanan sukses</small></div></section>
      <section className={styles.analyticsSection}><h3>Tren penjualan harian</h3><p className={styles.analyticsDescription}>Jumlah pesanan sukses dan pendapatan berdasarkan tanggal checkout.</p>
        <div className={styles.analyticsLegend}><span><i data-tone="success" /> Pesanan sukses</span><span><i data-tone="revenue" /> Pendapatan</span></div>
        <div className={styles.analyticsCharts}>
          <div className={styles.analyticsChartBlock}><b>Checkout sukses</b><div className={styles.analyticsBars}>{daily.map(day => <div className={styles.analyticsBarItem} key={day.date}><div className={styles.analyticsBarTrack}><i style={{ height: (Number(day.success || 0) / maxOrders * 100) + "%" }} /></div><small>{dateLabel(day.date)}</small><strong>{number(day.success)}</strong></div>)}</div></div>
          <div className={styles.analyticsChartBlock}><b>Pendapatan harian</b><div className={styles.analyticsBars}>{daily.map(day => <div className={styles.analyticsBarItem} key={day.date}><div className={styles.analyticsBarTrack} data-tone="revenue"><i style={{ height: (Number(day.revenue || 0) / maxRevenue * 100) + "%" }} /></div><small>{dateLabel(day.date)}</small><strong>{money(day.revenue)}</strong></div>)}</div></div>
        </div>
      </section>
      <p className={styles.analyticsFootnote}>Perhitungan menggunakan waktu pembuatan pesanan (WIB). Total checkout hanya menghitung pesanan berstatus sukses.</p>
    </> : null}
  </section>;
}
"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge, Button, Card, EmptyState, SvgIcon, Tabs, TextField } from "@/app/components/ui";

const sourceTabs = [
  { value: "bgb", label: "BGB", icon: "swords" },
  { value: "donation", label: "Donasi", icon: "hand-coins" },
  { value: "vs", label: "Poin VS", icon: "trophy" },
];

const numberFormat = new Intl.NumberFormat("id-ID");

function dateLabel(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value + "T00:00:00Z"));
}

function RankMember({ member, index }) {
  const tier = index < 3 ? "top-" + (index + 1) : "";
  return (
    <div className={"ids-leaderboard-row " + tier}>
      <span className="ids-leaderboard-position">{index < 3 ? <SvgIcon name="medal" size="1.1rem" /> : String(index + 1).padStart(2, "0")}</span>
      <span className="ids-leaderboard-avatar">{member.avatar_url ? <img src={member.avatar_url} alt="" loading="lazy" /> : <SvgIcon name="user" size="1rem" />}</span>
      <span className="ids-leaderboard-name">{member.nickname}<small>{member.alliance_rank}</small></span>
      <strong className="ids-leaderboard-points">{numberFormat.format(member.total_points)} <small>PTS</small></strong>
    </div>
  );
}

export default function IdsRankPanel() {
  const [data, setData] = useState({ ranking: [], history: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [source, setSource] = useState("bgb");
  const [period, setPeriod] = useState("month");
  const [value, setValue] = useState(new Date().toISOString().slice(0,7));

  const load = async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/ids/rank", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Gagal memuat ranking.");
      setData(result);
    } catch (cause) { setError(cause.message || "Gagal memuat ranking."); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);
  const history = useMemo(() => (data.history || []).filter((row) => {
    if (row.source_key !== source) return false;
    if (period === "date") return row.event_date === value;
    if (period === "month") return (row.event_date || "").startsWith(value);
    if (period === "year") return (row.event_date || "").startsWith(value);
    return true;
  }), [data.history, source, period, value]);
  const tabs = sourceTabs.map((tab) => ({ value: tab.value, label: tab.label, content: null }));

  return (
    <section className="ids-section ids-rank-section" aria-labelledby="ids-ranking-title">
      <div className="ids-section-heading">
        <div><p className="ids-eyebrow">IDS ALLIANCE · POINTS</p><h2 id="ids-ranking-title">Leaderboard</h2></div>
        <Badge variant="warning">Akumulatif</Badge>
      </div>
      <Card className="ids-leaderboard-card">
        <div className="ids-leaderboard-heading"><span>RANKING MEMBER</span><span>TOTAL POINTS</span></div>
        {loading ? <div className="ids-feedback-loading">Memuat ranking...</div> : error ? <p className="ids-form-alert" role="alert">{error}</p> : data.ranking.length ? (
          <>
            <div className="ids-leaderboard-podium">{data.ranking.slice(0,3).map((member,index) => <RankMember key={member.id} member={member} index={index} />)}</div>
            <div className="ids-leaderboard-scroll" aria-label="Daftar ranking anggota lainnya">
              {data.ranking.slice(3).map((member,index) => <RankMember key={member.id} member={member} index={index+3} />)}
            </div>
          </>
        ) : <EmptyState title="Belum ada data poin" description="Peringkat akan muncul setelah data OCR pertama disetujui dan dicatat." icon={<SvgIcon name="trophy" size="xl" />} />}
        <div className="ids-leaderboard-footer"><span>{data.ranking.length} anggota aktif</span><Button size="sm" variant="ghost" onClick={load} disabled={loading}><SvgIcon name="refresh-cw" size="sm" /> Perbarui</Button></div>
      </Card>

      <div className="ids-section-heading ids-history-heading">
        <div><p className="ids-eyebrow">POINT LEDGER</p><h2>Riwayat Perolehan Poin</h2></div>
      </div>
      <Card className="ids-point-history-card">
        <div className="ids-point-source-tabs">
          {sourceTabs.map((tab) => <button type="button" key={tab.value} className={source === tab.value ? "is-active" : ""} onClick={() => setSource(tab.value)}><SvgIcon name={tab.icon} size="1rem" />{tab.label}</button>)}
        </div>
        <div className="ids-point-filters">
          <div className="ids-point-period-tabs">
            {[["date","Tanggal"],["month","Bulan"],["year","Tahun"]].map(([key,label]) => <button type="button" key={key} className={period === key ? "is-active" : ""} onClick={() => { setPeriod(key); setValue(key === "year" ? new Date().getFullYear().toString() : key === "month" ? new Date().toISOString().slice(0,7) : new Date().toISOString().slice(0,10)); }}>{label}</button>)}
          </div>
          <TextField aria-label="Filter periode" type={period === "year" ? "number" : period === "month" ? "month" : "date"} value={value} onChange={(event) => setValue(event.target.value)} />
        </div>
        {loading ? <div className="ids-feedback-loading">Memuat riwayat...</div> : history.length ? (
          <div className="ids-point-history-list">{history.map((row) => <div className="ids-point-history-row" key={row.id}><div><strong>{row.reason}</strong><span>{dateLabel(row.event_date)}{row.source_rank ? " · Rank " + row.source_rank : ""}{row.source_score != null ? " · Nilai " + numberFormat.format(row.source_score) : ""}</span></div><b className={row.points_delta < 0 ? "is-negative" : ""}>{row.points_delta > 0 ? "+" : ""}{numberFormat.format(row.points_delta)} pts</b></div>)}</div>
        ) : <EmptyState title="Belum ada riwayat" description="Belum ada transaksi pada kategori dan periode ini." icon={<SvgIcon name="calendar" size="xl" />} />}
      </Card>
      <p className="ids-point-rules-note">Poin dicatat berdasarkan hasil Donasi mingguan, Duel VS mingguan, dan BGB. Total ranking merupakan akumulasi seluruh transaksi.</p>
    </section>
  );
}

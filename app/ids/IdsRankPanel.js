"use client";

import { useEffect, useMemo, useState } from "react";
import { Accordion, Badge, Button, Card, EmptyState, SvgIcon } from "@/app/components/ui";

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
  const [data, setData] = useState({ ranking: [], history: [], bgbMatches: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [source, setSource] = useState("bgb");
  const [weekValue, setWeekValue] = useState("");
  const [bgbTeam, setBgbTeam] = useState("A");
  const [bgbMatchId, setBgbMatchId] = useState("");
  const [deleteMode, setDeleteMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(false);
  const [deleting, setDeleting] = useState(false);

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
  const deleteTransaction = async () => {
    if (!deleteTarget || !selectedIds.length || deleting) return;
    setDeleting(true);
    try {
      const response = await fetch("/api/ids/rank", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete_transactions", transaction_ids: selectedIds }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Gagal menghapus riwayat poin.");
      setDeleteTarget(false);
      setDeleteMode(false);
      setSelectedIds([]);
      await load();
    } catch (cause) { setError(cause.message || "Gagal menghapus riwayat poin."); }
    finally { setDeleting(false); }
  };

  const teamMatches = useMemo(() => (data.bgbMatches || []).filter((match) => match.team_key === bgbTeam), [data.bgbMatches, bgbTeam]);
  const selectedBgbMatchId = teamMatches.some((match) => match.id === bgbMatchId) ? bgbMatchId : (teamMatches[0]?.id || "");
  const history = useMemo(() => (data.history || []).filter((row) => {
    if (row.source_key !== source) return false;
    if (source === "bgb") return Boolean(selectedBgbMatchId) && row.source_ref === selectedBgbMatchId;
    if (!weekValue) return true;
    return row.week_start === weekValue;
  }), [data.history, source, weekValue, selectedBgbMatchId]);
  const formatMatchTime = (match) => new Intl.DateTimeFormat("id-ID", { timeZone: "Etc/GMT+2", dateStyle: "medium", timeStyle: "short" }).format(new Date(match.match_at)) + " · " + match.opponent_name;
  const availableWeeks = data.availableWeeks?.[source] || [...new Map((data.history || []).filter((row) => row.source_key === source && row.week_start).map((row) => [row.week_start, { week_start: row.week_start, week_end: row.week_end }])).values()].sort((a,b)=>b.week_start.localeCompare(a.week_start));

  return (
    <section className="ids-section ids-rank-section" aria-labelledby="ids-ranking-title">
      <div className="ids-section-heading">
        <div><p className="ids-eyebrow">IDS ALLIANCE · POINTS</p><h2 id="ids-ranking-title">Leaderboard</h2></div>
        <Badge variant="warning">Akumulatif</Badge>
      </div>
      <Card className="ids-leaderboard-card">
        <div className="ids-leaderboard-heading"><span>RANKING MEMBER</span><span className="ids-leaderboard-heading-actions"><span>TOTAL POINTS</span>{data.isAdmin ? <button type="button" className={"ids-rank-delete-toggle" + (deleteMode ? " is-active" : "")} aria-label={deleteMode ? "Batalkan mode hapus" : "Pilih riwayat untuk dihapus"} title={deleteMode ? "Batalkan hapus" : "Hapus riwayat poin"} onClick={() => { setDeleteMode((v) => !v); setSelectedIds([]); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2m3 0-.9 14H5.9L5 6m4 4v6m6-6v6"/></svg></button> : null}</span></div>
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
        {source === "bgb" ? (
          <div className="ids-bgb-ledger-filters">
            <div className="ids-bgb-team-tabs" role="tablist" aria-label="Pilih tim BGB">
              {[["A","Tim A"],["B","Tim B"]].map(([team,label]) => <button type="button" role="tab" aria-selected={bgbTeam === team} key={team} className={bgbTeam === team ? "is-active" : ""} onClick={() => { setBgbTeam(team); setBgbMatchId(""); }}>{label}</button>)}
            </div>
            <label className="ids-bgb-match-select"><span>Waktu pertandingan · Tim {bgbTeam}</span>
              <select className="ui-select" aria-label={"Pilih waktu pertandingan Tim " + bgbTeam} value={selectedBgbMatchId} onChange={(event) => setBgbMatchId(event.target.value)}>
                {teamMatches.length ? teamMatches.map((match) => <option key={match.id} value={match.id}>{formatMatchTime(match)}</option>) : <option value="">Belum ada pertandingan terdaftar</option>}
              </select>
            </label>
          </div>
        ) : (
          <div className="ids-point-filters">
            <label className="ids-point-date-select"><span>Pekan perolehan poin</span>
              <select className="ui-select" aria-label="Pilih pekan perolehan poin" value={weekValue} onChange={(event) => setWeekValue(event.target.value)}>
                <option value="">Semua pekan</option>
                {availableWeeks.map((week) => <option key={week.week_start} value={week.week_start}>{dateLabel(week.week_start)} – {dateLabel(week.week_end || week.week_start)}</option>)}
              </select>
            </label>
          </div>
        )}
        {loading ? <div className="ids-feedback-loading">Memuat riwayat...</div> : history.length ? (
          <><div className="ids-point-history-list">{history.map((row) => <div className={"ids-point-history-row" + (selectedIds.includes(row.id) ? " is-selected" : "")} key={row.id}>{deleteMode ? <input className="ids-point-history-check" type="checkbox" aria-label={"Pilih riwayat " + (row.member?.nickname || row.reason)} checked={selectedIds.includes(row.id)} onChange={(event) => setSelectedIds((ids) => event.target.checked ? [...ids, row.id] : ids.filter((id) => id !== row.id))} /> : null}<div className="ids-point-history-copy"><strong>{row.member?.nickname || row.reason}</strong><em>{row.reason}</em><span>{row.source_key === "bgb" && row.bgb_match?.match_at ? new Intl.DateTimeFormat("id-ID", { timeZone: "Etc/GMT+2", dateStyle: "medium", timeStyle: "short" }).format(new Date(row.bgb_match.match_at)) + " · Waktu Server" : dateLabel(row.event_date)}{row.bgb_match ? " · Team " + row.bgb_match.team_key + " vs " + row.bgb_match.opponent_name : ""}{row.source_rank ? " · Rank " + row.source_rank : ""}{row.source_score != null ? " · Nilai " + numberFormat.format(row.source_score) : ""}</span></div><b className={row.points_delta < 0 ? "is-negative" : ""}>{row.points_delta > 0 ? "+" : ""}{numberFormat.format(row.points_delta)} pts</b></div>)}</div>{deleteMode ? <div className="ids-point-delete-selection"><span>{selectedIds.length} riwayat dipilih</span><button type="button" disabled={!selectedIds.length} onClick={() => setDeleteTarget(true)}>Hapus yang dipilih</button></div> : null}</>
        ) : <EmptyState title="Belum ada riwayat" description="Belum ada transaksi pada kategori dan periode ini." icon={<SvgIcon name="calendar" size="xl" />} />}
      </Card>
      {data.isAdmin && deleteTarget ? <div className="ids-point-delete-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !deleting) setDeleteTarget(false); }}>
        <section className="ids-point-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="ids-point-delete-title" aria-describedby="ids-point-delete-description">
          <span className="ids-point-delete-mark"><SvgIcon name="trash-2" size="1.35rem" /></span>
          <h3 id="ids-point-delete-title">Hapus riwayat poin?</h3>
          <p id="ids-point-delete-description">Sebanyak <strong>{selectedIds.length} riwayat transaksi</strong> yang dipilih akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.</p>
          <div className="ids-point-delete-actions">
            <button type="button" className="ids-point-delete-cancel" disabled={deleting} onClick={() => setDeleteTarget(false)}>Tidak</button>
            <button type="button" className="ids-point-delete-confirm" disabled={deleting} onClick={deleteTransaction}>{deleting ? "Menghapus..." : "Ya, hapus"}</button>
          </div>
        </section>
      </div> : null}
      <div className="ids-point-rules">
        <div className="ids-section-heading"><div><p className="ids-eyebrow">POINT SYSTEM</p><h2>Aturan Perolehan Poin</h2></div></div>
        <Accordion className="ids-point-rules-accordion" ariaLabel="Rincian aturan perolehan poin" items={[
          { value: "donation", title: <span className="ids-point-rule-title"><SvgIcon name="hand-coins" size="1.1rem" /> Donasi · Mingguan</span>, content: <div className="ids-point-rule-content"><p>Poin mingguan ditentukan dari peringkat donasi. Peringkat lebih tinggi memperoleh poin lebih besar.</p><div className="ids-point-rule-table"><div><strong>Peringkat</strong><strong>Poin</strong></div><div><span>1</span><b>100</b></div><div><span>2</span><b>90</b></div><div><span>3</span><b>80</b></div><div><span>4–5</span><b>70</b></div><div><span>6–10</span><b>60</b></div><div><span>11–20</span><b>50</b></div><div><span>21–50</span><b>40</b></div><div><span>51–100</span><b>30</b></div></div><ul><li>Donasi di bawah 5.000 memperoleh 10 poin.</li><li>Donasi 0 memperoleh 0 poin.</li><li>Perhitungan mengikuti pekan yang dipilih pada dropdown.</li></ul></div> },
          { value: "vs", title: <span className="ids-point-rule-title"><SvgIcon name="trophy" size="1.1rem" /> Poin VS · Mingguan</span>, content: <div className="ids-point-rule-content"><p>Poin VS dihitung berdasarkan peringkat mingguan dan nilai skor yang tercatat.</p><div className="ids-point-rule-table"><div><strong>Peringkat</strong><strong>Poin</strong></div><div><span>1</span><b>100</b></div><div><span>2</span><b>90</b></div><div><span>3</span><b>80</b></div><div><span>4–5</span><b>70</b></div><div><span>6–10</span><b>60</b></div><div><span>11–20</span><b>50</b></div><div><span>21–50</span><b>40</b></div><div><span>51–100</span><b>30</b></div></div><ul><li>Skor 12.000.000 ke atas: tambahan 20 poin.</li><li>Skor 6.000.000–11.999.999: tambahan 10 poin.</li><li>Skor di bawah 6.000.000: tambahan 0 poin.</li><li>Perhitungan mengikuti pekan yang dipilih pada dropdown.</li></ul></div> },
          { value: "bgb", title: <span className="ids-point-rule-title"><SvgIcon name="swords" size="1.1rem" /> BGB · Per pertandingan</span>, content: <div className="ids-point-rule-content"><p>Poin BGB dihitung setiap pertandingan yang telah diselesaikan. Poin kehadiran dan poin peringkat digabungkan.</p><div className="ids-point-rule-table"><div><strong>Status</strong><strong>Poin</strong></div><div><span>Utama / hadir</span><b>+100</b></div><div><span>Tidak hadir</span><b>−50</b></div></div><p className="ids-point-rule-note">Poin peringkat BGB yang tercatat ditambahkan ke poin kehadiran:</p><div className="ids-point-rule-table"><div><strong>Peringkat</strong><strong>Poin tambahan</strong></div><div><span>1–3</span><b>100 / 90 / 80</b></div><div><span>4–5</span><b>70</b></div><div><span>6–10</span><b>50</b></div><div><span>11–20</span><b>40</b></div><div><span>21–30</span><b>20</b></div></div><p>Contoh: peserta hadir dengan peringkat 4 memperoleh total 170 poin (100 + 70).</p></div> }
        ]} />
        <p className="ids-point-rules-note">Seluruh poin bersifat akumulatif. Setiap transaksi dan hasil OCR tersimpan sebagai riwayat yang dapat ditelusuri.</p>
      </div>
    </section>
  );
}

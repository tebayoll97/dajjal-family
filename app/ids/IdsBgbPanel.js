"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Card, EmptyState, SvgIcon } from "@/app/components/ui";

const ZONE = "Etc/GMT+2";
const rankOrder = { R5: 0, R4: 1, R3: 2, R2: 3, R1: 4 };
function serverDateInputValue() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  return p.year + "-" + p.month + "-" + p.day;
}
function serverInputToIso(value, time) {
  const [y,m,d] = value.split("-").map(Number);
  const [h,min] = time.split(":").map(Number);
  return new Date(Date.UTC(y,m-1,d,h,min) + 2 * 60 * 60 * 1000).toISOString();
}
function formatServerTime(value, language) {
  return new Intl.DateTimeFormat(language === "en" ? "en-GB" : "id-ID", { timeZone: ZONE, dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) + (language === "en" ? " Server Time" : " Waktu Server");
}
const labels = {
  id: { title:"Riwayat Pertandingan BGB", register:"Daftarkan Pemain", date:"Tanggal pertandingan", team:"Tim", opponent:"Aliansi lawan", opponentPlaceholder:"Nama aliansi lawan", submit:"DAFTARKAN", participating:"Ikut", absent:"Tidak", empty:"Belum ada riwayat pertandingan.", edit:"Edit Partisipasi", result:"Edit Hasil", win:"Menang", loss:"Kalah", save:"Simpan perubahan", cancel:"Batal", teamA:"TIM A", teamB:"TIM B", own:"IDS", vs:"VS", completed:"Selesai", scheduled:"Terdaftar", noStatus:"Belum ditentukan", adminOnly:"Daftar peserta hanya dapat diubah admin." },
  en: { title:"BGB Match History", register:"Register Players", date:"Match date", team:"Team", opponent:"Opponent alliance", opponentPlaceholder:"Opponent alliance name", submit:"REGISTER", participating:"Participating", absent:"Not participating", empty:"No match history yet.", edit:"Edit Participation", result:"Edit Result", win:"Win", loss:"Loss", save:"Save changes", cancel:"Cancel", teamA:"TEAM A", teamB:"TEAM B", own:"IDS", vs:"VS", completed:"Completed", scheduled:"Registered", noStatus:"Not set", adminOnly:"Only admins can edit participants." },
};

export default function IdsBgbPanel({ accessToken = "", language = "id" }) {
  const en = language === "en";
  const t = labels[en ? "en" : "id"];
  const [data,setData] = useState({ alliance:null, members:[], matches:[], isAdmin:false });
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [showForm,setShowForm] = useState(false);
  const [matchDate,setMatchDate] = useState(serverDateInputValue);
  const [matchTime,setMatchTime] = useState("");
  const [team,setTeam] = useState("A");
  const [activeHistoryTeam,setActiveHistoryTeam] = useState("A");
  const [opponent,setOpponent] = useState("");
  const [statuses,setStatuses] = useState({});
  const [editing,setEditing] = useState(null);
  const [editStatuses,setEditStatuses] = useState({});

  const headers = useMemo(() => ({ "Content-Type":"application/json", ...(accessToken ? { Authorization:"Bearer "+accessToken } : {}) }), [accessToken]);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/ids/bgb",{cache:"no-store",headers: accessToken ? {Authorization:"Bearer "+accessToken} : {}});
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to load BGB.");
      setData(result);
    } catch (cause) { setError(cause.message || "Unable to load BGB."); }
    finally { setLoading(false); }
  },[accessToken]);
  useEffect(()=>{load();},[load]);

  async function send(body) {
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/ids/bgb",{method:"POST",headers,body:JSON.stringify(body)});
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to save.");
      setNotice(en ? "Saved successfully." : "Berhasil disimpan.");
      setShowForm(false); setEditing(null); await load();
      return true;
    } catch (cause) { setError(cause.message || "Unable to save."); return false; }
    finally { setSaving(false); }
  }

  function openEdit(match) {
    setEditing(match);
    setEditStatuses(Object.fromEntries(match.participants.map((p)=>[p.member_id,p.participation_status || ""])));
  }
  const teamMatches = (key) => {
    const matches = data.matches.filter((match)=>match.team_key===key)
      .sort((a,b)=>new Date(b.created_at || b.match_at)-new Date(a.created_at || a.match_at));
    if (!matches.length) return [];
    return matches[0].status==="completed" ? matches.filter((match)=>match.status==="completed") : [matches[0]];
  };

  return <section className="ids-bgb-management">
    {error ? <p className="ids-form-alert" role="alert">{error}</p> : null}
    {notice ? <p className="ids-form-success" role="status">{notice}</p> : null}
    {data.isAdmin && !showForm ? <div className="ids-bgb-admin-actions"><Button onClick={()=>{setShowForm((v)=>!v);setStatuses({});setMatchDate(serverDateInputValue());setMatchTime("");}}><SvgIcon name="plus" size="sm"/>{t.register}</Button></div> : null}
    {showForm && data.isAdmin ? <Card className="ids-bgb-register-card">
      <div className="ids-bgb-register-heading"><span className="ids-bgb-register-mark"><SvgIcon name="users" size="lg"/></span><div><h2>{t.register}</h2><p>{en?"Set up the current BGB match":"Atur pertandingan BGB saat ini"}</p></div></div>
      <form onSubmit={(event)=>{event.preventDefault();send({action:"create_match",match_at:serverInputToIso(matchDate,matchTime),team_key:team,opponent_name:opponent,participants:data.members.filter((m)=>statuses[m.id]).map((m)=>({member_id:m.id,participation_status:statuses[m.id]}))}).then((ok)=>{if(ok){setOpponent("");setStatuses({});}});}}>
        <div className="ids-bgb-date-time"><label className="ids-bgb-field"><span>{t.date}</span><input type="date" value={matchDate} onChange={(e)=>setMatchDate(e.target.value)} autoFocus required/></label><label className="ids-bgb-field"><span>{en?"Time (Server Time)":"Waktu (Time Server)"}</span><input type="time" value={matchTime} onChange={(e)=>setMatchTime(e.target.value)} required/></label></div>
        <label className="ids-bgb-field"><span>{t.team}</span><select value={team} onChange={(e)=>setTeam(e.target.value)}><option value="A">{t.teamA}</option><option value="B">{t.teamB}</option></select></label>
        <div className="ids-bgb-vs-row"><strong>{t.own}</strong><span>{t.vs}</span><input value={opponent} onChange={(e)=>setOpponent(e.target.value.slice(0,80))} placeholder={t.opponentPlaceholder} maxLength={80} required/></div>
        <h3>{en?"Alliance members":"Anggota aliansi"}</h3>
        <div className="ids-bgb-participant-list">
          {data.members.map((member)=><div className="ids-bgb-participant" key={member.id}>
            <div><strong>{member.nickname}</strong><small>{member.alliance_rank}</small></div>
            <div className="ids-bgb-radio-group">
              <label><input type="radio" name={"new-"+member.id} checked={statuses[member.id]==="participating"} onChange={()=>setStatuses((s)=>({...s,[member.id]:"participating"}))}/>{t.participating}</label>
              <label><input type="radio" name={"new-"+member.id} checked={statuses[member.id]==="not_participating"} onChange={()=>setStatuses((s)=>({...s,[member.id]:"not_participating"}))}/>{t.absent}</label>
            </div>
          </div>)}
        </div>
        <div className="ids-bgb-form-actions"><Button type="submit" disabled={saving||!matchDate||!matchTime||!opponent.trim()||!Object.values(statuses).some(Boolean)} loading={saving}>{t.submit}</Button><Button type="button" variant="ghost" onClick={()=>setShowForm(false)}>{t.cancel}</Button></div>
      </form>
    </Card> : null}
    {!showForm && (loading ? <div className="ids-feedback-loading">Loading...</div> : <>
      <div className="ids-bgb-team-tabs" role="tablist" aria-label={en ? "BGB team history" : "Riwayat tim BGB"}>
        {["A","B"].map((key)=><button key={key} type="button" role="tab" aria-selected={activeHistoryTeam===key} className={activeHistoryTeam===key?"is-active":""} onClick={()=>setActiveHistoryTeam(key)}>{key==="A"?t.teamA:t.teamB}<span>{teamMatches(key).length}</span></button>)}
      </div>
      <Card className="ids-bgb-team-history" key={activeHistoryTeam}>
      {teamMatches(activeHistoryTeam).length ? teamMatches(activeHistoryTeam).map((match)=><article className="ids-bgb-match" key={match.id}>
        <header><div><strong>{t.own} {t.vs} {match.opponent_name}</strong><time>{formatServerTime(match.match_at,language)}</time></div><span className={"ids-bgb-match-status "+(match.status==="completed"?"is-complete":"")}>{match.status==="completed" ? t.completed+" · "+(match.result==="win"?t.win:t.loss):t.scheduled}</span></header>
        <div className="ids-bgb-match-participants">{match.participants.map((p)=><div className="ids-bgb-match-person" key={p.id}><span>{p.nickname_snapshot}<small>{p.rank_snapshot}</small></span><b className={p.participation_status==="participating"?"is-present":p.participation_status==="not_participating"?"is-absent":""}>{p.participation_status==="participating"?t.participating:p.participation_status==="not_participating"?t.absent:t.noStatus}</b></div>)}</div>
        {data.isAdmin ? <div className="ids-bgb-match-actions"><Button size="sm" variant="secondary" onClick={()=>openEdit(match)}>{t.edit}</Button><><Button size="sm" variant="secondary" onClick={()=>send({action:"edit_result",match_id:match.id,result:"win"})}>{t.result}: {t.win}</Button><Button size="sm" variant="secondary" onClick={()=>send({action:"edit_result",match_id:match.id,result:"loss"})}>{t.result}: {t.loss}</Button></></div> : null}
      </article>) : <EmptyState title={activeHistoryTeam==="A"?t.teamA:t.teamB} description={t.empty} icon={<SvgIcon name="users" size="xl"/>}/>}
    </Card></>)}
    {editing && data.isAdmin && !showForm ? <Card className="ids-bgb-edit-card"><h3>{t.edit} · {editing.opponent_name}</h3>
      <div className="ids-bgb-participant-list">{editing.participants.map((p)=><div className="ids-bgb-participant" key={p.id}>
        <div><strong>{p.nickname_snapshot}</strong><small>{p.rank_snapshot}</small></div>
        <div className="ids-bgb-radio-group">
          <label><input type="radio" name={"edit-"+p.member_id} checked={editStatuses[p.member_id]==="participating"} onChange={()=>setEditStatuses((s)=>({...s,[p.member_id]:"participating"}))}/>{t.participating}</label>
          <label><input type="radio" name={"edit-"+p.member_id} checked={editStatuses[p.member_id]==="not_participating"} onChange={()=>setEditStatuses((s)=>({...s,[p.member_id]:"not_participating"}))}/>{t.absent}</label>
        </div>
      </div>)}</div>
      <div className="ids-bgb-form-actions"><Button disabled={saving} loading={saving} onClick={()=>send({action:"edit_participation",match_id:editing.id,participants:editing.participants.map((p)=>({member_id:p.member_id,participation_status:editStatuses[p.member_id] || null}))})}>{t.save}</Button><Button variant="ghost" onClick={()=>setEditing(null)}>{t.cancel}</Button></div>
    </Card> : null}
  </section>;
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Card, EmptyState, SvgIcon } from "@/app/components/ui";

const ZONE = "Etc/GMT+2";
const rankOrder = { R5: 0, R4: 1, R3: 2, R2: 3, R1: 4 };
const MAIN_LIMIT = 20;
const RESERVE_LIMIT = 10;
function participantCounts(participants = []) {
  return participants.reduce((counts, person) => {
    if (["utama", "participating"].includes(person.participation_status)) counts.main += 1;
    if (person.participation_status === "cadangan") counts.reserve += 1;
    return counts;
  }, { main: 0, reserve: 0 });
}
function serverDateInputValue() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  return p.year + "-" + p.month + "-" + p.day;
}
function serverDateTimeInput(value) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(value));
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  return { date: p.year + "-" + p.month + "-" + p.day, time: p.hour + ":" + p.minute };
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
  id: { register:"Daftarkan Pemain", date:"Tanggal pertandingan", team:"Tim", opponentPlaceholder:"Nama aliansi lawan", submit:"DAFTARKAN", participating:"Utama", reserve:"Cadangan", empty:"Belum ada riwayat pertandingan.", edit:"Edit Partisipasi", result:"Hasil Pertandingan", win:"Menang", loss:"Kalah", save:"Simpan perubahan", cancel:"Batal", teamA:"TIM A", teamB:"TIM B", own:"IDS", vs:"VS", completed:"Selesai", scheduled:"Terdaftar", noStatus:"Belum ditentukan", teamsPanel:"Tim BGB", historyPanel:"Riwayat", chooseResult:"Pilih hasil pertandingan", confirmTitle:"Konfirmasi hasil pertandingan", confirmQuestion:"Simpan hasil pertandingan ini?", yes:"Ya", no:"Tidak", teamRosterEmpty:"Belum ada daftar peserta untuk tim ini.", formEditTitle:"Perbarui partisipasi pemain", mainLimit:"Utama", reserveLimit:"Cadangan", participantLimitError:"Maksimal 20 anggota utama dan 10 anggota cadangan." },
  en: { register:"Register Players", date:"Match date", team:"Team", opponentPlaceholder:"Opponent alliance name", submit:"REGISTER", participating:"Main", reserve:"Reserve", empty:"No match history yet.", edit:"Edit Participation", result:"Match Result", win:"Win", loss:"Loss", save:"Save changes", cancel:"Cancel", teamA:"TEAM A", teamB:"TEAM B", own:"IDS", vs:"VS", completed:"Completed", scheduled:"Registered", noStatus:"Not set", teamsPanel:"BGB Teams", historyPanel:"History", chooseResult:"Choose match result", confirmTitle:"Confirm match result", confirmQuestion:"Save this match result?", yes:"Yes", no:"No", teamRosterEmpty:"No registered players for this team yet.", formEditTitle:"Update player participation", mainLimit:"Main", reserveLimit:"Reserve", participantLimitError:"Maximum 20 main members and 10 reserve members." },
};

export default function IdsBgbPanel({ accessToken = "", language = "id" }) {
  const en = language === "en";
  const t = labels[en ? "en" : "id"];
  const [data,setData] = useState({ alliance:null, members:[], matches:[], isAdmin:false });
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [activePanel,setActivePanel] = useState("teams");
  const [activeTeam,setActiveTeam] = useState("A");
  const [showForm,setShowForm] = useState(false);
  const [matchDate,setMatchDate] = useState(serverDateInputValue);
  const [matchTime,setMatchTime] = useState("");
  const [team,setTeam] = useState("A");
  const [opponent,setOpponent] = useState("");
  const [statuses,setStatuses] = useState({});
  const [editing,setEditing] = useState(null);
  const [resultMatch,setResultMatch] = useState(null);
  const [resultChoice,setResultChoice] = useState("");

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

  async function send(body, destination) {
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/ids/bgb",{method:"POST",headers,body:JSON.stringify(body)});
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to save.");
      setNotice(en ? "Saved successfully." : "Berhasil disimpan.");
      setShowForm(false); setEditing(null); setResultMatch(null); setResultChoice("");
      await load();
      if (destination) setActivePanel(destination);
      return true;
    } catch (cause) { setError(cause.message || "Unable to save."); return false; }
    finally { setSaving(false); }
  }

  function openCreate() {
    setEditing(null); setStatuses({}); setMatchDate(serverDateInputValue()); setMatchTime("");
    setTeam(activeTeam); setOpponent(""); setShowForm(true); setError(""); setNotice("");
  }
  function openEdit(match) {
    const dateTime = serverDateTimeInput(match.match_at);
    setEditing(match); setMatchDate(dateTime.date); setMatchTime(dateTime.time);
    setTeam(match.team_key); setOpponent(match.opponent_name);
    setStatuses(Object.fromEntries(match.participants.map((p)=>[p.member_id,p.participation_status || ""])));
    setShowForm(true); setError(""); setNotice("");
  }
  const teamMatches = (key) => data.matches.filter((match)=>match.team_key===key)
    .sort((a,b)=>new Date(b.match_at)-new Date(a.match_at));
  const latestTeamMatch = (key) => teamMatches(key)[0] || null;
  const visibleTeamMatch = (key) => { const matches = teamMatches(key); return matches.find((match) => match.status !== "completed") || matches.find((match) => match.status === "completed") || null; };
  const formMembers = data.members;
  const liveCounts = useMemo(() => participantCounts(Object.entries(statuses).map(([member_id, participation_status]) => ({ member_id, participation_status }))), [statuses]);

  async function submitForm(event) {
    event.preventDefault();
    const participants = formMembers.map((m)=>({member_id:m.id,participation_status:statuses[m.id] || null}));
    const counts = participantCounts(participants);
    if (counts.main > MAIN_LIMIT || counts.reserve > RESERVE_LIMIT) {
      setError(t.participantLimitError);
      return;
    }
    if (editing) {
      await send({action:"edit_participation",match_id:editing.id,participants}, "teams");
    } else {
      await send({action:"create_match",match_at:serverInputToIso(matchDate,matchTime),team_key:team,opponent_name:opponent,participants}, "teams");
    }
  }

  async function confirmResult() {
    if (!resultMatch || !resultChoice) return;
    await send({action:"edit_result",match_id:resultMatch.id,result:resultChoice},"teams");
  }

  return <section className="ids-bgb-management">
    {error ? <p className="ids-form-alert" role="alert">{error}</p> : null}
    {notice ? <p className="ids-form-success" role="status">{notice}</p> : null}
    {data.isAdmin && !showForm && activePanel === "teams" ? <div className="ids-bgb-admin-actions"><Button onClick={openCreate}><SvgIcon name="plus" size="sm"/>{t.register}</Button></div> : null}

    {showForm && data.isAdmin ? <Card className="ids-bgb-register-card">
      <div className="ids-bgb-register-heading"><span className="ids-bgb-register-mark"><SvgIcon name="users" size="lg"/></span><div><h2>{editing ? t.formEditTitle : t.register}</h2><p>{editing ? t.edit + " · " + editing.opponent_name : (en?"Set up the current BGB match":"Atur pertandingan BGB saat ini")}</p></div></div>
      <form onSubmit={submitForm}>
        <div className="ids-bgb-date-time"><label className="ids-bgb-field"><span>{t.date}</span><input type="date" value={matchDate} disabled={Boolean(editing)} onChange={(e)=>setMatchDate(e.target.value)} required/></label><label className="ids-bgb-field"><span>{en?"Time (Server Time)":"Waktu (Time Server)"}</span><input type="time" value={matchTime} disabled={Boolean(editing)} onChange={(e)=>setMatchTime(e.target.value)} required/></label></div>
        <label className="ids-bgb-field"><span>{t.team}</span><select value={team} onChange={(e)=>setTeam(e.target.value)} disabled={Boolean(editing)}><option value="A">{t.teamA}</option><option value="B">{t.teamB}</option></select></label>
        <div className="ids-bgb-vs-row"><strong>{t.own}</strong><span>{t.vs}</span><input value={opponent} onChange={(e)=>setOpponent(e.target.value.slice(0,80))} placeholder={t.opponentPlaceholder} maxLength={80} required disabled={Boolean(editing)}/></div>
        <h3>{en?"Alliance members":"Anggota aliansi"}</h3>
         <div className="ids-bgb-live-counts" aria-live="polite">
           <div className={"ids-bgb-count-chip"+(liveCounts.main>=MAIN_LIMIT?" is-full":"")}><span>{t.mainLimit}</span><strong>{liveCounts.main}/{MAIN_LIMIT}</strong></div>
           <div className={"ids-bgb-count-chip"+(liveCounts.reserve>=RESERVE_LIMIT?" is-full":"")}><span>{t.reserveLimit}</span><strong>{liveCounts.reserve}/{RESERVE_LIMIT}</strong></div>
         </div>
        <div className="ids-bgb-participant-list">
          {formMembers.map((member)=><div className="ids-bgb-participant" key={member.id}>
            <div><strong>{member.nickname}</strong><small>{member.alliance_rank}</small></div>
            <div className="ids-bgb-radio-group ids-bgb-checkbox-group">
              <label><input type="checkbox" checked={statuses[member.id]==="utama"} disabled={saving||(statuses[member.id]!=="utama"&&liveCounts.main>=MAIN_LIMIT)} onChange={()=>setStatuses((s)=>({...s,[member.id]:s[member.id]==="utama"?"":"utama"}))}/>{t.participating}</label>
              <label><input type="checkbox" checked={statuses[member.id]==="cadangan"} disabled={saving||(statuses[member.id]!=="cadangan"&&liveCounts.reserve>=RESERVE_LIMIT)} onChange={()=>setStatuses((s)=>({...s,[member.id]:s[member.id]==="cadangan"?"":"cadangan"}))}/>{t.reserve}</label>
            </div>
          </div>)}
        </div>
        <div className="ids-bgb-form-actions"><Button type="submit" disabled={saving||!matchDate||!matchTime||!opponent.trim()||(!editing && !Object.values(statuses).some(Boolean))} loading={saving}>{editing?t.save:t.submit}</Button><Button type="button" variant="ghost" onClick={()=>{setShowForm(false);setEditing(null);}} disabled={saving}>{t.cancel}</Button></div>
      </form>
    </Card> : null}

    {!showForm && !loading ? <>
      <div className="ids-bgb-team-tabs" role="tablist" aria-label={en?"BGB teams":"Tim BGB"}>
        {["A","B"].map((key)=><button key={key} type="button" role="tab" aria-selected={activeTeam===key} className={activeTeam===key?"is-active":""} onClick={()=>setActiveTeam(key)}>{key==="A"?t.teamA:t.teamB}</button>)}
      </div>
      <Card className="ids-bgb-team-history">
        {visibleTeamMatch(activeTeam) ? (() => { const match = visibleTeamMatch(activeTeam); return <article className="ids-bgb-match">
          <header><div><strong>{t.own} {t.vs} {match.opponent_name}</strong><time>{formatServerTime(match.match_at,language)}</time></div><span className={"ids-bgb-match-status "+(match.status==="completed"?"is-complete":"")}>{match.status==="completed"?t.completed+" · "+(match.result==="win"?t.win:t.loss):t.scheduled}</span></header>
           <div className="ids-bgb-saved-counts" aria-label={en?"Saved participant totals":"Jumlah peserta tersimpan"}><span>{t.mainLimit} <strong>{participantCounts(match.participants).main}/{MAIN_LIMIT}</strong></span><span>{t.reserveLimit} <strong>{participantCounts(match.participants).reserve}/{RESERVE_LIMIT}</strong></span></div>
          <div className="ids-bgb-match-participants">{match.participants.map((p)=><div className="ids-bgb-match-person" key={p.id}><span>{p.nickname_snapshot}<small>{p.rank_snapshot}</small></span><b className={p.participation_status==="utama"?"is-present":p.participation_status==="cadangan"?"is-reserve":""}>{p.participation_status==="utama"?t.participating:p.participation_status==="cadangan"?t.reserve:t.noStatus}</b></div>)}</div>
          {data.isAdmin ? <div className="ids-bgb-match-actions"><Button size="sm" variant="secondary" onClick={()=>openEdit(match)}>{t.edit}</Button>{match.status!=="completed" ? <Button size="sm" onClick={()=>{setResultMatch(match);setResultChoice("");}}>{t.result}</Button> : null}</div> : null}
        </article>; })() : <EmptyState title={activeTeam==="A"?t.teamA:t.teamB} description={t.teamRosterEmpty} icon={<SvgIcon name="users" size="xl"/>}/>}
      </Card>
    </> : null}

    {loading ? <div className="ids-feedback-loading">Loading...</div> : null}

    {resultMatch ? <div className="ids-bgb-dialog-backdrop" role="presentation" onMouseDown={(event)=>{if(event.target===event.currentTarget&&!saving)setResultMatch(null);}}>
      <section className="ids-bgb-result-dialog" role="dialog" aria-modal="true" aria-labelledby="ids-bgb-result-title">
        <div className="ids-bgb-register-heading"><span className="ids-bgb-register-mark"><SvgIcon name="trophy" size="lg"/></span><div><h2 id="ids-bgb-result-title">{t.result}</h2><p>{t.own} {t.vs} {resultMatch.opponent_name}</p></div></div>
        <p className="ids-bgb-dialog-question">{t.chooseResult}</p>
        <div className="ids-bgb-result-options">
          <Button type="button" variant={resultChoice==="win"?"primary":"secondary"} onClick={()=>setResultChoice("win")}>{t.win}</Button>
          <Button type="button" variant={resultChoice==="loss"?"primary":"secondary"} onClick={()=>setResultChoice("loss")}>{t.loss}</Button>
        </div>
        {resultChoice ? <div className="ids-bgb-confirm-box"><strong>{t.confirmTitle}</strong><p>{t.confirmQuestion} <b>{resultChoice==="win"?t.win:t.loss}</b></p><div className="ids-bgb-form-actions"><Button type="button" onClick={confirmResult} disabled={saving} loading={saving}>{t.yes}</Button><Button type="button" variant="ghost" onClick={()=>{setResultMatch(null);setResultChoice("");}} disabled={saving}>{t.no}</Button></div></div> : null}
        <div className="ids-bgb-form-actions"><Button type="button" variant="ghost" onClick={()=>setResultMatch(null)} disabled={saving}>{t.cancel}</Button></div>
      </section>
    </div> : null}
  </section>;
}

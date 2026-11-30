"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Card, EmptyState, SvgIcon, TextField } from "@/app/components/ui";

const RANKS = ["R5", "R4", "R3", "R2", "R1"];
const POSITIONS = [
  { key: "war", label: "War Chief" }, { key: "recruiter", label: "Recruiter" },
  { key: "muse", label: "Muse" }, { key: "butler", label: "Butler" },
];

export default function IdsAdminPanel({ accessToken = "", language = "id", onRosterChange }) {
  const en = language === "en";
  const copy = en ? {
    title:"Alliance management", add:"Add member", nickname:"Player nickname", uid:"Game UID (optional)", rank:"Rank", save:"Save member", saving:"Saving...", loading:"Loading alliance data...",
    attendance:"Quick attendance", event:"Event", date:"Occurrence date", time:"Start time", create:"Create attendance session", present:"Present", absent:"Absent", points:"Points for attendance", choose:"Select an event session",
    empty:"No members yet. Add the first member to start the roster.", noSessions:"No event sessions yet.", saved:"Saved.", failed:"Unable to load or save alliance data.", members:"Members", active:"Active",
    edit:"Edit player", gender:"Gender", male:"Male", female:"Female", unknown:"Not set", hq:"HQ / WT level", profile:"Save profile", move:"Move rank", kick:"Kick member", manual:"Manual points", reason:"Reason", addPoints:"Add points", position:"Special position", lead:"Position holder", assistant:"Assistant / Co-", assign:"Assign position", drive:"Avatar upload requires Google Drive connection.",
  } : {
    title:"Manajemen aliansi", add:"Tambah anggota", nickname:"Nickname pemain", uid:"Game UID (opsional)", rank:"Role", save:"Simpan anggota", saving:"Menyimpan...", loading:"Memuat data aliansi...",
    attendance:"Absensi cepat", event:"Event", date:"Tanggal sesi", time:"Jam mulai", create:"Buat sesi absensi", present:"Hadir", absent:"Tidak hadir", points:"Poin kehadiran", choose:"Pilih sesi event",
    empty:"Belum ada anggota. Tambahkan anggota pertama.", noSessions:"Belum ada sesi event.", saved:"Berhasil disimpan.", failed:"Data aliansi tidak dapat dimuat atau disimpan.", members:"Anggota", active:"Aktif",
    edit:"Edit pemain", gender:"Gender", male:"Laki-laki", female:"Perempuan", unknown:"Belum diatur", hq:"Level HQ / WT", profile:"Simpan profil", move:"Pindah role", kick:"Kick pemain", manual:"Tambah poin manual", reason:"Alasan", addPoints:"Tambahkan poin", position:"Posisi khusus", lead:"Pemegang posisi", assistant:"Asisten / Co-", assign:"Tetapkan posisi", drive:"Upload avatar menunggu koneksi Google Drive.",
  };
  const [data,setData]=useState({members:[],events:[],occurrences:[],attendance:[],positions:[]});
  const [selectedOccurrence,setSelectedOccurrence]=useState(""); const [selectedMemberId,setSelectedMemberId]=useState("");
  const [nickname,setNickname]=useState(""); const [gameUid,setGameUid]=useState(""); const [rank,setRank]=useState("R1");
  const [eventId,setEventId]=useState(""); const [date,setDate]=useState(new Date().toISOString().slice(0,10)); const [time,setTime]=useState("19:00"); const [points,setPoints]=useState("0");
  const [loading,setLoading]=useState(true); const [saving,setSaving]=useState(false); const [error,setError]=useState(""); const [notice,setNotice]=useState("");
  const request=useCallback(async(body)=>{
    const endpoint=!body&&selectedOccurrence?"/api/ids/manage?occurrence_id="+encodeURIComponent(selectedOccurrence):"/api/ids/manage";
    const response=await fetch(endpoint,{method:body?"POST":"GET",cache:"no-store",headers:{...(accessToken?{Authorization:"Bearer "+accessToken}:{}),...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{})});
    const result=await response.json().catch(()=>({})); if(!response.ok||result.storageReady===false)throw new Error(result.error||"storage-not-ready"); return result;
  },[accessToken,selectedOccurrence]);
  const refresh=useCallback(async()=>{setLoading(true);setError("");try{const result=await request();setData(result);if(!selectedOccurrence&&result.occurrences?.[0])setSelectedOccurrence(result.occurrences[0].id);}catch{setError(copy.failed);}finally{setLoading(false);}},[request,copy.failed,selectedOccurrence]);
  useEffect(()=>{if(accessToken)refresh();},[accessToken,refresh]);
  const attendanceMap=useMemo(()=>new Map(data.attendance.map(row=>[row.member_id,row])),[data.attendance]);
  const members=[...data.members].filter(m=>m.status==="active").sort((a,b)=>RANKS.indexOf(a.alliance_rank)-RANKS.indexOf(b.alliance_rank)||b.total_points-a.total_points||a.nickname.localeCompare(b.nickname)); const selectedMember=members.find(member=>member.id===selectedMemberId)||members[0]||null;
  async function submit(action){setSaving(true);setError("");setNotice("");try{await request(action);setNotice(copy.saved);await refresh();await onRosterChange?.();}catch(cause){setError(cause?.message||copy.failed);}finally{setSaving(false);}}
  async function addMember(e){e.preventDefault();if(!nickname.trim())return;await submit({action:"create_member",nickname:nickname.trim(),game_uid:gameUid.trim(),rank});setNickname("");setGameUid("");}
  async function createOccurrence(e){e.preventDefault();if(!eventId||!date||!time)return;const startsAt=new Date(date+"T"+time+":00+07:00").toISOString();const selected=data.events.find(row=>row.id===eventId);const endsAt=selected?.duration_minutes?new Date(Date.parse(startsAt)+selected.duration_minutes*60000).toISOString():null;await submit({action:"create_occurrence",event_id:eventId,starts_at:startsAt,ends_at:endsAt});}
  async function mark(member,present){const reward=Number(points);if(!Number.isInteger(reward)||reward<0||reward>100000){setError(en?"Enter valid points.":"Masukkan poin yang valid.");return;}await submit({action:"mark_attendance",occurrence_id:selectedOccurrence,member_id:member.id,present,points:reward});}
  async function addManual(member,e){e.preventDefault();const fd=new FormData(e.currentTarget);await submit({action:"manual_points",member_id:member.id,points:Number(fd.get("manual_points")),reason:String(fd.get("reason")||"").trim()});e.currentTarget.reset();}
  async function assignPosition(member,e){e.preventDefault();const fd=new FormData(e.currentTarget);await submit({action:"assign_position",member_id:member.id,position_key:fd.get("position_key"),assignment_type:fd.get("assignment_type")});}
  async function kick(member){if(!window.confirm((en?"Kick ":"Kick ")+member.nickname+"?"))return;await submit({action:"kick_member",member_id:member.id});}
  return <section className="ids-admin-panel" aria-labelledby="ids-admin-panel-title">
    <div className="ids-section-heading"><div><p className="ids-eyebrow">IDS ADMIN</p><h2 id="ids-admin-panel-title">{copy.title}</h2></div></div>
    {error?<p className="ids-form-alert" role="alert">{error}</p>:null}{notice?<p className="ids-form-success" role="status">{notice}</p>:null}
    <Card className="ids-admin-card ids-admin-card--add"><h3>{copy.add}</h3><form className="ids-admin-form" onSubmit={addMember}>
      <TextField label={copy.nickname} value={nickname} onChange={e=>setNickname(e.target.value.slice(0,40))} maxLength={40} required/>
      <TextField label={copy.uid} value={gameUid} onChange={e=>setGameUid(e.target.value.slice(0,80))} maxLength={80}/>
      <TextField as="select" label={copy.rank} value={rank} onChange={e=>setRank(e.target.value)}>{RANKS.map(v=><option key={v}>{v}</option>)}</TextField>
      <Button type="submit" wide disabled={saving||!accessToken} loading={saving}>{copy.save}</Button>
    </form></Card>

  </section>;
}

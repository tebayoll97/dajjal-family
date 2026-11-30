"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Card, EmptyState, ErrorState, SvgIcon, TextField } from "@/app/components/ui";

const RANKS = ["R5", "R4", "R3", "R2", "R1"];

export default function IdsAdminPanel({ accessToken = "", language = "id" }) {
  const en = language === "en";
  const copy = en ? {
    title: "Alliance management", add: "Add member", nickname: "Player nickname", uid: "Game UID (optional)",
    rank: "Rank", save: "Save member", saving: "Saving...", loading: "Loading alliance data...",
    attendance: "Quick attendance", event: "Event", date: "Occurrence date", time: "Start time",
    create: "Create attendance session", present: "Present", absent: "Absent", points: "Points for attendance",
    choose: "Select an event session", empty: "No members yet. Add the first member to start the roster.",
    noSessions: "No event sessions yet. Create one to open quick attendance.", saved: "Saved.",
    failed: "Unable to load or save alliance data.", members: "Members", active: "Active",
  } : {
    title: "Manajemen aliansi", add: "Tambah anggota", nickname: "Nickname pemain", uid: "Game UID (opsional)",
    rank: "Role", save: "Simpan anggota", saving: "Menyimpan...", loading: "Memuat data aliansi...",
    attendance: "Absensi cepat", event: "Event", date: "Tanggal sesi", time: "Jam mulai",
    create: "Buat sesi absensi", present: "Hadir", absent: "Tidak hadir", points: "Poin kehadiran",
    choose: "Pilih sesi event", empty: "Belum ada anggota. Tambahkan anggota pertama untuk memulai roster.",
    noSessions: "Belum ada sesi event. Buat sesi untuk membuka absensi cepat.", saved: "Berhasil disimpan.",
    failed: "Data aliansi tidak dapat dimuat atau disimpan.", members: "Anggota", active: "Aktif",
  };
  const [data, setData] = useState({ members: [], events: [], occurrences: [], attendance: [] });
  const [selectedOccurrence, setSelectedOccurrence] = useState("");
  const [nickname, setNickname] = useState("");
  const [gameUid, setGameUid] = useState("");
  const [rank, setRank] = useState("R1");
  const [eventId, setEventId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState("19:00");
  const [points, setPoints] = useState("0");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const request = useCallback(async (body) => {
    const endpoint = !body && selectedOccurrence ? "/api/ids/manage?occurrence_id=" + encodeURIComponent(selectedOccurrence) : "/api/ids/manage";
    const response = await fetch(endpoint, {
      method: body ? "POST" : "GET",
      cache: "no-store",
      headers: {
        ...(accessToken ? { Authorization: "Bearer " + accessToken } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.storageReady === false) throw new Error(result.error || "storage-not-ready");
    return result;
  }, [accessToken, selectedOccurrence]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await request();
      setData(result);
      if (!selectedOccurrence && result.occurrences?.[0]) setSelectedOccurrence(result.occurrences[0].id);
    } catch {
      setError(copy.failed);
    } finally {
      setLoading(false);
    }
  }, [request, copy.failed, selectedOccurrence]);

  useEffect(() => { if (accessToken) refresh(); }, [accessToken, refresh]);

  const attendanceMap = useMemo(() => new Map(data.attendance.map((row) => [row.member_id, row])), [data.attendance]);
  const selectedSession = data.occurrences.find((row) => row.id === selectedOccurrence);
  const activeMembers = data.members.filter((member) => member.status === "active");
  const sortedMembers = [...activeMembers].sort((a, b) =>
    RANKS.indexOf(a.alliance_rank) - RANKS.indexOf(b.alliance_rank)
    || b.total_points - a.total_points
    || a.nickname.localeCompare(b.nickname)
  );

  async function submit(action) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await request(action);
      setNotice(copy.saved);
      await refresh();
    } catch {
      setError(copy.failed);
    } finally {
      setSaving(false);
    }
  }

  async function addMember(event) {
    event.preventDefault();
    const clean = nickname.trim();
    if (!clean) return;
    await submit({ action: "create_member", nickname: clean, game_uid: gameUid.trim(), rank });
    setNickname("");
    setGameUid("");
  }

  async function createOccurrence(event) {
    event.preventDefault();
    if (!eventId || !date || !time) return;
    const startsAt = new Date(date + "T" + time + ":00+07:00").toISOString();
    const selected = data.events.find((row) => row.id === eventId);
    const endsAt = selected?.duration_minutes
      ? new Date(Date.parse(startsAt) + selected.duration_minutes * 60000).toISOString()
      : null;
    await submit({ action: "create_occurrence", event_id: eventId, starts_at: startsAt, ends_at: endsAt });
  }

  async function mark(member, present) {
    const reward = Number(points);
    if (!Number.isInteger(reward) || reward < 0 || reward > 100000) {
      setError(en ? "Enter a valid non-negative point value." : "Masukkan jumlah poin yang valid.");
      return;
    }
    await submit({
      action: "mark_attendance",
      occurrence_id: selectedOccurrence,
      member_id: member.id,
      present,
      points: reward,
    });
  }

  return (
    <section className="ids-admin-panel" aria-labelledby="ids-admin-panel-title">
      <div className="ids-section-heading">
        <div><p className="ids-eyebrow">IDS ADMIN</p><h2 id="ids-admin-panel-title">{copy.title}</h2></div>
      </div>
      {error ? <p className="ids-form-alert" role="alert">{error}</p> : null}
      {notice ? <p className="ids-form-success" role="status">{notice}</p> : null}

      <Card className="ids-admin-card">
        <h3>{copy.add}</h3>
        <form className="ids-admin-form" onSubmit={addMember}>
          <TextField label={copy.nickname} value={nickname} onChange={(event) => setNickname(event.target.value.slice(0, 40))} maxLength={40} required />
          <TextField label={copy.uid} value={gameUid} onChange={(event) => setGameUid(event.target.value.slice(0, 80))} maxLength={80} />
          <TextField as="select" label={copy.rank} value={rank} onChange={(event) => setRank(event.target.value)}>
            {["R1", "R2", "R3", "R4", "R5"].map((value) => <option key={value} value={value}>{value}</option>)}
          </TextField>
          <Button type="submit" wide disabled={saving || !accessToken} loading={saving}>{copy.save}</Button>
        </form>
      </Card>

      <Card className="ids-admin-card">
        <h3>{copy.attendance}</h3>
        <form className="ids-admin-form" onSubmit={createOccurrence}>
          <TextField as="select" label={copy.event} value={eventId} onChange={(event) => setEventId(event.target.value)} required>
            <option value="">—</option>
            {data.events.map((row) => <option key={row.id} value={row.id}>{row.title}</option>)}
          </TextField>
          <div className="ids-admin-inline-fields">
            <TextField type="date" label={copy.date} value={date} onChange={(event) => setDate(event.target.value)} required />
            <TextField type="time" label={copy.time} value={time} onChange={(event) => setTime(event.target.value)} required />
          </div>
          <Button type="submit" variant="secondary" wide disabled={saving || !eventId} loading={saving}>{copy.create}</Button>
        </form>
        {data.occurrences.length ? (
          <>
            <TextField as="select" label={copy.choose} value={selectedOccurrence} onChange={(event) => setSelectedOccurrence(event.target.value)}>
              {data.occurrences.map((row) => <option key={row.id} value={row.id}>{row.event?.title || "Event"} · {new Date(row.starts_at).toLocaleString(en ? "en-GB" : "id-ID")}</option>)}
            </TextField>
            <TextField type="number" label={copy.points} min="0" max="100000" value={points} onChange={(event) => setPoints(event.target.value)} />
          </>
        ) : <p className="ids-admin-empty">{copy.noSessions}</p>}
      </Card>

      <Card className="ids-admin-card">
        <div className="ids-admin-list-heading"><h3>{copy.members}</h3><span>{sortedMembers.length}</span></div>
        {loading ? <p role="status">{copy.loading}</p> : sortedMembers.length ? (
          <div className="ids-admin-member-list">
            {sortedMembers.map((member) => {
              const attendance = attendanceMap.get(member.id);
              return (
                <div className="ids-admin-member-row" key={member.id}>
                  <div className="ids-admin-member-copy">
                    <strong>{member.nickname}</strong>
                    <span>{member.alliance_rank} · {Number(member.total_points || 0).toLocaleString(en ? "en-US" : "id-ID")} pts</span>
                  </div>
                  {selectedSession ? (
                    <div className="ids-admin-attendance-actions">
                      <Button size="sm" variant={attendance?.attendance_status === "present" ? "primary" : "secondary"}
                        disabled={saving} onClick={() => mark(member, true)}>{copy.present}</Button>
                      <Button size="sm" variant={attendance?.attendance_status === "absent" ? "danger" : "ghost"}
                        disabled={saving} onClick={() => mark(member, false)}>{copy.absent}</Button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : <EmptyState title={copy.empty} icon={<SvgIcon name="users" size="xl" />} />}
      </Card>
    </section>
  );
}

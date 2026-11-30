"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/app/components/LanguageProvider";
import { supabase } from "@/lib/supabase";
import {
  Accordion, Badge, BottomNavigation, Button, Card, ConfirmDialog, Dialog, EmptyState,
  ErrorState, IconButton, SvgIcon, Tabs, TextField,
} from "@/app/components/ui";
import "./ids.css";
import IdsAdminPanel from "./IdsAdminPanel";
import IdsRankPanel from "./IdsRankPanel";

const positions = [
  { key: "war", icon: "swords", id: "Dewa Perang", en: "War Chief" },
  { key: "recruiter", icon: "user-plus", id: "Perekrut", en: "Recruiter" },
  { key: "muse", icon: "crown", id: "Dewi", en: "Muse" },
  { key: "butler", icon: "camera", id: "Butler", en: "Butler" },
];

const rankDefinitions = [
  { value: "r5", rank: "R5", title: "LostMaster" },
  { value: "r4", rank: "R4", title: "HighRegent" },
  { value: "r3", rank: "R3", title: "RoyalBlood" },
  { value: "r2", rank: "R2", title: "TheRascals" },
  { value: "r1", rank: "R1", title: "LostFamily" },
];



const eventDefinitions = [
  { key: "frankenstein_r1", id: "Frankenstein Round 1", en: "Frankenstein Round 1", recurrence: "none" },
  { key: "frankenstein_r2", id: "Frankenstein Round 2", en: "Frankenstein Round 2", recurrence: "none" },
  { key: "zombie_siege_r1", id: "Zombie Siege Round 1", en: "Zombie Siege Round 1", recurrence: "biweekly" },
  { key: "zombie_siege_r2", id: "Zombie Siege Round 2", en: "Zombie Siege Round 2", recurrence: "biweekly" },
  { key: "bgb", id: "BGB · Black Gold Battlefield", en: "BGB · Black Gold Battlefield", recurrence: "none" },
  { key: "capital_war", id: "War Kapital", en: "Capital War", recurrence: "none" },
  { key: "svs", id: "SvS", en: "SvS", recurrence: "none" },
];

const DAY_MS = 24 * 60 * 60 * 1000;
const ZONES = { id: "Asia/Jakarta", en: "Etc/GMT+2" };

function zonedParts(value, language) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONES[language === "en" ? "en" : "id"],
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(value));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    date: values.year + "-" + values.month + "-" + values.day,
    time: values.hour + ":" + values.minute,
    year: Number(values.year), month: Number(values.month), day: Number(values.day),
  };
}

function dateKey(value) {
  return value.getUTCFullYear() + "-" + String(value.getUTCMonth() + 1).padStart(2, "0") + "-" + String(value.getUTCDate()).padStart(2, "0");
}

function localDateTimeToIso(dateValue, timeValue, language) {
  const [year, month, day] = dateValue.split("-").map(Number);
  const [hour, minute] = timeValue.split(":").map(Number);
  const offsetHours = language === "en" ? -2 : 7;
  return new Date(Date.UTC(year, month - 1, day, hour, minute) - offsetHours * 60 * 60 * 1000).toISOString();
}

function weekInfoFor(language, offset = 0) {
  const today = zonedParts(new Date(), language);
  const todayDate = new Date(Date.UTC(today.year, today.month - 1, today.day));
  const mondayOffset = (todayDate.getUTCDay() + 6) % 7;
  const monday = new Date(todayDate.getTime() - mondayOffset * DAY_MS + offset * 7 * DAY_MS);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday.getTime() + index * DAY_MS);
    const key = dateKey(date);
    return {
      date: key,
      day: new Intl.DateTimeFormat(language === "en" ? "en-US" : "id-ID", { weekday: "short", timeZone: "UTC" }).format(date),
      label: new Intl.DateTimeFormat(language === "en" ? "en-US" : "id-ID", { day: "2-digit", month: "short", timeZone: "UTC" }).format(date),
      today: key === today.date,
    };
  });
  const nextMonday = new Date(monday.getTime() + 7 * DAY_MS);
  const from = localDateTimeToIso(dateKey(monday), "00:00", language);
  const to = localDateTimeToIso(dateKey(nextMonday), "00:00", language);
  const locale = language === "en" ? "en-US" : "id-ID";
  const label = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(monday)
    + " – " + new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(monday.getTime() + 6 * DAY_MS));
  return { days, from, to, label, today: today.date };
}

function formatEventTime(value, language) {
  return new Intl.DateTimeFormat(language === "en" ? "en-GB" : "id-ID", {
    timeZone: ZONES[language === "en" ? "en" : "id"],
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(new Date(value));
}

function formatEventDate(value, language) {
  return new Intl.DateTimeFormat(language === "en" ? "en-US" : "id-ID", {
    timeZone: ZONES[language === "en" ? "en" : "id"],
    day: "numeric", month: "short", year: "numeric",
  }).format(new Date(value));
}

function occurrenceColumns(occurrence, days, language) {
  const startDate = zonedParts(occurrence.starts_at, language).date;
  const endDate = zonedParts(occurrence.ends_at || occurrence.starts_at, language).date;
  const startExact = days.findIndex((day) => day.date === startDate);
  const endExact = days.findIndex((day) => day.date === endDate);
  if (startExact < 0 && endExact < 0 && (endDate < days[0].date || startDate > days[6].date)) return null;
  const start = startExact < 0 ? 0 : startExact;
  const end = endExact < 0 ? 6 : endExact;
  return { start, end: Math.max(start, end) };
}

function newEventDraft(definition, schedule, weekInfo, language) {
  if (schedule && schedule.starts_at) {
    const start = zonedParts(schedule.starts_at, language);
    const end = zonedParts(schedule.ends_at || schedule.starts_at, language);
    return { startDate: start.date, endDate: end.date, time: start.time, recurrence: schedule.recurrence || definition.recurrence };
  }
  const defaultDate = weekInfo.days.find((day) => day.today)?.date || weekInfo.days[0].date;
  return { startDate: defaultDate, endDate: defaultDate, time: "00:00", recurrence: definition.recurrence };
}

const copy = {
  id: {
    tagline: "INDEPENDENT · DISCIPLINED · SOLID", server: "SERVER 278",
    positions: "POSISI KHUSUS", structure: "STRUKTUR ANGGOTA",
    members: "Anggota", info: "Info Event", feedback: "Feedback",
    emptyRoster: "Daftar anggota untuk jabatan ini belum ditambahkan.",
    feedbackTitle: "Kirim Feedback", name: "Nama", namePlaceholder: "Nama pemain",
    serverLabel: "Server", serverPlaceholder: "278", message: "Masukkan",
    messagePlaceholder: "Tulis pesan atau masukan...", nameHelp: "Maksimal 16 karakter",
    serverHelp: "1–3 angka", messageHelp: "Maksimal 1.000 karakter",
    send: "Kirim", sending: "Mengirim...", feedbackList: "Pesan Anggota",
    noFeedback: "Belum ada feedback",
    noFeedbackDescription: "Jadilah yang pertama menyampaikan masukan untuk aliansi IDS.",
    loadMore: "Muat lainnya", loading: "Memuat...", sent: "Feedback berhasil dikirim.",
    delete: "Hapus pesan", deleteTitle: "Hapus feedback?",
    deleteDescription: "Pesan ini akan dihapus secara permanen. Tindakan ini tidak dapat dibatalkan.",
    cancel: "Batal", confirmDelete: "Hapus", deleting: "Menghapus...",
    deleted: "Feedback berhasil dihapus.", eventEmpty: "Informasi event akan ditampilkan di sini.",
    required: "Lengkapi nama, server, dan pesan terlebih dahulu.",
    loadError: "Tidak dapat memuat feedback. Silakan coba lagi.",
    submitError: "Feedback tidak dapat dikirim. Silakan coba lagi.",
    rateLimit: "Tunggu satu menit sebelum mengirim pesan berikutnya dengan nama dan server yang sama.",
    deleteError: "Pesan tidak dapat dihapus. Silakan coba lagi.",

    weekRange: "Minggu kalender",
    previousWeek: "Minggu sebelumnya", nextWeek: "Minggu berikutnya",
    calendarLoading: "Memuat kalender event...", calendarError: "Kalender event tidak dapat dimuat.",
    noSchedule: "Belum dijadwalkan", scheduledElsewhere: "Jadwal tidak berada pada minggu ini",
    calendarHint: "Tanggal mengikuti zona waktu yang dipilih. Reset server game: 00.00 server = 09.00 WIB.",
    timeSuffix: "WIB", editEvent: "Atur event", eventEditorTitle: "Atur jadwal event",
    startDate: "Tanggal mulai", endDate: "Tanggal selesai", eventTime: "Jam event",
    recurrence: "Pengulangan", once: "Satu kali", weekly: "Setiap minggu", biweekly: "Setiap 2 minggu",
    save: "Simpan jadwal", saving: "Menyimpan...", removeSchedule: "Hapus jadwal",
    eventSaved: "Jadwal event berhasil disimpan.", eventDeleted: "Jadwal event berhasil dihapus.",
    eventSaveError: "Jadwal tidak dapat disimpan.", eventDeleteError: "Jadwal tidak dapat dihapus.",
    invalidSchedule: "Periksa tanggal dan jam event.",
    deleteEventTitle: "Hapus jadwal event?", deleteEventDescription: "Jadwal event ini akan dihapus.",
    bgbTeams: "TIM BGB", teamA: "TIM A", teamB: "TIM B",
    teamEmpty: "Daftar anggota tim ini belum ditambahkan.",
    serverTime: "Waktu WIB", eventStoragePending: "Penyimpanan kalender menunggu aktivasi database.",
  },
  en: {
    tagline: "INDEPENDENT · DISCIPLINED · SOLID", server: "SERVER 278",
    positions: "SPECIAL POSITIONS", structure: "MEMBER STRUCTURE",
    members: "Members", info: "Event Info", feedback: "Feedback",
    emptyRoster: "The member list for this rank has not been added yet.",
    feedbackTitle: "Send Feedback", name: "Name", namePlaceholder: "Player name",
    serverLabel: "Server", serverPlaceholder: "278", message: "Message",
    messagePlaceholder: "Write a message or suggestion...", nameHelp: "Up to 16 characters",
    serverHelp: "1–3 digits", messageHelp: "Up to 1,000 characters",
    send: "Send", sending: "Sending...", feedbackList: "Member Messages",
    noFeedback: "No feedback yet",
    noFeedbackDescription: "Be the first to share feedback with the IDS alliance.",
    loadMore: "Load more", loading: "Loading...", sent: "Feedback sent successfully.",
    delete: "Delete message", deleteTitle: "Delete feedback?",
    deleteDescription: "This message will be permanently deleted. This action cannot be undone.",
    cancel: "Cancel", confirmDelete: "Delete", deleting: "Deleting...",
    deleted: "Feedback deleted successfully.", eventEmpty: "Event information will appear here.",
    required: "Please complete the name, server, and message fields.",
    loadError: "Unable to load feedback. Please try again.",
    submitError: "Unable to send feedback. Please try again.",
    rateLimit: "Wait one minute before sending another message with the same name and server.",
    deleteError: "Unable to delete the message. Please try again.",

    weekRange: "Calendar week",
    previousWeek: "Previous week", nextWeek: "Next week",
    calendarLoading: "Loading event calendar...", calendarError: "Unable to load the event calendar.",
    noSchedule: "Not scheduled", scheduledElsewhere: "Schedule is outside this week",
    calendarHint: "Dates follow the selected time zone. Game server reset: 00:00 server = 09:00 WIB.",
    timeSuffix: "Server Time", editEvent: "Edit event", eventEditorTitle: "Edit event schedule",
    startDate: "Start date", endDate: "End date", eventTime: "Event time",
    recurrence: "Repeat", once: "Once", weekly: "Weekly", biweekly: "Every 2 weeks",
    save: "Save schedule", saving: "Saving...", removeSchedule: "Remove schedule",
    eventSaved: "Event schedule saved.", eventDeleted: "Event schedule removed.",
    eventSaveError: "Unable to save the schedule.", eventDeleteError: "Unable to remove the schedule.",
    invalidSchedule: "Check the event dates and time.",
    deleteEventTitle: "Remove event schedule?", deleteEventDescription: "This event schedule will be removed.",
    bgbTeams: "BGB TEAMS", teamA: "TEAM A", teamB: "TEAM B",
    teamEmpty: "The member list for this team has not been added yet.",
    serverTime: "Server Time", eventStoragePending: "Event calendar storage is awaiting database activation.",
  },
};

function MemberIdentity({ member, isAdmin = false, onEdit }) {
  const name = member?.nickname || "Unknown";
  const nameSize = name.length > 14 ? "is-long" : name.length > 10 ? "is-medium" : "";
  return (
    <div className="ids-member-identity">
      <span className="ids-member-avatar" aria-hidden="true">
        {member?.avatar_url ? <img src={member.avatar_url} alt="" loading="lazy" /> : <SvgIcon name="user" size="1rem" />}
      </span>
      <span className="ids-member-details">
        <span className={"ids-member-name " + nameSize}>
          {member?.gender === "male" ? <SvgIcon name="mars" size="0.8rem" className="ids-gender-male" /> : null}
          {member?.gender === "female" ? <SvgIcon name="venus" size="0.8rem" className="ids-gender-female" /> : null}
          <span className="ids-member-name-text">{name}</span>
        </span>
        {member?.hq_level ? <span className="ids-member-hq"><SvgIcon name="hq-building" size="0.8rem" /><b className="ids-hq-level">{member.hq_level}</b></span> : null}
      </span>
      {isAdmin ? <button type="button" className="ids-roster-edit-button" aria-label={"Edit " + name} title={"Edit " + name} onClick={() => onEdit?.(member)}><SvgIcon name="pencil" size="0.75rem" /></button> : null}
    </div>
  );
}

function FeedbackItem({ item, language, isAdmin, onDelete }) {
  const date = useMemo(() => {
    const value = new Date(item.created_at);
    if (Number.isNaN(value.getTime())) return "";
    return new Intl.DateTimeFormat(language === "id" ? "id-ID" : "en-US", {
      dateStyle: "medium", timeStyle: "short",
    }).format(value);
  }, [item.created_at, language]);

  return (
    <Card className="ids-feedback-item">
      <div className="ids-feedback-item__top">
        <div className="ids-feedback-sender">
          <span className="ids-feedback-avatar" aria-hidden="true"><SvgIcon name="user" size="lg" /></span>
          <div className="ids-feedback-sender__copy">
            <strong>{item.name}</strong>
            <span>Server {item.server_number}</span>
          </div>
        </div>
        <div className="ids-feedback-item__actions">
          <time className="ids-feedback-date" dateTime={item.created_at}>{date}</time>
          {isAdmin ? (
            <IconButton icon={<SvgIcon name="trash" size="md" />}
              label={language === "id" ? "Hapus feedback" : "Delete feedback"}
              title={language === "id" ? "Hapus feedback" : "Delete feedback"}
              variant="danger" size="md" onClick={() => onDelete(item)} />
          ) : null}
        </div>
      </div>
      <p className="ids-feedback-message">{item.message}</p>
    </Card>
  );
}

export default function IdsClient() {
  const { language } = useLanguage();
  const t = copy[language === "en" ? "en" : "id"];
  const [activeTab, setActiveTab] = useState("members");
  const [rosterMembers, setRosterMembers] = useState([]);
  const [rosterPositions, setRosterPositions] = useState([]);
  const [rosterLoading, setRosterLoading] = useState(true);
  const [rosterError, setRosterError] = useState("");
  const [editingRosterMember, setEditingRosterMember] = useState(null);
  const [rosterEditDraft, setRosterEditDraft] = useState({ nickname: "", gender: "", hq_level: "", rank: "" });
  const [rosterEditSaving, setRosterEditSaving] = useState(false);
  const [rosterEditError, setRosterEditError] = useState("");
  const [rosterEditAvatar, setRosterEditAvatar] = useState(null);
  const [rosterEditUploading, setRosterEditUploading] = useState(false);
  const [rosterEditPoints, setRosterEditPoints] = useState("");
  const [rosterEditReason, setRosterEditReason] = useState("");
  const [rosterEditPosition, setRosterEditPosition] = useState("");
  const [weekOffset, setWeekOffset] = useState(0);
  const [bgbTab, setBgbTab] = useState("A");
  const [eventRows, setEventRows] = useState([]);
  const [eventLoading, setEventLoading] = useState(true);
  const [eventStorageReady, setEventStorageReady] = useState(false);
  const [eventError, setEventError] = useState("");
  const [eventSaving, setEventSaving] = useState(false);
  const [eventModal, setEventModal] = useState(null);
  const [eventDraft, setEventDraft] = useState(null);
  const [eventEditorError, setEventEditorError] = useState("");
  const [eventNotice, setEventNotice] = useState("");
  const [pendingEventDelete, setPendingEventDelete] = useState(null);
  const [eventDeleteLoading, setEventDeleteLoading] = useState(false);
  const weekInfo = useMemo(() => weekInfoFor(language, weekOffset), [language, weekOffset]);
  const [feedback, setFeedback] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [accessToken, setAccessToken] = useState("");
  const [feedbackLoading, setFeedbackLoading] = useState(true);
  const [moreLoading, setMoreLoading] = useState(false);
  const [feedbackError, setFeedbackError] = useState("");
  const [name, setName] = useState("");
  const [server, setServer] = useState("");
  const [message, setMessage] = useState("");
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchPage = useCallback(async (pageNumber = 1, append = false, token = "") => {
    if (append) setMoreLoading(true);
    else setFeedbackLoading(true);
    setFeedbackError("");
    try {
      const headers = token ? { Authorization: "Bearer " + token } : {};
      const response = await fetch("/api/ids/feedback?page=" + pageNumber, { method: "GET", cache: "no-store", headers });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || t.loadError);
      setFeedback((current) => append ? [...current, ...(result.feedback || [])] : (result.feedback || []));
      setPage(pageNumber);
      setHasMore(Boolean(result.pagination?.hasMore));
      setIsAdmin(Boolean(result.isAdmin));
    } catch {
      setFeedbackError(t.loadError);
    } finally {
      setFeedbackLoading(false);
      setMoreLoading(false);
    }
  }, [t.loadError]);



  const fetchEvents = useCallback(async (token = "") => {
    setEventLoading(true);
    setEventError("");
    try {
      const headers = token ? { Authorization: "Bearer " + token } : {};
      const query = new URLSearchParams({ from: weekInfo.from, to: weekInfo.to });
      const response = await fetch("/api/ids/events?" + query.toString(), { method: "GET", cache: "no-store", headers });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || t.calendarError);
      setEventRows(result.events || []);
      setEventStorageReady(result.storageReady !== false);
      if (typeof result.isAdmin === "boolean") setIsAdmin(result.isAdmin);
    } catch {
      setEventError(t.calendarError);
      setEventStorageReady(false);
      setEventRows([]);
    } finally {
      setEventLoading(false);
    }
  }, [weekInfo.from, weekInfo.to, t.calendarError]);

  useEffect(() => { fetchEvents(accessToken); }, [fetchEvents, accessToken]);

  const loadRoster = useCallback(async () => {
    setRosterLoading(true);
    setRosterError("");
    try {
      const response = await fetch("/api/ids/roster", { method: "GET", cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Roster unavailable");
      setRosterMembers(Array.isArray(result.members) ? result.members : []);
      setRosterPositions(Array.isArray(result.positions) ? result.positions : []);
    } catch {
      setRosterMembers([]);
      setRosterPositions([]);
      setRosterError(language === "id" ? "Daftar anggota belum dapat dimuat." : "Member roster could not be loaded.");
    } finally {
      setRosterLoading(false);
    }
  }, [language]);

  useEffect(() => { loadRoster(); }, [loadRoster]);

  const openRosterEditor = useCallback((member) => {
    setEditingRosterMember(member);
    setRosterEditDraft({ nickname: member.nickname || "", gender: member.gender || "", hq_level: member.hq_level ? String(member.hq_level) : "", rank: member.alliance_rank || "R1" });
    const assignment = rosterPositions.find((item) => item.member_id === member.id);
    setRosterEditPosition(assignment ? assignment.position_key + ":" + assignment.assignment_type : "");
    setRosterEditAvatar(null);
    setRosterEditPoints("");
    setRosterEditReason("");
    setRosterEditError("");
  }, []);

  async function saveRosterEditor(event) {
    event.preventDefault();
    if (!editingRosterMember) return;
    const nickname = rosterEditDraft.nickname.trim();
    const hq = rosterEditDraft.hq_level === "" ? null : Number(rosterEditDraft.hq_level);
    const points = rosterEditPoints === "" ? 0 : Number(rosterEditPoints);
    if (!nickname || nickname.length > 40 || (hq !== null && (!Number.isInteger(hq) || hq < 1 || hq > 50))) {
      setRosterEditError(language === "id" ? "Periksa nickname dan level HQ." : "Check the nickname and HQ level.");
      return;
    }
    if (!Number.isInteger(points) || Math.abs(points) > 100000 || (points !== 0 && !rosterEditReason.trim())) {
      setRosterEditError(language === "id" ? "Poin harus bilangan bulat dan alasan wajib diisi." : "Points must be a whole number and a reason is required.");
      return;
    }
    if (rosterEditAvatar && (!["image/jpeg","image/png","image/webp"].includes(rosterEditAvatar.type) || rosterEditAvatar.size > 5 * 1024 * 1024)) {
      setRosterEditError(language === "id" ? "Avatar harus JPG, PNG, atau WebP maksimal 5 MB." : "Avatar must be JPG, PNG, or WebP up to 5 MB.");
      return;
    }
    setRosterEditSaving(true);
    setRosterEditError("");
    try {
      const headers = { "Content-Type": "application/json", Authorization: "Bearer " + accessToken };
      const update = await fetch("/api/ids/manage", { method: "POST", headers, body: JSON.stringify({ action: "update_member", member_id: editingRosterMember.id, nickname, rank: rosterEditDraft.rank }) });
      const updateResult = await update.json().catch(() => ({}));
      if (!update.ok) throw new Error(updateResult.error || "Unable to update member.");
      const profile = await fetch("/api/ids/manage", { method: "POST", headers, body: JSON.stringify({ action: "edit_profile", member_id: editingRosterMember.id, gender: rosterEditDraft.gender || null, hq_level: hq }) });
      const profileResult = await profile.json().catch(() => ({}));
      if (!profile.ok) throw new Error(profileResult.error || "Unable to update profile.");
      if (points !== 0) {
        const pointsResponse = await fetch("/api/ids/manage", { method: "POST", headers, body: JSON.stringify({ action: "manual_points", member_id: editingRosterMember.id, points, reason: rosterEditReason.trim() }) });
        const pointsResult = await pointsResponse.json().catch(() => ({}));
        if (!pointsResponse.ok) throw new Error(pointsResult.error || "Unable to add points.");
      }
      if (rosterEditDraft.rank === "R4") {
        const [positionKey, assignmentType] = rosterEditPosition ? rosterEditPosition.split(":") : ["", ""];
        const positionResponse = await fetch("/api/ids/manage", { method: "POST", headers, body: JSON.stringify({ action: "assign_position", member_id: editingRosterMember.id, position_key: positionKey || null, assignment_type: assignmentType || null }) });
        const positionResult = await positionResponse.json().catch(() => ({}));
        if (!positionResponse.ok) throw new Error(positionResult.error || "Unable to update special position.");
      }
      if (rosterEditAvatar) {
        setRosterEditUploading(true);
        const uploadBody = new FormData();
        uploadBody.append("member_id", editingRosterMember.id);
        uploadBody.append("avatar", rosterEditAvatar);
        const uploadResponse = await fetch("/api/ids/avatar", { method: "POST", headers: { Authorization: "Bearer " + accessToken }, body: uploadBody });
        const uploadResult = await uploadResponse.json().catch(() => ({}));
        if (!uploadResponse.ok) throw new Error(uploadResult.error || "Avatar upload failed.");
      }
      setEditingRosterMember(null);
      setRosterEditAvatar(null);
      setRosterEditPoints("");
      setRosterEditReason("");
      await loadRoster();
    } catch (cause) {
      setRosterEditError(cause?.message || (language === "id" ? "Perubahan tidak dapat disimpan." : "Changes could not be saved."));
    } finally {
      setRosterEditSaving(false);
      setRosterEditUploading(false);
    }
  }

  async function kickRosterMember() {
    if (!editingRosterMember || !accessToken) return;
    if (!window.confirm((language === "id" ? "Keluarkan " : "Remove ") + editingRosterMember.nickname + "?")) return;
    setRosterEditSaving(true);
    setRosterEditError("");
    try {
      const response = await fetch("/api/ids/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + accessToken },
        body: JSON.stringify({ action: "kick_member", member_id: editingRosterMember.id }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Unable to remove member.");
      setEditingRosterMember(null);
      await loadRoster();
    } catch (cause) {
      setRosterEditError(cause?.message || "Unable to remove member.");
    } finally {
      setRosterEditSaving(false);
    }
  }

  useEffect(() => {
    let active = true;
    const loadSession = async (session) => {
      const token = session?.access_token || "";
      if (!active) return;
      setAccessToken(token);
      await fetchPage(1, false, token);
    };
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      Promise.resolve().then(() => loadSession(session));
    });
    supabase.auth.getSession().then(({ data }) => loadSession(data?.session));
    return () => { active = false; subscription.unsubscribe(); };
  }, [fetchPage]);

  async function submitFeedback(event) {
    event.preventDefault();
    setFormError("");
    setNotice("");
    const cleanName = name.trim();
    const cleanServer = server.trim();
    const cleanMessage = message.trim();
    if (!cleanName || cleanName.length > 16 || !/^[0-9]{1,3}$/.test(cleanServer) || Number(cleanServer) < 1 || !cleanMessage || cleanMessage.length > 1000) {
      setFormError(t.required);
      return;
    }
    setFormLoading(true);
    try {
      const response = await fetch("/api/ids/feedback", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: cleanName, server: cleanServer, message: cleanMessage }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(response.status === 429 ? t.rateLimit : (result.error || t.submitError));
      setName(""); setServer(""); setMessage(""); setNotice(t.sent);
      await fetchPage(1, false, accessToken);
    } catch (cause) {
      setFormError(cause?.message || t.submitError);
    } finally {
      setFormLoading(false);
    }
  }

  async function deleteFeedback() {
    if (!pendingDelete || !accessToken || !isAdmin) return;
    setDeleteLoading(true);
    setFormError("");
    try {
      const response = await fetch("/api/ids/feedback", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + accessToken },
        body: JSON.stringify({ id: pendingDelete.id }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || t.deleteError);
      setPendingDelete(null); setNotice(t.deleted);
      await fetchPage(1, false, accessToken);
    } catch {
      setFormError(t.deleteError);
    } finally {
      setDeleteLoading(false);
    }
  }



  function navigateToTab(tab) {
    setActiveTab(tab);
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  }

  function openEventEditor(definition, row) {
    setEventNotice("");
    setEventEditorError("");
    setEventDraft(newEventDraft(definition, row?.schedule, weekInfo, language));
    setEventModal(definition);
  }

  async function saveEvent(event) {
    event?.preventDefault?.();
    if (!eventModal || !eventDraft) return;
    if (!eventDraft.startDate || !eventDraft.endDate || !eventDraft.time || eventDraft.endDate < eventDraft.startDate) {
      setEventEditorError(t.invalidSchedule);
      return;
    }
    setEventSaving(true);
    setEventEditorError("");
    try {
      const response = await fetch("/api/ids/events", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + accessToken },
        body: JSON.stringify({
          event_type: eventModal.key,
          start_date: eventDraft.startDate,
          end_date: eventDraft.endDate,
          time: eventDraft.time,
          timezone: language === "en" ? "server" : "wib",
          recurrence: eventDraft.recurrence,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || t.eventSaveError);
      setEventModal(null);
      setEventNotice(t.eventSaved);
      await fetchEvents(accessToken);
    } catch (cause) {
      setEventEditorError(cause?.message || t.eventSaveError);
    } finally {
      setEventSaving(false);
    }
  }

  async function deleteEventSchedule() {
    if (!pendingEventDelete || !accessToken || !isAdmin) return;
    setEventDeleteLoading(true);
    try {
      const response = await fetch("/api/ids/events", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + accessToken },
        body: JSON.stringify({ event_type: pendingEventDelete.key }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || t.eventDeleteError);
      setPendingEventDelete(null);
      setEventNotice(t.eventDeleted);
      await fetchEvents(accessToken);
    } catch {
      setEventError(t.eventDeleteError);
    } finally {
      setEventDeleteLoading(false);
    }
  }

  const bgbTabs = [
    { value: "A", label: t.teamA, content: <EmptyState icon={<SvgIcon name="users" size="xl" />} title={t.teamA} description={t.teamEmpty} /> },
    { value: "B", label: t.teamB, content: <EmptyState icon={<SvgIcon name="users" size="xl" />} title={t.teamB} description={t.teamEmpty} /> },
  ];

  const ranks = useMemo(() => rankDefinitions.map((rank) => ({
    ...rank,
    members: rosterMembers.filter((member) => member.alliance_rank === rank.rank && member.status === "active"),
  })), [rosterMembers]);
  const accordionItems = useMemo(() => ranks.map((rank) => ({
    value: rank.value,
    title: (
      <span className="ids-rank-heading">
        <Badge variant="warning">{rank.rank}</Badge>
        <strong>{rank.title}</strong>
        <span className="ids-rank-count">({rank.members.length})</span>
      </span>
    ),
    content: rosterLoading ? (
      <div className="ids-feedback-loading" role="status">{language === "id" ? "Memuat anggota..." : "Loading members..."}</div>
    ) : rank.members.length ? (
      <div className="ids-member-grid">
        {rank.members.map((member) => <MemberIdentity key={member.id} member={member} isAdmin={isAdmin} onEdit={openRosterEditor} />)}
      </div>
    ) : (
      <EmptyState className="ids-roster-empty" icon={<SvgIcon name="users" size="xl" />}
        title={language === "id" ? "Daftar belum tersedia" : "Roster not available"}
        description={rosterError || t.emptyRoster} />
    ),
  })), [language, t, ranks, rosterLoading, rosterError, isAdmin, openRosterEditor]);

  const navItems = [
    { key: "events", label: t.info, icon: <SvgIcon name="calendar" size="lg" />, active: activeTab === "events", onClick: () => navigateToTab("events") },
    { key: "members", label: t.members, icon: <SvgIcon name="users" size="lg" />, active: activeTab === "members", onClick: () => navigateToTab("members") },
    { key: "feedback", label: t.feedback, icon: <SvgIcon name="message-square" size="lg" />, active: activeTab === "feedback", onClick: () => navigateToTab("feedback") },
    { key: "rank", label: "Rank", icon: <SvgIcon name="trophy" size="lg" />, active: activeTab === "rank", onClick: () => navigateToTab("rank") },
  ];

  return (
    <main className="ids-page">
      <header className="ids-hero">
        <div className="ids-brand">
          <div className="ids-brand-copy">
            <p className="ids-eyebrow">DAJJAL FAMILY · DARKWAR SURVIVAL</p>
            <h1>ALIANSI IDS</h1>
            <p>{t.tagline}</p>
          </div>
          <Badge variant="info">{t.server}</Badge>
        </div>
      </header>

      <div className="ids-tab-content">
        {activeTab === "members" ? (
          <section className="ids-section" aria-labelledby="ids-positions-heading">
            <div className="ids-section-heading">
              <div><p className="ids-eyebrow">{language === "id" ? "IDENTITAS ALIANSI" : "ALLIANCE IDENTITY"}</p><h2 id="ids-positions-heading">{t.positions}</h2></div>
            </div>
            <div className="ids-position-grid">
              <Card className="ids-position-card ids-r5-position">
                <span className="ids-position-icon"><SvgIcon name="crown" size="1.25rem" /></span>
                <span className="ids-position-label">R5 · {language === "id" ? "Pemimpin Aliansi" : "Alliance Leader"}</span>
                <strong>{rosterMembers.find((member) => member.alliance_rank === "R5" && member.status === "active")?.nickname || (language === "en" ? "Vacant" : "Kosong")}</strong>
                <span className="ids-position-assistant">{language === "id" ? "Ketua aliansi" : "Alliance leader"}</span>
              </Card>
              {positions.map((position) => {
                const assignment = rosterPositions.filter((item) => item.position_key === position.key);
                const lead = assignment.find((item) => item.assignment_type === "lead")?.member?.nickname;
                const assistant = assignment.find((item) => item.assignment_type === "assistant")?.member?.nickname;
                return (
                  <Card className="ids-position-card" key={position.key}>
                    <span className="ids-position-icon"><SvgIcon name={position.icon} size="1.25rem" /></span>
                    <span className="ids-position-label">{language === "id" ? position.id : position.en}</span>
                    <strong>{lead || (language === "en" ? "Vacant" : "Kosong")}</strong>
                    <span className="ids-position-assistant">{assistant ? (language === "en" ? "Co: " : "Asisten: ") + assistant : (language === "en" ? "Assistant vacant" : "Asisten kosong")}</span>
                  </Card>
                );
              })}
            </div>
            <div className="ids-section-heading ids-structure-heading">
              <div><p className="ids-eyebrow">{language === "id" ? "HIERARKI" : "HIERARCHY"}</p><h2>{t.structure}</h2></div>
              <Badge>{ranks.length} Ranks</Badge>
            </div>
            <Accordion className="ids-rank-accordion"
              ariaLabel={language === "id" ? "Struktur anggota aliansi" : "Alliance member structure"}
              items={accordionItems} multiple />
            {isAdmin ? <IdsAdminPanel accessToken={accessToken} language={language} onRosterChange={loadRoster} /> : null}
            <Dialog open={Boolean(editingRosterMember)} onClose={() => setEditingRosterMember(null)}
              title={language === "id" ? "Edit data pemain" : "Edit player"}
              description={editingRosterMember?.nickname || ""}
              closeLabel={language === "id" ? "Tutup form edit" : "Close edit form"}
              className="ids-roster-edit-dialog">
              <form className="ids-roster-edit-form" onSubmit={saveRosterEditor}>
                <TextField label={language === "id" ? "Nickname pemain" : "Player nickname"} value={rosterEditDraft.nickname} maxLength={40} required onChange={(event) => setRosterEditDraft((value) => ({ ...value, nickname: event.target.value }))} />
                <TextField as="select" label="Gender" value={rosterEditDraft.gender} onChange={(event) => setRosterEditDraft((value) => ({ ...value, gender: event.target.value }))}>
                  <option value="">{language === "id" ? "Belum diatur" : "Not set"}</option><option value="male">{language === "id" ? "Laki-laki" : "Male"}</option><option value="female">{language === "id" ? "Perempuan" : "Female"}</option>
                </TextField>
                <TextField type="number" min="1" max="50" label="HQ / WT" value={rosterEditDraft.hq_level} onChange={(event) => setRosterEditDraft((value) => ({ ...value, hq_level: event.target.value }))} />
                <TextField as="select" label={language === "id" ? "Role / Rank" : "Rank"} value={rosterEditDraft.rank} onChange={(event) => setRosterEditDraft((value) => ({ ...value, rank: event.target.value }))}>
                  {rankDefinitions.slice().reverse().map((item) => <option key={item.rank} value={item.rank}>{item.rank} · {item.title}</option>)}
                </TextField>
                <div className="ids-roster-avatar-field">
                  <label htmlFor="ids-roster-avatar">{language === "id" ? "Avatar pemain" : "Player avatar"}</label>
                  <div className="ids-roster-avatar-preview">
                    {rosterEditAvatar ? <img src={URL.createObjectURL(rosterEditAvatar)} alt="" /> : editingRosterMember?.avatar_url ? <img src={editingRosterMember.avatar_url} alt="" /> : <SvgIcon name="user" size="xl" />}
                    <span>{rosterEditAvatar?.name || (language === "id" ? "Pilih JPG, PNG, WebP · maks. 5 MB" : "Choose JPG, PNG, WebP · max 5 MB")}</span>
                  </div>
                  <input id="ids-roster-avatar" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setRosterEditAvatar(event.target.files?.[0] || null)} />
                </div>
                {rosterEditDraft.rank === "R4" ? <TextField as="select" label={language === "id" ? "Posisi khusus / Co" : "Special position / Co"} value={rosterEditPosition} onChange={(event) => setRosterEditPosition(event.target.value)}>
                  <option value="">{language === "id" ? "Tidak ada posisi" : "No position"}</option>
                  {positions.flatMap((position) => [{ value: position.key + ":lead", label: (language === "id" ? position.id : position.en) }, { value: position.key + ":assistant", label: (language === "id" ? position.id : position.en) + " · Co" }]).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </TextField> : null}
                <div className="ids-roster-edit-points">
                  <h3>{language === "id" ? "Poin manual" : "Manual points"}</h3>
                  <TextField type="number" label={language === "id" ? "Jumlah poin (+ / -)" : "Points (+ / -)"} value={rosterEditPoints} onChange={(event) => setRosterEditPoints(event.target.value)} />
                  <TextField label={language === "id" ? "Alasan poin" : "Points reason"} value={rosterEditReason} onChange={(event) => setRosterEditReason(event.target.value)} maxLength={120} />
                </div>
                {rosterEditError ? <p className="ids-form-alert" role="alert">{rosterEditError}</p> : null}
                <div className="ids-roster-edit-actions">
                  <Button type="button" variant="danger" onClick={kickRosterMember} disabled={rosterEditSaving}>{language === "id" ? "Kick anggota" : "Remove member"}</Button>
                  <span className="ids-roster-edit-actions__spacer" />
                  <Button type="button" variant="ghost" onClick={() => setEditingRosterMember(null)} disabled={rosterEditSaving}>{language === "id" ? "Batal" : "Cancel"}</Button>
                  <Button type="submit" disabled={rosterEditSaving || !accessToken} loading={rosterEditSaving}>{rosterEditUploading ? (language === "id" ? "Mengunggah avatar..." : "Uploading avatar...") : (language === "id" ? "Simpan perubahan" : "Save changes")}</Button>
                </div>
              </form>
            </Dialog>
          </section>
        ) : null}


        {activeTab === "rank" ? <IdsRankPanel /> : null}

        {activeTab === "events" ? (
          <section className="ids-section ids-events-section" aria-labelledby="ids-events-heading">
            <div className="ids-section-heading">
              <div><p className="ids-eyebrow">IDS WEEKLY SCHEDULE</p><h2 id="ids-events-heading">{t.info}</h2></div>
              <Badge variant="info">{t.serverTime}</Badge>
            </div>

            <Card className="ids-calendar-card">
              <div className="ids-calendar-toolbar">
                <IconButton icon={<SvgIcon name="chevron-left" size="md" />} label={t.previousWeek}
                  title={t.previousWeek} onClick={() => setWeekOffset((value) => value - 1)} />
                <strong>{weekInfo.label}</strong>
                <IconButton icon={<SvgIcon name="chevron-right" size="md" />} label={t.nextWeek}
                  title={t.nextWeek} onClick={() => setWeekOffset((value) => value + 1)} />
              </div>

              {eventNotice ? <p className="ids-form-success" role="status">{eventNotice}</p> : null}
              {eventError ? <div className="ids-calendar-error"><p className="ids-form-alert" role="alert">{eventError}</p><Button size="sm" variant="secondary" onClick={() => fetchEvents(accessToken)}>{language === "id" ? "Coba lagi" : "Try again"}</Button></div> : null}
              {!eventLoading && isAdmin && !eventStorageReady ? <p className="ids-form-alert" role="status">{t.eventStoragePending}</p> : null}

              {eventLoading ? (
                <div className="ids-feedback-loading" role="status">{t.calendarLoading}</div>
              ) : (
                <div className="ids-calendar-scroll" role="region" aria-label={t.weekRange} tabIndex={0}>
                  <div className="ids-calendar-grid">
                    <div className="ids-calendar-days">
                      {weekInfo.days.map((day) => (
                        <div className={["ids-calendar-day", day.today ? "is-today" : ""].filter(Boolean).join(" ")}
                          key={day.date} aria-current={day.today ? "date" : undefined}>
                          <span className="ids-calendar-day-name">{day.day}</span>
                          <time className="ids-calendar-day-date" dateTime={day.date}>{day.label}</time>
                        </div>
                      ))}
                    </div>
                    <div className="ids-calendar-lanes">
                      {eventDefinitions.map((definition) => {
                        const row = eventRows.find((item) => item.event_type === definition.key);
                        const occurrence = row?.occurrences?.[0] || null;
                        const columns = occurrence ? occurrenceColumns(occurrence, weekInfo.days, language) : null;
                        const title = language === "en" ? definition.en : definition.id;
                        const isScheduled = Boolean(row?.schedule);
                        return (
                          <div className="ids-calendar-lane" key={definition.key}>
                            {occurrence && columns ? (
                              <article className={"ids-event-card ids-event-card--" + definition.key}
                                style={{ gridColumn: (columns.start + 1) + " / " + (columns.end + 2) }}>
                                <div className="ids-event-card__copy">
                                  <strong className="ids-event-card__title">{title}</strong>
                                  <span className="ids-event-card__time">{formatEventTime(occurrence.starts_at, language)} {t.timeSuffix}</span>
                                </div>
                                {isAdmin && eventStorageReady ? (
                                  <IconButton icon={<SvgIcon name="edit-3" size="sm" />} label={t.editEvent + ": " + title}
                                    title={t.editEvent} size="sm" onClick={() => openEventEditor(definition, row)} />
                                ) : null}
                              </article>
                            ) : (
                              <div className="ids-event-unscheduled" style={{ gridColumn: "1 / -1" }}>
                                <div className="ids-event-card__copy">
                                  <strong className="ids-event-card__title">{title}</strong>
                                  <span className="ids-event-empty-label">
                                    {isScheduled ? t.scheduledElsewhere + ": " + formatEventDate(row.schedule.starts_at, language) : t.noSchedule}
                                  </span>
                                </div>
                                {isAdmin && eventStorageReady ? (
                                  <IconButton icon={<SvgIcon name="edit-3" size="sm" />} label={t.editEvent + ": " + title}
                                    title={t.editEvent} size="sm" onClick={() => openEventEditor(definition, row)} />
                                ) : null}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
              <p className="ids-calendar-hint">{t.calendarHint}</p>
            </Card>

            <div className="ids-section-heading ids-bgb-heading">
              <div><p className="ids-eyebrow">BLACK GOLD BATTLEFIELD</p><h2>{t.bgbTeams}</h2></div>
            </div>
            <Card className="ids-bgb-card">
              <Tabs value={bgbTab} onChange={setBgbTab} tabs={bgbTabs}
                ariaLabel={t.bgbTeams} className="ids-bgb-tabs" />
            </Card>
          </section>
        ) : null}

        {activeTab === "feedback" ? (
          <section className="ids-section ids-feedback-section">
            <div className="ids-section-heading">
              <div><p className="ids-eyebrow">IDS COMMUNITY</p><h2>{t.feedback}</h2></div>
            </div>
            <Card className="ids-feedback-form-card">
              <h3>{t.feedbackTitle}</h3>
              <form className="ids-feedback-form" onSubmit={submitFeedback}>
                <div className="ids-feedback-fields">
                  <TextField label={t.name} value={name} onChange={(event) => setName(event.target.value.slice(0, 16))}
                    placeholder={t.namePlaceholder} maxLength={16} autoComplete="nickname" required helpText={t.nameHelp} />
                  <TextField label={t.serverLabel} value={server}
                    onChange={(event) => setServer(event.target.value.replace(/[^0-9]/g, "").slice(0, 3))}
                    placeholder={t.serverPlaceholder} maxLength={3} inputMode="numeric" pattern="[0-9]{1,3}" required helpText={t.serverHelp} />
                </div>
                <TextField as="textarea" label={t.message} value={message}
                  onChange={(event) => setMessage(event.target.value.slice(0, 1000))}
                  placeholder={t.messagePlaceholder} rows={4} maxLength={1000} required helpText={t.messageHelp} />
                {formError ? <p className="ids-form-alert" role="alert">{formError}</p> : null}
                {notice ? <p className="ids-form-success" role="status">{notice}</p> : null}
                <Button type="submit" wide loading={formLoading} disabled={formLoading}>{formLoading ? t.sending : t.send}</Button>
              </form>
            </Card>
            <div className="ids-feedback-list-heading"><h3>{t.feedbackList}</h3><Badge>{feedback.length}</Badge></div>
            {feedbackLoading ? (
              <div className="ids-feedback-loading" role="status">{t.loading}</div>
            ) : feedbackError ? (
              <ErrorState title={t.loadError} description={feedbackError}
                onRetry={() => fetchPage(1, false, accessToken)} retryLabel={language === "id" ? "Coba lagi" : "Try again"} />
            ) : feedback.length ? (
              <div className="ids-feedback-list">
                {feedback.map((item) => <FeedbackItem key={item.id} item={item} language={language} isAdmin={isAdmin} onDelete={setPendingDelete} />)}
                {hasMore ? <Button variant="secondary" wide loading={moreLoading} disabled={moreLoading}
                  onClick={() => fetchPage(page + 1, true, accessToken)}>{moreLoading ? t.loading : t.loadMore}</Button> : null}
              </div>
            ) : (
              <EmptyState title={t.noFeedback} description={t.noFeedbackDescription}
                icon={<SvgIcon name="message-square" size="xl" />} />
            )}
          </section>
        ) : null}
      </div>

      <BottomNavigation fixed variant="equal" className="ids-bottom-navigation"
        ariaLabel={language === "id" ? "Navigasi aliansi IDS" : "IDS alliance navigation"} items={navItems} />

      <Dialog open={Boolean(eventModal)} onClose={() => { if (!eventSaving) setEventModal(null); }}
        title={eventModal ? (language === "en" ? eventModal.en : eventModal.id) : t.eventEditorTitle}
        description={t.eventEditorTitle} closeLabel={t.cancel}
        actions={<>
          {eventModal && eventRows.find((item) => item.event_type === eventModal.key)?.schedule ? (
            <Button variant="danger" disabled={eventSaving} onClick={() => { setPendingEventDelete(eventModal); setEventModal(null); }}>{t.removeSchedule}</Button>
          ) : null}
          <Button variant="secondary" disabled={eventSaving} onClick={() => setEventModal(null)}>{t.cancel}</Button>
          <Button type="submit" form="ids-event-editor-form" loading={eventSaving} disabled={eventSaving}>{eventSaving ? t.saving : t.save}</Button>
        </>}>
        {eventDraft ? (
          <form id="ids-event-editor-form" className="ids-event-editor" onSubmit={saveEvent}>
            <TextField label={t.startDate} type="date" value={eventDraft.startDate}
              onChange={(event) => setEventDraft((value) => ({ ...value, startDate: event.target.value, endDate: value.endDate < event.target.value ? event.target.value : value.endDate }))} required />
            <TextField label={t.endDate} type="date" min={eventDraft.startDate} value={eventDraft.endDate}
              onChange={(event) => setEventDraft((value) => ({ ...value, endDate: event.target.value }))} required />
            <TextField label={t.eventTime + " · " + t.timeSuffix} type="time" value={eventDraft.time}
              onChange={(event) => setEventDraft((value) => ({ ...value, time: event.target.value }))} required />
            <TextField as="select" label={t.recurrence} value={eventDraft.recurrence}
              onChange={(event) => setEventDraft((value) => ({ ...value, recurrence: event.target.value }))}>
              <option value="none">{t.once}</option>
              <option value="weekly">{t.weekly}</option>
              <option value="biweekly">{t.biweekly}</option>
            </TextField>
            {eventEditorError ? <p className="ids-form-alert" role="alert">{eventEditorError}</p> : null}
          </form>
        ) : null}
      </Dialog>
      <ConfirmDialog open={Boolean(pendingEventDelete)}
        onClose={() => { if (!eventDeleteLoading) setPendingEventDelete(null); }}
        onConfirm={deleteEventSchedule} title={t.deleteEventTitle} description={t.deleteEventDescription}
        confirmLabel={eventDeleteLoading ? t.saving : t.removeSchedule} cancelLabel={t.cancel}
        confirmVariant="danger" loading={eventDeleteLoading} />

      <ConfirmDialog open={Boolean(pendingDelete)}
        onClose={() => { if (!deleteLoading) setPendingDelete(null); }}
        onConfirm={deleteFeedback} title={t.deleteTitle} description={t.deleteDescription}
        confirmLabel={deleteLoading ? t.deleting : t.confirmDelete} cancelLabel={t.cancel}
        confirmVariant="danger" loading={deleteLoading} />
    </main>
  );
}

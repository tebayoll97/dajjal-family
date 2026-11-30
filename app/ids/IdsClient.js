"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/app/components/LanguageProvider";
import { supabase } from "@/lib/supabase";
import {
  Accordion, Badge, BottomNavigation, Button, Card, ConfirmDialog, EmptyState,
  ErrorState, IconButton, SvgIcon, TextField,
} from "@/app/components/ui";
import "./ids.css";

const positions = [
  { key: "war", icon: "swords", id: "Dewa Perang", en: "War Chief", member: "daddyisback" },
  { key: "recruiter", icon: "user-plus", id: "Perekrut", en: "Recruiter", member: "Kosong", memberEn: "Vacant" },
  { key: "muse", icon: "crown", id: "Dewi", en: "Muse", member: "-MF-" },
  { key: "butler", icon: "camera", id: "Butler", en: "Butler", member: "LostMan" },
];

const ranks = [
  { value: "r5", rank: "R5", title: "LostMaster", members: ["† Dajjal · †"] },
  { value: "r4", rank: "R4", title: "HighRegent", members: ["LostMan", "-MF-", "daddyisback", "Fiona x", "DrakenT"] },
  { value: "r3", rank: "R3", title: "RoyalBlood", members: [] },
  { value: "r2", rank: "R2", title: "TheRascals", members: [] },
  { value: "r1", rank: "R1", title: "LostFamily", members: [] },
];

const copy = {
  id: {
    tagline: "INDEPENDENT · DISCIPLINED · SOLID", server: "SERVER 278",
    positions: "POSISI KHUSUS", structure: "STRUKTUR ANGGOTA",
    members: "Anggota", info: "Info Event", feedback: "Feedback",
    emptyRoster: "Daftar anggota untuk jabatan ini belum ditambahkan.",
    memberCount: (n) => n + " anggota tercatat",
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
  },
  en: {
    tagline: "INDEPENDENT · DISCIPLINED · SOLID", server: "SERVER 278",
    positions: "SPECIAL POSITIONS", structure: "MEMBER STRUCTURE",
    members: "Members", info: "Event Info", feedback: "Feedback",
    emptyRoster: "The member list for this rank has not been added yet.",
    memberCount: (n) => n + " listed members",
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
  },
};

function MemberIdentity({ name, language }) {
  return (
    <div className="ids-member-identity">
      <span className="ids-member-avatar" aria-hidden="true"><SvgIcon name="user" size="xl" /></span>
      <span className="ids-member-name">{name}</span>
      <span className="ids-member-caption">{language === "id" ? "Anggota IDS" : "IDS Member"}</span>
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

  const accordionItems = useMemo(() => ranks.map((rank) => ({
    value: rank.value,
    title: (
      <span className="ids-rank-heading">
        <Badge variant="warning">{rank.rank}</Badge>
        <strong>{rank.title}</strong>
        <span className="ids-rank-count">{t.memberCount(rank.members.length)}</span>
      </span>
    ),
    content: rank.members.length ? (
      <div className="ids-member-grid">
        {rank.members.map((member) => <MemberIdentity key={member} name={member} language={language} />)}
      </div>
    ) : (
      <EmptyState className="ids-roster-empty" icon={<SvgIcon name="users" size="xl" />}
        title={language === "id" ? "Daftar belum tersedia" : "Roster not available"}
        description={t.emptyRoster} />
    ),
  })), [language, t]);

  const navItems = [
    { key: "events", label: t.info, icon: <SvgIcon name="calendar" size="lg" />, active: activeTab === "events", onClick: () => setActiveTab("events") },
    { key: "feedback", label: t.feedback, icon: <SvgIcon name="message-square" size="lg" />, active: activeTab === "feedback", onClick: () => setActiveTab("feedback") },
  ];

  return (
    <main className="ids-page">
      <header className="ids-hero">
        <div className="ids-brand">
          <span className="ids-brand-mark" aria-hidden="true"><SvgIcon name="shield" size="2rem" /></span>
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
              {positions.map((position) => (
                <Card className="ids-position-card" key={position.key}>
                  <span className="ids-position-icon"><SvgIcon name={position.icon} size="xl" /></span>
                  <span className="ids-position-label">{language === "id" ? position.id : position.en}</span>
                  <strong>{language === "en" && position.memberEn ? position.memberEn : position.member}</strong>
                </Card>
              ))}
            </div>
            <div className="ids-section-heading ids-structure-heading">
              <div><p className="ids-eyebrow">{language === "id" ? "HIERARKI" : "HIERARCHY"}</p><h2>{t.structure}</h2></div>
              <Badge>{ranks.length} Ranks</Badge>
            </div>
            <Accordion className="ids-rank-accordion"
              ariaLabel={language === "id" ? "Struktur anggota aliansi" : "Alliance member structure"}
              items={accordionItems} multiple defaultOpen={["r5", "r4"]} />
          </section>
        ) : null}

        {activeTab === "events" ? (
          <section className="ids-section ids-empty-tab">
            <EmptyState icon={<SvgIcon name="calendar" size="xl" />} title={t.info} description={t.eventEmpty} />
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

      <BottomNavigation fixed className="ids-bottom-navigation"
        ariaLabel={language === "id" ? "Navigasi aliansi IDS" : "IDS alliance navigation"}
        items={navItems}
        centerAction={{ label: t.members, icon: <SvgIcon name="users" size="xl" />,
          active: activeTab === "members", onClick: () => setActiveTab("members") }}
      />
      <ConfirmDialog open={Boolean(pendingDelete)}
        onClose={() => { if (!deleteLoading) setPendingDelete(null); }}
        onConfirm={deleteFeedback} title={t.deleteTitle} description={t.deleteDescription}
        confirmLabel={deleteLoading ? t.deleting : t.confirmDelete} cancelLabel={t.cancel}
        confirmVariant="danger" loading={deleteLoading} />
    </main>
  );
}

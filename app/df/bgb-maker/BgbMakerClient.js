"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "../../components/LanguageProvider";
import { Badge, Button, ConfirmDialog, Dialog, SvgIcon, TextField } from "../../components/ui";
import styles from "./bgb-maker.module.css";

const ROLE_BY_ID = {
  1: "rare", 2: "rare", 3: "rare", 4: "rare", 5: "rare", 6: "rare",
  7: "militaryTop", 8: "militaryTop",
  9: "militaryBottom", 10: "militaryBottom",
  11: "hospitalTop", 12: "hospitalBottom",
  13: "refineryA", 14: "refineryB", 15: "refineryC",
  16: "refineryD", 17: "refineryE", 18: "refineryF",
  19: "helper", 20: "helper",
  21: "militaryTop", 22: "militaryBottom",
  23: "hospitalTop", 24: "hospitalBottom",
  25: "refineryA", 26: "refineryB", 27: "refineryC",
  28: "refineryD", 29: "refineryE", 30: "refineryF",
};

const ROLE_COLORS = {
  rare: "#d9363e",
  militaryTop: "#243e68",
  militaryBottom: "#243e68",
  hospitalTop: "#218653",
  hospitalBottom: "#218653",
  refineryA: "#45a9d8",
  refineryB: "#45a9d8",
  refineryC: "#45a9d8",
  refineryD: "#45a9d8",
  refineryE: "#45a9d8",
  refineryF: "#45a9d8",
  helper: "#7652a8",
};

const ROLE_LABEL_KEYS = {
  rare: "rareBall",
  militaryTop: "militaryTop",
  militaryBottom: "militaryBottom",
  hospitalTop: "hospitalTop",
  hospitalBottom: "hospitalBottom",
  refineryA: "refineryA",
  refineryB: "refineryB",
  refineryC: "refineryC",
  refineryD: "refineryD",
  refineryE: "refineryE",
  refineryF: "refineryF",
  helper: "helper",
};

const MAP1_REFINERY = {
  A: [1, 11, 13, 21, 25],
  B: [2, 12, 14, 22, 26],
  C: [3, 7, 15, 27],
  D: [4, 8, 16, 28],
  E: [5, 9, 17, 19, 23, 29],
  F: [6, 10, 18, 20, 24, 30],
};

const MAP2_REFINERY = {
  A: [13, 25],
  B: [14, 26],
  C: [15, 27],
  D: [16, 28],
  E: [5, 17, 19, 29],
  F: [6, 18, 20, 30],
};

const MAP2_BUILDINGS = {
  MT: [1, 7, 8, 21],
  MB: [2, 9, 10, 22],
  HT: [3, 11, 23],
  HB: [4, 12, 24],
};

const FINAL_BUILDINGS = {
  MT: [7, 8, 21],
  MB: [9, 10, 22],
  HT: [11, 23],
  HB: [12, 24],
};

const FINAL_REFINERY = {
  A: [13, 25],
  B: [14, 26],
  C: [15, 27],
  D: [16, 28],
  E: [17, 19, 29],
  F: [18, 20, 30],
};

const TEXT = {
  id: {
    eyebrow: "DARKWAR SURVIVAL · BATTLE PLANNER",
    battlefield: "Black Gold Battlefield",
    title: "BGB Maker",
    subtitle: "Atur pemain, susun formasi, dan siapkan strategi pertempuran.",
    fullscreen: "Layar penuh",
    exitFullscreen: "Keluar layar penuh",
    preview: "Live Preview",
    expand: "Perbesar",
    collapse: "Tutup preview",
    inputs: "Daftar pemain",
    active: "Utama",
    reserve: "Cadangan",
    total: "Total",
    export: "Ekspor PNG",
    exporting: "Menyiapkan...",
    sample: "Isi contoh",
    reset: "Kosongkan",
    name: "Nama pemain",
    player: "Pemain",
    recommendation: "Rekomendasi: masukkan pemain terkuat/inti dimulai dari nomor 1.",
    rareBall: "Rare Ball",
    military: "Military",
    hospital: "Hospital",
    refinery: "Refinery",
    militaryTop: "Military Top",
    militaryBottom: "Military Bottom",
    hospitalTop: "Hospital Top",
    hospitalBottom: "Hospital Bottom",
    refineryA: "Refinery A",
    refineryB: "Refinery B",
    refineryC: "Refinery C",
    refineryD: "Refinery D",
    refineryE: "Refinery E",
    refineryF: "Refinery F",
    helper: "Helper (Fleksibel)",
    substitute: "Substitute",
    map1: "1 · Refinery",
    map2: "2 · Hospital & Military",
    map3: "3 · Rare Ball / Posisi Final",
    divisions: "4 · Daftar Posisi",
    saveDraft: "Simpan", openDrafts: "Buka Draft", savedDraftsTitle: "Daftar Tersimpan", closeDrafts: "Tutup daftar tersimpan", saveDraftTitle: "Simpan strategi", draftName: "Nama strategi", draftNamePlaceholder: "Contoh: Strategi BGB Sabtu",
    drafts: "Draft tersimpan", noDrafts: "Belum ada draft tersimpan.", loadDraft: "Muat Draft", deleteDraft: "Hapus",
    loadDraftTitle: "Muat strategi ini?", deleteDraftTitle: "Hapus draft ini?", loadDraftDescription: "Data pemain dan formasi saat ini akan digantikan oleh draft yang dipilih.", deleteDraftDescription: "Draft ini akan dihapus permanen dari penyimpanan perangkat ini.",
    save: "Simpan", cancel: "Batal", nameRequired: "Masukkan nama strategi terlebih dahulu.", previous: "Sebelumnya", next: "Berikutnya", page: "Halaman", of: "dari", showing: "Menampilkan",
    savedToast: "Draft berhasil disimpan.", loadedToast: "Draft berhasil dimuat.", deletedToast: "Draft berhasil dihapus.", storageError: "Penyimpanan draft tidak tersedia di browser ini.",
    desktopHint: "Gunakan mode desktop agar lebih nyaman saat mengatur pemain", rareCategory: "Rare Ball", militaryCategory: "Military", hospitalCategory: "Hospital", refineryCategory: "Refinery", substituteCategory: "Substitute",
    positionKeyTitle: "KETERANGAN KODE POSISI", positionKeyLine1: "HT = Hospital Top · HB = Hospital Bottom", positionKeyLine2: "MT = Military Top · MB = Military Bottom", positionKeyLine3: "A–F = Refinery A sampai Refinery F",
    phase1Title: "FASE 1 · REFINERY",
    phase1Text1: "Semua 30 pemain dikerahkan ke Refinery A–F.",
    phase1Text2: "Bangunan lain belum terbuka.",
    phase2Title: "FASE 2 · HOSPITAL & MILITARY",
    phase2Text1: "Pemain sesuai penugasan dipindahkan ke Hospital dan Military.",
    phase2Text2: "Pemain lainnya tetap menjaga Refinery.",
    phase3Title: "FASE 3 · PEREBUTAN RARE BALL",
    phase3Text1: "Pemain 1–6 menuju bangunan tengah untuk mengambil Rare Ball.",
    phase3Text2: "Bawa Rare Ball kembali ke markas sendiri.",
    powerTitle: "URUTAN KEKUATAN",
    powerText1: "Nomor terkecil berarti power terkuat.",
    powerText2: "Urutan nama di map dimulai dari nomor 1.",
    legendTitle: "KODE POSISI",
    legendText1: "MT: Military Top · MB: Military Bottom",
    legendText2: "HT: Hospital Top · HB: Hospital Bottom · A–F: Refinery.",
    reserveText: "Pemain cadangan ditandai Substitute dan ditampilkan dengan teks abu-abu di map.",
    zoomHint: "Ketuk Perbesar untuk membaca nama di peta.",
    exportTitle: "Ekspor formasi sebagai PNG?",
    exportDescription: "Gambar PNG akan dibuat dalam resolusi tinggi.",
    yesExport: "Ya, Ekspor PNG",
    noExport: "Tidak",
    exportError: "PNG belum dapat dibuat. Coba lagi.",
    downloadPrefix: "Bgb-strategi-",
    count: "pemain",
    emptyName: "Belum diisi",
    map1Caption: "30 PEMAIN · PENEMPATAN AWAL REFINERY",
    map2Caption: "HOSPITAL & MILITARY TERBUKA",
    map3Caption: "RARE BALL RUN · POSISI FINAL",
  },
  en: {
    eyebrow: "DARKWAR SURVIVAL · BATTLE PLANNER",
    battlefield: "Black Gold Battlefield",
    title: "BGB Maker",
    subtitle: "Assign players, organize formations, and prepare your battle strategy.",
    fullscreen: "Fullscreen",
    exitFullscreen: "Exit fullscreen",
    preview: "Live Preview",
    expand: "Expand",
    collapse: "Close preview",
    inputs: "Player roster",
    active: "Main",
    reserve: "Substitute",
    total: "Total",
    export: "Export PNG",
    exporting: "Preparing...",
    sample: "Load sample",
    reset: "Clear",
    name: "Player name",
    player: "Player",
    recommendation: "Recommendation: enter the strongest/core players first, starting from number 1.",
    rareBall: "Rare Ball",
    military: "Military",
    hospital: "Hospital",
    refinery: "Refinery",
    militaryTop: "Military Top",
    militaryBottom: "Military Bottom",
    hospitalTop: "Hospital Top",
    hospitalBottom: "Hospital Bottom",
    refineryA: "Refinery A",
    refineryB: "Refinery B",
    refineryC: "Refinery C",
    refineryD: "Refinery D",
    refineryE: "Refinery E",
    refineryF: "Refinery F",
    helper: "Helper (Flexible)",
    substitute: "Substitute",
    map1: "1 · Refinery",
    map2: "2 · Hospital & Military",
    map3: "3 · Rare Ball / Final Positions",
    divisions: "4 · Position List",
    saveDraft: "Save Draft", saveDraftTitle: "Save strategy", draftName: "Strategy name", draftNamePlaceholder: "Example: Saturday BGB Strategy",
    drafts: "Saved Drafts", openDrafts: "Open Drafts", savedDraftsTitle: "Saved Drafts", closeDrafts: "Close saved drafts", noDrafts: "No saved drafts yet.", loadDraft: "Load Draft", deleteDraft: "Delete",
    loadDraftTitle: "Load this strategy?", deleteDraftTitle: "Delete this draft?", loadDraftDescription: "The current player names and formation will be replaced by the selected draft.", deleteDraftDescription: "This draft will be permanently deleted from this device.",
    save: "Save", cancel: "Cancel", nameRequired: "Enter a strategy name first.", previous: "Previous", next: "Next", page: "Page", of: "of", showing: "Showing",
    savedToast: "Draft saved successfully.", loadedToast: "Draft loaded successfully.", deletedToast: "Draft deleted successfully.", storageError: "Draft storage is unavailable in this browser.",
    desktopHint: "Use desktop mode for a more comfortable player setup", rareCategory: "Rare Ball", militaryCategory: "Military", hospitalCategory: "Hospital", refineryCategory: "Refinery", substituteCategory: "Substitute",
    positionKeyTitle: "POSITION CODE KEY", positionKeyLine1: "HT = Hospital Top · HB = Hospital Bottom", positionKeyLine2: "MT = Military Top · MB = Military Bottom", positionKeyLine3: "A–F = Refinery A through Refinery F",
    phase1Title: "PHASE 1 · REFINERY",
    phase1Text1: "All 30 players deploy to Refineries A–F.",
    phase1Text2: "Other buildings are not open yet.",
    phase2Title: "PHASE 2 · HOSPITAL & MILITARY",
    phase2Text1: "Assigned players move to Hospital and Military.",
    phase2Text2: "The remaining players keep defending the Refineries.",
    phase3Title: "PHASE 3 · RARE BALL CONTEST",
    phase3Text1: "Players 1–6 move to the central building to collect the Rare Ball.",
    phase3Text2: "Carry the Rare Ball back to their own base.",
    powerTitle: "POWER ORDER",
    powerText1: "The lower the player number, the stronger the power.",
    powerText2: "Map names are always sorted from number 1.",
    legendTitle: "POSITION KEY",
    legendText1: "MT: Military Top · MB: Military Bottom",
    legendText2: "HT: Hospital Top · HB: Hospital Bottom · A–F: Refinery.",
    reserveText: "Substitute players are marked as Substitute and shown in gray on the map.",
    zoomHint: "Tap Expand to read map labels.",
    exportTitle: "Export this formation as PNG?",
    exportDescription: "A high-resolution PNG will be created.",
    yesExport: "Yes, Export PNG",
    noExport: "No",
    exportError: "Could not create the PNG. Please try again.",
    downloadPrefix: "Bgb-strategi-",
    count: "players",
    emptyName: "Empty",
    map1Caption: "30 PLAYERS · INITIAL REFINERY DEPLOYMENT",
    map2Caption: "HOSPITAL & MILITARY OPEN",
    map3Caption: "RARE BALL RUN · FINAL POSITIONS",
  },
};

const BGB_DRAFT_DB = "df-bgb-maker";
const BGB_DRAFT_STORE = "drafts";

function openBgbDraftDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") { reject(new Error("IndexedDB unavailable")); return; }
    const request = indexedDB.open(BGB_DRAFT_DB, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(BGB_DRAFT_STORE)) db.createObjectStore(BGB_DRAFT_STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB open failed"));
  });
}
async function getAllBgbDrafts() {
  const db = await openBgbDraftDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(BGB_DRAFT_STORE, "readonly").objectStore(BGB_DRAFT_STORE).getAll();
    request.onsuccess = () => { db.close(); resolve((request.result || []).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))); };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}
async function putBgbDraft(draft) {
  const db = await openBgbDraftDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BGB_DRAFT_STORE, "readwrite");
    tx.objectStore(BGB_DRAFT_STORE).put(draft);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
    tx.onabort = () => { db.close(); reject(tx.error); };
  });
}
async function deleteBgbDraft(id) {
  const db = await openBgbDraftDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BGB_DRAFT_STORE, "readwrite");
    tx.objectStore(BGB_DRAFT_STORE).delete(id);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
    tx.onabort = () => { db.close(); reject(tx.error); };
  });
}
function makeDraftId() {
  return typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : "draft-" + Date.now() + "-" + Math.random().toString(36).slice(2);
}

function makePlayers() {
  return Array.from({ length: 30 }, (_, index) => ({ id: index + 1, name: "" }));
}

function roleLabel(role, t) {
  return t[ROLE_LABEL_KEYS[role]] || t.refinery;
}

function playerColor(player) {
  if (player.id >= 21) return "#9299a3";
  return ROLE_COLORS[ROLE_BY_ID[player.id]] || "#ffffff";
}

function playersByIds(ids, players) {
  const wanted = new Set(ids);
  return players.filter((player) => wanted.has(player.id)).sort((a, b) => a.id - b.id);
}

function MapMarker({ type, x, y, label, fill = "#fff", opacity = 1 }) {
  if (type === "drop") return <g transform={"translate(" + x + " " + y + ")"} opacity={opacity}><path d="M0 -22 C-7 -12 -16 -3 -16 7 A16 16 0 0 0 16 7 C16 -3 7 -12 0 -22Z" fill={fill} stroke="#24170f" strokeWidth="3"/><text y="7" textAnchor="middle" fontSize="17" fontWeight="900" fill="#17120e">{label}</text></g>;
  if (type === "star") return <g transform={"translate(" + x + " " + y + ")"} opacity={opacity}><path d="M0 -25 L8 -8 26 -7 13 6 17 25 0 15 -17 25 -13 6 -26 -7 -8 -8Z" fill={fill} stroke="#24170f" strokeWidth="3"/><text y="6" textAnchor="middle" fontSize="14" fontWeight="900" fill="#17120e">{label}</text></g>;
  if (type === "plus") return <g transform={"translate(" + x + " " + y + ")"} opacity={opacity}><path d="M-8 -24 Q-16 -24 -16 -15 V-8 H-23 Q-31 -8 -31 0 Q-31 8 -23 8 H-16 V16 Q-16 24 -8 24 H8 Q16 24 16 16 V8 H23 Q31 8 31 0 Q31 -8 23 -8 H16 V-16 Q16 -24 8 -24Z" fill={fill} stroke="#24170f" strokeWidth="3"/><text y="5" textAnchor="middle" fontSize="13" fontWeight="900" fill="#17120e">{label}</text></g>;
  if (type === "shield") return <g transform={"translate(" + x + " " + y + ")"} opacity={opacity}><path d="M-30 -20 L-12 -28 L0 -22 L12 -28 L30 -20 L26 12 Q20 32 0 39 Q-20 32 -26 12Z" fill={fill} stroke="#24170f" strokeWidth="3"/><text y="9" textAnchor="middle" fontSize="21" fontWeight="900" fill="#fff">{label}</text></g>;
  return <g transform={"translate(" + x + " " + y + ")"} opacity={opacity}><path d="M-36 -24 L0 -46 L36 -24 V28 H-36Z" fill="#fff" stroke="#24170f" strokeWidth="4"/><path d="M-13 28 V-2 Q-13 -18 0 -18 Q13 -18 13 -2 V28" fill="#9a6438" stroke="#24170f" strokeWidth="3"/><text y="11" textAnchor="middle" fontSize="19" fontWeight="900" fill="#fff">{label}</text></g>;
}

function NameTag({ x, y, players, lineHeight = 16, fontSize = 13 }) {
  const named = players.filter((player) => player.name.trim()).sort((a, b) => a.id - b.id);
  if (!named.length) return null;
  return (
    <g>
      {named.map((player, index) => (
        <text
          key={player.id}
          x={x}
          y={y + index * lineHeight}
          textAnchor="middle"
          fontSize={fontSize}
          fontWeight="900"
          fill={playerColor(player)}
          stroke="#ffffff"
          strokeWidth="1.8"
          strokeLinejoin="round"
          paintOrder="stroke"
        >{player.name.trim()}</text>
      ))}
    </g>
  );
}

function MapPanel({ x, y, title, stage, players, t }) {
  const refineryGroups = stage === 1 ? MAP1_REFINERY : stage === 2 ? MAP2_REFINERY : FINAL_REFINERY;
  const buildingGroups = stage === 3 ? FINAL_BUILDINGS : MAP2_BUILDINGS;
  const refineryPoints = [
    { key: "A", x: 200, y: 205, tx: 200, ty: 246 },
    { key: "B", x: 392, y: 205, tx: 410, ty: 246 },
    { key: "C", x: 116, y: 294, tx: 116, ty: 333 },
    { key: "D", x: 490, y: 294, tx: 490, ty: 333 },
    { key: "E", x: 213, y: 380, tx: 200, ty: 420 },
    { key: "F", x: 393, y: 380, tx: 410, ty: 420 },
  ];
  const openedOpacity = stage === 1 ? 0.2 : 1;
  const rarePlayers = stage === 3 ? playersByIds([1, 2, 3, 4, 5, 6], players) : [];

  return (
    <g transform={"translate(" + x + " " + y + ")"}>
      <rect x="4" y="4" width="616" height="592" rx="30" fill="#b77b49" stroke="#24170f" strokeWidth="8"/>
      <rect x="9" y="9" width="606" height="582" rx="25" fill="none" stroke="#f0b56c" strokeWidth="3"/>
      <rect x="178" y="17" width="270" height="46" rx="24" fill="#211710" stroke="#fff" strokeWidth="2"/>
      <circle cx="211" cy="40" r="18" fill="#fff"/>
      <text x="211" y="47" fontSize="22" fontWeight="900" textAnchor="middle" fill="#17120e">{stage}</text>
      <text x="330" y="47" fontSize="20" fontWeight="900" textAnchor="middle" fill="#fff">{title}</text>
      <rect x="402" y="82" width="126" height="342" rx="10" fill="none" stroke="#e4a35f" strokeWidth="4" opacity=".45"/>

      <MapMarker type="star" x={120} y={112} label="MT" opacity={openedOpacity}/>
      <MapMarker type="plus" x={300} y={132} label="HT" opacity={openedOpacity}/>
      <MapMarker type="shield" x={515} y={86} label="B" fill="#1677ed" opacity={openedOpacity}/>
      <MapMarker type="shield" x={105} y={500} label="R" fill="#df1020"/>
      <MapMarker type="plus" x={300} y={458} label="HB" opacity={openedOpacity}/>
      <MapMarker type="star" x={510} y={490} label="MB" opacity={openedOpacity}/>
      {refineryPoints.map((point) => <MapMarker key={point.key} type="drop" x={point.x} y={point.y} label={point.key}/>)}
      {stage === 3
        ? <MapMarker type="star" x={300} y={298} label="RB" fill="#f2c14e"/>
        : <MapMarker type="house" x={300} y={298} label="F" opacity={0.2}/>
      }

      {refineryPoints.map((point) => (
        <NameTag key={point.key} x={point.tx} y={point.ty} players={playersByIds(refineryGroups[point.key], players)} lineHeight={16}/>
      ))}

      {stage >= 2 && <>
        <NameTag x={120} y={151} players={playersByIds(buildingGroups.MT, players)}/>
        <NameTag x={300} y={171} players={playersByIds(buildingGroups.HT, players)}/>
        <NameTag x={300} y={497} players={playersByIds(buildingGroups.HB, players)}/>
        <NameTag x={510} y={529} players={playersByIds(buildingGroups.MB, players)}/>
      </>}

      {stage === 3 && <NameTag x={300} y={343} players={rarePlayers} lineHeight={17} fontSize={14}/>}
      <text x="300" y="575" fontSize="11" textAnchor="middle" fill="#f9e3c6" opacity=".9">
        {stage === 1 ? t.map1Caption : stage === 2 ? t.map2Caption : t.map3Caption}
      </text>
    </g>
  );
}

function DivisionPanel({ x, y, t, players }) {
  const groups = [
    { key: "rare", title: t.rareCategory, ids: [1, 2, 3, 4, 5, 6], color: "#d9363e" },
    { key: "military", title: t.militaryCategory, ids: [7, 8, 9, 10, 21, 22], color: "#315f9b" },
    { key: "hospital", title: t.hospitalCategory, ids: [11, 12, 23, 24], color: "#218653" },
    { key: "refinery", title: t.refineryCategory, ids: [13, 14, 15, 16, 17, 18, 19, 20, 25, 26, 27, 28, 29, 30], color: "#168dbb" },
    { key: "substitute", title: t.substituteCategory, ids: [21, 22, 23, 24, 25, 26, 27, 28, 29, 30], color: "#818894" },
  ];
  const positionCodes = {
    7: "MT", 8: "MT", 9: "MB", 10: "MB", 21: "MT", 22: "MB",
    11: "HT", 12: "HB", 23: "HT", 24: "HB",
    13: "A", 14: "B", 15: "C", 16: "D", 17: "E", 18: "F",
    19: "E", 20: "F", 25: "A", 26: "B", 27: "C", 28: "D", 29: "E", 30: "F",
  };
  return (
    <g transform={"translate(" + x + " " + y + ")"}>
      <rect x="4" y="4" width="616" height="592" rx="30" fill="#fff" stroke="#24170f" strokeWidth="8"/>
      <rect x="18" y="18" width="580" height="48" rx="12" fill="#211710"/>
      <text x="308" y="49" textAnchor="middle" fontSize="21" fontWeight="900" fill="#fff">{t.divisions}</text>
      {groups.map((group, index) => {
        const center = 67 + index * 118;
        const assigned = players.filter((player) => group.ids.includes(player.id) && player.name.trim()).sort((a, b) => a.id - b.id);
        return (
          <g key={group.key}>
            <rect x={center - 53} y="91" width="106" height="34" rx="9" fill={group.color}/>
            <text x={center} y="113" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff" fontFamily="Arial, sans-serif">{group.title}</text>
            {assigned.length ? assigned.map((player, playerIndex) => {
              const code = positionCodes[player.id];
              const label = code ? player.name.trim() + " (" + code + ")" : player.name.trim();
              return (
                <text
                  key={player.id}
                  x={center}
                  y={151 + playerIndex * 25}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="600"
                  fontFamily="Arial, Helvetica, sans-serif"
                  fill={group.color}
                >{label}</text>
              );
            }) : <text x={center} y="153" textAnchor="middle" fontSize="10" fill="#9299a3" fontFamily="Arial, sans-serif">—</text>}
          </g>
        );
      })}
      <line x1="24" y1="505" x2="592" y2="505" stroke="#d2d2d2" strokeWidth="1.5"/>
      <text x="28" y="526" fontSize="10" fontWeight="700" fill="#17120e" fontFamily="Arial, sans-serif">{t.positionKeyTitle}</text>
      <text x="28" y="543" fontSize="9.5" fill="#17120e" fontFamily="Arial, sans-serif">{t.positionKeyLine1}</text>
      <text x="28" y="559" fontSize="9.5" fill="#17120e" fontFamily="Arial, sans-serif">{t.positionKeyLine2}</text>
      <text x="28" y="575" fontSize="9.5" fill="#17120e" fontFamily="Arial, sans-serif">{t.positionKeyLine3}</text>
    </g>
  );
}
function BgbArtwork({ players, t, svgRef }) {
  return (
    <svg ref={svgRef} className={styles.artwork} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1248 1248" role="img" aria-label={t.title + " - " + t.divisions}>
      <defs>
        <linearGradient id="bgb-board" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#bd824e"/><stop offset="1" stopColor="#a96d3d"/></linearGradient>
        <filter id="bgb-shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="2" floodOpacity=".35"/></filter>
      </defs>
      <rect width="1248" height="1248" fill="url(#bgb-board)"/>
      <MapPanel x={0} y={0} title={t.map1.replace(/^1 · /, "")} stage={1} players={players} t={t}/>
      <MapPanel x={624} y={0} title={t.map2.replace(/^2 · /, "")} stage={2} players={players} t={t}/>
      <MapPanel x={0} y={624} title={t.map3.replace(/^3 · /, "")} stage={3} players={players} t={t}/>
      <DivisionPanel x={624} y={624} t={t} players={players}/>
    </svg>
  );
}

export default function BgbMakerClient() {
  const { language } = useLanguage();
  const t = TEXT[language] || TEXT.id;
  const [players, setPlayers] = useState(makePlayers);
  const [expanded, setExpanded] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [confirmExport, setConfirmExport] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState("");
  const [toast, setToast] = useState(null);
  const [desktopHintBlinking, setDesktopHintBlinking] = useState(true);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [showDraftList, setShowDraftList] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [drafts, setDrafts] = useState([]);
  const [draftPage, setDraftPage] = useState(1);
  const [selectedDraft, setSelectedDraft] = useState(null);
  const [draftAction, setDraftAction] = useState("");
  const [draftBusy, setDraftBusy] = useState(false);
  const svgRef = useRef(null);

  const pageSize = 10;
  const totalDraftPages = Math.max(1, Math.ceil(drafts.length / pageSize));
  const visibleDrafts = drafts.slice((draftPage - 1) * pageSize, draftPage * pageSize);

  const counts = useMemo(() => ({
    main: players.filter((player) => player.id <= 20).length,
    reserve: players.filter((player) => player.id >= 21).length,
    named: players.filter((player) => player.name.trim()).length,
  }), [players]);

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
    } catch {
      showToast(language === "en" ? "Fullscreen is not available in this browser." : "Mode layar penuh tidak tersedia di browser ini.", "error");
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => setDesktopHintBlinking(false), 30000);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    let active = true;
    getAllBgbDrafts().then((items) => { if (active) setDrafts(items); }).catch(() => { if (active) showToast(t.storageError, "error"); });
    return () => { active = false; };
  }, [t.storageError]);

  function showToast(message, type = "success") {
    setToast({ message, type, id: Date.now() + Math.random() });
  }

  function updatePlayer(id, name) {
    setPlayers((current) => current.map((player) => player.id === id ? { ...player, name } : player));
    setNotice("");
  }

  function loadSample() {
    const samplePrefix = language === "en" ? "Player " : "Pemain ";
    setPlayers((current) => current.map((player) => ({ ...player, name: samplePrefix + player.id })));
    setNotice("");
  }

  function clearNames() {
    setPlayers((current) => current.map((player) => ({ ...player, name: "" })));
    setNotice("");
  }

  async function refreshDrafts() {
    const items = await getAllBgbDrafts();
    setDrafts(items);
    setDraftPage((current) => Math.min(current, Math.max(1, Math.ceil(items.length / pageSize))));
  }

  async function saveDraft() {
    const name = draftName.trim();
    if (draftBusy) return;
    if (!name) { showToast(t.nameRequired, "error"); return; }
    setDraftBusy(true);
    try {
      await putBgbDraft({ id: makeDraftId(), name, players: players.map((player) => ({ ...player })), createdAt: new Date().toISOString() });
      await refreshDrafts();
      setShowSaveDialog(false);
      setDraftName("");
      showToast(t.savedToast);
    } catch { showToast(t.storageError, "error"); }
    finally { setDraftBusy(false); }
  }

  async function confirmDraftAction() {
    if (!selectedDraft || draftBusy) return;
    setDraftBusy(true);
    try {
      if (draftAction === "load") {
        setPlayers(Array.from({ length: 30 }, (_, index) => {
          const saved = selectedDraft.players.find((player) => player.id === index + 1);
          return { id: index + 1, name: typeof saved?.name === "string" ? saved.name : "" };
        }));
        showToast(t.loadedToast);
      } else if (draftAction === "delete") {
        await deleteBgbDraft(selectedDraft.id);
        await refreshDrafts();
        showToast(t.deletedToast);
      }
      if (draftAction === "load") setShowDraftList(false);
      setSelectedDraft(null);
      setDraftAction("");
    } catch { showToast(t.storageError, "error"); }
    finally { setDraftBusy(false); }
  }

  async function exportPng() {
    if (!svgRef.current || exporting) return;
    setExporting(true);
    setNotice("");
    try {
      const clone = svgRef.current.cloneNode(true);
      clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      const watermark = document.createElementNS("http://www.w3.org/2000/svg", "g");
      watermark.setAttribute("transform", "translate(624 624) rotate(-17)");
      const watermarkText = document.createElementNS("http://www.w3.org/2000/svg", "text");
      watermarkText.setAttribute("x", "0"); watermarkText.setAttribute("y", "0");
      watermarkText.setAttribute("text-anchor", "middle"); watermarkText.setAttribute("dominant-baseline", "middle");
      watermarkText.setAttribute("font-size", "54"); watermarkText.setAttribute("font-weight", "950");
      watermarkText.setAttribute("letter-spacing", "4"); watermarkText.setAttribute("fill", "#ffffff");
      watermarkText.setAttribute("fill-opacity", ".5"); watermarkText.setAttribute("stroke", "#211710");
      watermarkText.setAttribute("stroke-opacity", ".35"); watermarkText.setAttribute("stroke-width", "2");
      watermarkText.setAttribute("paint-order", "stroke"); watermarkText.textContent = "dajjalfamily.com";
      watermark.appendChild(watermarkText); clone.appendChild(watermark);
      clone.setAttribute("width", "2496");
      clone.setAttribute("height", "2496");
      const source = new XMLSerializer().serializeToString(clone);
      const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const image = new Image();
      image.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = 2496;
          canvas.height = 2496;
          const context = canvas.getContext("2d");
          if (!context) throw new Error("Canvas context unavailable");
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          URL.revokeObjectURL(url);
          canvas.toBlob((png) => {
            if (!png) {
              setNotice(t.exportError);
              setExporting(false);
              return;
            }
            const downloadUrl = URL.createObjectURL(png);
            const link = document.createElement("a");
            link.href = downloadUrl;
            const stamp = new Date().toISOString().replace(/T/, "_").replace(/:/g, "-").replace(/\..+$/, "");
            link.download = t.downloadPrefix + stamp + "-dajjalfamily.com.png";
            link.click();
            URL.revokeObjectURL(downloadUrl);
            setExporting(false);
          }, "image/png");
        } catch {
          URL.revokeObjectURL(url);
          setNotice(t.exportError);
          setExporting(false);
        }
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        setNotice(t.exportError);
        setExporting(false);
      };
      image.src = url;
    } catch {
      setNotice(t.exportError);
      setExporting(false);
    }
  }

  return (
    <main className={styles.page}>
      {toast && <div className={styles.toastRail} role="status" aria-live="polite"><div className={styles.toast + " " + (toast.type === "error" ? styles.toastError : "")}><SvgIcon name={toast.type === "error" ? "alert-circle" : "check-circle"} size={18}/><span>{toast.message}</span></div></div>}
      <header className={styles.header}>
        <div className={styles.headerTop}>
          <div className={styles.heading}>
            <span className={styles.eyebrow}>{t.eyebrow}</span>
            <h1>{t.battlefield}</h1>
            <span className={styles.toolName}>{t.title}</span>
            <p>{t.subtitle}</p>
          </div>
          <button type="button" className={styles.fullscreenButton} onClick={toggleFullscreen} aria-label={isFullscreen ? t.exitFullscreen : t.fullscreen} title={isFullscreen ? t.exitFullscreen : t.fullscreen}>
            <SvgIcon name={isFullscreen ? "minimize" : "maximize"} size={18}/>
            <span>{isFullscreen ? t.exitFullscreen : t.fullscreen}</span>
          </button>
        </div>
        <div className={styles.headerOrnament} aria-hidden="true"><span/><span/><span/></div>
        <div className={styles.stats}>
          <Badge variant="success">{counts.main} {t.active}</Badge>
          <Badge variant="neutral">{counts.reserve} {t.reserve}</Badge>
          <Badge>{counts.named}/30 {t.count}</Badge>
        </div>
      </header>

      <section className={styles.workspace}>
        <div className={styles.previewDock}>
          <div className={styles.previewBar}>
            <strong>{t.preview}</strong>
            <div className={styles.previewActions}>
              <button type="button" className={styles.textAction} onClick={() => setExpanded(true)}>{t.expand}</button>
              <Button size="sm" variant="secondary" onClick={() => setShowDraftList(true)}><SvgIcon name="folder-open" size={14}/>{t.openDrafts}</Button>
              <Button size="sm" variant="secondary" onClick={() => { setDraftName(""); setShowSaveDialog(true); }}><SvgIcon name="file" size={14}/>{t.saveDraft}</Button>
              <Button size="sm" onClick={() => setConfirmExport(true)} disabled={exporting}>
                {exporting ? t.exporting : <><SvgIcon name="download" size={14}/>{t.export}</>}
              </Button>
            </div>
          </div>
          <div className={styles.desktopHint + (desktopHintBlinking ? " " + styles.desktopHintBlinking : "")}><SvgIcon name="monitor" size={15}/><span>{t.desktopHint}</span></div>
          <div className={styles.previewViewport}>
            <BgbArtwork players={players} t={t} svgRef={svgRef}/>
          </div>
          <div className={styles.previewFoot}>
            <span>{t.zoomHint}</span>
            <span>{counts.named}/30 {t.count}</span>
          </div>
        </div>

        <section className={styles.editor}>
          <div className={styles.editorHeader}>
            <div><h2>{t.inputs}</h2><p>{t.recommendation}</p></div>
            <div className={styles.editorActions}>
              <Button size="sm" variant="secondary" onClick={loadSample}>{t.sample}</Button>
              <Button size="sm" variant="ghost" onClick={clearNames}>{t.reset}</Button>
            </div>
          </div>
          <div className={styles.playerList}>
            {players.map((player) => {
              const role = ROLE_BY_ID[player.id];
              const isReserve = player.id >= 21;
              return (
                <article className={styles.playerRow} key={player.id}>
                  <div className={styles.playerTop}>
                    <span className={styles.playerNumber}>{String(player.id).padStart(2, "0")}</span>
                    <TextField
                      className={styles.nameField}
                      inputClassName={styles.compactInput}
                      aria-label={t.name + " " + player.id}
                      placeholder={t.player + " " + String(player.id).padStart(2, "0")}
                      value={player.name}
                      maxLength={24}
                      onChange={(event) => updatePlayer(player.id, event.target.value)}
                    />
                  </div>
                  <div className={styles.playerLabels}>
                    <span className={styles.roleBadge + " " + styles[role]}>{roleLabel(role, t)}</span>
                    {isReserve && <span className={styles.substituteBadge}>{t.substitute}</span>}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </section>

      {expanded && <div className={styles.modal} role="dialog" aria-modal="true" aria-label={t.preview} onClick={() => setExpanded(false)}>
        <div className={styles.modalContent} onClick={(event) => event.stopPropagation()}>
          <div className={styles.modalHeader}><strong>{t.preview}</strong><button type="button" onClick={() => setExpanded(false)} aria-label={t.collapse}><SvgIcon name="close" size={20}/></button></div>
          <div className={styles.modalCanvas}><BgbArtwork players={players} t={t} svgRef={null}/></div>
        </div>
      </div>}

      <Dialog
        open={showDraftList}
        onClose={() => setShowDraftList(false)}
        title={t.savedDraftsTitle}
        closeLabel={t.closeDrafts}
        closeOnBackdrop
        className={styles.draftDialog}
      >
        <div className={styles.draftDialogBody}>
          <div className={styles.draftCount}>{drafts.length} {language === "en" ? "saved strategies" : "strategi tersimpan"}</div>
          {drafts.length === 0 ? <p className={styles.emptyDrafts}>{t.noDrafts}</p> : <div className={styles.draftList}>
            {visibleDrafts.map((draft) => <article className={styles.draftCard} key={draft.id}>
              <div className={styles.draftMeta}><strong>{draft.name}</strong><span>{new Date(draft.createdAt).toLocaleString(language === "en" ? "en-US" : "id-ID", { dateStyle: "medium", timeStyle: "short" })}</span></div>
              <p>30 {t.count} · 3 Maps</p>
              <div className={styles.draftActions}>
                <Button size="sm" onClick={() => { setSelectedDraft(draft); setDraftAction("load"); }}><SvgIcon name="files" size={14}/>{t.loadDraft}</Button>
                <Button size="sm" variant="secondary" className={styles.draftDeleteButton} onClick={() => { setSelectedDraft(draft); setDraftAction("delete"); }}><SvgIcon name="trash" size={14}/>{t.deleteDraft}</Button>
              </div>
            </article>)}
          </div>}
          {drafts.length > pageSize && <div className={styles.draftPagination}><span>{t.showing} {(draftPage - 1) * pageSize + 1}–{Math.min(draftPage * pageSize, drafts.length)} / {drafts.length}</span><div><Button size="sm" variant="secondary" disabled={draftPage <= 1} onClick={() => setDraftPage((page) => page - 1)}>{t.previous}</Button><span>{t.page} {draftPage} {t.of} {totalDraftPages}</span><Button size="sm" variant="secondary" disabled={draftPage >= totalDraftPages} onClick={() => setDraftPage((page) => page + 1)}>{t.next}</Button></div></div>}
        </div>
      </Dialog>
      <ConfirmDialog
        open={showSaveDialog}
        onClose={() => { if (!draftBusy) setShowSaveDialog(false); }}
        onConfirm={saveDraft}
        title={t.saveDraftTitle}
        description=""
        confirmLabel={t.save}
        cancelLabel={t.cancel}
        confirmVariant="primary"
        loading={draftBusy}
      >
        <TextField label={t.draftName} placeholder={t.draftNamePlaceholder} value={draftName} maxLength={60} required onChange={(event) => setDraftName(event.target.value)} />
      </ConfirmDialog>
      <ConfirmDialog
        open={Boolean(selectedDraft && draftAction)}
        onClose={() => { if (!draftBusy) { setSelectedDraft(null); setDraftAction(""); } }}
        onConfirm={confirmDraftAction}
        title={draftAction === "load" ? t.loadDraftTitle : t.deleteDraftTitle}
        description={draftAction === "load" ? t.loadDraftDescription : t.deleteDraftDescription}
        confirmLabel={draftAction === "load" ? t.loadDraft : t.deleteDraft}
        cancelLabel={t.cancel}
        confirmVariant={draftAction === "load" ? "primary" : "danger"}
        loading={draftBusy}
      >
        {selectedDraft && <strong>{selectedDraft.name}</strong>}
      </ConfirmDialog>
      <ConfirmDialog
        open={confirmExport}
        onClose={() => { if (!exporting) setConfirmExport(false); }}
        onConfirm={() => { setConfirmExport(false); exportPng(); }}
        title={t.exportTitle}
        description={t.exportDescription}
        confirmLabel={t.yesExport}
        cancelLabel={t.noExport}
        confirmVariant="primary"
        loading={exporting}
      />
      {notice && <div className={styles.notice} role="alert">{notice}</div>}
    </main>
  );
}

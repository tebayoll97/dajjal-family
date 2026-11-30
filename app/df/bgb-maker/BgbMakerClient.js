"use client";

import { useMemo, useRef, useState } from "react";
import { useLanguage } from "../../components/LanguageProvider";
import { Button, Badge, TextField, SvgIcon } from "../../components/ui";
import styles from "./bgb-maker.module.css";

const POINTS = ["A", "B", "C", "D", "E", "F"];
const BUILDINGS = ["MT", "HT", "HB", "MB"];
const SAMPLE_NAMES = [
  "Udin","Marno","Rusdi","Andi","Jarwan","Wayim","Runtah","Dasmah","Bambang","Tohir",
  "Slamet","Paijo","Sugeng","Maman","Joko","Kentung","Samin","Wakid","Tarman","Soleh",
  "Sardi","Pardi","Kabul","Narto","Holil","Iwan","Tukul","Gito","Bayu","Anto",
];
const TEXT = {
  id: {
    eyebrow: "IDS STRUCTURAL · BATTLE TOOL",
    title: "BGB Maker",
    subtitle: "Susun pemain, lihat perubahan formasi, lalu ekspor satu gambar.",
    preview: "Live Preview",
    expand: "Perbesar",
    collapse: "Tutup preview",
    inputs: "Daftar pemain",
    active: "Aktif",
    reserve: "Cadangan",
    total: "Total",
    export: "Ekspor PNG",
    exporting: "Menyiapkan...",
    sample: "Isi contoh",
    reset: "Kosongkan",
    name: "Nama pemain",
    refinery: "Refinery awal",
    target: "Posisi menit 10+",
    stay: "Tetap di Refinery",
    rare: "Rare squad",
    reserveNote: "Cadangan tetap di Refinery sebagai support dan tidak masuk arena.",
    map1: "1 · Refinery",
    map2: "2 · Hospital & Military",
    map3: "3 · Rare Earth Factory",
    divisions: "4 · Divisions",
    hospital: "Hospital",
    military: "Military",
    rareEarth: "Rare Earth",
    refineryTitle: "Refinery",
    militaryTop: "Military Top",
    militaryBottom: "Military Bottom",
    hospitalTop: "Hospital Top",
    hospitalBottom: "Hospital Bottom",
    noName: "Belum diisi",
    count: "pemain",
    rareHint: "Pilih satu pemain dari setiap bangunan untuk Rare Earth.",
    validation: "Periksa pembagian pemain",
    duplicate: "Nama pemain duplikat",
    buildingCount: "Setiap bangunan idealnya memiliki 2 pemain aktif.",
    rareCount: "Rare squad harus berisi tepat 1 pemain dari setiap bangunan.",
    ready: "Formasi siap diekspor",
    player: "Pemain",
    position: "Posisi",
    support: "Support",
    zoomHint: "Ketuk Perbesar untuk membaca nama di peta.",
    exportError: "PNG belum dapat dibuat. Coba lagi.",
    downloadName: "bgb-strategy-1.png",
  },
  en: {
    eyebrow: "IDS STRUCTURAL · BATTLE TOOL",
    title: "BGB Maker",
    subtitle: "Assign players, preview each formation, and export one image.",
    preview: "Live Preview",
    expand: "Expand",
    collapse: "Close preview",
    inputs: "Player roster",
    active: "Active",
    reserve: "Reserve",
    total: "Total",
    export: "Export PNG",
    exporting: "Preparing...",
    sample: "Load sample",
    reset: "Clear",
    name: "Player name",
    refinery: "Starting refinery",
    target: "Position at 10+ min",
    stay: "Stay at Refinery",
    rare: "Rare squad",
    reserveNote: "Reserve players stay at Refinery as support and do not enter the BGB arena.",
    map1: "1 · Refinery",
    map2: "2 · Hospital & Military",
    map3: "3 · Rare Earth Factory",
    divisions: "4 · Divisions",
    hospital: "Hospital",
    military: "Military",
    rareEarth: "Rare Earth",
    refineryTitle: "Refinery",
    militaryTop: "Military Top",
    militaryBottom: "Military Bottom",
    hospitalTop: "Hospital Top",
    hospitalBottom: "Hospital Bottom",
    noName: "Empty",
    count: "players",
    rareHint: "Select one player from each building for the Rare Earth squad.",
    validation: "Check player assignments",
    duplicate: "Duplicate player names",
    buildingCount: "Each building should have 2 active players.",
    rareCount: "The Rare squad needs exactly 1 player from each building.",
    ready: "Formation is ready to export",
    player: "Player",
    position: "Position",
    support: "Support",
    zoomHint: "Tap Expand to read map labels.",
    exportError: "Could not create the PNG. Please try again.",
    downloadName: "bgb-strategy-1.png",
  },
};

function makePlayers() {
  return Array.from({ length: 30 }, (_, index) => {
    const building = index < 8 ? BUILDINGS[Math.floor(index / 2)] : "";
    return {
      id: index + 1,
      name: "",
      status: index < 20 ? "active" : "reserve",
      refinery: POINTS[index % 6],
      building,
      rare: index < 8 && index % 2 === 0,
    };
  });
}

function splitLines(players, maxPerLine = 2) {
  const lines = [];
  for (let i = 0; i < players.length; i += maxPerLine) lines.push(players.slice(i, i + maxPerLine));
  return lines;
}

function MapMarker({ type, x, y, label, fill = "#fff" }) {
  if (type === "drop") return <g transform={`translate(${x} ${y})`}><path d="M0 -22 C-7 -12 -16 -3 -16 7 A16 16 0 0 0 16 7 C16 -3 7 -12 0 -22Z" fill={fill} stroke="#24170f" strokeWidth="3"/><text y="7" textAnchor="middle" fontSize="17" fontWeight="900" fill="#17120e">{label}</text></g>;
  if (type === "star") return <g transform={`translate(${x} ${y})`}><path d="M0 -25 L8 -8 26 -7 13 6 17 25 0 15 -17 25 -13 6 -26 -7 -8 -8Z" fill={fill} stroke="#24170f" strokeWidth="3"/><text y="6" textAnchor="middle" fontSize="14" fontWeight="900" fill="#17120e">{label}</text></g>;
  if (type === "plus") return <g transform={`translate(${x} ${y})`}><path d="M-8 -24 Q-16 -24 -16 -15 V-8 H-23 Q-31 -8 -31 0 Q-31 8 -23 8 H-16 V16 Q-16 24 -8 24 H8 Q16 24 16 16 V8 H23 Q31 8 31 0 Q31 -8 23 -8 H16 V-16 Q16 -24 8 -24Z" fill={fill} stroke="#24170f" strokeWidth="3"/><text y="5" textAnchor="middle" fontSize="13" fontWeight="900" fill="#17120e">{label}</text></g>;
  if (type === "shield") return <g transform={`translate(${x} ${y})`}><path d="M-30 -20 L-12 -28 L0 -22 L12 -28 L30 -20 L26 12 Q20 32 0 39 Q-20 32 -26 12Z" fill={fill} stroke="#24170f" strokeWidth="3"/><text y="9" textAnchor="middle" fontSize="21" fontWeight="900" fill="#fff">{label}</text></g>;
  return <g transform={`translate(${x} ${y})`}><path d="M-36 -24 L0 -46 L36 -24 V28 H-36Z" fill="#fff" stroke="#24170f" strokeWidth="4"/><path d="M-13 28 V-2 Q-13 -18 0 -18 Q13 -18 13 -2 V28" fill="#9a6438" stroke="#24170f" strokeWidth="3"/><text y="11" textAnchor="middle" fontSize="19" fontWeight="900" fill="#fff">{label}</text></g>;
}

function NameTag({ x, y, players, width = 142, lineHeight = 18 }) {
  const named = players.filter((player) => player.name.trim());
  if (!named.length) return null;
  const lines = splitLines(named, 2);
  const height = Math.max(22, lines.length * lineHeight + 10);
  return (
    <g>
      <rect x={x - width / 2} y={y} width={width} height={height} rx="8" fill="#151515" fillOpacity=".92" stroke="#f3c17c" strokeWidth="1.5"/>
      {lines.map((line, index) => (
        <text key={index} x={x} y={y + 17 + index * lineHeight} textAnchor="middle" fontSize="13" fontWeight="700">{line.map((player, playerIndex) => <tspan key={player.id} fill={player.status === "reserve" ? "#d1d5db" : "#ffffff"}>{playerIndex ? " · " : ""}{player.name.trim()}</tspan>)}</text>
      ))}
    </g>
  );
}

function MapPanel({ x, y, title, stage, players, t }) {
  const active = players.filter((p) => p.status === "active");
  const reserve = players.filter((p) => p.status === "reserve");
  const byPoint = (point) => players.filter((p) => p.refinery === point && (!stage || stage === 1 ? true : !p.building));
  const byBuilding = (building) => players.filter((p) => p.building === building && p.status === "active" && (stage !== 3 || !p.rare));
  const rarePlayers = players.filter((p) => p.status === "active" && p.rare);
  const refineryPoints = [
    { key: "A", x: 200, y: 205, tx: 200, ty: 226 },
    { key: "B", x: 392, y: 205, tx: 410, ty: 226 },
    { key: "C", x: 116, y: 294, tx: 116, ty: 318 },
    { key: "D", x: 490, y: 294, tx: 490, ty: 318 },
    { key: "E", x: 213, y: 380, tx: 200, ty: 405 },
    { key: "F", x: 393, y: 380, tx: 410, ty: 405 },
  ];
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="4" y="4" width="616" height="592" rx="30" fill="#b77b49" stroke="#24170f" strokeWidth="8"/>
      <rect x="9" y="9" width="606" height="582" rx="25" fill="none" stroke="#f0b56c" strokeWidth="3"/>
      <rect x="178" y="17" width="270" height="46" rx="24" fill="#211710" stroke="#fff" strokeWidth="2"/>
      <circle cx="211" cy="40" r="18" fill="#fff"/><text x="211" y="47" fontSize="22" fontWeight="900" textAnchor="middle" fill="#17120e">{stage}</text>
      <text x="330" y="47" fontSize="20" fontWeight="900" textAnchor="middle" fill="#fff">{title}</text>
      <rect x="402" y="82" width="126" height="342" rx="10" fill="none" stroke="#e4a35f" strokeWidth="4" opacity=".45"/>
      <MapMarker type="star" x={120} y={112} label="MT"/>
      <MapMarker type="plus" x={300} y={132} label="HT"/>
      <MapMarker type="shield" x={515} y={86} label="B" fill="#1677ed"/>
      <MapMarker type="shield" x={105} y={500} label="R" fill="#df1020"/>
      <MapMarker type="plus" x={300} y={458} label="HB"/>
      <MapMarker type="star" x={510} y={490} label="MB"/>
      {refineryPoints.map((point) => <MapMarker key={point.key} type="drop" x={point.x} y={point.y} label={point.key}/>)}
      <MapMarker type="house" x={300} y={298} label="H"/>
      {refineryPoints.map((point) => (
        <NameTag key={point.key} x={point.tx} y={point.ty} width={point.key === "C" || point.key === "D" ? 126 : 142} players={byPoint(point.key)} lineHeight={17}/>
      ))}
      {stage >= 2 && <>
        <NameTag x={120} y={145} width={142} players={byBuilding("MT")}/>
        <NameTag x={300} y={166} width={142} players={byBuilding("HT")}/>
        <NameTag x={300} y={487} width={142} players={byBuilding("HB")}/>
        <NameTag x={510} y={520} width={142} players={byBuilding("MB")}/>
      </>}
      {stage === 3 && <NameTag x={300} y={344} width={190} players={rarePlayers}/>}
      <text x="300" y="575" fontSize="11" textAnchor="middle" fill="#f9e3c6" opacity=".85">{stage === 1 ? "30 PLAYERS · INITIAL REFINERY" : stage === 2 ? "8 MOVED TO HOSPITAL & MILITARY" : "4 RARE EARTH SQUAD · 15+ MIN"}</text>
    </g>
  );
}

function DivisionPanel({ x, y, players, t }) {
  const hospital = players.filter((p) => p.building.startsWith("H") && p.status === "active" && p.name.trim());
  const military = players.filter((p) => p.building.startsWith("M") && p.status === "active" && p.name.trim());
  const rare = players.filter((p) => p.rare && p.status === "active" && p.name.trim());
  const refinery = players.filter((p) => (!p.building || p.status === "reserve") && p.name.trim());
  const columns = [
    { title: t.hospital, list: hospital, x: 10, width: 190 },
    { title: t.military, list: military, x: 208, width: 190 },
    { title: t.rareEarth, list: rare, x: 406, width: 190 },
  ];
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="4" y="4" width="616" height="592" rx="30" fill="#fff" stroke="#24170f" strokeWidth="8"/>
      <text x="24" y="42" fontSize="20" fontWeight="900" fill="#151515">MT = Military Top</text>
      <text x="24" y="76" fontSize="20" fontWeight="900" fill="#151515">MB = Military Bottom</text>
      <text x="24" y="110" fontSize="20" fontWeight="900" fill="#151515">HT = Hospital Top</text>
      <text x="24" y="144" fontSize="20" fontWeight="900" fill="#151515">HB = Hospital Bottom</text>
      <text x="24" y="178" fontSize="20" fontWeight="900" fill="#151515">A–F = Refinery</text>
      <line x1="330" y1="18" x2="330" y2="210" stroke="#111" strokeWidth="2"/>
      <rect x="345" y="18" width="250" height="40" rx="10" fill="#211710"/>
      <text x="470" y="45" textAnchor="middle" fontSize="23" fontWeight="900" fill="#fff">{t.refineryTitle}</text>
      <rect x="345" y="66" width="250" height="145" rx="12" fill="none" stroke="#111" strokeWidth="2"/>
      {refinery.slice(0, 11).map((p, i) => <text key={p.id} x="356" y={88 + i * 11} fontSize="10" fill={p.status === "reserve" ? "#777" : "#111"}>{p.name}</text>)}
      {refinery.slice(11, 22).map((p, i) => <text key={p.id} x="478" y={88 + i * 11} fontSize="10" fill={p.status === "reserve" ? "#777" : "#111"}>{p.name || `Player ${String(p.id).padStart(2,"0")}`}</text>)}
      <line x1="18" y1="228" x2="600" y2="228" stroke="#111" strokeWidth="2"/>
      {columns.map((column) => (
        <g key={column.title}>
          <rect x={column.x} y="248" width={column.width} height="325" rx="12" fill="#fff" stroke="#171717" strokeWidth="2"/>
          <text x={column.x + column.width/2} y="278" textAnchor="middle" fontSize="22" fontWeight="900" fill="#111">{column.title}</text>
          <line x1={column.x} y1="290" x2={column.x + column.width} y2="290" stroke="#171717" strokeWidth="2"/>
          {column.list.slice(0, 15).map((p, i) => <text key={p.id} x={column.x + 12} y={315 + i * 16} fontSize="13" fontWeight="700" fill="#111">{p.name || `Player ${String(p.id).padStart(2,"0")}`}</text>)}
        </g>
      ))}
    </g>
  );
}

function BgbArtwork({ players, t, svgRef }) {
  const firstStage = players;
  const secondStage = players;
  const thirdStage = players;
  return (
    <svg ref={svgRef} className={styles.artwork} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1248 1248" role="img" aria-label="BGB four-panel battle formation">
      <defs>
        <linearGradient id="bgb-board" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#bd824e"/><stop offset="1" stopColor="#a96d3d"/></linearGradient>
        <filter id="bgb-shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="2" floodOpacity=".35"/></filter>
      </defs>
      <rect width="1248" height="1248" fill="url(#bgb-board)"/>
      <MapPanel x={0} y={0} title={t.map1.replace(/^1 · /,"")} stage={1} players={firstStage} t={t}/>
      <MapPanel x={624} y={0} title={t.map2.replace(/^2 · /,"")} stage={2} players={secondStage} t={t}/>
      <MapPanel x={0} y={624} title={t.map3.replace(/^3 · /,"")} stage={3} players={thirdStage} t={t}/>
      <DivisionPanel x={624} y={624} players={players} t={t}/>
    </svg>
  );
}

export default function BgbMakerClient() {
  const { language } = useLanguage();
  const t = TEXT[language] || TEXT.id;
  const [players, setPlayers] = useState(makePlayers);
  const [expanded, setExpanded] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState("");
  const svgRef = useRef(null);

  const counts = useMemo(() => ({
    active: players.filter((p) => p.status === "active").length,
    reserve: players.filter((p) => p.status === "reserve").length,
    named: players.filter((p) => p.name.trim()).length,
  }), [players]);

  const buildingCounts = useMemo(() => Object.fromEntries(BUILDINGS.map((key) => [key, players.filter((p) => p.status === "active" && p.building === key).length])), [players]);
  const rareCounts = useMemo(() => Object.fromEntries(BUILDINGS.map((key) => [key, players.filter((p) => p.status === "active" && p.building === key && p.rare).length])), [players]);
  const duplicates = useMemo(() => {
    const names = players.map((p) => p.name.trim().toLocaleLowerCase()).filter(Boolean);
    return new Set(names).size !== names.length;
  }, [players]);
  const assignmentsValid = BUILDINGS.every((key) => buildingCounts[key] === 2 && rareCounts[key] === 1);

  function updatePlayer(id, patch) {
    setPlayers((current) => current.map((player) => {
      if (player.id !== id) return player;
      const next = { ...player, ...patch };
      if (next.status === "reserve") { next.building = ""; next.rare = false; }
      if (!next.building) next.rare = false;
      return next;
    }));
    setNotice("");
  }

  function loadSample() {
    setPlayers((current) => current.map((player, index) => ({ ...player, name: SAMPLE_NAMES[index] })));
    setNotice("");
  }

  function clearNames() {
    setPlayers((current) => current.map((player) => ({ ...player, name: "" })));
    setNotice("");
  }

  async function exportPng() {
    if (!svgRef.current || exporting) return;
    setExporting(true);
    setNotice("");
    try {
      const clone = svgRef.current.cloneNode(true);
      clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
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
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          URL.revokeObjectURL(url);
          canvas.toBlob((png) => {
            if (!png) { setNotice(t.exportError); setExporting(false); return; }
            const downloadUrl = URL.createObjectURL(png);
            const link = document.createElement("a");
            link.href = downloadUrl;
            link.download = t.downloadName;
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
      <header className={styles.header}>
        <div className={styles.heading}>
          <span className={styles.eyebrow}>{t.eyebrow}</span>
          <h1>{t.title}</h1>
          <p>{t.subtitle}</p>
        </div>
        <div className={styles.stats}>
          <Badge variant="success">{counts.active} {t.active}</Badge>
          <Badge variant="neutral">{counts.reserve} {t.reserve}</Badge>
          <Badge>{counts.named}/30 {t.player}</Badge>
        </div>
      </header>

      <section className={styles.workspace}>
        <div className={styles.previewDock}>
          <div className={styles.previewBar}>
            <strong>{t.preview}</strong>
            <div className={styles.previewActions}>
              <button type="button" className={styles.textAction} onClick={() => setExpanded(true)}>{t.expand}</button>
              <Button size="sm" onClick={exportPng} disabled={exporting}>{exporting ? t.exporting : <><SvgIcon name="download" size={15}/>{t.export}</>}</Button>
            </div>
          </div>
          <div className={styles.previewViewport}>
            <BgbArtwork players={players} t={t} svgRef={svgRef}/>
          </div>
          <div className={styles.previewFoot}>
            <span>{t.zoomHint}</span>
            <span>{assignmentsValid && !duplicates ? t.ready : t.validation}</span>
          </div>
        </div>

        <section className={styles.editor}>
          <div className={styles.editorHeader}>
            <div><h2>{t.inputs}</h2><p>{t.rareHint}</p></div>
            <div className={styles.editorActions}>
              <Button size="sm" variant="secondary" onClick={loadSample}>{t.sample}</Button>
              <Button size="sm" variant="ghost" onClick={clearNames}>{t.reset}</Button>
            </div>
          </div>
          <div className={styles.reserveNote}>{t.reserveNote}</div>
          <div className={styles.playerList}>
            {players.map((player) => (
              <article className={styles.playerRow} key={player.id}>
                <div className={styles.playerTop}>
                  <span className={styles.playerNumber}>{String(player.id).padStart(2, "0")}</span>
                  <TextField
                    className={styles.nameField}
                    inputClassName={styles.compactInput}
                    aria-label={`${t.player} ${player.id} ${t.name}`}
                    placeholder={`${t.player} ${String(player.id).padStart(2, "0")}`}
                    value={player.name}
                    maxLength={24}
                    onChange={(event) => updatePlayer(player.id, { name: event.target.value })}
                  />
                  <select className={styles.statusSelect} aria-label={t.active + " / " + t.reserve} value={player.status} onChange={(event) => updatePlayer(player.id, { status: event.target.value })}>
                    <option value="active">{t.active}</option><option value="reserve">{t.reserve}</option>
                  </select>
                </div>
                <div className={styles.playerMeta}>
                  <label><span>{t.refinery}</span><select value={player.refinery} onChange={(event) => updatePlayer(player.id, { refinery: event.target.value })}>{POINTS.map((point) => <option key={point} value={point}>{point}</option>)}</select></label>
                  <label><span>{t.target}</span><select value={player.status === "reserve" ? "" : player.building} disabled={player.status === "reserve"} onChange={(event) => updatePlayer(player.id, { building: event.target.value, rare: false })}><option value="">{t.stay}</option>{BUILDINGS.map((building) => <option key={building} value={building}>{building}</option>)}</select></label>
                  <label className={styles.rareToggle}><input type="checkbox" checked={player.rare} disabled={player.status === "reserve" || !player.building} onChange={(event) => updatePlayer(player.id, { rare: event.target.checked })}/><span>{t.rare}</span></label>
                </div>
              </article>
            ))}
          </div>
          {(duplicates || !assignmentsValid) && <div className={styles.validation} role="status">{duplicates ? t.duplicate : ""}{duplicates && !assignmentsValid ? " · " : ""}{!assignmentsValid ? t.buildingCount + " " + t.rareCount : ""}</div>}
        </section>
      </section>

      {expanded && <div className={styles.modal} role="dialog" aria-modal="true" aria-label={t.preview} onClick={() => setExpanded(false)}>
        <div className={styles.modalContent} onClick={(event) => event.stopPropagation()}>
          <div className={styles.modalHeader}><strong>{t.preview}</strong><button type="button" onClick={() => setExpanded(false)} aria-label={t.collapse}><SvgIcon name="close" size={20}/></button></div>
          <div className={styles.modalCanvas}><BgbArtwork players={players} t={t} svgRef={null}/></div>
        </div>
      </div>}
      {notice && <div className={styles.notice} role="alert">{notice}</div>}
    </main>
  );
}

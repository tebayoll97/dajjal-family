import { createHash } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { verifyAdmin } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

const SOURCES = ["bgb", "donation", "vs"];
const json = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store, max-age=0" } });
const fail = (error, status = 400) => json({ error }, status);

function awardPoints(source, row) {
  const rank = Number(row.rank_position || 0);
  const score = Number(row.source_score || 0);
  if (source === "bgb") {
    const attendance = 0;
    const rankPoints = rank === 1 ? 100 : rank === 2 ? 90 : rank === 3 ? 80 : rank <= 5 && rank >= 4 ? 70 : rank <= 10 && rank >= 6 ? 50 : rank <= 20 && rank >= 11 ? 40 : rank <= 30 && rank >= 21 ? 20 : 0;
    return attendance + rankPoints;
  }
  if (rank > 0) return rank === 1 ? 100 : rank === 2 ? 90 : rank === 3 ? 80 : rank <= 5 && rank >= 4 ? 70 : rank <= 10 && rank >= 6 ? (source === "vs" ? 60 : 60) : rank <= 20 && rank >= 11 ? 50 : rank <= 50 && rank >= 21 ? 40 : rank <= 100 && rank >= 51 ? 30 : 0;
  if (source === "donation") return score === 0 ? 0 : score < 5000 ? 10 : 0;
  return score >= 12000000 ? 20 : score >= 6000000 ? 10 : 0;
}

async function getAlliance() {
  return supabaseAdmin.from("df_alliances").select("id").eq("slug", "ids").single();
}

export async function GET(request) {
  try {
    const { data: alliance, error } = await getAlliance();
    if (error || !alliance) return fail("IDS alliance unavailable.", 500);
    const auth = await verifyAdmin(request);
    const url = new URL(request.url);
    const source = url.searchParams.get("source");
    const period = url.searchParams.get("period") || "all";
    const value = url.searchParams.get("value");
    const [{ data: members, error: memberError }, { data: transactions, error: transactionError }, { data: bgbMatches, error: matchError }] = await Promise.all([
      supabaseAdmin.from("df_alliance_members").select("id,nickname,avatar_url,alliance_rank,status").eq("alliance_id", alliance.id),
      supabaseAdmin.from("df_member_point_transactions").select("id,member_id,points_delta,reason,source_key,event_date,week_start,week_end,source_rank,source_score,source_ref,created_at,member:df_alliance_members(nickname),bgb_match:df_bgb_matches(match_at,team_key,opponent_name)").eq("alliance_id", alliance.id).order("created_at", { ascending: false }).limit(3000),
      supabaseAdmin.from("df_bgb_matches").select("id,match_at,team_key,opponent_name,result,status").eq("alliance_id", alliance.id).order("match_at", { ascending: false }).limit(300),
    ]);
    if (memberError || transactionError || matchError) return fail("Unable to load IDS ranking.", 500);
    const allTransactions = transactions || [];
    const totals = new Map();
    for (const item of allTransactions) totals.set(item.member_id, (totals.get(item.member_id) || 0) + Number(item.points_delta || 0));
    const ranking = (members || []).filter((member) => member.status === "active")
      .map((member) => ({ ...member, total_points: totals.get(member.id) || 0 }))
      .sort((a,b) => b.total_points - a.total_points || a.nickname.localeCompare(b.nickname));
    let history = allTransactions.filter((item) => SOURCES.includes(item.source_key));
    if (source && SOURCES.includes(source)) history = history.filter((item) => item.source_key === source);
    if (period === "date" && value) history = history.filter((item) => item.event_date === value);
    if (period === "month" && value) history = history.filter((item) => (item.event_date || "").startsWith(value));
    if (period === "year" && value) history = history.filter((item) => (item.event_date || "").startsWith(value));
    const availableWeeks = Object.fromEntries(SOURCES.map((key) => [key, [...new Map(allTransactions
      .filter((item) => item.source_key === key && item.week_start)
      .map((item) => [item.week_start, { week_start: item.week_start, week_end: item.week_end }]))
      .values()].sort((a, b) => b.week_start.localeCompare(a.week_start))]));
    return json({ ranking, history: history.slice(0, 500), bgbMatches: bgbMatches || [], availableWeeks, sources: SOURCES, isAdmin: Boolean(auth.authorized) });
  } catch (error) {
    console.error("IDS ranking GET failed:", error);
    return fail("Unable to load IDS ranking.", 500);
  }
}

export async function POST(request) {
  const auth = await verifyAdmin(request);
  if (!auth.authorized) return fail("Unauthorized.", 401);
  try {
    const body = await request.json();
    if (body.action === "delete_transactions") {
      const transactionIds = Array.isArray(body.transaction_ids) ? [...new Set(body.transaction_ids.filter((id) => typeof id === "string" && id.trim()))] : [];
      if (!transactionIds.length || transactionIds.length > 500) return fail("Select between 1 and 500 transactions.");
      const { data: alliance, error: allianceError } = await getAlliance();
      if (allianceError || !alliance) return fail("IDS alliance unavailable.", 500);
      const { data: transactions, error: transactionError } = await supabaseAdmin.from("df_member_point_transactions")
        .select("id").eq("alliance_id", alliance.id).in("id", transactionIds);
      if (transactionError) return fail("Unable to verify point transactions.", 500);
      if (!transactions?.length || transactions.length !== transactionIds.length) return fail("Some point transactions were not found.", 404);
      const { error: deleteError } = await supabaseAdmin.from("df_member_point_transactions")
        .delete().eq("alliance_id", alliance.id).in("id", transactionIds);
      if (deleteError) return fail("Unable to delete point transactions.", 500);
      return json({ success: true, deleted_count: transactionIds.length });
    }
    const source = body.source_key;
    const eventDate = body.event_date;
    const weekStart = body.week_start;
    const weekEnd = body.week_end;
    const transcription = typeof body.ocr_transcription === "string" ? body.ocr_transcription.trim() : "";
    const rows = Array.isArray(body.rows) ? body.rows : [];
    if (!SOURCES.includes(source) || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate || "") || !/^\d{4}-\d{2}-\d{2}$/.test(weekStart || "") || !/^\d{4}-\d{2}-\d{2}$/.test(weekEnd || "") || !transcription || !rows.length || rows.length > 150) return fail("Invalid OCR import payload.");
    const fingerprint = createHash("sha256").update([source,eventDate,weekStart,weekEnd,transcription].join("|")).digest("hex");
    const { data: alliance, error: allianceError } = await getAlliance();
    if (allianceError || !alliance) return fail("IDS alliance unavailable.", 500);
    const { data: existing } = await supabaseAdmin.from("df_point_import_batches").select("id").eq("alliance_id", alliance.id).eq("source_key", source).eq("source_fingerprint", fingerprint).maybeSingle();
    if (existing) return fail("This OCR batch has already been imported.", 409);
    const { data: members, error: memberError } = await supabaseAdmin.from("df_alliance_members").select("id,nickname").eq("alliance_id", alliance.id);
    if (memberError) return fail("Unable to match IDS members.", 500);
    const normalized = (value) => String(value || "").normalize("NFKC").trim().toLocaleLowerCase("id-ID").replace(/\s+/g, " ");
    const index = new Map();
    for (const member of members || []) {
      const key = normalized(member.nickname);
      if (!index.has(key)) index.set(key, []);
      index.get(key).push(member);
    }
    const prepared = rows.map((row) => {
      const matches = index.get(normalized(row.nickname)) || [];
      const member = matches.length === 1 ? matches[0] : null;
      const points = awardPoints(source, row);
      return { member_id: member?.id || null, ocr_nickname: String(row.nickname || "").trim(), rank_position: row.rank_position == null ? null : Number(row.rank_position), source_score: row.source_score == null ? null : Number(row.source_score), attendance_status: row.attendance_status || null, points_awarded: points, match_status: matches.length === 1 ? "matched" : matches.length ? "ambiguous" : "unmatched" };
    });
    if (prepared.some((row) => !row.ocr_nickname || !Number.isInteger(row.points_awarded) || (row.rank_position !== null && (!Number.isInteger(row.rank_position) || row.rank_position < 1)) || (row.source_score !== null && (!Number.isSafeInteger(row.source_score) || row.source_score < 0)))) return fail("OCR rows contain invalid values.");
    if (prepared.some((row) => row.match_status !== "matched")) return json({ error: "Some OCR nicknames could not be matched uniquely. Resolve them before import.", unresolved: prepared.filter((row) => row.match_status !== "matched").map(({ ocr_nickname, match_status }) => ({ ocr_nickname, match_status })) }, 409);
    const { data: batch, error: batchError } = await supabaseAdmin.from("df_point_import_batches").insert({ alliance_id: alliance.id, source_key: source, event_date: eventDate, week_start: weekStart, week_end: weekEnd, status: "confirmed", ocr_transcription: transcription, source_fingerprint: fingerprint, imported_by: auth.user.id }).select("id").single();
    if (batchError || !batch) return fail(batchError?.code === "23505" ? "This OCR batch has already been imported." : "Unable to save OCR batch.", 500);
    const detailRows = prepared.map((row) => ({ ...row, batch_id: batch.id }));
    const { error: detailError } = await supabaseAdmin.from("df_point_import_rows").insert(detailRows);
    if (detailError) { await supabaseAdmin.from("df_point_import_batches").delete().eq("id", batch.id); return fail("Unable to save OCR detail rows.", 500); }
    const ledgerRows = prepared.map((row) => ({ alliance_id: alliance.id, member_id: row.member_id, points_delta: row.points_awarded, reason: source.toUpperCase() + " · OCR " + eventDate, source_key: source, event_date: eventDate, week_start: weekStart, week_end: weekEnd, source_rank: row.rank_position, source_score: row.source_score, import_batch_id: batch.id, created_by: auth.user.id }));
    const { error: ledgerError } = await supabaseAdmin.from("df_member_point_transactions").insert(ledgerRows);
    if (ledgerError) { await supabaseAdmin.from("df_point_import_batches").delete().eq("id", batch.id); return fail("Unable to write point transactions.", 500); }
    return json({ success: true, batch_id: batch.id, imported: ledgerRows.length, points_total: ledgerRows.reduce((sum,row) => sum + row.points_delta,0) }, 201);
  } catch (error) {
    console.error("IDS OCR points import failed:", error);
    return fail("Unable to import OCR points.", 500);
  }
}

import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { verifyAdmin } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";
const TIME_ZONE = "Etc/GMT+2";
const json = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store, max-age=0" } });
const fail = (message, status = 400) => json({ error: message }, status);
const rankOrder = { R5: 0, R4: 1, R3: 2, R2: 3, R1: 4 };

function serverDate(value) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value));
}
async function alliance() {
  return supabaseAdmin.from("df_alliances").select("id,name,server_id").eq("slug", "ids").single();
}
async function syncMatchPoints(match, participants, actorId) {
  const { error: removeError } = await supabaseAdmin.from("df_member_point_transactions")
    .delete().eq("source_key", "bgb").eq("source_ref", match.id);
  if (removeError) throw removeError;
  if (match.status !== "completed") return;
  const rows = participants.filter((p) => ["utama","cadangan","participating"].includes(p.participation_status))
    .map((p) => ({
      alliance_id: match.alliance_id,
      member_id: p.member_id,
      points_delta: 100,
      reason: "BGB · " + (match.team_key === "A" ? "Team A" : "Team B") + " · " + (match.result === "win" ? "Win" : "Loss"),
      source_key: "bgb",
      source_ref: match.id,
      event_date: serverDate(match.match_at),
      created_by: actorId || null,
    }));
  if (rows.length) {
    const { error } = await supabaseAdmin.from("df_member_point_transactions").insert(rows);
    if (error) throw error;
  }
}

export async function GET(request) {
  try {
    const { data: ownAlliance, error: allianceError } = await alliance();
    if (allianceError || !ownAlliance) return fail("Unable to load IDS alliance.", 500);
    const { data: members, error: memberError } = await supabaseAdmin.from("df_alliance_members")
      .select("id,nickname,alliance_rank,avatar_url,status").eq("alliance_id", ownAlliance.id).eq("status", "active");
    if (memberError) return fail("Unable to load IDS members.", 500);
    const { data: matches, error } = await supabaseAdmin.from("df_bgb_matches")
      .select("id,alliance_id,match_at,team_key,opponent_name,result,status,completed_at,created_at,participants:df_bgb_match_participants(id,member_id,nickname_snapshot,rank_snapshot,participation_status)")
      .eq("alliance_id", ownAlliance.id).order("match_at", { ascending: false }).limit(100);
    if (error) return fail("Unable to load BGB match history.", 500);
    const sortedMembers = (members || []).sort((a,b) => (rankOrder[a.alliance_rank] ?? 9) - (rankOrder[b.alliance_rank] ?? 9) || a.nickname.localeCompare(b.nickname));
    const sortedMatches = (matches || []).map((match) => ({
      ...match,
      participants: [...(match.participants || [])].sort((a,b) => (rankOrder[a.rank_snapshot] ?? 9) - (rankOrder[b.rank_snapshot] ?? 9) || a.nickname_snapshot.localeCompare(b.nickname_snapshot)),
    }));
    const auth = await verifyAdmin(request);
    return json({ alliance: ownAlliance, members: sortedMembers, matches: sortedMatches, isAdmin: Boolean(auth.authorized) });
  } catch (cause) {
    console.error("IDS BGB GET failed:", cause);
    return fail("Unable to load BGB matches.", 500);
  }
}

export async function POST(request) {
  const auth = await verifyAdmin(request);
  if (!auth.authorized) return fail("Unauthorized.", 401);
  try {
    const raw = await request.text();
    if (raw.length > 30000) return fail("Request too large.", 413);
    const body = JSON.parse(raw);
    const { data: ownAlliance, error: allianceError } = await alliance();
    if (allianceError || !ownAlliance) return fail("IDS alliance unavailable.", 500);

    if (body.action === "create_match") {
      const timestamp = Date.parse(body.match_at);
      const team = body.team_key;
      const opponent = typeof body.opponent_name === "string" ? body.opponent_name.trim() : "";
      const rows = Array.isArray(body.participants) ? body.participants.filter((row) => ["utama","cadangan","participating","not_participating"].includes(row?.participation_status)) : [];
      if (!Number.isFinite(timestamp) || !["A","B"].includes(team) || !opponent || opponent.length > 80 || !rows.length || rows.length > 200) return fail("Check match details and participants.");
      const { data: roster, error: rosterError } = await supabaseAdmin.from("df_alliance_members")
        .select("id,nickname,alliance_rank").eq("alliance_id", ownAlliance.id).eq("status", "active");
      if (rosterError) return fail("Unable to verify participants.", 500);
      const memberMap = new Map((roster || []).map((member) => [member.id, member]));
      const selectedIds = new Set();
      const mainCount = rows.filter((row) => ["utama", "participating"].includes(row.participation_status)).length;
      const reserveCount = rows.filter((row) => row.participation_status === "cadangan").length;
      if (mainCount > 20 || reserveCount > 10) return fail("BGB participant limit exceeded: maximum 20 main and 10 reserve members.");
      for (const row of rows) {
        if (!memberMap.has(row.member_id) || selectedIds.has(row.member_id) || ![null,"utama","cadangan","participating","not_participating"].includes(row.participation_status)) return fail("Participant list contains invalid or duplicate members.");
        selectedIds.add(row.member_id);
      }
      const { data: match, error } = await supabaseAdmin.from("df_bgb_matches").insert({
        alliance_id: ownAlliance.id, match_at: new Date(timestamp).toISOString(), team_key: team,
        opponent_name: opponent, registered_by: auth.user.id,
      }).select("id,alliance_id,match_at,team_key,opponent_name,result,status,completed_at").single();
      if (error) return fail("Unable to register BGB match.", 500);
      const participantRows = rows.map((row) => {
        const member = memberMap.get(row.member_id);
        return { match_id: match.id, member_id: member.id, nickname_snapshot: member.nickname, rank_snapshot: member.alliance_rank, participation_status: row.participation_status };
      });
      const { data: participants, error: participantError } = await supabaseAdmin.from("df_bgb_match_participants")
        .insert(participantRows).select("id,member_id,nickname_snapshot,rank_snapshot,participation_status");
      if (participantError) {
        console.error("IDS BGB participant insert failed:", participantError);
        await supabaseAdmin.from("df_bgb_matches").delete().eq("id", match.id);
        return fail("Unable to save match participants. Please check the selected member statuses and try again.", 500);
      }
      return json({ success: true, match: { ...match, participants } }, 201);
    }

    const matchId = typeof body.match_id === "string" ? body.match_id : "";
    if (!matchId) return fail("Match is required.");
    const { data: match, error: matchError } = await supabaseAdmin.from("df_bgb_matches")
      .select("id,alliance_id,match_at,team_key,opponent_name,result,status").eq("id", matchId).eq("alliance_id", ownAlliance.id).single();
    if (matchError || !match) return fail("BGB match not found.", 404);

    if (body.action === "edit_participation") {
      const rows = Array.isArray(body.participants) ? body.participants : [];
      if (!rows.length || rows.length > 200) return fail("Participant updates are required.");
      const { data: roster, error: rosterError } = await supabaseAdmin.from("df_alliance_members")
        .select("id,nickname,alliance_rank").eq("alliance_id", ownAlliance.id).eq("status", "active");
      if (rosterError) return fail("Unable to verify alliance members.", 500);
      const rosterMap = new Map((roster || []).map((member) => [member.id, member]));
      const seen = new Set();
      const mainCount = rows.filter((row) => ["utama", "participating"].includes(row.participation_status)).length;
      const reserveCount = rows.filter((row) => row.participation_status === "cadangan").length;
      if (mainCount > 20 || reserveCount > 10) return fail("BGB participant limit exceeded: maximum 20 main and 10 reserve members.");
      for (const row of rows) {
        if (!rosterMap.has(row.member_id) || seen.has(row.member_id) || ![null,"utama","cadangan","participating"].includes(row.participation_status)) return fail("Participant list contains invalid members or statuses.");
        seen.add(row.member_id);
      }
      const { data: existing, error: existingError } = await supabaseAdmin.from("df_bgb_match_participants")
        .select("id,member_id").eq("match_id", match.id);
      if (existingError) return fail("Unable to load registered participants.", 500);
      const existingIds = new Set((existing || []).map((row) => row.member_id));
      for (const row of rows) {
        if (existingIds.has(row.member_id)) {
          const { error } = await supabaseAdmin.from("df_bgb_match_participants")
            .update({ participation_status: row.participation_status, updated_at: new Date().toISOString() })
            .eq("match_id", match.id).eq("member_id", row.member_id);
          if (error) { console.error("IDS BGB participant update failed:", error); return fail("Unable to update participant status.", 500); }
        } else if (row.participation_status) {
          const member = rosterMap.get(row.member_id);
          const { error } = await supabaseAdmin.from("df_bgb_match_participants").insert({
            match_id: match.id, member_id: member.id, nickname_snapshot: member.nickname,
            rank_snapshot: member.alliance_rank, participation_status: row.participation_status,
          });
          if (error) { console.error("IDS BGB participant insert failed:", error); return fail("Unable to add participant.", 500); }
        }
      }
      const { data: updated } = await supabaseAdmin.from("df_bgb_match_participants")
        .select("id,member_id,nickname_snapshot,rank_snapshot,participation_status").eq("match_id", match.id);
      try { await syncMatchPoints(match, updated || [], auth.user.id); } catch (error) {
        console.error("BGB point sync failed:", error);
        return fail("Participation saved, but BGB points could not be synchronized.", 500);
      }
      return json({ success: true, participants: updated || [] });
    }

    if (body.action === "edit_result") {
      if (!["win","loss"].includes(body.result)) return fail("Choose Win or Loss.");
      const { data: updatedMatch, error } = await supabaseAdmin.from("df_bgb_matches")
        .update({ result: body.result, status: "completed", completed_at: new Date().toISOString(), updated_by: auth.user.id, updated_at: new Date().toISOString() })
        .eq("id", match.id).eq("alliance_id", ownAlliance.id)
        .select("id,alliance_id,match_at,team_key,opponent_name,result,status,completed_at").single();
      if (error) return fail("Unable to save match result.", 500);
      const { data: participants, error: participantError } = await supabaseAdmin.from("df_bgb_match_participants")
        .select("id,member_id,nickname_snapshot,rank_snapshot,participation_status").eq("match_id", match.id);
      if (participantError) return fail("Match result saved, but participant list could not be loaded.", 500);
      try { await syncMatchPoints(updatedMatch, participants || [], auth.user.id); } catch (cause) { console.error("BGB result point sync failed:", cause); return fail("Match result saved, but points could not be synchronized.", 500); }
      return json({ success: true, match: updatedMatch });
    }
    return fail("Unsupported BGB action.");
  } catch (cause) {
    console.error("IDS BGB POST failed:", cause);
    return fail("Unable to save BGB match.", 500);
  }
}

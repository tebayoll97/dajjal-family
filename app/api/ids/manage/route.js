import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { verifyAdmin } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

const ALLIANCE_SLUG = "ids";
const RANKS = ["R1", "R2", "R3", "R4", "R5"];

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0", Pragma: "no-cache" },
  });
}

function fail(message, status = 400) {
  return json({ error: message }, status);
}

async function requireAdmin(request) {
  const auth = await verifyAdmin(request);
  return auth.authorized ? auth : null;
}

async function getAlliance() {
  return supabaseAdmin.from("df_alliances")
    .select("id,slug,name,server:df_game_servers(id,game_key,server_number,display_name)")
    .eq("slug", ALLIANCE_SLUG).single();
}

export async function GET(request) {
  const auth = await requireAdmin(request);
  if (!auth) return fail("Unauthorized.", 401);

  try {
    const { data: alliance, error: allianceError } = await getAlliance();
    if (allianceError || !alliance) {
      if (allianceError?.code === "42P01" || allianceError?.code === "PGRST205") {
        return json({ storageReady: false, members: [], occurrences: [] });
      }
      console.error("IDS management alliance lookup failed:", allianceError);
      return fail("Unable to load alliance data.", 500);
    }

    const url = new URL(request.url);
    const occurrenceId = url.searchParams.get("occurrence_id");
    const [membersResult, eventsResult, occurrencesResult] = await Promise.all([
      supabaseAdmin.from("df_alliance_members")
        .select("id,nickname,game_uid,alliance_rank,status,created_at")
        .eq("alliance_id", alliance.id).order("alliance_rank", { ascending: false })
        .order("nickname", { ascending: true }),
      supabaseAdmin.from("df_alliance_events")
        .select("id,event_key,title,default_points,duration_minutes,recurrence,is_active,config")
        .eq("alliance_id", alliance.id).eq("is_active", true).order("title"),
      supabaseAdmin.from("df_event_occurrences")
        .select("id,event_id,starts_at,ends_at,status,event:df_alliance_events!inner(id,event_key,title,default_points,alliance_id)")
        .eq("event.alliance_id", alliance.id)
        .order("starts_at", { ascending: false }).limit(40),
    ]);

    const error = membersResult.error || eventsResult.error || occurrencesResult.error;
    if (error) {
      console.error("IDS management data read failed:", error);
      return fail("Unable to load member and event data.", 500);
    }

    const memberIds = (membersResult.data || []).map((member) => member.id);
    const [pointsResult, attendanceResult] = await Promise.all([
      memberIds.length
        ? supabaseAdmin.from("df_member_point_transactions").select("member_id,points_delta").in("member_id", memberIds)
        : Promise.resolve({ data: [], error: null }),
      occurrenceId
        ? supabaseAdmin.from("df_event_attendance")
            .select("id,member_id,attendance_status,points_awarded,marked_at")
            .eq("occurrence_id", occurrenceId)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (pointsResult.error || attendanceResult.error) {
      console.error("IDS points/attendance read failed:", pointsResult.error || attendanceResult.error);
      return fail("Unable to load attendance or points.", 500);
    }

    const totals = new Map();
    for (const row of pointsResult.data || []) {
      totals.set(row.member_id, (totals.get(row.member_id) || 0) + Number(row.points_delta || 0));
    }
    const members = (membersResult.data || []).map((member) => ({
      ...member, total_points: totals.get(member.id) || 0,
    }));

    return json({
      storageReady: true,
      alliance: { id: alliance.id, slug: alliance.slug, name: alliance.name, server: alliance.server },
      members,
      events: eventsResult.data || [],
      occurrences: occurrencesResult.data || [],
      attendance: attendanceResult.data || [],
      isAdmin: true,
    });
  } catch (cause) {
    console.error("IDS management GET failed:", cause);
    return fail("Unable to load alliance management.", 500);
  }
}

export async function POST(request) {
  const auth = await requireAdmin(request);
  if (!auth) return fail("Unauthorized.", 401);

  const raw = await request.text();
  if (raw.length > 8000) return fail("Request too large.", 413);
  let body;
  try { body = JSON.parse(raw); } catch { return fail("Invalid JSON."); }

  try {
    const { data: alliance, error: allianceError } = await getAlliance();
    if (allianceError || !alliance) {
      if (allianceError?.code === "42P01" || allianceError?.code === "PGRST205") {
        return json({ storageReady: false }, 503);
      }
      return fail("Alliance not found.", 500);
    }

    if (body?.action === "create_member") {
      const nickname = typeof body.nickname === "string" ? body.nickname.trim() : "";
      const gameUid = typeof body.game_uid === "string" ? body.game_uid.trim() : "";
      const rank = body.rank;
      if (!nickname || nickname.length > 40 || !RANKS.includes(rank) || gameUid.length > 80) {
        return fail("Check the member name, UID, and rank.");
      }
      const { data, error } = await supabaseAdmin.from("df_alliance_members")
        .insert({
          alliance_id: alliance.id, nickname, game_uid: gameUid || null,
          alliance_rank: rank, status: "active",
        }).select("id,nickname,game_uid,alliance_rank,status").single();
      if (error) {
        if (error.code === "23505") return fail("A member with this name or UID already exists.", 409);
        console.error("IDS member create failed:", error);
        return fail("Unable to add member.", 500);
      }
      return json({ success: true, member: { ...data, total_points: 0 } }, 201);
    }

    if (body?.action === "update_member") {
      const memberId = typeof body.member_id === "string" ? body.member_id : "";
      const patch = {};
      if (typeof body.nickname === "string") {
        const nickname = body.nickname.trim();
        if (!nickname || nickname.length > 40) return fail("Invalid member name.");
        patch.nickname = nickname;
      }
      if (body.rank !== undefined) {
        if (!RANKS.includes(body.rank)) return fail("Invalid member rank.");
        patch.alliance_rank = body.rank;
      }
      if (body.status !== undefined) {
        if (!["active", "inactive"].includes(body.status)) return fail("Invalid member status.");
        patch.status = body.status;
      }
      if (!memberId || !Object.keys(patch).length) return fail("No member changes supplied.");
      patch.updated_at = new Date().toISOString();
      const { data, error } = await supabaseAdmin.from("df_alliance_members")
        .update(patch).eq("id", memberId).eq("alliance_id", alliance.id)
        .select("id,nickname,game_uid,alliance_rank,status").maybeSingle();
      if (error || !data) {
        console.error("IDS member update failed:", error);
        return fail("Unable to update member.", error ? 500 : 404);
      }
      return json({ success: true, member: data });
    }

    if (body?.action === "create_occurrence") {
      const eventId = typeof body.event_id === "string" ? body.event_id : "";
      const startsAt = typeof body.starts_at === "string" ? Date.parse(body.starts_at) : NaN;
      const endsAt = body.ends_at ? Date.parse(body.ends_at) : null;
      if (!eventId || !Number.isFinite(startsAt) || (endsAt !== null && (!Number.isFinite(endsAt) || endsAt < startsAt))) {
        return fail("Invalid event occurrence.");
      }
      const { data, error } = await supabaseAdmin.from("df_event_occurrences")
        .insert({
          event_id: eventId,
          starts_at: new Date(startsAt).toISOString(),
          ends_at: endsAt === null ? null : new Date(endsAt).toISOString(),
          created_by: auth.user.id,
          status: "scheduled",
        })
        .select("id,event_id,starts_at,ends_at,status").single();
      if (error) {
        if (error.code === "23505") return fail("This event occurrence already exists.", 409);
        console.error("IDS occurrence create failed:", error);
        return fail("Unable to create event occurrence.", 500);
      }
      const { data: ownedEvent, error: ownedError } = await supabaseAdmin.from("df_alliance_events")
        .select("id").eq("id", eventId).eq("alliance_id", alliance.id).maybeSingle();
      if (ownedError || !ownedEvent) {
        await supabaseAdmin.from("df_event_occurrences").delete().eq("id", data.id);
        return fail("Event does not belong to this alliance.", 403);
      }
      return json({ success: true, occurrence: data }, 201);
    }

    if (body?.action === "mark_attendance") {
      const occurrenceId = typeof body.occurrence_id === "string" ? body.occurrence_id : "";
      const memberId = typeof body.member_id === "string" ? body.member_id : "";
      const present = body.present === true;
      const points = Number(body.points);
      if (!occurrenceId || !memberId || !Number.isInteger(points) || points < 0 || points > 100000) {
        return fail("Invalid attendance data.");
      }
      const { data, error } = await supabaseAdmin.rpc("df_set_event_attendance", {
        p_occurrence_id: occurrenceId,
        p_member_id: memberId,
        p_present: present,
        p_points: points,
        p_actor: auth.user.id,
      });
      if (error) {
        console.error("IDS attendance update failed:", error);
        return fail("Unable to save attendance.", 500);
      }
      return json({ success: true, attendance: data?.[0] || null });
    }

    return fail("Unsupported management action.");
  } catch (cause) {
    console.error("IDS management POST failed:", cause);
    return fail("Unable to save alliance data.", 500);
  }
}

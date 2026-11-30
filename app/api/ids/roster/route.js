import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "public, no-store, max-age=0", Pragma: "no-cache" },
  });
}

export async function GET() {
  try {
    const { data: alliance, error: allianceError } = await supabaseAdmin
      .from("df_alliances")
      .select("id,slug,name")
      .eq("slug", "ids")
      .maybeSingle();

    if (allianceError) {
      console.error("IDS public roster alliance lookup failed:", allianceError);
      return json({ error: "Unable to load IDS roster." }, 500);
    }
    if (!alliance) return json({ storageReady: false, members: [], positions: [] });

    const [membersResult, positionsResult] = await Promise.all([
      supabaseAdmin
        .from("df_alliance_members")
        .select("id,nickname,alliance_rank,gender,hq_level,avatar_url,status")
        .eq("alliance_id", alliance.id)
        .eq("status", "active")
        .order("alliance_rank", { ascending: false })
        .order("nickname", { ascending: true }),
      supabaseAdmin
        .from("df_alliance_position_assignments")
        .select("id,position_key,assignment_type,member_id")
        .eq("alliance_id", alliance.id),
    ]);

    const error = membersResult?.error || positionsResult?.error;
    if (error) {
      console.error("IDS public roster read failed:", error);
      return json({ error: "Unable to load IDS members." }, 500);
    }

    const activeMembers = membersResult?.data || [];
    const membersById = new Map(activeMembers.map((member) => [member.id, member]));
    const positions = (positionsResult?.data || [])
      .map((assignment) => ({ ...assignment, member: membersById.get(assignment.member_id) || null }))
      .filter((item) => item.member?.alliance_rank === "R4");

    return json({
      storageReady: true,
      alliance: { slug: alliance.slug, name: alliance.name },
      members: activeMembers,
      positions,
    });
  } catch (cause) {
    console.error("IDS public roster GET failed:", cause);
    return json({ error: "Unable to load IDS roster." }, 500);
  }
}

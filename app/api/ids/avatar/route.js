import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { verifyAdmin } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

const ALLIANCE_SLUG = "ids";
const BUCKET = "avatars";
const FOLDER = "IDS/AVATAR";
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MIME_EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0", Pragma: "no-cache" },
  });
}

export async function POST(request) {
  const auth = await verifyAdmin(request);
  if (!auth.authorized) return json({ error: "Unauthorized." }, 401);

  try {
    const form = await request.formData();
    const memberId = String(form.get("member_id") || "");
    const file = form.get("avatar");

    if (!memberId || !file || typeof file.arrayBuffer !== "function") {
      return json({ error: "Choose a player and an avatar image." }, 400);
    }

    const extension = MIME_EXTENSIONS[file.type];
    if (!extension) return json({ error: "Only JPG, PNG, and WebP images are allowed." }, 415);
    if (file.size < 1 || file.size > MAX_FILE_SIZE) {
      return json({ error: "Avatar must be smaller than 5 MB." }, 413);
    }

    const { data: alliance, error: allianceError } = await supabaseAdmin
      .from("df_alliances").select("id").eq("slug", ALLIANCE_SLUG).single();
    if (allianceError || !alliance) return json({ error: "IDS alliance not found." }, 500);

    const { data: member, error: memberError } = await supabaseAdmin
      .from("df_alliance_members")
      .select("id,avatar_url")
      .eq("id", memberId).eq("alliance_id", alliance.id).maybeSingle();
    if (memberError || !member) return json({ error: "Player not found." }, 404);

    const objectPath = `${FOLDER}/${memberId}-${crypto.randomUUID()}.${extension}`;
    const bytes = await file.arrayBuffer();
    const { error: uploadError } = await supabaseAdmin.storage.from(BUCKET).upload(objectPath, bytes, {
      contentType: file.type,
      cacheControl: "3600",
      upsert: true,
    });
    if (uploadError) {
      console.error("IDS avatar upload failed:", uploadError);
      return json({ error: "Avatar upload failed." }, 500);
    }

    const { data: publicData } = supabaseAdmin.storage.from(BUCKET).getPublicUrl(objectPath);
    const avatarUrl = publicData?.publicUrl;
    if (!avatarUrl) {
      await supabaseAdmin.storage.from(BUCKET).remove([objectPath]);
      return json({ error: "Unable to create avatar URL." }, 500);
    }

    const { error: updateError } = await supabaseAdmin.from("df_alliance_members")
      .update({ avatar_url: avatarUrl, updated_at: new Date().toISOString() })
      .eq("id", memberId).eq("alliance_id", alliance.id);
    if (updateError) {
      console.error("IDS avatar profile update failed:", updateError);
      await supabaseAdmin.storage.from(BUCKET).remove([objectPath]);
      return json({ error: "Avatar uploaded but player profile could not be updated." }, 500);
    }

    const oldUrl = member.avatar_url || "";
    const marker = `/storage/v1/object/public/${BUCKET}/`;
    if (oldUrl.startsWith("http") && oldUrl.includes(marker)) {
      const oldPath = decodeURIComponent(oldUrl.split(marker)[1].split("?")[0]);
      if (oldPath.startsWith(FOLDER + "/") && oldPath !== objectPath) {
        await supabaseAdmin.storage.from(BUCKET).remove([oldPath]);
      }
    }

    return json({ success: true, avatar_url: avatarUrl, path: objectPath });
  } catch (error) {
    console.error("IDS avatar endpoint failed:", error);
    return json({ error: "Unable to upload IDS avatar." }, 500);
  }
}

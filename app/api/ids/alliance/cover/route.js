import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { verifyAdmin } from "@/lib/adminAuth";
import { deleteDriveFile, findOrCreateDriveFolder, getGoogleDriveAccessToken, makeDriveFilePubliclyReadable, uploadDriveFile } from "@/lib/googleDriveStorage";

export const dynamic = "force-dynamic";
const ALLIANCE_ID = "3734b876-5db9-4400-9169-a9d8186ab1f8";
const MAX_FILE_SIZE = 12 * 1024 * 1024;
const fail = (error, status = 400) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

function validSignature(bytes, type) {
  if (type === "image/jpeg") return bytes.length > 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (type === "image/png") return bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  if (type === "image/webp") return bytes.length >= 12 && bytes.subarray(0,4).toString() === "RIFF" && bytes.subarray(8,12).toString() === "WEBP";
  return false;
}

export async function POST(request) {
  const auth = await verifyAdmin(request);
  if (!auth.authorized) return fail(auth.error, auth.status);
  let form;
  try { form = await request.formData(); } catch { return fail("Invalid upload form."); }
  const file = form.get("file");
  if (!file || typeof file.arrayBuffer !== "function") return fail("Choose a cropped cover image first.");
  if (!["image/jpeg","image/png","image/webp"].includes(file.type)) return fail("Use JPG, PNG, or WEBP.");
  if (file.size <= 0 || file.size > MAX_FILE_SIZE) return fail("Cover image must be smaller than 12 MB.", 413);
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!validSignature(bytes, file.type)) return fail("The image file is invalid.", 415);
  let accessToken, uploaded;
  try {
    const { data: connection, error: connectionError } = await supabaseAdmin.from("df_storage_connections").select("drive_root_folder_id").eq("singleton", true).maybeSingle();
    if (connectionError) throw connectionError;
    if (!connection?.drive_root_folder_id) return fail("Central Google Drive is not connected.", 409);
    accessToken = await getGoogleDriveAccessToken();
    const root = await findOrCreateDriveFolder({ accessToken, name: "Alliance", parentId: connection.drive_root_folder_id });
    const folder = await findOrCreateDriveFolder({ accessToken, name: "IDS", parentId: root.id });
    uploaded = await uploadDriveFile({ accessToken, file: new File([bytes], "cover", { type: file.type }), folderId: folder.id, slot: "ids-alliance-cover" });
    await makeDriveFilePubliclyReadable({ accessToken, fileId: uploaded.id });
    const { data: old } = await supabaseAdmin.from("df_alliances").select("cover_drive_file_id").eq("id", ALLIANCE_ID).single();
    const { error: saveError } = await supabaseAdmin.from("df_alliances").update({ cover_drive_file_id: uploaded.id, updated_at: new Date().toISOString() }).eq("id", ALLIANCE_ID);
    if (saveError) throw saveError;
    if (old?.cover_drive_file_id && old.cover_drive_file_id !== uploaded.id) {
      try { await deleteDriveFile({ accessToken, fileId: old.cover_drive_file_id }); } catch (cleanupError) { console.error("Old IDS cover cleanup failed:", cleanupError); }
    }
    return NextResponse.json({ success: true, fileId: uploaded.id, coverUrl: "https://drive.google.com/thumbnail?id=" + encodeURIComponent(uploaded.id) + "&sz=w1600" }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (uploaded?.id) { try { await deleteDriveFile({ accessToken, fileId: uploaded.id }); } catch (cleanupError) { console.error("IDS cover orphan cleanup failed:", cleanupError); } }
    console.error("IDS cover upload failed:", error);
    return fail("Cover upload failed. Please try again.", 500);
  }
}

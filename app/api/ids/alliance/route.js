import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { verifyAdmin } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";
const ALLIANCE_ID = "3734b876-5db9-4400-9169-a9d8186ab1f8";
const fail = (error, status = 400) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

async function translateDescription(value, sourceLocale) {
  const text = value.trim();
  if (!text) return { id: "", en: "" };
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("TRANSLATION_NOT_CONFIGURED");
  const target = sourceLocale === "id" ? "English" : "Indonesian";
  const endpoint = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent";
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: "Translate the supplied alliance description faithfully into " + target + ". Preserve names, game terms, tone, line breaks and meaning. Return only JSON with one string property named translation." }] },
      contents: [{ role: "user", parts: [{ text: JSON.stringify({ sourceLanguage: sourceLocale === "id" ? "Indonesian" : "English", targetLanguage: target, description: text }) }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.1, maxOutputTokens: 1024 }
    }),
    signal: AbortSignal.timeout(20000),
    cache: "no-store"
  });
  const payload = await response.json().catch(() => null);
  const output = payload?.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("").trim();
  if (!response.ok || !output) throw new Error("TRANSLATION_FAILED");
  let parsed;
  try { parsed = JSON.parse(output); } catch { throw new Error("TRANSLATION_FAILED"); }
  if (typeof parsed.translation !== "string" || !parsed.translation.trim()) throw new Error("TRANSLATION_FAILED");
  return sourceLocale === "id" ? { id: text, en: parsed.translation.trim() } : { id: parsed.translation.trim(), en: text };
}

export async function GET() {
  const { data, error } = await supabaseAdmin.from("df_alliances")
    .select("id,server_id,slug,name,cover_drive_file_id,description_id,description_en,df_game_servers(server_number,display_name)")
    .eq("id", ALLIANCE_ID).maybeSingle();
  if (error) return fail("Unable to load alliance identity.", 500);
  if (!data) return fail("Alliance not found.", 404);
  const server = Array.isArray(data.df_game_servers) ? data.df_game_servers[0] : data.df_game_servers;
  return NextResponse.json({
    alliance: {
      name: data.name,
      serverNumber: server?.server_number ?? null,
      serverName: server?.display_name ?? "",
      coverFileId: data.cover_drive_file_id || "",
      coverUrl: data.cover_drive_file_id ? "https://drive.google.com/thumbnail?id=" + encodeURIComponent(data.cover_drive_file_id) + "&sz=w1600" : "",
      description: { id: data.description_id || "", en: data.description_en || "" }
    }
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request) {
  const auth = await verifyAdmin(request);
  if (!auth.authorized) return fail(auth.error, auth.status);
  const body = await request.json().catch(() => ({}));
  const sourceLocale = body.sourceLocale === "en" ? "en" : "id";
  const description = typeof body.description === "string" ? body.description.trim() : null;
  const name = typeof body.name === "string" ? body.name.trim() : null;
  if (description === null || description.length > 1200) return fail("Description is required and must be 1,200 characters or fewer.");
  if (name !== null && (!name || name.length > 40)) return fail("Alliance name must be 1–40 characters.");
  let translated;
  try { translated = await translateDescription(description, sourceLocale); }
  catch (error) {
    const message = error.message === "TRANSLATION_NOT_CONFIGURED" ? "Gemini translation is not configured." : "Description translation failed. Nothing was saved.";
    return fail(message, 503);
  }
  const update = { description_id: translated.id, description_en: translated.en, updated_at: new Date().toISOString() };
  if (name !== null) update.name = name;
  const { data, error } = await supabaseAdmin.from("df_alliances").update(update).eq("id", ALLIANCE_ID)
    .select("name,description_id,description_en").single();
  if (error) return fail("Unable to save alliance identity.", 500);
  return NextResponse.json({ success: true, alliance: data }, { headers: { "Cache-Control": "no-store" } });
}

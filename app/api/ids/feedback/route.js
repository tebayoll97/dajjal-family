import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { verifyAdmin } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 10;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0", Pragma: "no-cache" },
  });
}

function error(message, status = 400) {
  return json({ error: message }, status);
}

function pageNumber(value) {
  const parsed = Number.parseInt(value || "1", 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(parsed, 10000);
}

export async function GET(request) {
  try {
    const url = new URL(request.url);
    const page = pageNumber(url.searchParams.get("page"));
    const from = (page - 1) * PAGE_SIZE;
    const authorization = request.headers.get("authorization") || "";
    let isAdmin = false;

    if (authorization.startsWith("Bearer ")) {
      const verified = await verifyAdmin(request);
      isAdmin = Boolean(verified.authorized);
    }

    const { data, error: queryError, count } = await supabaseAdmin
      .from("df_ids_feedback")
      .select("id,name,server_number,message,created_at", { count: "exact" })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + PAGE_SIZE - 1);

    if (queryError) {
      console.error("IDS feedback list failed:", queryError);
      return error("Unable to load feedback.", 500);
    }

    const total = count || 0;
    return json({
      feedback: data || [],
      isAdmin,
      pagination: {
        page,
        limit: PAGE_SIZE,
        total,
        hasMore: total > page * PAGE_SIZE,
      },
    });
  } catch (cause) {
    console.error("IDS feedback GET failed:", cause);
    return error("Unable to load feedback.", 500);
  }
}

export async function POST(request) {
  try {
    let rawBody;
    try {
      rawBody = await request.text();
    } catch {
      return error("Invalid request body.");
    }
    if (rawBody.length > 8000) return error("Request is too large.", 413);

    let body;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return error("Invalid JSON body.");
    }

    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const serverText = typeof body?.server === "string" ? body.server.trim() : "";
    const message = typeof body?.message === "string" ? body.message.trim() : "";

    if (name.length < 1 || name.length > 16) return error("Name must contain 1–16 characters.");
    if (!/^[0-9]{1,3}$/.test(serverText) || Number(serverText) < 1) return error("Server must be a number from 1 to 999.");
    if (message.length < 1 || message.length > 1000) return error("Message must contain 1–1000 characters.");

    const { data, error: insertError } = await supabaseAdmin.rpc("create_df_ids_feedback", {
      p_name: name,
      p_server_number: Number(serverText),
      p_message: message,
    });

    if (insertError) {
      if (insertError.message?.includes("IDS_FEEDBACK_RATE_LIMITED")) {
        return error("Please wait one minute before sending another message with the same name and server.", 429);
      }
      if (insertError.message?.includes("IDS_FEEDBACK_INVALID_")) return error("Please check the feedback fields.");
      console.error("IDS feedback insert failed:", insertError);
      return error("Unable to send feedback.", 500);
    }

    return json({ success: true, id: data }, 201);
  } catch (cause) {
    console.error("IDS feedback POST failed:", cause);
    return error("Unable to send feedback.", 500);
  }
}

export async function DELETE(request) {
  try {
    const auth = await verifyAdmin(request);
    if (!auth.authorized) return error(auth.error || "Unauthorized.", auth.status || 401);

    let rawBody;
    try {
      rawBody = await request.text();
    } catch {
      return error("Invalid request body.");
    }
    if (rawBody.length > 1000) return error("Request is too large.", 413);

    let body;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return error("Invalid JSON body.");
    }

    const id = typeof body?.id === "string" ? body.id : "";
    if (!UUID.test(id)) return error("Invalid feedback ID.");

    const { data, error: deleteError } = await supabaseAdmin
      .from("df_ids_feedback")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (deleteError) {
      console.error("IDS feedback delete failed:", deleteError);
      return error("Unable to delete feedback.", 500);
    }
    if (!data) return error("Feedback not found.", 404);

    return json({ success: true, id: data.id });
  } catch (cause) {
    console.error("IDS feedback DELETE failed:", cause);
    return error("Unable to delete feedback.", 500);
  }
}

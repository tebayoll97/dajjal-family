import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { verifyAdmin } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

const EVENT_TYPES = [
  "frankenstein_r1", "frankenstein_r2", "zombie_siege_r1", "zombie_siege_r2",
  "bgb", "capital_war", "svs",
];
const RECURRENCES = ["none", "weekly", "biweekly"];
const DAY_MS = 24 * 60 * 60 * 1000;

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0", Pragma: "no-cache" },
  });
}

function error(message, status = 400) {
  return json({ error: message }, status);
}

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function localDateTimeToIso(dateValue, timeValue, timezone) {
  const [year, month, day] = dateValue.split("-").map(Number);
  const [hour, minute] = timeValue.split(":").map(Number);
  const offsetHours = timezone === "server" ? -2 : 7;
  return new Date(Date.UTC(year, month - 1, day, hour, minute) - offsetHours * 60 * 60 * 1000).toISOString();
}

function occurrencesFor(schedule, fromMs, toMs) {
  const startsAt = Date.parse(schedule.starts_at);
  const endsAt = schedule.ends_at ? Date.parse(schedule.ends_at) : startsAt;
  if (!Number.isFinite(startsAt) || !Number.isFinite(endsAt)) return [];
  const duration = Math.max(0, endsAt - startsAt);
  const recurrence = schedule.recurrence || "none";
  const interval = recurrence === "weekly" ? 7 * DAY_MS : recurrence === "biweekly" ? 14 * DAY_MS : 0;

  if (!interval) {
    return endsAt >= fromMs && startsAt < toMs
      ? [{ id: schedule.id + ":" + schedule.starts_at, starts_at: schedule.starts_at, ends_at: schedule.ends_at }]
      : [];
  }

  let occurrenceIndex = Math.max(0, Math.ceil((fromMs - (startsAt + duration)) / interval));
  const occurrences = [];
  for (let count = 0; count < 3; count += 1) {
    const occurrenceStart = startsAt + occurrenceIndex * interval;
    if (occurrenceStart >= toMs) break;
    const occurrenceEnd = occurrenceStart + duration;
    if (occurrenceEnd >= fromMs) {
      occurrences.push({
        id: schedule.id + ":" + new Date(occurrenceStart).toISOString(),
        starts_at: new Date(occurrenceStart).toISOString(),
        ends_at: schedule.ends_at ? new Date(occurrenceEnd).toISOString() : null,
      });
    }
    occurrenceIndex += 1;
  }
  return occurrences;
}

async function readAdmin(request) {
  const authorization = request.headers.get("authorization") || "";
  if (!authorization.startsWith("Bearer ")) return false;
  const verified = await verifyAdmin(request);
  return Boolean(verified.authorized);
}

export async function GET(request) {
  try {
    const url = new URL(request.url);
    const fromMs = Date.parse(url.searchParams.get("from") || "");
    const toMs = Date.parse(url.searchParams.get("to") || "");
    if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || toMs <= fromMs || toMs - fromMs > 8 * DAY_MS) {
      return error("A valid seven-day calendar range is required.");
    }

    const [isAdmin, result] = await Promise.all([
      readAdmin(request),
      supabaseAdmin.from("df_ids_event_schedules")
        .select("id,event_type,starts_at,ends_at,recurrence,updated_at")
        .order("event_type", { ascending: true }),
    ]);

    if (result.error) {
      if (result.error.code === "42P01" || result.error.code === "PGRST205") {
        return json({
          events: EVENT_TYPES.map((event_type) => ({ event_type, schedule: null, occurrences: [] })),
          isAdmin,
          storageReady: false,
        });
      }
      console.error("IDS event calendar read failed:", result.error);
      return error("Unable to load the event calendar.", 500);
    }

    const schedules = new Map((result.data || []).map((row) => [row.event_type, row]));
    const events = EVENT_TYPES.map((eventType) => {
      const schedule = schedules.get(eventType) || null;
      return {
        event_type: eventType,
        schedule: schedule ? {
          id: schedule.id,
          starts_at: schedule.starts_at,
          ends_at: schedule.ends_at,
          recurrence: schedule.recurrence,
          updated_at: schedule.updated_at,
        } : null,
        occurrences: schedule ? occurrencesFor(schedule, fromMs, toMs) : [],
      };
    });

    return json({ events, isAdmin, storageReady: true });
  } catch (cause) {
    console.error("IDS event calendar GET failed:", cause);
    return error("Unable to load the event calendar.", 500);
  }
}

export async function POST(request) {
  try {
    const auth = await verifyAdmin(request);
    if (!auth.authorized) return error(auth.error || "Unauthorized.", auth.status || 401);

    const rawBody = await request.text();
    if (rawBody.length > 4000) return error("Request is too large.", 413);
    let body;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return error("Invalid JSON body.");
    }

    const eventType = typeof body?.event_type === "string" ? body.event_type : "";
    const startDate = body?.start_date;
    const endDate = body?.end_date;
    const time = body?.time;
    const timezone = body?.timezone;
    const recurrence = body?.recurrence;

    if (!EVENT_TYPES.includes(eventType)) return error("Unsupported event type.");
    if (!validDate(startDate) || !validDate(endDate) || endDate < startDate) return error("Invalid event date range.");
    if (typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return error("Invalid event time.");
    if (!["wib", "server"].includes(timezone)) return error("Invalid event time zone.");
    if (!RECURRENCES.includes(recurrence)) return error("Invalid recurrence setting.");

    const startsAt = localDateTimeToIso(startDate, time, timezone);
    const endsAt = localDateTimeToIso(endDate, "23:59", timezone);
    if (Date.parse(endsAt) < Date.parse(startsAt)) return error("The end date must not precede the start date.");

    const { data: existing, error: lookupError } = await supabaseAdmin
      .from("df_ids_event_schedules").select("id").eq("event_type", eventType).maybeSingle();
    if (lookupError) {
      console.error("IDS event schedule lookup failed:", lookupError);
      return error("Unable to save the event schedule.", 500);
    }

    const now = new Date().toISOString();
    const values = {
      starts_at: startsAt,
      ends_at: endsAt,
      recurrence,
      updated_at: now,
      updated_by: auth.user.id,
    };
    const result = existing
      ? await supabaseAdmin.from("df_ids_event_schedules").update(values).eq("event_type", eventType)
          .select("id,event_type,starts_at,ends_at,recurrence,updated_at").single()
      : await supabaseAdmin.from("df_ids_event_schedules").insert({
          event_type: eventType, ...values, created_by: auth.user.id,
        }).select("id,event_type,starts_at,ends_at,recurrence,updated_at").single();

    if (result.error) {
      console.error("IDS event schedule save failed:", result.error);
      return error("Unable to save the event schedule.", 500);
    }
    return json({ success: true, schedule: result.data });
  } catch (cause) {
    console.error("IDS event schedule POST failed:", cause);
    return error("Unable to save the event schedule.", 500);
  }
}

export async function DELETE(request) {
  try {
    const auth = await verifyAdmin(request);
    if (!auth.authorized) return error(auth.error || "Unauthorized.", auth.status || 401);

    const rawBody = await request.text();
    if (rawBody.length > 1000) return error("Request is too large.", 413);
    let body;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return error("Invalid JSON body.");
    }

    const eventType = typeof body?.event_type === "string" ? body.event_type : "";
    if (!EVENT_TYPES.includes(eventType)) return error("Unsupported event type.");

    const { data, error: deleteError } = await supabaseAdmin
      .from("df_ids_event_schedules").delete().eq("event_type", eventType)
      .select("id,event_type").maybeSingle();

    if (deleteError) {
      console.error("IDS event schedule delete failed:", deleteError);
      return error("Unable to remove the event schedule.", 500);
    }
    if (!data) return error("Event schedule not found.", 404);
    return json({ success: true, event_type: data.event_type });
  } catch (cause) {
    console.error("IDS event schedule DELETE failed:", cause);
    return error("Unable to remove the event schedule.", 500);
  }
}

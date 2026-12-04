import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { verifyAdmin } from "@/lib/adminAuth";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store, max-age=0" };
const reply = (body, status = 200) => NextResponse.json(body, { status, headers });
function dateKey(date) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const values = Object.fromEntries(parts.filter(part => part.type !== "literal").map(part => [part.type, part.value]));
  return values.year + "-" + values.month + "-" + values.day;
}
function jakartaMidnightUtc(key) { return new Date(key + "T00:00:00+07:00").toISOString(); }
export async function GET(request) {
  const auth = await verifyAdmin(request);
  if (!auth.authorized) return reply({ error: auth.error }, auth.status);
  const days = Number(new URL(request.url).searchParams.get("days") || 7);
  if (![1, 7, 14, 30].includes(days)) return reply({ error: "Periode analitik tidak valid." }, 400);
  try {
    const today = dateKey(new Date());
    const start = new Date(new Date(today + "T00:00:00+07:00").getTime() - (days - 1) * 86400000);
    const startKey = dateKey(start);
    const endAt = new Date(new Date(today + "T00:00:00+07:00").getTime() + 86400000).toISOString();
    const startAt = jakartaMidnightUtc(startKey);
    const rows = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await supabaseAdmin.from("df_store_orders").select("payment_status,amount,created_at").gte("created_at", startAt).lt("created_at", endAt).order("created_at", { ascending: true }).range(offset, offset + 999);
      if (error) throw error;
      rows.push(...(data || []));
      if (!data || data.length < 1000) break;
    }
    const dailyMap = new Map();
    for (let i = 0; i < days; i++) {
      const key = dateKey(new Date(new Date(startKey + "T00:00:00+07:00").getTime() + i * 86400000));
      dailyMap.set(key, { date: key, success: 0, revenue: 0 });
    }
    const summary = { success: 0, pending: 0, failed: 0, cancelled: 0, revenue: 0, average_order_value: 0 };
    for (const row of rows) {
      const bucket = dailyMap.get(dateKey(new Date(row.created_at)));
      const status = String(row.payment_status || "").toLowerCase();
      if (status === "paid") { summary.success++; summary.revenue += Number(row.amount || 0); if (bucket) { bucket.success++; bucket.revenue += Number(row.amount || 0); } }
      else if (status === "pending") summary.pending++;
      else if (status === "failed" || status === "expired") summary.failed++;
      else if (status === "cancelled") summary.cancelled++;
    }
    summary.average_order_value = summary.success ? Math.round(summary.revenue / summary.success) : 0;
    return reply({ period_days: days, timezone: "Asia/Jakarta", start_date: startKey, end_date: today, summary, daily: Array.from(dailyMap.values()) });
  } catch (error) {
    console.error("Admin store analytics failed:", error);
    return reply({ error: "Data analitik penjualan tidak dapat dimuat." }, 500);
  }
}
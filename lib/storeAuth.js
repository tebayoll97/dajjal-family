import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function getStoreUser(request) {
  const header = request.headers.get("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return { user: null, error: null };
  const { data, error } = await supabaseAdmin.auth.getUser(match[1]);
  if (error || !data?.user || data.user.is_anonymous) return { user: null, error: "Sesi login tidak valid. Silakan masuk kembali." };
  return { user: data.user, error: null };
}

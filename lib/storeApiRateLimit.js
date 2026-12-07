import "server-only";
import { isIP } from "node:net";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const WINDOW_SECONDS = 600;

function getTrustedClientIp(request) {
  const candidate =
    request.headers.get("x-real-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "";
  const ip = candidate.trim();
  return isIP(ip) ? ip : null;
}

export async function checkStoreApiRateLimit(request, scope) {
  const clientIp = getTrustedClientIp(request);
  if (!clientIp) {
    return {
      allowed: false,
      status: 503,
      retryAfter: 60,
      error: "Layanan sementara tidak tersedia. Silakan coba kembali.",
    };
  }

  const { data, error } = await supabaseAdmin.rpc("consume_store_api_rate_limit", {
    p_scope: scope,
    p_client_ip: clientIp,
  });

  if (error) {
    console.error("Store API rate limiter:", error);
    return {
      allowed: false,
      status: 503,
      retryAfter: 60,
      error: "Layanan sementara tidak tersedia. Silakan coba kembali.",
    };
  }

  if (data !== true) {
    return {
      allowed: false,
      status: 429,
      retryAfter: WINDOW_SECONDS,
      error: "Terlalu banyak permintaan. Tunggu beberapa menit sebelum mencoba lagi.",
    };
  }

  return { allowed: true };
}

export function storeRateLimitResponse(result) {
  return Response.json(
    { error: result.error },
    {
      status: result.status,
      headers: {
        "Cache-Control": "no-store",
        "Retry-After": String(result.retryAfter),
      },
    }
  );
}

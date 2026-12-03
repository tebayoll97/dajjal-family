import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FALLBACK = "/store/logo-dv-store.png";

export async function GET(request, { params }) {
  const { fileId } = await params;
  if (!/^[a-zA-Z0-9_-]{10,200}$/.test(String(fileId || ""))) {
    return NextResponse.redirect(new URL(FALLBACK, request.url), 302);
  }

  try {
    const imageUrl = new URL("https://drive.google.com/thumbnail");
    imageUrl.searchParams.set("id", fileId);
    imageUrl.searchParams.set("sz", "w1200");
    const response = await fetch(imageUrl, {
      redirect: "follow",
      cache: "force-cache",
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(10000),
      headers: { Accept: "image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8" },
    });
    const contentType = response.headers.get("content-type") || "";
    if (!response.ok || !contentType.toLowerCase().startsWith("image/")) {
      return NextResponse.redirect(new URL(FALLBACK, request.url), 302);
    }
    return new Response(await response.arrayBuffer(), {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.redirect(new URL(FALLBACK, request.url), 302);
  }
}

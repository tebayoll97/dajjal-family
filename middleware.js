import { NextResponse } from "next/server";
const SUPPORTED_LOCALES = new Set(["id", "en"]);
const DEFAULT_LOCALE = "id";
const LOCALE_COOKIE = "df-locale";
const LEGACY_COUPLE_EDITOR_PREFIX = "/app/create-profile-couple";
const PUBLIC_COUPLE_EDITOR_PREFIX = "/df/profile-couple-maker";
const STORE_HOST = "store.dajjalfamily.com";
function isPathOrChild(pathname, prefix) { return pathname === prefix || pathname.startsWith(prefix + "/"); }
function replacePathPrefix(pathname, from, to) { return to + pathname.slice(from.length); }
export function middleware(request) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/api/") || pathname === "/auth/callback") return NextResponse.next();
  const host = (request.headers.get("x-forwarded-host") || request.headers.get("host") || "").split(",")[0].trim().split(":")[0].toLowerCase();
  const requestHeaders = new Headers(request.headers);
  if (host === STORE_HOST) {
    // The public Store host exposes clean root paths. Normalize legacy links
    // such as /store/orders before rewriting them to the internal App Router.
    if (pathname === "/store" || pathname.startsWith("/store/")) {
      const canonical = request.nextUrl.clone();
      canonical.pathname = pathname === "/store" ? "/" : pathname.slice("/store".length);
      return NextResponse.redirect(canonical, 307);
    }
    requestHeaders.set("x-df-store-host", "1");
    const destination = request.nextUrl.clone();
    destination.pathname = pathname === "/" ? "/store" : "/store" + pathname;
    requestHeaders.set("x-df-locale", "id");
    requestHeaders.set("x-df-path", destination.pathname);
    return NextResponse.rewrite(destination, { request: { headers: requestHeaders } });
  }
  // Store has one canonical public host. Redirect legacy paths from the main
  // website (including localized variants) before the general locale rewrite.
  const mainWebsiteHost = host === "dajjalfamily.com" || host === "www.dajjalfamily.com";
  const localeSegments = pathname.split("/");
  const unlocalizedPath = ["id", "en"].includes(localeSegments[1])
    ? "/" + localeSegments.slice(2).join("/")
    : pathname;
  if (mainWebsiteHost && (unlocalizedPath === "/store" || unlocalizedPath.startsWith("/store/"))) {
    const storePath = unlocalizedPath === "/store" ? "/" : unlocalizedPath.slice("/store".length);
    const destination = new URL(request.url);
    destination.hostname = STORE_HOST;
    destination.pathname = storePath;
    return NextResponse.redirect(destination, 307);
  }
  const segments = pathname.split("/");
  const firstSegment = segments[1];
  if (SUPPORTED_LOCALES.has(firstSegment)) {
    const locale = firstSegment;
    const localizedPath = "/" + segments.slice(2).join("/");
    if (isPathOrChild(localizedPath, LEGACY_COUPLE_EDITOR_PREFIX)) {
      const destination = request.nextUrl.clone();
      destination.pathname = "/" + locale + replacePathPrefix(localizedPath, LEGACY_COUPLE_EDITOR_PREFIX, PUBLIC_COUPLE_EDITOR_PREFIX);
      return NextResponse.redirect(destination, 307);
    }
    const destination = request.nextUrl.clone();
    const internalPath = isPathOrChild(localizedPath, PUBLIC_COUPLE_EDITOR_PREFIX)
      ? replacePathPrefix(localizedPath, PUBLIC_COUPLE_EDITOR_PREFIX, LEGACY_COUPLE_EDITOR_PREFIX)
      : localizedPath;
    destination.pathname = internalPath === "/" ? "/" : internalPath;
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-df-locale", locale);
    requestHeaders.set("x-df-path", localizedPath);
    const response = NextResponse.rewrite(destination, { request: { headers: requestHeaders } });
    if (request.cookies.get(LOCALE_COOKIE)?.value !== locale) {
      response.cookies.set(LOCALE_COOKIE, locale, {
        path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: false,
        secure: process.env.NODE_ENV === "production",
      });
    }
    return response;
  }
  const savedLocale = request.cookies.get(LOCALE_COOKIE)?.value;
  const locale = SUPPORTED_LOCALES.has(savedLocale) ? savedLocale : DEFAULT_LOCALE;
  const destination = request.nextUrl.clone();
  if (isPathOrChild(pathname, LEGACY_COUPLE_EDITOR_PREFIX)) {
    destination.pathname = "/" + locale + replacePathPrefix(pathname, LEGACY_COUPLE_EDITOR_PREFIX, PUBLIC_COUPLE_EDITOR_PREFIX);
    return NextResponse.redirect(destination, 307);
  }
  destination.pathname = pathname === "/" ? "/" + locale : "/" + locale + pathname;
  return NextResponse.redirect(destination, 307);
}
export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\..*).*)"],
};
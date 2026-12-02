import "./globals.css";
import RouteChrome from "./components/RouteChrome";
import GlobalAudioController from "./components/GlobalAudioController";
import { LanguageProvider } from "./components/LanguageProvider";
import { ThemeProvider } from "./components/ThemeProvider";
import { getActiveThemePreset } from "@/lib/themeSettings";
import { getThemeTokens } from "@/app/theme/themeTokens";
import { headers } from "next/headers";

const ORIGIN = "https://dajjalfamily.com";
const NO_INDEX_PATHS = [
  "/admin",
  "/profile",
  "/settings",
  "/login",
  "/register",
  "/design-system",
  "/character-test",
  "/df/profile-couple-maker",
  "/app/create-profile-couple",
];

function isPrivatePath(pathname) {
  return NO_INDEX_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  );
}

export async function generateMetadata() {
  const requestHeaders = await headers();
  const locale = requestHeaders.get("x-df-locale") === "en" ? "en" : "id";
  const requestHost = (requestHeaders.get("x-forwarded-host") || requestHeaders.get("host") || "").split(",")[0].trim().split(":")[0].toLowerCase();
  const isStoreHost = requestHeaders.get("x-df-store-host") === "1" || requestHost === "store.dajjalfamily.com";
  const pathname = requestHeaders.get("x-df-path") || "/";
  const storePath = pathname === "/store" ? "/" : pathname.startsWith("/store/") ? pathname.slice("/store".length) : pathname;
  const metadataOrigin = isStoreHost ? "https://store.dajjalfamily.com" : ORIGIN;
  const localizedPath = isStoreHost ? storePath : pathname === "/" ? `/${locale}` : `/${locale}${pathname}`;

  return {
    metadataBase: new URL(metadataOrigin),
    title: isStoreHost ? { default: "DV FAMILY STORE", template: "%s | DV FAMILY STORE" } : { default: "Dajjal Family — One Family. Many Possibilities.", template: "%s | Dajjal Family" },
    description: isStoreHost ? "Digital products, guides, and learning resources from DV FAMILY STORE." : "Explore Dajjal Family, a growing digital ecosystem for gaming, knowledge, articles, digital products, business, and community.",
    applicationName: isStoreHost ? "DV FAMILY STORE" : "Dajjal Family",
    icons: isStoreHost ? {
      icon: [
        { url: "/store/favicon/favicon.ico", sizes: "any" },
        { url: "/store/favicon/favicon-16x16.png", sizes: "16x16", type: "image/png" },
        { url: "/store/favicon/favicon-32x32.png", sizes: "32x32", type: "image/png" },
        { url: "/store/favicon/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/store/favicon/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      shortcut: ["/store/favicon/favicon.ico"],
      apple: [{ url: "/store/favicon/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    } : {
      icon: [
        { url: "/favicon/favicon.ico", sizes: "any" },
        { url: "/favicon/favicon-16x16.png", sizes: "16x16", type: "image/png" },
        { url: "/favicon/favicon-32x32.png", sizes: "32x32", type: "image/png" },
        { url: "/favicon/favicon-48x48.png", sizes: "48x48", type: "image/png" },
        { url: "/favicon/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
        { url: "/favicon/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
      ],
      shortcut: ["/favicon/favicon.ico"],
      apple: [{ url: "/favicon/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
    ...(isStoreHost ? { manifest: "/store/favicon/site.webmanifest" } : { manifest: "/favicon/site.webmanifest" }),
    ...(isStoreHost ? {
      openGraph: {
        title: "DV FAMILY STORE — Gaming & Digital Store",
        description: "Your Trusted Gaming & Digital Store. Gaming, produk digital, dan e-book dalam satu tempat.",
        url: `${metadataOrigin}${localizedPath}`,
        siteName: "DV FAMILY STORE",
        type: "website",
        locale: "id_ID",
        images: [{ url: "/store/logo-dv-store.png", alt: "DV FAMILY STORE" }],
      },
      twitter: {
        card: "summary_large_image",
        title: "DV FAMILY STORE — Gaming & Digital Store",
        description: "Your Trusted Gaming & Digital Store. Gaming, produk digital, dan e-book dalam satu tempat.",
        images: [{ url: "/store/logo-dv-store.png", alt: "DV FAMILY STORE" }],
      },
    } : {}),
    keywords: isStoreHost ? ["DV FAMILY STORE", "digital products", "ebooks", "digital downloads"] : ["Dajjal Family", "digital ecosystem", "online games", "digital products", "knowledge and learning", "digital community"],
    ...(isPrivatePath(pathname) ? { robots: { index: false, follow: false } } : {}),
    // Canonical is safe to derive for every localized route. hreflang is page-specific:
    // only pages with verified published translations may declare language alternates.
    alternates: {
      canonical: `${metadataOrigin}${localizedPath}`,
    },
  };
}

export default async function RootLayout({ children }) {
  const requestHeaders = await headers();
  const requestedLocale = requestHeaders.get("x-df-locale");
  const requestHost = (requestHeaders.get("x-forwarded-host") || requestHeaders.get("host") || "").split(",")[0].trim().split(":")[0].toLowerCase();
  const isStoreHost = requestHeaders.get("x-df-store-host") === "1" || requestHost === "store.dajjalfamily.com";
  const initialLanguage = requestedLocale === "en" ? "en" : "id";
  const { preset: initialThemePreset } = await getActiveThemePreset();
  const themeBootstrap = `(() => { try { const saved = localStorage.getItem("dajjal-family-theme"); const mode = saved === "dark" || saved === "light" ? saved : (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"); const preset = ${JSON.stringify(initialThemePreset)}; const maps = ${JSON.stringify({ dark: getThemeTokens(initialThemePreset, "dark"), light: getThemeTokens(initialThemePreset, "light") })}; const root = document.documentElement; const browserThemeColor = maps[mode]["--df-bg"]; const themeColorMeta = document.querySelector('meta[name="theme-color"]'); if (themeColorMeta && browserThemeColor) themeColorMeta.setAttribute("content", browserThemeColor); root.dataset.theme = mode; root.dataset.themeMode = saved === "dark" || saved === "light" ? saved : "system"; root.dataset.themePreset = preset; root.style.colorScheme = mode; Object.entries(maps[mode]).forEach(([key, value]) => root.style.setProperty(key, value)); } catch (_) {} })();`;

  return (
    <html lang={initialLanguage}>
      <head><meta name="theme-color" content={getThemeTokens(initialThemePreset, "dark")["--df-bg"]} /><script dangerouslySetInnerHTML={{ __html: themeBootstrap }} /></head>
      <body className="min-h-screen flex flex-col">
        <ThemeProvider initialPalette={initialThemePreset}>
          <LanguageProvider initialLanguage={initialLanguage}>
            <GlobalAudioController />
            <RouteChrome isStoreHost={isStoreHost}>{children}</RouteChrome>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

import { headers } from "next/headers";
import AutoTapClient from "@/app/df/agent-dajjal/tools/auto-tap/AutoTapClient";

const origin = "https://dajjalfamily.com";
const fallbackImage = "/dajjalfamily_icon_192.png";

export async function generateMetadata() {
  const requestHeaders = await headers();
  const language = requestHeaders.get("x-df-locale") === "en" ? "en" : "id";
  const title = language === "en" ? "Auto Tap Macro" : "Makro Auto Tap";
  const description = language === "en"
    ? "Configure a simple Android floating tap controller for a user-selected screen point, tap count, and interval."
    : "Atur floating tap controller Android untuk satu titik layar pilihan pengguna, jumlah tap, dan interval.";
  const path = "/" + language + "/tools/auto-tap";

  return {
    title: title + " | DAJJAL FAMILY",
    description,
    alternates: {
      canonical: origin + path,
      languages: {
        id: origin + "/id/tools/auto-tap",
        en: origin + "/en/tools/auto-tap",
      },
    },
    openGraph: {
      type: "website",
      siteName: "DAJJAL FAMILY",
      title,
      description,
      url: origin + path,
      images: [{ url: fallbackImage, width: 192, height: 192, alt: "DAJJAL FAMILY" }],
      locale: language === "en" ? "en_US" : "id_ID",
    },
    twitter: { card: "summary", title, description, images: [fallbackImage] },
  };
}

export default function AutoTapPage() {
  return <AutoTapClient />;
}

import { headers } from "next/headers";
import MusicSeparatorClient from "@/app/df/agent-dajjal/tools/music-separator/MusicSeparatorClient";

const origin = "https://dajjalfamily.com";
const fallbackImage = "/dajjalfamily_icon_192.png";

export async function generateMetadata() {
  const requestHeaders = await headers();
  const language = requestHeaders.get("x-df-locale") === "en" ? "en" : "id";
  const title = language === "en" ? "Vocal & Instrument Separator" : "Pemisah Vokal & Instrumen";
  const description = language === "en"
    ? "Separate vocals and backing music locally in your browser. Preview both WAV stems and keep up to five projects in local history."
    : "Pisahkan vokal dan musik pengiring langsung di browser. Preview kedua hasil WAV dan simpan hingga lima proyek di riwayat lokal.";
  const path = \`/\${language}/tools/music-separator\`;
  return {
    title: \`\${title} | DAJJAL FAMILY\`,
    description,
    alternates: { canonical: origin + path, languages: { id: origin + "/id/tools/music-separator", en: origin + "/en/tools/music-separator" } },
    openGraph: {
      type: "website", siteName: "DAJJAL FAMILY", title, description, url: origin + path,
      images: [{ url: fallbackImage, width: 192, height: 192, alt: "DAJJAL FAMILY" }],
      locale: language === "en" ? "en_US" : "id_ID",
    },
    twitter: { card: "summary", title, description, images: [fallbackImage] },
  };
}

export default function MusicSeparatorPage() {
  return <MusicSeparatorClient />;
}

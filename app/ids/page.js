import { headers } from "next/headers";
import IdsClient from "./IdsClient";

export async function generateMetadata() {
  const requestHeaders = await headers();
  const language = requestHeaders.get("x-df-locale") === "en" ? "en" : "id";
  const title = language === "en" ? "IDS Alliance | Dajjal Family" : "Aliansi IDS | Dajjal Family";
  const description = language === "en"
    ? "Meet the IDS alliance, browse the weekly event calendar, explore member teams, and share feedback."
    : "Kenali aliansi IDS, lihat kalender event mingguan dan struktur anggota, serta sampaikan masukan.";
  return {
    title,
    description,
    openGraph: { title, description, type: "website", locale: language === "en" ? "en_US" : "id_ID" },
    twitter: { card: "summary", title, description },
  };
}

export default function IDSPage() {
  return <IdsClient />;
}

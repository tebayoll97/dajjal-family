import { headers } from "next/headers";
import IdsClient from "./IdsClient";

export async function generateMetadata() {
  const requestHeaders = await headers();
  const language = requestHeaders.get("x-df-locale") === "en" ? "en" : "id";
  const title = "ALIANSI IDS";
  const description = language === "en"
    ? "Meet the IDS alliance, explore its member structure, and share feedback."
    : "Kenali aliansi IDS, lihat struktur anggota, dan sampaikan masukan.";
  return {
    title,
    description,
    openGraph: { title, description, type: "website" },
    twitter: { card: "summary", title, description },
  };
}

export default function IDSPage() {
  return <IdsClient />;
}

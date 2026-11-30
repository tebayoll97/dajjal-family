import { headers } from "next/headers";
import BgbMakerClient from "./BgbMakerClient";

export async function generateMetadata() {
  const locale = (await headers()).get("x-df-locale") === "en" ? "en" : "id";
  const copy = locale === "en"
    ? { title: "BGB Maker", description: "Build a four-stage BGB battle formation and export the player map." }
    : { title: "BGB Maker", description: "Susun formasi pertempuran BGB dalam empat panel dan ekspor peta pemain." };

  return {
    title: copy.title,
    description: copy.description,
    alternates: { canonical: `https://dajjalfamily.com/${locale}/df/bgb-maker` },
    openGraph: { title: copy.title, description: copy.description, type: "website", url: `https://dajjalfamily.com/${locale}/df/bgb-maker` },
  };
}

export default function BgbMakerPage() {
  return <BgbMakerClient />;
}

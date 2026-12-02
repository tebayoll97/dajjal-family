import { supabaseAdmin } from "@/lib/supabaseAdmin";
import Storefront from "./Storefront";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export async function generateMetadata() {
  return {
    title: "DAJJAL STORE — Produk Digital",
    description: "Temukan e-book, panduan, dan produk digital pilihan dari DAJJAL FAMILY.",
    alternates: { canonical: "https://store.dajjalfamily.com/" },
    openGraph: { title: "DAJJAL STORE", description: "Produk digital pilihan dari DAJJAL FAMILY.", url: "https://store.dajjalfamily.com/", siteName: "DAJJAL FAMILY", type: "website" },
  };
}
export default async function StorePage() {
  const { data, error } = await supabaseAdmin.from("df_store_products")
    .select("id,slug,title,tagline,description,content_summary,product_type,price,compare_at_price,cover_image_url,featured")
    .eq("status", "active").order("featured", { ascending: false })
    .order("sort_order", { ascending: true }).order("created_at", { ascending: false });
  if (error) console.error("DAJJAL STORE catalog load failed:", error);
  return <Storefront products={data || []} />;
}

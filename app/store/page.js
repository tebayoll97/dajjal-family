import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { withStoreDriveImage } from "@/lib/storeDriveMedia";
import Storefront from "./Storefront";
import { getStoreDemoTestimonials } from "@/lib/storeDemoTestimonials";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export async function generateMetadata() {
  return {
    title: "DV FAMILY STORE — Produk Digital",
    description: "Temukan e-book, panduan, dan produk digital pilihan di DV FAMILY STORE.",
    alternates: { canonical: "https://store.dajjalfamily.com/" },
    openGraph: { title: "DV FAMILY STORE", description: "Produk digital pilihan di DV FAMILY STORE.", url: "https://store.dajjalfamily.com/", siteName: "DV FAMILY STORE", type: "website", images: [{ url: "/store/logo-dv-store.png", alt: "DV FAMILY STORE" }] },
  };
}
export default async function StorePage() {
  const [catalogResult, testimonials] = await Promise.all([supabaseAdmin.from("df_store_products")
    .select("id,slug,title,tagline,description,content_summary,category_tags,product_type,price,compare_at_price,cover_image_url,cover_google_drive_file_id,featured,catalog_label", { count: "exact" })
    .eq("status", "active").order("featured", { ascending: false })
    .order("sort_order", { ascending: true }).order("created_at", { ascending: false }).order("id", { ascending: true })
    .range(0, 7), getStoreDemoTestimonials()]);
  if (catalogResult.error) console.error("DV FAMILY STORE catalog load failed:", catalogResult.error);
  return <Storefront products={(catalogResult.data || []).map(withStoreDriveImage)} totalCount={Number(catalogResult.count || 0)} testimonials={testimonials} />;
}
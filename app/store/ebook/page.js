import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { withStoreDriveImage } from "@/lib/storeDriveMedia";
import EbookDirectory from "./EbookDirectory";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export async function generateMetadata() {
  return {
    title: "Koleksi Ebook | DV FAMILY STORE",
    description: "Jelajahi koleksi ebook pilihan dari berbagai penulis dan tema di DV FAMILY STORE.",
    alternates: { canonical: "https://store.dajjalfamily.com/ebook" },
    openGraph: { title: "Koleksi Ebook | DV FAMILY STORE", description: "Koleksi ebook digital pilihan.", url: "https://store.dajjalfamily.com/ebook", siteName: "DV FAMILY STORE", type: "website", images: [{ url: "/store/logo-dv-store.png", alt: "DV FAMILY STORE" }] },
  };
}
export default async function EbookPage() {
  const { data, error } = await supabaseAdmin.from("df_store_products")
    .select("id,slug,title,tagline,description,content_summary,category_tags,product_type,price,compare_at_price,cover_image_url,cover_google_drive_file_id,featured,catalog_label,ebook_details:df_store_ebook_details(author)")
    .eq("status", "active").eq("product_type", "ebook")
    .order("featured", { ascending: false }).order("sort_order", { ascending: true }).order("created_at", { ascending: false });
  if (error) console.error("Ebook catalog load failed:", error);
  return <EbookDirectory products={(data || []).map((item) => withStoreDriveImage({ ...item, author: item.ebook_details?.author || "" }))}/>;
}

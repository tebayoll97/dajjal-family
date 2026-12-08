import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { withStoreDriveImage } from "@/lib/storeDriveMedia";
import EbookDirectory from "./EbookDirectory";
import { getStoreDemoTestimonials } from "@/lib/storeDemoTestimonials";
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
  const [catalogResult, categoryResult, testimonials] = await Promise.all([
    supabaseAdmin.from("df_store_products")
      .select("id,slug,title,tagline,description,content_summary,category_tags,product_type,price,compare_at_price,cover_image_url,cover_google_drive_file_id,featured,catalog_label,ebook_details:df_store_ebook_details(author)", { count: "exact" })
      .eq("status", "active").eq("product_type", "ebook")
      .order("featured", { ascending: false }).order("sort_order", { ascending: true }).order("created_at", { ascending: false }).order("id", { ascending: true })
      .range(0, 7),
    supabaseAdmin.from("df_store_products").select("category_tags")
      .eq("status", "active").eq("product_type", "ebook").limit(1000),
    getStoreDemoTestimonials(),
  ]);
  if (catalogResult.error) console.error("Ebook catalog load failed:", catalogResult.error);
  if (categoryResult.error) console.error("Ebook category counts load failed:", categoryResult.error);
  const counts = new Map();
  (categoryResult.data || []).forEach((product) => {
    const tags = Array.isArray(product.category_tags) ? new Set(product.category_tags) : new Set();
    tags.forEach((tag) => {
      const label = String(tag || "").trim();
      if (!label || /\bseries\b/i.test(label)) return;
      const key = label.toLocaleLowerCase("id-ID");
      const current = counts.get(key) || { label, count: 0 };
      current.count += 1;
      counts.set(key, current);
    });
  });
  const categoryCounts = [...counts.entries()]
    .filter(([, item]) => item.count >= 3)
    .map(([key, item]) => ({ key, label: item.label, count: item.count }))
    .sort((a, b) => a.label.localeCompare(b.label, "id"));
  return <EbookDirectory
    products={(catalogResult.data || []).map((item) => withStoreDriveImage({ ...item, author: item.ebook_details?.author || "" }))}
    totalCount={Number(catalogResult.count || 0)}
    categoryCounts={categoryCounts}
    testimonials={testimonials}
  />;
}

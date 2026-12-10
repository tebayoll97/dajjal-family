import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { withStoreDriveImage } from "@/lib/storeDriveMedia";
import BundleLanding from "./BundleLanding";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const PRODUCT_FIELDS = "id,slug,title,tagline,description,content_summary,product_type,price,compare_at_price,cover_image_url,cover_google_drive_file_id,featured,catalog_label,ebook_details:df_store_ebook_details(author),delivery_files:df_store_product_files(title,sort_order,is_active)";

export async function generateMetadata() {
  return {
    title: "Osho Ebook Bundles | DV FAMILY STORE",
    description: "Temukan paket ebook pilihan Osho dalam satu pembelian di DV FAMILY STORE.",
    alternates: { canonical: "https://store.dajjalfamily.com/bundle" },
    openGraph: {
      title: "Osho Ebook Bundles | DV FAMILY STORE",
      description: "Paket ebook pilihan Osho. Satu pembelian, akses digital.",
      url: "https://store.dajjalfamily.com/bundle",
      siteName: "DV FAMILY STORE",
      type: "website",
      images: [{ url: "/store/logo-dv-store.png", alt: "DV FAMILY STORE" }],
    },
  };
}

function normalizeProduct(item) {
  const driveImage = withStoreDriveImage(item)?.cover_image_url;
  return {
    ...item,
    cover_image_url: driveImage || item.cover_image_url || null,
    author: item.ebook_details?.author || "",
    delivery_files: [...new Map((item.delivery_files || [])
      .filter((file) => file.is_active !== false && String(file.title || "").trim())
      .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0))
      .map((file) => {
        const title = String(file.title).trim();
        return [title.toLocaleLowerCase("id-ID"), { title }];
      })).values()],
  };
}

export default async function BundlePage() {
  const [bundleResult, featuredResult] = await Promise.all([
    supabaseAdmin.from("df_store_products")
      .select(PRODUCT_FIELDS)
      .eq("status", "active")
      .eq("product_type", "ebook")
      .eq("catalog_label", "bundle")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false })
      .order("id", { ascending: true }),
    supabaseAdmin.from("df_store_products")
      .select(PRODUCT_FIELDS)
      .eq("status", "active")
      .eq("product_type", "ebook")
      .eq("catalog_label", "featured")
      .eq("featured", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false })
      .order("id", { ascending: true }),
  ]);

  if (bundleResult.error) console.error("Bundle landing catalog load failed:", bundleResult.error);
  if (featuredResult.error) console.error("Bundle landing featured load failed:", featuredResult.error);

  const bundles = (bundleResult.data || [])
    .map(normalizeProduct)
    .filter((product) => product.author.trim().toLocaleLowerCase("id-ID") === "osho");
  const featured = (featuredResult.data || []).map(normalizeProduct);

  return <BundleLanding bundles={bundles} featured={featured} />;
}

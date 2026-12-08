import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function getStoreDemoTestimonials() {
  // Demo testimonials are intentionally public for storefront preview.
  // They remain explicitly labeled as demo content in the UI.
  const { data, error } = await supabaseAdmin
    .from("df_store_testimonials")
    .select("id,name,content,category,rating")
    .eq("is_demo", true)
    .eq("is_published", true)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    console.error("Store demo testimonials load failed:", error);
    return [];
  }

  const items = [...(data || [])];
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [items[index], items[swapIndex]] = [items[swapIndex], items[index]];
  }
  return items;
}

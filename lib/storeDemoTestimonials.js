import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function getStoreDemoTestimonials() {
  // Synthetic reviews are strictly preview-only and never appear on production storefronts.
  if (process.env.VERCEL_ENV === "production") return [];

  const { data, error } = await supabaseAdmin
    .from("df_store_testimonials")
    .select("id,name,content,category,rating")
    .eq("is_demo", true)
    .eq("is_published", true);

  if (error) {
    console.error("Store demo testimonials load failed:", error);
    return [];
  }

  const items = [...(data || [])];
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [items[index], items[swapIndex]] = [items[swapIndex], items[index]];
  }
  return items.slice(0, 10);
}

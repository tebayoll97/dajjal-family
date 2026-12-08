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

  // Defensively remove duplicate rows before selecting the public sample.
  const seenIds = new Set();
  const seenReviews = new Set();
  const items = (data || []).filter((item) => {
    const reviewKey = `${String(item.name || "").trim().toLocaleLowerCase("id-ID")}|${String(item.content || "").trim().replace(/\\s+/g, " ").toLocaleLowerCase("id-ID")}`;
    if (seenIds.has(item.id) || seenReviews.has(reviewKey)) return false;
    seenIds.add(item.id);
    seenReviews.add(reviewKey);
    return true;
  });

  // Shuffle on every request, then expose only 10 unique demo testimonials.
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [items[index], items[swapIndex]] = [items[swapIndex], items[index]];
  }

  return items.slice(0, 10);
}

// ============================================================================
// Vercel Serverless Function: /api/site-data
// GET — Returns complete landing page payload (Supabase + static sections)
// ============================================================================
import { normalizeDealRow, normalizeDestinationRow } from "./_lib/logic.js";
import { SEED_TESTIMONIALS, SITE_METADATA } from "./_lib/seed-data.js";
import {
  getPreviewStore,
  getSupabaseAdmin,
  isSupabaseConfigured,
  sendJson,
} from "./_lib/supabase.js";

export default async function handler(req, res) {
  try {
    const supabaseEnabled = isSupabaseConfigured();

    let destinations = [];
    let deals = [];
    let testimonials = SEED_TESTIMONIALS;

    if (supabaseEnabled) {
      const supabase = getSupabaseAdmin();
      const [destRes, dealsRes, testiRes] = await Promise.all([
        supabase.from("destinations").select("*").eq("is_active", true).order("id", { ascending: true }),
        supabase.from("travel_deals").select("*").eq("is_active", true).order("id", { ascending: true }),
        supabase.from("testimonials").select("*").order("id", { ascending: true }),
      ]);

      destinations = (destRes.data || []).map(normalizeDestinationRow);
      deals = (dealsRes.data || []).map(normalizeDealRow);

      if (Array.isArray(testiRes.data) && testiRes.data.length > 0) {
        const featured = testiRes.data.find((t) => t.is_featured);
        const reviews = testiRes.data.filter((t) => !t.is_featured);
        testimonials = {
          badgeText: "Testimonials",
          title: "What our customer says",
          subtitle: "Trusted by travelers worldwide, here are their stories.",
          featuredVideo: featured
            ? {
                image: featured.avatar_url,
                quote: featured.comment,
                name: featured.author_name,
                role: featured.author_role,
              }
            : SEED_TESTIMONIALS.featuredVideo,
          reviews:
            reviews.length > 0
              ? reviews.map((r) => ({
                  id: r.id,
                  heading: r.heading,
                  comment: r.comment,
                  author: {
                    name: r.author_name,
                    role: r.author_role,
                    avatar: r.avatar_url,
                  },
                }))
              : SEED_TESTIMONIALS.reviews,
        };
      }
    } else {
      const store = getPreviewStore();
      destinations = store.destinations.map(normalizeDestinationRow);
      deals = store.deals.map(normalizeDealRow);
      testimonials = store.testimonials;
    }

    return sendJson(res, 200, {
      ...SITE_METADATA,
      deals,
      destinations,
      testimonials,
      backendMode: supabaseEnabled ? "supabase" : "preview",
    });
  } catch (err) {
    console.error("[/api/site-data] error:", err);
    return sendJson(res, 500, { error: "Failed to load site data." });
  }
}

// ============================================================================
// Vercel Serverless Function: /api/wishlists
// GET    — Authenticated user's saved destination IDs
// POST   — Add destination to user's wishlist
// DELETE — Remove destination from user's wishlist
// ============================================================================
import {
  getAuthenticatedUser,
  getPreviewStore,
  getQueryParams,
  getSupabaseAdmin,
  isSupabaseConfigured,
  parseRequestBody,
  sendJson,
} from "./_lib/supabase.js";

export default async function handler(req, res) {
  try {
    const method = (req.method || "GET").toUpperCase();
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return sendJson(res, 401, { error: "Please sign in to sync your wishlist." });
    }

    if (method === "GET") {
      if (isSupabaseConfigured()) {
        const supabase = getSupabaseAdmin();
        const { data, error } = await supabase
          .from("wishlists")
          .select("destination_id")
          .eq("user_id", user.id);
        if (error) return sendJson(res, 500, { error: "Failed to load wishlist." });
        return sendJson(res, 200, {
          destinationIds: (data || []).map((r) => Number(r.destination_id)),
        });
      }

      const store = getPreviewStore();
      const set = store.wishlists.get(user.id) || new Set();
      return sendJson(res, 200, { destinationIds: Array.from(set) });
    }

    const query = getQueryParams(req);
    const body = await parseRequestBody(req);
    const destinationId = Number(body.destinationId ?? query.destinationId);
    if (!Number.isInteger(destinationId) || destinationId <= 0) {
      return sendJson(res, 400, { error: "Valid destinationId is required." });
    }

    if (method === "POST") {
      if (isSupabaseConfigured()) {
        const supabase = getSupabaseAdmin();
        const { error } = await supabase
          .from("wishlists")
          .upsert([{ user_id: user.id, destination_id: destinationId }], {
            onConflict: "user_id,destination_id",
          });
        if (error) return sendJson(res, 400, { error: error.message });
        return sendJson(res, 201, { saved: true, destinationId });
      }

      const store = getPreviewStore();
      if (!store.wishlists.has(user.id)) store.wishlists.set(user.id, new Set());
      store.wishlists.get(user.id).add(destinationId);
      return sendJson(res, 201, { saved: true, destinationId });
    }

    if (method === "DELETE") {
      if (isSupabaseConfigured()) {
        const supabase = getSupabaseAdmin();
        const { error } = await supabase
          .from("wishlists")
          .delete()
          .eq("user_id", user.id)
          .eq("destination_id", destinationId);
        if (error) return sendJson(res, 400, { error: error.message });
        return sendJson(res, 200, { saved: false, destinationId });
      }

      const store = getPreviewStore();
      store.wishlists.get(user.id)?.delete(destinationId);
      return sendJson(res, 200, { saved: false, destinationId });
    }

    return sendJson(res, 405, { error: "Method not allowed." });
  } catch (err) {
    console.error("[/api/wishlists] error:", err);
    return sendJson(res, 500, { error: "Internal server error." });
  }
}

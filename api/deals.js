// ============================================================================
// Vercel Serverless Function: /api/deals
// GET    — Public active travel deals
// POST   — Admin-only create deal
// PUT    — Admin-only update deal
// DELETE — Admin-only delete deal
// ============================================================================
import { normalizeDealRow } from "./_lib/logic.js";
import {
  getAuthenticatedUser,
  getPreviewStore,
  getQueryParams,
  getSupabaseAdmin,
  isSupabaseConfigured,
  parseRequestBody,
  sendJson,
} from "./_lib/supabase.js";

function sanitizeDealInput(body = {}) {
  const tagline = String(body.tagline || "").trim();
  const discountPercent = Math.min(
    90,
    Math.max(
      1,
      Math.round(
        Number(
          body.discountPercent ??
            body.discount_percent ??
            parseInt(body.discount, 10),
        ) || 15,
      ),
    ),
  );
  const discount = String(body.discount || `${discountPercent}%`).trim();
  const description = String(body.description || "").trim();
  const validity = String(body.validity || "Limited Time Offer").trim();
  const bgImage = String(
    body.bgImage ?? body.bg_image ?? "/images/deals-1.jpg",
  ).trim();
  const destinationId = body.destinationId ? Number(body.destinationId) : null;

  if (tagline.length < 3)
    return { error: "Deal tagline must be at least 3 characters." };
  if (description.length < 4) return { error: "Deal description is required." };

  return {
    record: {
      tagline,
      discount,
      discount_percent: discountPercent,
      description,
      validity,
      bg_image: bgImage,
      destination_id:
        Number.isInteger(destinationId) && destinationId > 0
          ? destinationId
          : null,
      is_active: body.isActive !== false,
    },
  };
}

export default async function handler(req, res) {
  try {
    const method = (req.method || "GET").toUpperCase();
    const query = getQueryParams(req);

    if (method === "GET") {
      if (isSupabaseConfigured()) {
        const supabase = getSupabaseAdmin();
        const { data, error } = await supabase
          .from("travel_deals")
          .select("*")
          .eq("is_active", true)
          .order("id", { ascending: true });
        if (error)
          return sendJson(res, 500, { error: "Failed to load deals." });
        return sendJson(res, 200, {
          deals: (data || []).map(normalizeDealRow),
        });
      }
      return sendJson(res, 200, {
        deals: getPreviewStore().deals.map(normalizeDealRow),
      });
    }

    const user = await getAuthenticatedUser(req);
    if (!user || !user.isAdmin) {
      return sendJson(res, 403, { error: "Admin privileges are required." });
    }

    if (method === "POST") {
      const body = await parseRequestBody(req);
      const { record, error } = sanitizeDealInput(body);
      if (error) return sendJson(res, 400, { error });

      if (isSupabaseConfigured()) {
        const supabase = getSupabaseAdmin();
        const { data, error: dbErr } = await supabase
          .from("travel_deals")
          .insert([record])
          .select("*")
          .single();
        if (dbErr) return sendJson(res, 400, { error: dbErr.message });
        return sendJson(res, 201, { deal: normalizeDealRow(data) });
      }

      const store = getPreviewStore();
      const nextId =
        store.deals.reduce((m, d) => Math.max(m, Number(d.id)), 0) + 1;
      const created = normalizeDealRow({ id: nextId, ...record });
      store.deals.push(created);
      return sendJson(res, 201, { deal: created });
    }

    if (method === "PUT") {
      const body = await parseRequestBody(req);
      const id = Number(query.id || body.id);
      if (!Number.isInteger(id) || id <= 0) {
        return sendJson(res, 400, { error: "Valid deal id is required." });
      }
      const { record, error } = sanitizeDealInput(body);
      if (error) return sendJson(res, 400, { error });

      if (isSupabaseConfigured()) {
        const supabase = getSupabaseAdmin();
        const { data, error: dbErr } = await supabase
          .from("travel_deals")
          .update(record)
          .eq("id", id)
          .select("*")
          .single();
        if (dbErr) return sendJson(res, 400, { error: dbErr.message });
        return sendJson(res, 200, { deal: normalizeDealRow(data) });
      }

      const store = getPreviewStore();
      const idx = store.deals.findIndex((d) => Number(d.id) === id);
      if (idx === -1) return sendJson(res, 404, { error: "Deal not found." });
      const updated = normalizeDealRow({ id, ...record });
      store.deals[idx] = updated;
      return sendJson(res, 200, { deal: updated });
    }

    if (method === "DELETE") {
      const body = await parseRequestBody(req);
      const id = Number(query.id || body.id);
      if (!Number.isInteger(id) || id <= 0) {
        return sendJson(res, 400, { error: "Valid deal id is required." });
      }

      if (isSupabaseConfigured()) {
        const supabase = getSupabaseAdmin();
        const { error: dbErr } = await supabase
          .from("travel_deals")
          .delete()
          .eq("id", id);
        if (dbErr) return sendJson(res, 400, { error: dbErr.message });
        return sendJson(res, 200, { deleted: true, id });
      }

      const store = getPreviewStore();
      store.deals = store.deals.filter((d) => Number(d.id) !== id);
      return sendJson(res, 200, { deleted: true, id });
    }

    return sendJson(res, 405, { error: "Method not allowed." });
  } catch (err) {
    console.error("[/api/deals] error:", err);
    return sendJson(res, 500, { error: "Internal server error." });
  }
}

// ============================================================================
// Vercel Serverless Function: /api/destinations
// GET    — Public live search & multi-criteria filtering (Supabase / fallback)
// POST   — Admin-only create destination
// PUT    — Admin-only update destination
// DELETE — Admin-only delete destination
// ============================================================================
import {
  filterAndSortDestinations,
  formatINR,
  normalizeDestinationRow,
  parseDurationDays,
} from "./_lib/logic.js";
import {
  getAuthenticatedUser,
  getPreviewStore,
  getQueryParams,
  getSupabaseAdmin,
  isSupabaseConfigured,
  parseRequestBody,
  sendJson,
} from "./_lib/supabase.js";

function sanitizeDestinationInput(body = {}) {
  const title = String(body.title || "").trim();
  const location = String(body.location || "").trim();
  const category = String(body.category || "mountains")
    .trim()
    .toLowerCase();
  const priceValue = Math.max(
    0,
    Math.round(Number(body.priceValue ?? body.price_value ?? 0)),
  );
  const durationDays = parseDurationDays(body.durationDays ?? body.duration, 5);
  const duration =
    String(body.duration || "").trim() ||
    `${durationDays} Days / ${Math.max(1, durationDays - 1)} Nights`;
  const ratingValue = Math.min(
    5,
    Math.max(1, Number(body.ratingValue ?? body.rating ?? 4.8) || 4.8),
  );
  const dateRange = String(
    body.dateRange ?? body.date_range ?? "Flexible Dates",
  ).trim();
  const note = String(body.note || "*including breakfast & local guide").trim();
  const description = String(body.description || "").trim();

  const toStringList = (val, fallback = []) => {
    if (Array.isArray(val))
      return val.map((v) => String(v).trim()).filter(Boolean);
    if (typeof val === "string") {
      return val
        .split(/\r?\n|,/)
        .map((v) => v.trim())
        .filter(Boolean);
    }
    return fallback;
  };

  const images = toStringList(body.images, ["/images/kashmir-1.jpg"]);
  const highlights = toStringList(body.highlights, []);
  const inclusions = toStringList(body.inclusions, []);
  const exclusions = toStringList(body.exclusions, []);
  const itinerary = Array.isArray(body.itinerary)
    ? body.itinerary.map((v) => String(v).trim()).filter(Boolean)
    : typeof body.itinerary === "string"
      ? body.itinerary
          .split(/\r?\n/)
          .map((v) => v.trim())
          .filter(Boolean)
      : [];

  if (title.length < 3)
    return { error: "Title must be at least 3 characters." };
  if (location.length < 2) return { error: "Location is required." };
  if (priceValue <= 0) return { error: "Price must be greater than 0." };

  const slug =
    String(body.slug || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-") ||
    `${location.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36)}`;

  return {
    record: {
      slug,
      category,
      title,
      location,
      date_range: dateRange,
      rating: ratingValue,
      rating_label: `${ratingValue.toFixed(1)} Rating`,
      price_display: formatINR(priceValue),
      price_value: priceValue,
      duration,
      duration_days: durationDays,
      note,
      description,
      images: images.length > 0 ? images : ["/images/kashmir-1.jpg"],
      highlights,
      inclusions,
      exclusions,
      itinerary,
      modes:
        Array.isArray(body.modes) && body.modes.length > 0
          ? body.modes
          : ["hotel", "flight", "train"],
      is_active: body.isActive !== false,
    },
  };
}

export default async function handler(req, res) {
  try {
    const method = (req.method || "GET").toUpperCase();
    const query = getQueryParams(req);

    if (method === "GET") {
      let rows = [];
      if (isSupabaseConfigured()) {
        const supabase = getSupabaseAdmin();
        const { data, error } = await supabase
          .from("destinations")
          .select("*")
          .eq("is_active", true)
          .order("id", { ascending: true });
        if (error) {
          return sendJson(res, 500, {
            error: "Failed to query destinations from Supabase.",
          });
        }
        rows = (data || []).map(normalizeDestinationRow);
      } else {
        rows = getPreviewStore().destinations.map(normalizeDestinationRow);
      }

      if (query.id) {
        const found = rows.find((d) => String(d.id) === String(query.id));
        if (!found)
          return sendJson(res, 404, { error: "Destination not found." });
        return sendJson(res, 200, { destination: found });
      }

      const filtered = filterAndSortDestinations(rows, query);
      return sendJson(res, 200, {
        destinations: filtered,
        total: filtered.length,
        source: isSupabaseConfigured() ? "supabase" : "preview",
      });
    }

    // Mutations require verified Admin authentication
    const user = await getAuthenticatedUser(req);
    if (!user || !user.isAdmin) {
      return sendJson(res, 403, { error: "Admin privileges are required." });
    }

    if (method === "POST") {
      const body = await parseRequestBody(req);
      const { record, error } = sanitizeDestinationInput(body);
      if (error) return sendJson(res, 400, { error });

      if (isSupabaseConfigured()) {
        const supabase = getSupabaseAdmin();
        const { data, error: dbErr } = await supabase
          .from("destinations")
          .insert([record])
          .select("*")
          .single();
        if (dbErr) return sendJson(res, 400, { error: dbErr.message });
        return sendJson(res, 201, {
          destination: normalizeDestinationRow(data),
        });
      }

      const store = getPreviewStore();
      const nextId =
        store.destinations.reduce(
          (max, item) => Math.max(max, Number(item.id)),
          0,
        ) + 1;
      const created = normalizeDestinationRow({ id: nextId, ...record });
      store.destinations.push(created);
      return sendJson(res, 201, { destination: created });
    }

    if (method === "PUT") {
      const body = await parseRequestBody(req);
      const id = Number(query.id || body.id);
      if (!Number.isInteger(id) || id <= 0) {
        return sendJson(res, 400, {
          error: "Valid destination id is required.",
        });
      }
      const { record, error } = sanitizeDestinationInput(body);
      if (error) return sendJson(res, 400, { error });

      if (isSupabaseConfigured()) {
        const supabase = getSupabaseAdmin();
        const { data, error: dbErr } = await supabase
          .from("destinations")
          .update(record)
          .eq("id", id)
          .select("*")
          .single();
        if (dbErr) return sendJson(res, 400, { error: dbErr.message });
        return sendJson(res, 200, {
          destination: normalizeDestinationRow(data),
        });
      }

      const store = getPreviewStore();
      const idx = store.destinations.findIndex((d) => Number(d.id) === id);
      if (idx === -1)
        return sendJson(res, 404, { error: "Destination not found." });
      const updated = normalizeDestinationRow({ id, ...record });
      store.destinations[idx] = updated;
      return sendJson(res, 200, { destination: updated });
    }

    if (method === "DELETE") {
      const body = await parseRequestBody(req);
      const id = Number(query.id || body.id);
      if (!Number.isInteger(id) || id <= 0) {
        return sendJson(res, 400, {
          error: "Valid destination id is required.",
        });
      }

      if (isSupabaseConfigured()) {
        const supabase = getSupabaseAdmin();
        const { error: dbErr } = await supabase
          .from("destinations")
          .delete()
          .eq("id", id);
        if (dbErr) return sendJson(res, 400, { error: dbErr.message });
        return sendJson(res, 200, { deleted: true, id });
      }

      const store = getPreviewStore();
      const before = store.destinations.length;
      store.destinations = store.destinations.filter(
        (d) => Number(d.id) !== id,
      );
      if (store.destinations.length === before) {
        return sendJson(res, 404, { error: "Destination not found." });
      }
      return sendJson(res, 200, { deleted: true, id });
    }

    return sendJson(res, 405, { error: "Method not allowed." });
  } catch (err) {
    console.error("[/api/destinations] error:", err);
    return sendJson(res, 500, { error: "Internal server error." });
  }
}

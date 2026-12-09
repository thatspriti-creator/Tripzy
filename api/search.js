// ============================================================================
// Vercel Serverless Function: GET /api/search
// Unified Multi-Mode Search API for Hotels/Packages, Flights, and Trains.
// Queries Supabase first; deterministically generates rich previews for any
// valid Indian airport/station pair not present in seed tables.
// ============================================================================
import { filterAndSortDestinations, normalizeDestinationRow } from "./_lib/logic.js";
import {
  INDIAN_AIRPORTS,
  INDIAN_STATIONS,
  SEED_FLIGHTS,
  SEED_TRAINS,
  normalizeFlightRow,
  normalizeTrainRow,
  searchFlightsList,
  searchTrainsList,
} from "./_lib/transport.js";
import {
  getPreviewStore,
  getQueryParams,
  getSupabaseAnon,
  isSupabaseConfigured,
  sendJson,
} from "./_lib/supabase.js";

export default async function handler(req, res) {
  try {
    const method = (req.method || "GET").toUpperCase();
    if (method !== "GET") {
      return sendJson(res, 405, { error: "Method not allowed." });
    }

    const query = getQueryParams(req);
    const type = String(query.type || "hotels").toLowerCase();

    // Directory helper for autocomplete hydration if requested
    if (type === "directory") {
      return sendJson(res, 200, {
        airports: INDIAN_AIRPORTS,
        stations: INDIAN_STATIONS,
      });
    }

    // ------------------------------------------------------------------------
    // 1. FLIGHTS SEARCH
    // ------------------------------------------------------------------------
    if (type === "flights" || type === "flight") {
      let sourceFlights = SEED_FLIGHTS;

      if (isSupabaseConfigured()) {
        try {
          const supabase = getSupabaseAnon();
          const { data, error } = await supabase
            .from("flights")
            .select("*")
            .eq("is_active", true);
          if (!error && Array.isArray(data) && data.length > 0) {
            sourceFlights = data.map(normalizeFlightRow);
          }
        } catch (dbErr) {
          console.warn("[/api/search] flights fallback:", dbErr?.message);
        }
      }

      const result = searchFlightsList(sourceFlights, {
        from: query.from,
        to: query.to,
        class: query.class || query.cabinClass || "Economy",
      });

      return sendJson(res, 200, {
        type: "flights",
        origin: result.origin,
        destination: result.destination,
        date: query.date || "",
        returnDate: query.returnDate || "",
        tripType: query.tripType || "oneway",
        cabinClass: query.class || "Economy",
        adults: Math.max(1, Number(query.adults) || 1),
        children: Math.max(0, Number(query.children) || 0),
        infants: Math.max(0, Number(query.infants) || 0),
        isGenerated: result.isGenerated,
        count: result.flights.length,
        results: result.flights,
      });
    }

    // ------------------------------------------------------------------------
    // 2. TRAINS SEARCH (Includes Full Station-by-Station Route Stops)
    // ------------------------------------------------------------------------
    if (type === "trains" || type === "train") {
      let sourceTrains = SEED_TRAINS;

      if (isSupabaseConfigured()) {
        try {
          const supabase = getSupabaseAnon();
          const { data, error } = await supabase
            .from("trains")
            .select("*, train_stops(*)")
            .eq("is_active", true);
          if (!error && Array.isArray(data) && data.length > 0) {
            sourceTrains = data.map((row) => normalizeTrainRow(row, row.train_stops));
          }
        } catch (dbErr) {
          console.warn("[/api/search] trains fallback:", dbErr?.message);
        }
      }

      const result = searchTrainsList(sourceTrains, {
        from: query.from,
        to: query.to,
        class: query.class || "ALL",
        quota: query.quota || "General",
      });

      return sendJson(res, 200, {
        type: "trains",
        origin: result.origin,
        destination: result.destination,
        date: query.date || "",
        coachClass: query.class || "ALL",
        quota: query.quota || "General",
        isGenerated: result.isGenerated,
        count: result.trains.length,
        results: result.trains,
      });
    }

    // ------------------------------------------------------------------------
    // 3. HOTELS / HOLIDAY PACKAGES SEARCH
    // ------------------------------------------------------------------------
    let rawDestinations = getPreviewStore().destinations;
    if (isSupabaseConfigured()) {
      try {
        const supabase = getSupabaseAnon();
        const { data, error } = await supabase
          .from("destinations")
          .select("*")
          .eq("is_active", true)
          .order("id", { ascending: true });
        if (!error && Array.isArray(data)) {
          rawDestinations = data;
        }
      } catch (dbErr) {
        console.warn("[/api/search] destinations fallback:", dbErr?.message);
      }
    }

    const normalized = rawDestinations.map(normalizeDestinationRow);
    const filtered = filterAndSortDestinations(normalized, {
      q: query.q || query.to || "",
      category: query.category || "all",
      sort: query.sort || "featured",
      mode: "hotel",
    });

    return sendJson(res, 200, {
      type: "hotels",
      query: query.q || query.to || "",
      checkin: query.checkin || query.date || "",
      checkout: query.checkout || query.returnDate || "",
      guests: Math.max(1, Number(query.guests) || 2),
      count: filtered.length,
      results: filtered,
    });
  } catch (err) {
    console.error("[/api/search] error:", err);
    return sendJson(res, 500, { error: "Search service temporarily unavailable." });
  }
}

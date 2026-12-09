// ============================================================================
// Vercel Serverless Function: /api/ai-planner
// POST — Secure server-side Gemini endpoint using GEMINI_API_KEY
// Generates a structured day-by-day itinerary matched to Tripzy's packages.
// ============================================================================
import { GoogleGenAI, Type } from "@google/genai";
import { normalizeDestinationRow } from "./_lib/logic.js";
import {
  getPreviewStore,
  getSupabaseAdmin,
  isSupabaseConfigured,
  parseRequestBody,
  sendJson,
} from "./_lib/supabase.js";

async function loadAvailablePackages() {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("destinations")
      .select("*")
      .eq("is_active", true)
      .order("id", { ascending: true });
    if (!error && Array.isArray(data) && data.length > 0) {
      return data.map(normalizeDestinationRow);
    }
  }
  return getPreviewStore().destinations.map(normalizeDestinationRow);
}

export default async function handler(req, res) {
  try {
    const method = (req.method || "POST").toUpperCase();
    if (method !== "POST") {
      return sendJson(res, 405, { error: "Method not allowed." });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey === "YOUR_GEMINI_API_KEY") {
      return sendJson(res, 503, {
        error:
          "AI Trip Planner is not configured yet. Please configure GEMINI_API_KEY in your server environment.",
      });
    }

    const body = await parseRequestBody(req);
    const travelType = String(body.travelType || "any").trim().slice(0, 60);
    const budget = String(body.budget || "mid").trim().slice(0, 60);
    const days = Math.max(2, Math.min(10, Math.round(Number(body.days) || 5)));
    const travelers = Math.max(1, Math.min(16, Math.round(Number(body.travelers) || 2)));
    const preferences = String(body.preferences || "").trim().slice(0, 500);

    const packages = await loadAvailablePackages();
    const catalogSummary = packages.map((p) => ({
      id: p.id,
      title: p.title,
      location: p.location,
      category: p.category,
      price: p.price,
      priceValue: p.priceValue,
      duration: p.duration,
      rating: p.rating,
      highlights: p.highlights,
    }));

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    const prompt = `Create a personalized ${days}-day Indian travel itinerary for ${travelers} traveler(s).
Travel style: ${travelType}.
Budget tier: ${budget} (low = under ₹5,000/person, mid = ₹5,000–₹15,000/person, high = ₹15,000–₹30,000/person, premium = ₹30,000+/person).
Extra notes: ${preferences || "Balanced sightseeing, local cuisine, and comfortable pacing."}

Match the itinerary to the best-fitting Tripzy catalog package(s) below and reference their exact integer IDs:
${JSON.stringify(catalogSummary)}`;

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        systemInstruction:
          "You are Tripzy's senior travel concierge. Output concise, realistic, culturally authentic day-by-day Indian travel itineraries matched to Tripzy's available packages. Return valid JSON matching the schema only.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            tripTitle: { type: Type.STRING },
            summary: { type: Type.STRING },
            recommendedDestinationId: { type: Type.INTEGER },
            estimatedBudgetPerPersonINR: { type: Type.INTEGER },
            bestTimeToVisit: { type: Type.STRING },
            packingTip: { type: Type.STRING },
            days: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  day: { type: Type.INTEGER },
                  title: { type: Type.STRING },
                  morning: { type: Type.STRING },
                  afternoon: { type: Type.STRING },
                  evening: { type: Type.STRING },
                  localDish: { type: Type.STRING },
                },
                required: ["day", "title", "morning", "afternoon", "evening"],
              },
            },
            matchingPackageIds: {
              type: Type.ARRAY,
              items: { type: Type.INTEGER },
            },
          },
          required: [
            "tripTitle",
            "summary",
            "recommendedDestinationId",
            "estimatedBudgetPerPersonINR",
            "days",
            "matchingPackageIds",
          ],
        },
      },
    });

    const rawText = (response.text || "").trim();
    if (!rawText) {
      return sendJson(res, 502, {
        error: "Unable to generate itinerary right now. Please try again.",
      });
    }

    const plan = JSON.parse(rawText);
    const matchedIds = new Set(
      [
        plan.recommendedDestinationId,
        ...(Array.isArray(plan.matchingPackageIds) ? plan.matchingPackageIds : []),
      ]
        .map((n) => Number(n))
        .filter((n) => Number.isInteger(n)),
    );

    const matchedPackages = packages.filter((p) => matchedIds.has(p.id));
    if (matchedPackages.length === 0 && packages.length > 0) {
      matchedPackages.push(packages[0]);
    }

    return sendJson(res, 200, {
      plan,
      matchedPackages,
    });
  } catch (err) {
    console.error("[/api/ai-planner] error:", err);
    const status = Number(err?.status) || 500;
    const message =
      status === 429
        ? "AI Planner rate limit reached. Please wait a moment and try again."
        : status === 403 || status === 400
          ? "AI Planner could not authenticate with Gemini. Check your GEMINI_API_KEY configuration."
          : "Failed to generate itinerary. Please try again.";
    return sendJson(res, status >= 400 && status < 600 ? status : 500, { error: message });
  }
}

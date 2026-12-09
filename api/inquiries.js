// ============================================================================
// Vercel Serverless Function: /api/inquiries
// POST  — Public contact, package inquiry, and support ticket submission
// GET   — Admin-only inquiries list
// PATCH — Admin-only inquiry status update
// ============================================================================
import { generateInquiryRef, validateInquiryPayload } from "./_lib/logic.js";
import {
  getAuthenticatedUser,
  getPreviewStore,
  getSupabaseAdmin,
  isSupabaseConfigured,
  parseRequestBody,
  sendJson,
} from "./_lib/supabase.js";

export default async function handler(req, res) {
  try {
    const method = (req.method || "GET").toUpperCase();

    if (method === "POST") {
      const body = await parseRequestBody(req);
      const { valid, errors, sanitized } = validateInquiryPayload(body);
      if (!valid) {
        return sendJson(res, 400, { error: errors[0], errors });
      }

      const user = await getAuthenticatedUser(req);
      const referenceId = generateInquiryRef(sanitized.inquiryType);
      const record = {
        reference_id: referenceId,
        inquiry_type: sanitized.inquiryType,
        user_id: user?.id || null,
        full_name: sanitized.fullName,
        email: sanitized.email,
        phone: sanitized.phone,
        destination: sanitized.destination,
        category: sanitized.category,
        booking_ref: sanitized.bookingRef,
        travel_date: sanitized.travelDate || null,
        travelers: sanitized.travelers,
        subject: sanitized.subject,
        message: sanitized.message,
        status: "Open",
      };

      if (isSupabaseConfigured()) {
        const supabase = getSupabaseAdmin();
        const { data, error } = await supabase
          .from("inquiries")
          .insert([record])
          .select("*")
          .single();
        if (error) {
          return sendJson(res, 500, { error: "Failed to save inquiry." });
        }
        return sendJson(res, 201, { inquiry: data, referenceId });
      }

      const store = getPreviewStore();
      const created = {
        id: `inq-${Date.now().toString(36)}`,
        ...record,
        created_at: new Date().toISOString(),
      };
      store.inquiries.unshift(created);
      return sendJson(res, 201, { inquiry: created, referenceId });
    }

    const user = await getAuthenticatedUser(req);
    if (!user || !user.isAdmin) {
      return sendJson(res, 403, { error: "Admin privileges are required." });
    }

    if (method === "GET") {
      if (isSupabaseConfigured()) {
        const supabase = getSupabaseAdmin();
        const { data, error } = await supabase
          .from("inquiries")
          .select("*")
          .order("created_at", { ascending: false });
        if (error) return sendJson(res, 500, { error: "Failed to load inquiries." });
        return sendJson(res, 200, { inquiries: data || [] });
      }
      return sendJson(res, 200, { inquiries: getPreviewStore().inquiries });
    }

    if (method === "PATCH") {
      const body = await parseRequestBody(req);
      const id = body.id;
      const status = String(body.status || "").trim();
      if (!id || !["Open", "In Progress", "Resolved"].includes(status)) {
        return sendJson(res, 400, { error: "Valid inquiry id and status are required." });
      }
      if (isSupabaseConfigured()) {
        const supabase = getSupabaseAdmin();
        const { data, error } = await supabase
          .from("inquiries")
          .update({ status })
          .eq("id", id)
          .select("*")
          .single();
        if (error) return sendJson(res, 400, { error: error.message });
        return sendJson(res, 200, { inquiry: data });
      }
      const store = getPreviewStore();
      const target = store.inquiries.find((i) => String(i.id) === String(id));
      if (!target) return sendJson(res, 404, { error: "Inquiry not found." });
      target.status = status;
      return sendJson(res, 200, { inquiry: target });
    }

    return sendJson(res, 405, { error: "Method not allowed." });
  } catch (err) {
    console.error("[/api/inquiries] error:", err);
    return sendJson(res, 500, { error: "Internal server error." });
  }
}

// ============================================================================
// Tripzy — Shared Supabase Server Helper & Preview Fallback Store
// Works identically on Vercel Serverless Functions AND local Express dev server.
// ============================================================================
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { SEED_DEALS, SEED_DESTINATIONS, SEED_TESTIMONIALS } from "./seed-data.js";

const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");

export function isSupabaseConfigured() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
  const anon = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "";
  return Boolean(
    url &&
      anon &&
      !url.includes("YOUR_PROJECT_REF") &&
      !anon.includes("YOUR_SUPABASE_ANON_KEY"),
  );
}

export function getSupabaseAnon() {
  if (!isSupabaseConfigured()) return null;
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  return createClient(url, key, { auth: { persistSession: false } });
}

export function getSupabaseAdmin() {
  if (!isSupabaseConfigured()) return null;
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY;
  return createClient(url, key, { auth: { persistSession: false } });
}

// ============================================================================
// Preview-mode in-memory store (used ONLY when Supabase env vars are not set)
// ============================================================================
const globalKey = "__TRIPZY_PREVIEW_STORE__";
if (!globalThis[globalKey]) {
  globalThis[globalKey] = {
    destinations: structuredClone(SEED_DESTINATIONS),
    deals: structuredClone(SEED_DEALS),
    testimonials: structuredClone(SEED_TESTIMONIALS),
    bookings: [],
    wishlists: new Map(), // userId -> Set<destinationId>
    inquiries: [],
    users: new Map(), // email -> { id, fullName, email, phone, passwordHash, salt, isAdmin }
    adminClaimed: false,
    adminHash: null,
    adminSalt: null,
    adminEmail: "admin@tripzy.travel",
  };
}

export function getPreviewStore() {
  return globalThis[globalKey];
}

// Password hashing & signed bearer tokens for preview-mode auth
export function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return { hash, salt };
}

export function verifyPassword(password, salt, expectedHash) {
  if (!salt || !expectedHash) return false;
  const computed = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(expectedHash, "hex");
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

export function signPreviewToken(payload) {
  const data = Buffer.from(
    JSON.stringify({ ...payload, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 }),
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function verifyPreviewToken(token) {
  if (!token || !token.includes(".")) return null;
  const [data, sig] = token.split(".");
  const expectedSig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(data)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function extractBearerToken(req) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization || "";
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  return null;
}

/**
 * Verifies caller identity via Supabase JWT (production) or signed preview token.
 * Always checks profiles.is_admin from Supabase when configured.
 */
export async function getAuthenticatedUser(req) {
  const token = extractBearerToken(req);
  if (!token) return null;

  if (isSupabaseConfigured()) {
    try {
      const supabaseAdmin = getSupabaseAdmin();
      const { data, error } = await supabaseAdmin.auth.getUser(token);
      if (error || !data?.user) return null;

      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("full_name, phone, is_admin")
        .eq("id", data.user.id)
        .maybeSingle();

      return {
        id: data.user.id,
        email: data.user.email,
        fullName:
          profile?.full_name ||
          data.user.user_metadata?.full_name ||
          data.user.email?.split("@")[0] ||
          "Traveler",
        phone: profile?.phone || data.user.user_metadata?.phone || "",
        isAdmin: Boolean(profile?.is_admin),
      };
    } catch {
      return null;
    }
  }

  const parsed = verifyPreviewToken(token);
  if (!parsed) return null;
  return {
    id: parsed.id,
    email: parsed.email,
    fullName: parsed.fullName,
    phone: parsed.phone || "",
    isAdmin: Boolean(parsed.isAdmin),
  };
}

export function sendJson(res, statusCode, body) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

export async function parseRequestBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) req.destroy();
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
    req.on("error", () => resolve({}));
  });
}

export function getQueryParams(req) {
  if (req.query && typeof req.query === "object") return req.query;
  try {
    const url = new URL(req.url || "/", "http://localhost");
    return Object.fromEntries(url.searchParams.entries());
  } catch {
    return {};
  }
}

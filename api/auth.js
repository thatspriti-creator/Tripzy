// ============================================================================
// Vercel Serverless Function: /api/auth
// GET  — Returns auth configuration mode (supabase vs preview) + current user
// POST — Preview-mode signup / login / first-run admin claim (when Supabase
//        env vars are not configured yet). Uses scrypt hashing + HMAC tokens.
// ============================================================================
import crypto from "node:crypto";
import { validateEmail } from "./_lib/logic.js";
import {
  getAuthenticatedUser,
  getPreviewStore,
  hashPassword,
  isSupabaseConfigured,
  parseRequestBody,
  sendJson,
  signPreviewToken,
  verifyPassword,
} from "./_lib/supabase.js";

export default async function handler(req, res) {
  try {
    const method = (req.method || "GET").toUpperCase();
    const supabaseEnabled = isSupabaseConfigured();

    if (method === "GET") {
      const user = await getAuthenticatedUser(req);
      const store = getPreviewStore();
      const hasEnvAdminPasscode = Boolean(
        process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0,
      );

      return sendJson(res, 200, {
        mode: supabaseEnabled ? "supabase" : "preview",
        supabaseConfig: supabaseEnabled
          ? {
              url: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
              anonKey: process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY,
            }
          : null,
        user,
        adminSetupRequired: !supabaseEnabled && !hasEnvAdminPasscode && !store.adminClaimed,
      });
    }

    if (method !== "POST") {
      return sendJson(res, 405, { error: "Method not allowed." });
    }

    if (supabaseEnabled) {
      return sendJson(res, 400, {
        error: "Use the Supabase Auth client when Supabase is configured.",
      });
    }

    const body = await parseRequestBody(req);
    const action = String(body.action || "").trim().toLowerCase();
    const store = getPreviewStore();

    if (action === "signup") {
      const fullName = String(body.fullName || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const phone = String(body.phone || "").trim().slice(0, 24);
      const password = String(body.password || "");

      if (fullName.length < 2) {
        return sendJson(res, 400, { error: "Full name must be at least 2 characters." });
      }
      if (!validateEmail(email)) {
        return sendJson(res, 400, { error: "Please enter a valid email address." });
      }
      if (password.length < 6) {
        return sendJson(res, 400, { error: "Password must be at least 6 characters." });
      }
      if (store.users.has(email)) {
        return sendJson(res, 409, { error: "An account with this email already exists." });
      }

      const { hash, salt } = hashPassword(password);
      const userObj = {
        id: `usr-${crypto.randomUUID()}`,
        fullName,
        email,
        phone,
        passwordHash: hash,
        salt,
        isAdmin: false,
      };
      store.users.set(email, userObj);

      const sessionUser = {
        id: userObj.id,
        fullName: userObj.fullName,
        email: userObj.email,
        phone: userObj.phone,
        isAdmin: false,
      };
      const token = signPreviewToken(sessionUser);
      return sendJson(res, 201, { user: sessionUser, accessToken: token });
    }

    if (action === "login") {
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const userObj = store.users.get(email);
      if (!userObj || !verifyPassword(password, userObj.salt, userObj.passwordHash)) {
        return sendJson(res, 401, { error: "Invalid email or password." });
      }

      const sessionUser = {
        id: userObj.id,
        fullName: userObj.fullName,
        email: userObj.email,
        phone: userObj.phone,
        isAdmin: Boolean(userObj.isAdmin),
      };
      const token = signPreviewToken(sessionUser);
      return sendJson(res, 200, { user: sessionUser, accessToken: token });
    }

    // First-run Admin Claim (preview mode only when ADMIN_PASSCODE env is unset)
    if (action === "admin-claim") {
      const envPasscode = (process.env.ADMIN_PASSCODE || "").trim();
      if (envPasscode) {
        return sendJson(res, 403, {
          error: "Admin passcode is configured via server environment. Use Admin Sign In.",
        });
      }
      if (store.adminClaimed) {
        return sendJson(res, 403, { error: "Admin account has already been claimed." });
      }
      const email = String(body.email || "admin@tripzy.travel").trim().toLowerCase();
      const password = String(body.password || "");
      if (!validateEmail(email)) {
        return sendJson(res, 400, { error: "Please enter a valid admin email." });
      }
      if (password.length < 8) {
        return sendJson(res, 400, { error: "Admin password must be at least 8 characters." });
      }
      const { hash, salt } = hashPassword(password);
      store.adminClaimed = true;
      store.adminEmail = email;
      store.adminHash = hash;
      store.adminSalt = salt;

      const sessionUser = {
        id: "admin-preview",
        fullName: "Tripzy Admin",
        email,
        phone: "",
        isAdmin: true,
      };
      const token = signPreviewToken(sessionUser);
      return sendJson(res, 201, { user: sessionUser, accessToken: token });
    }

    if (action === "admin-login") {
      const email = String(body.email || store.adminEmail || "admin@tripzy.travel")
        .trim()
        .toLowerCase();
      const password = String(body.password || "");
      const envPasscode = (process.env.ADMIN_PASSCODE || "").trim();

      let valid = false;
      if (envPasscode) {
        const a = Buffer.from(password);
        const b = Buffer.from(envPasscode);
        valid = a.length === b.length && crypto.timingSafeEqual(a, b);
      } else if (store.adminClaimed) {
        valid =
          email === store.adminEmail &&
          verifyPassword(password, store.adminSalt, store.adminHash);
      }

      if (!valid) {
        return sendJson(res, 401, { error: "Invalid admin credentials." });
      }

      const sessionUser = {
        id: "admin-preview",
        fullName: "Tripzy Admin",
        email,
        phone: "",
        isAdmin: true,
      };
      const token = signPreviewToken(sessionUser);
      return sendJson(res, 200, { user: sessionUser, accessToken: token });
    }

    return sendJson(res, 400, { error: "Unknown auth action." });
  } catch (err) {
    console.error("[/api/auth] error:", err);
    return sendJson(res, 500, { error: "Internal server error." });
  }
}

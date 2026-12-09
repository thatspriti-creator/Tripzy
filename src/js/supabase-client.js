// ============================================================================
// Tripzy — Modular Supabase Auth & API Client
// Uses real @supabase/supabase-js when configured; falls back cleanly to
// server-verified preview auth (Bearer token in JS memory) before setup.
// ============================================================================
import { createClient } from "@supabase/supabase-js";

let supabaseInstance = null;
let authMode = "preview"; // "supabase" | "preview"
let currentSession = {
  user: null,
  accessToken: null,
  adminSetupRequired: false,
};

const listeners = new Set();

function notifyAuthChange() {
  listeners.forEach((cb) => {
    try {
      cb({ ...currentSession, mode: authMode });
    } catch (err) {
      console.error("[TripzyAuth] listener error:", err);
    }
  });
}

export function onAuthChange(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function getAuthState() {
  return { ...currentSession, mode: authMode };
}

export function getSupabaseClient() {
  return supabaseInstance;
}

export async function initAuthClient() {
  const envUrl = import.meta.env?.VITE_SUPABASE_URL || "";
  const envAnon = import.meta.env?.VITE_SUPABASE_ANON_KEY || "";

  let configUrl = envUrl && !envUrl.includes("YOUR_PROJECT_REF") ? envUrl : "";
  let configAnon =
    envAnon && !envAnon.includes("YOUR_SUPABASE_ANON_KEY") ? envAnon : "";

  try {
    const res = await fetch("/api/auth");
    if (res.ok) {
      const info = await res.json();
      authMode = info.mode || "preview";
      currentSession.adminSetupRequired = Boolean(info.adminSetupRequired);
      if (
        info.mode === "supabase" &&
        info.supabaseConfig?.url &&
        info.supabaseConfig?.anonKey
      ) {
        configUrl = info.supabaseConfig.url;
        configAnon = info.supabaseConfig.anonKey;
      }
    }
  } catch (err) {
    console.warn(
      "[TripzyAuth] config check failed, defaulting to preview mode:",
      err,
    );
  }

  if (configUrl && configAnon) {
    authMode = "supabase";
    supabaseInstance = createClient(configUrl, configAnon, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });

    const { data } = await supabaseInstance.auth.getSession();
    if (data?.session) {
      await hydrateSupabaseSession(data.session);
    }

    supabaseInstance.auth.onAuthStateChange(async (_event, session) => {
      if (session) {
        await hydrateSupabaseSession(session);
      } else {
        currentSession.user = null;
        currentSession.accessToken = null;
        notifyAuthChange();
      }
    });
  }

  notifyAuthChange();
  return getAuthState();
}

async function hydrateSupabaseSession(session) {
  currentSession.accessToken = session.access_token;
  let isAdmin = false;
  let fullName =
    session.user.user_metadata?.full_name ||
    session.user.email?.split("@")[0] ||
    "Traveler";
  let phone = session.user.user_metadata?.phone || "";

  try {
    const { data: profile } = await supabaseInstance
      .from("profiles")
      .select("full_name, phone, is_admin")
      .eq("id", session.user.id)
      .maybeSingle();
    if (profile) {
      isAdmin = Boolean(profile.is_admin);
      if (profile.full_name) fullName = profile.full_name;
      if (profile.phone) phone = profile.phone;
    }
  } catch {
    // Fallback to user_metadata if profile table not seeded yet
  }

  currentSession.user = {
    id: session.user.id,
    email: session.user.email,
    fullName,
    phone,
    isAdmin,
  };
  notifyAuthChange();
}

export async function signUpWithEmail({ fullName, email, phone, password }) {
  if (authMode === "supabase" && supabaseInstance) {
    const { data, error } = await supabaseInstance.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName, phone: phone || "" },
      },
    });
    if (error) throw new Error(error.message);
    if (data.session) {
      await hydrateSupabaseSession(data.session);
    }
    return {
      user: currentSession.user,
      needsEmailConfirmation: !data.session,
    };
  }

  const res = await fetch("/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "signup",
      fullName,
      email,
      phone,
      password,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Sign up failed.");
  currentSession.user = data.user;
  currentSession.accessToken = data.accessToken;
  notifyAuthChange();
  return { user: data.user, needsEmailConfirmation: false };
}

export async function signInWithEmail({ email, password }) {
  if (authMode === "supabase" && supabaseInstance) {
    const { data, error } = await supabaseInstance.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw new Error(error.message);
    if (data.session) {
      await hydrateSupabaseSession(data.session);
    }
    return { user: currentSession.user };
  }

  const res = await fetch("/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "login", email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Invalid email or password.");
  currentSession.user = data.user;
  currentSession.accessToken = data.accessToken;
  notifyAuthChange();
  return { user: data.user };
}

export async function claimPreviewAdmin({ email, password }) {
  const res = await fetch("/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "admin-claim", email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Admin setup failed.");
  currentSession.user = data.user;
  currentSession.accessToken = data.accessToken;
  currentSession.adminSetupRequired = false;
  notifyAuthChange();
  return { user: data.user };
}

export async function signInPreviewAdmin({ email, password }) {
  const res = await fetch("/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "admin-login", email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Admin login failed.");
  currentSession.user = data.user;
  currentSession.accessToken = data.accessToken;
  notifyAuthChange();
  return { user: data.user };
}

export async function requestPasswordReset(email) {
  if (authMode === "supabase" && supabaseInstance) {
    const { error } = await supabaseInstance.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/`,
    });
    if (error) throw new Error(error.message);
    return { message: "Password reset email sent. Check your inbox." };
  }
  return {
    message:
      "Connect Supabase to enable automated password reset emails. In preview mode, create a new account or sign in.",
  };
}

export async function signOutUser() {
  if (authMode === "supabase" && supabaseInstance) {
    await supabaseInstance.auth.signOut();
  }
  currentSession.user = null;
  currentSession.accessToken = null;
  notifyAuthChange();
}

export async function apiFetch(url, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  if (currentSession.accessToken) {
    headers.Authorization = `Bearer ${currentSession.accessToken}`;
  }
  const response = await fetch(url, { ...options, headers });
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = {};
  }
  if (!response.ok) {
    const err = new Error(data?.error || `Request failed (${response.status})`);
    err.status = response.status;
    err.details = data?.errors;
    throw err;
  }
  return data;
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Resolves ./images/*.jpg to local /images/*.svg fallback when jpg isn't bundled.
 */
export function resolveMediaUrl(rawPath, fallback = "/images/kashmir-1.jpg") {
  const val = String(rawPath || "").trim();
  if (!val) return fallback;
  if (
    val.startsWith("https://") ||
    val.startsWith("http://") ||
    val.startsWith("/images/")
  ) {
    return val;
  }
  if (val.startsWith("./images/")) {
    return val
      .replace(/^\.\/images\//, "/images/")
      .replace(/\.(jpg|jpeg|png|webp)$/i, ".svg");
  }
  return fallback;
}

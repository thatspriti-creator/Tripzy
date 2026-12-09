// ============================================================================
// Tripzy — Pure Domain Logic (Validation, Server-side Pricing, Filtering)
// Decoupled from HTTP & DOM for deterministic node:test verification.
// ============================================================================
import crypto from "node:crypto";

const VALID_CATEGORIES = new Set([
  "all",
  "mountains",
  "beaches",
  "budget",
  "luxury",
  "wildlife",
  "heritage",
  "adventure",
  "backwaters",
  "spiritual",
]);

const VALID_MODES = new Set(["hotel", "flight", "train"]);

export function formatINR(amount) {
  const safe = Math.max(0, Math.round(Number(amount) || 0));
  return "₹" + safe.toLocaleString("en-IN");
}

export function parseDurationDays(durationStr, fallback = 5) {
  if (typeof durationStr === "number" && Number.isFinite(durationStr)) {
    return Math.max(1, Math.min(30, Math.round(durationStr)));
  }
  const match = String(durationStr || "").match(/(\d+)/);
  if (match) {
    const parsed = parseInt(match[1], 10);
    if (parsed >= 1 && parsed <= 30) return parsed;
  }
  return fallback;
}

export function computeDaysBetween(checkin, checkout, fallbackDays = 5) {
  if (!checkin || !checkout) return fallbackDays;
  const start = new Date(checkin);
  const end = new Date(checkout);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return fallbackDays;
  }
  const diffMs = end.getTime() - start.getTime();
  const days = Math.round(diffMs / (1000 * 60 * 60 * 24));
  if (days < 1) return fallbackDays;
  return Math.min(30, days);
}

/**
 * Authoritative server-side price calculation:
 * Computes guest equivalents (adults + 0.5 * children), scales proportionally
 * by requested duration vs package base duration, and applies optional extra room surcharge.
 */
export function calculateBookingPrice({
  basePricePerPerson,
  baseDurationDays = 5,
  durationDays,
  adults = 2,
  children = 0,
  rooms = 1,
}) {
  const unitPrice = Math.max(0, Math.round(Number(basePricePerPerson) || 0));
  const safeBaseDays = Math.max(
    1,
    Math.min(30, Math.round(Number(baseDurationDays) || 5)),
  );
  const safeDuration = Math.max(
    1,
    Math.min(30, Math.round(Number(durationDays) || safeBaseDays)),
  );
  const safeAdults = Math.max(1, Math.min(20, Math.round(Number(adults) || 1)));
  const safeChildren = Math.max(
    0,
    Math.min(20, Math.round(Number(children) || 0)),
  );
  const safeRooms = Math.max(1, Math.min(10, Math.round(Number(rooms) || 1)));

  const guestUnits = safeAdults + safeChildren * 0.5;
  const durationMultiplier = Number((safeDuration / safeBaseDays).toFixed(4));
  const perPersonAdjusted = Math.round(unitPrice * durationMultiplier);
  const baseSubtotal = Math.round(perPersonAdjusted * guestUnits);

  // Extra room charge only when traveler requests more rooms than standard 1 per 2 adults
  const includedRooms = Math.max(1, Math.ceil(safeAdults / 2));
  const extraRooms = Math.max(0, safeRooms - includedRooms);
  const roomSurcharge = Math.round(
    extraRooms * (unitPrice * 0.25) * durationMultiplier,
  );
  const totalAmount = baseSubtotal + roomSurcharge;

  return {
    unitPrice,
    perPersonAdjusted,
    durationDays: safeDuration,
    baseDurationDays: safeBaseDays,
    durationMultiplier,
    adults: safeAdults,
    children: safeChildren,
    rooms: safeRooms,
    guestUnits,
    baseSubtotal,
    roomSurcharge,
    totalAmount,
    formattedTotal: formatINR(totalAmount),
  };
}

export function generateBookingRef(year = new Date().getFullYear()) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(4);
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return `TRZ-${year}-${code}`;
}

export function generateInquiryRef(type = "contact") {
  const prefix =
    type === "support" ? "TRZ-SUP" : type === "package" ? "TRZ-INQ" : "TRZ-MSG";
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(5);
  let code = "";
  for (let i = 0; i < 5; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return `${prefix}-${code}`;
}

export function filterAndSortDestinations(destinations, params = {}) {
  const list = Array.isArray(destinations) ? [...destinations] : [];
  const q = String(params.q || params.search || "")
    .trim()
    .toLowerCase();
  const category = String(params.category || "all")
    .trim()
    .toLowerCase();
  const mode = String(params.mode || "")
    .trim()
    .toLowerCase();
  const sort = String(params.sort || "featured")
    .trim()
    .toLowerCase();
  const minPrice =
    params.minPrice !== undefined && params.minPrice !== ""
      ? Number(params.minPrice)
      : null;
  const maxPrice =
    params.maxPrice !== undefined && params.maxPrice !== ""
      ? Number(params.maxPrice)
      : null;

  let filtered = list.filter((d) => {
    if (d.is_active === false) return false;

    if (category && category !== "all" && VALID_CATEGORIES.has(category)) {
      if (String(d.category || "").toLowerCase() !== category) return false;
    }

    if (
      mode &&
      VALID_MODES.has(mode) &&
      Array.isArray(d.modes) &&
      d.modes.length > 0
    ) {
      if (!d.modes.includes(mode)) return false;
    }

    const priceVal = Number(d.priceValue ?? d.price_value ?? 0);
    if (minPrice !== null && Number.isFinite(minPrice) && priceVal < minPrice) {
      return false;
    }
    if (maxPrice !== null && Number.isFinite(maxPrice) && priceVal > maxPrice) {
      return false;
    }

    if (q) {
      const haystack = [
        d.title,
        d.location,
        d.category,
        d.description,
        ...(Array.isArray(d.highlights) ? d.highlights : []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });

  switch (sort) {
    case "price_asc":
      filtered.sort(
        (a, b) =>
          (a.priceValue ?? a.price_value ?? 0) -
          (b.priceValue ?? b.price_value ?? 0),
      );
      break;
    case "price_desc":
      filtered.sort(
        (a, b) =>
          (b.priceValue ?? b.price_value ?? 0) -
          (a.priceValue ?? a.price_value ?? 0),
      );
      break;
    case "rating_desc":
      filtered.sort(
        (a, b) =>
          (b.ratingValue ?? b.rating ?? 0) - (a.ratingValue ?? a.rating ?? 0),
      );
      break;
    case "duration_asc":
      filtered.sort(
        (a, b) =>
          parseDurationDays(a.durationDays ?? a.duration) -
          parseDurationDays(b.durationDays ?? b.duration),
      );
      break;
    default:
      filtered.sort((a, b) => Number(a.id) - Number(b.id));
  }

  return filtered;
}

export function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || "").trim());
}

export function validateBookingPayload(body = {}) {
  const errors = [];
  const destinationId = Number(body.destinationId ?? body.destination_id);
  const travelerName = String(body.travelerName ?? body.name ?? "").trim();
  const travelerEmail = String(body.travelerEmail ?? body.email ?? "").trim();
  const travelerPhone = String(body.travelerPhone ?? body.phone ?? "").trim();
  const travelDate = String(body.travelDate ?? body.date ?? "").trim();
  const returnDate = body.returnDate ? String(body.returnDate).trim() : null;
  const bookingMode = VALID_MODES.has(
    String(body.bookingMode || "hotel").toLowerCase(),
  )
    ? String(body.bookingMode || "hotel").toLowerCase()
    : "hotel";
  const adults = Number(body.adults ?? 2);
  const children = Number(body.children ?? 0);
  const rooms = Number(body.rooms ?? 1);
  const durationDays = body.durationDays ? Number(body.durationDays) : null;
  const specialNotes = String(body.specialNotes ?? body.notes ?? "")
    .trim()
    .slice(0, 600);

  if (!Number.isInteger(destinationId) || destinationId <= 0) {
    errors.push("Please select a valid travel package.");
  }
  if (travelerName.length < 2 || travelerName.length > 100) {
    errors.push("Full name must be between 2 and 100 characters.");
  }
  if (!validateEmail(travelerEmail)) {
    errors.push("Please enter a valid email address.");
  }
  if (
    travelerPhone.replace(/\D/g, "").length < 7 ||
    travelerPhone.length > 24
  ) {
    errors.push("Please enter a valid phone number.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(travelDate)) {
    errors.push("Please select a valid travel date (YYYY-MM-DD).");
  }
  if (!Number.isInteger(adults) || adults < 1 || adults > 20) {
    errors.push("Adults must be between 1 and 20.");
  }
  if (!Number.isInteger(children) || children < 0 || children > 20) {
    errors.push("Children must be between 0 and 20.");
  }
  if (!Number.isInteger(rooms) || rooms < 1 || rooms > 10) {
    errors.push("Rooms must be between 1 and 10.");
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      destinationId,
      travelerName,
      travelerEmail,
      travelerPhone,
      travelDate,
      returnDate,
      bookingMode,
      adults,
      children,
      rooms,
      durationDays,
      specialNotes,
    },
  };
}

export function validateInquiryPayload(body = {}) {
  const errors = [];
  const rawType = String(
    body.inquiryType ?? body.type ?? "contact",
  ).toLowerCase();
  const inquiryType = ["contact", "package", "support"].includes(rawType)
    ? rawType
    : "contact";
  const fullName = String(body.fullName ?? body.name ?? "").trim();
  const email = String(body.email ?? "").trim();
  const phone = String(body.phone ?? "")
    .trim()
    .slice(0, 30);
  const subject = String(body.subject ?? "")
    .trim()
    .slice(0, 160);
  const destination = String(body.destination ?? "")
    .trim()
    .slice(0, 120);
  const category = String(body.category ?? "")
    .trim()
    .slice(0, 80);
  const bookingRef = String(body.bookingRef ?? body.bookingId ?? "")
    .trim()
    .slice(0, 40);
  const travelDate = body.travelDate
    ? String(body.travelDate).trim().slice(0, 20)
    : null;
  const travelers = Math.max(
    1,
    Math.min(30, Math.round(Number(body.travelers) || 2)),
  );
  const message = String(body.message ?? "").trim();

  if (fullName.length < 2 || fullName.length > 100) {
    errors.push("Please enter your full name.");
  }
  if (!validateEmail(email)) {
    errors.push("Please enter a valid email address.");
  }
  if (message.length < 5 || message.length > 2000) {
    errors.push("Please provide a message (at least 5 characters).");
  }
  if (inquiryType === "support" && !category) {
    errors.push("Please select a support problem category.");
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      inquiryType,
      fullName,
      email,
      phone,
      subject,
      destination,
      category,
      bookingRef,
      travelDate,
      travelers,
      message,
    },
  };
}

/**
 * Maps Supabase snake_case destination row to frontend camelCase contract.
 */
export function normalizeDestinationRow(row) {
  if (!row) return null;
  const priceValue = Number(row.price_value ?? row.priceValue ?? 0);
  const ratingVal = Number(
    row.ratingValue ??
      (typeof row.rating === "number" ? row.rating : parseFloat(row.rating)) ??
      4.8,
  );
  const durationDays = parseDurationDays(
    row.duration_days ?? row.durationDays ?? row.duration,
    5,
  );
  return {
    id: Number(row.id),
    slug: row.slug || `dest-${row.id}`,
    category: row.category || "mountains",
    title: row.title || "",
    location: row.location || "",
    dateRange: row.date_range ?? row.dateRange ?? "",
    rating:
      row.rating_label ??
      (typeof row.rating === "string" && row.rating.includes("Rating")
        ? row.rating
        : `${ratingVal.toFixed(1)} Rating`),
    ratingValue: ratingVal,
    price: row.price_display ?? row.price ?? formatINR(priceValue),
    priceValue,
    duration:
      row.duration ||
      `${durationDays} Days / ${Math.max(1, durationDays - 1)} Nights`,
    durationDays,
    note: row.note || "",
    description: row.description || "",
    images: Array.isArray(row.images) ? row.images : [],
    highlights: Array.isArray(row.highlights) ? row.highlights : [],
    inclusions: Array.isArray(row.inclusions) ? row.inclusions : [],
    exclusions: Array.isArray(row.exclusions) ? row.exclusions : [],
    itinerary: Array.isArray(row.itinerary) ? row.itinerary : [],
    modes: Array.isArray(row.modes) ? row.modes : ["hotel", "flight", "train"],
    isActive: row.is_active !== false,
  };
}

export function normalizeDealRow(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    tagline: row.tagline || "",
    discount: row.discount || "15%",
    discountPercent: Number(row.discount_percent ?? row.discountPercent ?? 15),
    description: row.description || "",
    validity: row.validity || "",
    bgImage: row.bg_image ?? row.bgImage ?? "/images/deals-1.jpg",
    destinationId: row.destination_id ?? row.destinationId ?? null,
    isActive: row.is_active !== false,
  };
}

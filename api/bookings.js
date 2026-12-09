// ============================================================================
// Vercel Serverless Function: /api/bookings
// GET    — Authenticated user's own bookings (or all bookings for Admin)
// POST   — Server-side price validation for Packages, Flights & Trains
//          Returns TRZ-2026-XXXX (Package), TRZ-FLT-XXXX (Flight),
//          or 10-digit numeric PNR (Train) + full E-Ticket breakdown.
// PATCH  — Admin-only booking status update
// DELETE — Cancel/remove own booking (or admin)
// ============================================================================
import {
  calculateBookingPrice,
  computeDaysBetween,
  formatINR,
  generateBookingRef,
  normalizeDestinationRow,
  parseDurationDays,
  validateBookingPayload,
} from "./_lib/logic.js";
import {
  SEED_FLIGHTS,
  SEED_TRAINS,
  calculateFlightBookingPrice,
  calculateTrainBookingPrice,
  generateFlightRef,
  generateTrainPNR,
  searchFlightsList,
  searchTrainsList,
  validateTransportBookingPayload,
} from "./_lib/transport.js";
import {
  getAuthenticatedUser,
  getPreviewStore,
  getQueryParams,
  getSupabaseAdmin,
  isSupabaseConfigured,
  parseRequestBody,
  sendJson,
} from "./_lib/supabase.js";

function normalizeBookingRow(row) {
  const travelDetails = row.travel_details ?? row.travelDetails ?? {};
  return {
    id: row.id,
    bookingRef: row.booking_ref ?? row.bookingRef,
    bookingType: row.booking_type ?? row.bookingType ?? "package",
    pnrNumber: row.pnr_number ?? row.pnrNumber ?? null,
    userId: row.user_id ?? row.userId ?? null,
    destinationId: row.destination_id ? Number(row.destination_id) : null,
    packageTitle: row.package_title ?? row.packageTitle,
    destinationLocation: row.destination_location ?? row.destinationLocation,
    bookingMode: row.booking_mode ?? row.bookingMode ?? "hotel",
    travelerName: row.traveler_name ?? row.travelerName,
    travelerEmail: row.traveler_email ?? row.travelerEmail,
    travelerPhone: row.traveler_phone ?? row.travelerPhone,
    travelDate: row.travel_date ?? row.travelDate,
    returnDate: row.return_date ?? row.returnDate ?? null,
    durationDays: Number(row.duration_days ?? row.durationDays ?? 1),
    adults: Number(row.adults ?? 1),
    children: Number(row.children ?? 0),
    rooms: Number(row.rooms ?? 1),
    unitPrice: Number(row.unit_price ?? row.unitPrice ?? 0),
    totalAmount: Number(row.total_amount ?? row.totalAmount ?? 0),
    formattedTotal: formatINR(row.total_amount ?? row.totalAmount ?? 0),
    specialNotes: row.special_notes ?? row.specialNotes ?? "",
    travelDetails,
    status: row.status || "Confirmed",
    createdAt: row.created_at ?? row.createdAt ?? new Date().toISOString(),
  };
}

async function resolveAuthoritativeFlight(td) {
  let source = SEED_FLIGHTS;
  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseAdmin();
      const { data } = await supabase
        .from("flights")
        .select("*")
        .eq("from_code", td.fromCode)
        .eq("to_code", td.toCode)
        .eq("is_active", true);
      if (Array.isArray(data) && data.length > 0) source = data;
    } catch {
      // Fallback to seed / deterministic search
    }
  }
  const { flights } = searchFlightsList(source, {
    from: td.fromCode,
    to: td.toCode,
    class: td.cabinClass || "Economy",
  });
  return (
    flights.find((f) => f.flightNumber === td.flightNumber) ||
    flights[0]
  );
}

async function resolveAuthoritativeTrain(td) {
  let source = SEED_TRAINS;
  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseAdmin();
      const { data } = await supabase
        .from("trains")
        .select("*, train_stops(*)")
        .eq("is_active", true);
      if (Array.isArray(data) && data.length > 0) source = data;
    } catch {
      // Fallback to seed / deterministic search
    }
  }
  const { trains } = searchTrainsList(source, {
    from: td.fromCode,
    to: td.toCode,
    class: "ALL",
    quota: "General",
  });
  return (
    trains.find((t) => String(t.trainNumber) === String(td.trainNumber)) ||
    trains[0]
  );
}

async function persistBookingRecord(record, pricing, res) {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    const { data, error: dbErr } = await supabase
      .from("bookings")
      .insert([record])
      .select("*")
      .single();
    if (dbErr) {
      console.error("[/api/bookings] insert error:", dbErr.message);
      return sendJson(res, 500, { error: "Unable to save booking. Please try again." });
    }
    return sendJson(res, 201, {
      booking: normalizeBookingRow(data),
      pricing,
    });
  }

  const store = getPreviewStore();
  const created = normalizeBookingRow({
    id: `bkg-${Date.now().toString(36)}`,
    ...record,
    created_at: new Date().toISOString(),
  });
  store.bookings.unshift(created);
  return sendJson(res, 201, { booking: created, pricing });
}

export default async function handler(req, res) {
  try {
    const method = (req.method || "GET").toUpperCase();
    const query = getQueryParams(req);
    const user = await getAuthenticatedUser(req);

    if (method === "GET") {
      if (!user) {
        return sendJson(res, 401, { error: "Please sign in to view bookings." });
      }
      const wantAll = query.scope === "all" && user.isAdmin;

      if (isSupabaseConfigured()) {
        const supabase = getSupabaseAdmin();
        let builder = supabase
          .from("bookings")
          .select("*")
          .order("created_at", { ascending: false });
        if (!wantAll) {
          builder = builder.eq("user_id", user.id);
        }
        const { data, error } = await builder;
        if (error) return sendJson(res, 500, { error: "Failed to load bookings." });
        return sendJson(res, 200, { bookings: (data || []).map(normalizeBookingRow) });
      }

      const store = getPreviewStore();
      const rows = wantAll
        ? store.bookings
        : store.bookings.filter(
            (b) => b.userId === user.id || b.travelerEmail.toLowerCase() === user.email.toLowerCase(),
          );
      return sendJson(res, 200, { bookings: rows.map(normalizeBookingRow) });
    }

    if (method === "POST") {
      const body = await parseRequestBody(req);
      const requestedType = String(body.bookingType || body.booking_type || "package").toLowerCase();

      // ----------------------------------------------------------------------
      // A. FLIGHT BOOKING
      // ----------------------------------------------------------------------
      if (requestedType === "flight") {
        const { valid, errors, sanitized } = validateTransportBookingPayload({
          ...body,
          bookingType: "flight",
        });
        if (!valid) return sendJson(res, 400, { error: errors[0], errors });

        const td = sanitized.travelDetails;
        const flight = await resolveAuthoritativeFlight(td);
        const cabinClass = String(td.cabinClass || "Economy");
        const tripType = String(td.tripType || "oneway");

        const pricing = calculateFlightBookingPrice({
          baseFare: flight.baseFare,
          cabinClass,
          adults: sanitized.adults,
          children: sanitized.children,
          infants: sanitized.infants,
          tripType,
        });

        const bookingRef = generateFlightRef();
        const record = {
          booking_ref: bookingRef,
          booking_type: "flight",
          pnr_number: bookingRef.replace("TRZ-FLT-", "6E"),
          user_id: user?.id || null,
          destination_id: null,
          package_title: `${flight.airline} ${flight.flightNumber} (${flight.fromCode} → ${flight.toCode})`,
          destination_location: `${flight.fromCity} to ${flight.toCity}`,
          booking_mode: "flight",
          traveler_name: sanitized.travelerName,
          traveler_email: sanitized.travelerEmail,
          traveler_phone: sanitized.travelerPhone,
          travel_date: sanitized.travelDate,
          return_date: sanitized.returnDate || null,
          duration_days: 1,
          adults: pricing.adults,
          children: pricing.children,
          rooms: 1,
          unit_price: pricing.unitPrice,
          total_amount: pricing.totalAmount,
          special_notes: sanitized.specialNotes,
          travel_details: {
            airline: flight.airline,
            airlineCode: flight.airlineCode,
            flightNumber: flight.flightNumber,
            fromCode: flight.fromCode,
            fromCity: flight.fromCity,
            fromAirport: flight.fromAirport,
            toCode: flight.toCode,
            toCity: flight.toCity,
            toAirport: flight.toAirport,
            departureTime: flight.departureTime,
            arrivalTime: flight.arrivalTime,
            durationFormatted: flight.durationFormatted,
            stopInfo: flight.stopInfo,
            baggageCheckin: flight.baggageCheckin,
            baggageCabin: flight.baggageCabin,
            cabinClass,
            tripType,
            infants: pricing.infants,
            seatPreference: String(td.seatPreference || "Window").slice(0, 40),
            passengers: td.passengers,
            baseSubtotal: pricing.baseSubtotal,
            taxesAndFees: pricing.taxesAndFees,
          },
          status: "Confirmed",
        };

        return persistBookingRecord(record, pricing, res);
      }

      // ----------------------------------------------------------------------
      // B. TRAIN BOOKING (Generates authentic 10-digit PNR)
      // ----------------------------------------------------------------------
      if (requestedType === "train") {
        const { valid, errors, sanitized } = validateTransportBookingPayload({
          ...body,
          bookingType: "train",
        });
        if (!valid) return sendJson(res, 400, { error: errors[0], errors });

        const td = sanitized.travelDetails;
        const train = await resolveAuthoritativeTrain(td);
        const coachCode = String(td.coachCode || "3A").toUpperCase();
        const quota = String(td.quota || "General");
        const coachObj =
          train.coaches.find((c) => c.code.toUpperCase() === coachCode) ||
          train.coaches[0] || { code: coachCode, name: coachCode, fare: 950 };

        const pricing = calculateTrainBookingPrice({
          baseFare: coachObj.fare,
          coachCode: coachObj.code,
          quota,
          adults: sanitized.adults,
          children: sanitized.children,
        });

        const pnrNumber = generateTrainPNR();
        const bookingRef = `PNR-${pnrNumber}`;
        const berthPref = String(td.berthPreference || "Lower Berth").slice(0, 40);
        const coachLabel = coachObj.code === "SL" ? "S4" : coachObj.code === "2A" ? "A1" : coachObj.code === "1A" ? "H1" : coachObj.code === "CC" ? "C3" : "B2";
        const seatStart = 18 + (Number(pnrNumber.slice(-2)) % 36);

        const record = {
          booking_ref: bookingRef,
          booking_type: "train",
          pnr_number: pnrNumber,
          user_id: user?.id || null,
          destination_id: null,
          package_title: `${train.trainNumber} ${train.trainName} (${coachObj.code})`,
          destination_location: `${train.fromStation} (${train.fromCode}) → ${train.toStation} (${train.toCode})`,
          booking_mode: "train",
          traveler_name: sanitized.travelerName,
          traveler_email: sanitized.travelerEmail,
          traveler_phone: sanitized.travelerPhone,
          travel_date: sanitized.travelDate,
          return_date: null,
          duration_days: 1,
          adults: pricing.adults,
          children: pricing.children,
          rooms: 1,
          unit_price: pricing.unitPrice,
          total_amount: pricing.totalAmount,
          special_notes: sanitized.specialNotes,
          travel_details: {
            trainNumber: train.trainNumber,
            trainName: train.trainName,
            trainType: train.trainType,
            fromCode: train.fromCode,
            fromStation: train.fromStation,
            toCode: train.toCode,
            toStation: train.toStation,
            departureTime: train.departureTime,
            arrivalTime: train.arrivalTime,
            durationFormatted: train.durationFormatted,
            distanceKm: train.distanceKm,
            coachCode: coachObj.code,
            coachName: coachObj.name,
            quota,
            berthPreference: berthPref,
            coachAllocation: `${coachLabel} / ${seatStart} (${berthPref})`,
            passengers: td.passengers,
            baseSubtotal: pricing.baseSubtotal,
            taxesAndFees: pricing.taxesAndFees,
          },
          status: "Confirmed",
        };

        return persistBookingRecord(record, pricing, res);
      }

      // ----------------------------------------------------------------------
      // C. HOLIDAY PACKAGE / HOTEL BOOKING (Preserved & Upgraded)
      // ----------------------------------------------------------------------
      const { valid, errors, sanitized } = validateBookingPayload(body);
      if (!valid) {
        return sendJson(res, 400, { error: errors[0], errors });
      }

      let destination = null;
      if (isSupabaseConfigured()) {
        const supabase = getSupabaseAdmin();
        const { data, error } = await supabase
          .from("destinations")
          .select("*")
          .eq("id", sanitized.destinationId)
          .maybeSingle();
        if (error || !data) {
          return sendJson(res, 404, { error: "Selected package was not found." });
        }
        destination = normalizeDestinationRow(data);
      } else {
        const found = getPreviewStore().destinations.find(
          (d) => Number(d.id) === sanitized.destinationId,
        );
        if (!found) {
          return sendJson(res, 404, { error: "Selected package was not found." });
        }
        destination = normalizeDestinationRow(found);
      }

      const baseDurationDays = parseDurationDays(destination.durationDays ?? destination.duration, 5);
      const effectiveDuration =
        sanitized.durationDays ||
        computeDaysBetween(sanitized.travelDate, sanitized.returnDate, baseDurationDays);

      const pricing = calculateBookingPrice({
        basePricePerPerson: destination.priceValue,
        baseDurationDays,
        durationDays: effectiveDuration,
        adults: sanitized.adults,
        children: sanitized.children,
        rooms: sanitized.rooms,
      });

      const bookingRef = generateBookingRef(2026);
      const record = {
        booking_ref: bookingRef,
        booking_type: "package",
        pnr_number: null,
        user_id: user?.id || null,
        destination_id: destination.id,
        package_title: destination.title,
        destination_location: destination.location,
        booking_mode: sanitized.bookingMode,
        traveler_name: sanitized.travelerName,
        traveler_email: sanitized.travelerEmail,
        traveler_phone: sanitized.travelerPhone,
        travel_date: sanitized.travelDate,
        return_date: sanitized.returnDate || null,
        duration_days: pricing.durationDays,
        adults: pricing.adults,
        children: pricing.children,
        rooms: pricing.rooms,
        unit_price: pricing.perPersonAdjusted,
        total_amount: pricing.totalAmount,
        special_notes: sanitized.specialNotes,
        travel_details: {
          packageTitle: destination.title,
          location: destination.location,
          rooms: pricing.rooms,
          durationDays: pricing.durationDays,
          baseSubtotal: pricing.baseSubtotal,
          roomSurcharge: pricing.roomSurcharge,
        },
        status: "Confirmed",
      };

      return persistBookingRecord(record, pricing, res);
    }

    if (method === "PATCH") {
      if (!user || !user.isAdmin) {
        return sendJson(res, 403, { error: "Admin privileges are required." });
      }
      const body = await parseRequestBody(req);
      const id = body.id || query.id;
      const status = String(body.status || "").trim();
      if (!id || !["Pending", "Confirmed", "Cancelled", "Completed"].includes(status)) {
        return sendJson(res, 400, { error: "Valid booking id and status are required." });
      }

      if (isSupabaseConfigured()) {
        const supabase = getSupabaseAdmin();
        const { data, error: dbErr } = await supabase
          .from("bookings")
          .update({ status })
          .eq("id", id)
          .select("*")
          .single();
        if (dbErr) return sendJson(res, 400, { error: dbErr.message });
        return sendJson(res, 200, { booking: normalizeBookingRow(data) });
      }

      const store = getPreviewStore();
      const target = store.bookings.find((b) => String(b.id) === String(id));
      if (!target) return sendJson(res, 404, { error: "Booking not found." });
      target.status = status;
      return sendJson(res, 200, { booking: normalizeBookingRow(target) });
    }

    if (method === "DELETE") {
      if (!user) return sendJson(res, 401, { error: "Authentication required." });
      const body = await parseRequestBody(req);
      const id = body.id || query.id;
      if (!id) return sendJson(res, 400, { error: "Booking id is required." });

      if (isSupabaseConfigured()) {
        const supabase = getSupabaseAdmin();
        let builder = supabase.from("bookings").delete().eq("id", id);
        if (!user.isAdmin) builder = builder.eq("user_id", user.id);
        const { error: dbErr } = await builder;
        if (dbErr) return sendJson(res, 400, { error: dbErr.message });
        return sendJson(res, 200, { deleted: true, id });
      }

      const store = getPreviewStore();
      store.bookings = store.bookings.filter((b) => {
        if (String(b.id) !== String(id)) return true;
        return !user.isAdmin && b.userId !== user.id;
      });
      return sendJson(res, 200, { deleted: true, id });
    }

    return sendJson(res, 405, { error: "Method not allowed." });
  } catch (err) {
    console.error("[/api/bookings] error:", err);
    return sendJson(res, 500, { error: "Internal server error." });
  }
}

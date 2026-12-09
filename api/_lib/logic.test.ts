import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateBookingPrice,
  computeDaysBetween,
  filterAndSortDestinations,
  generateBookingRef,
  validateBookingPayload,
  validateInquiryPayload,
} from "./logic.js";
import { SEED_DESTINATIONS } from "./seed-data.js";

test("calculateBookingPrice computes accurate adult, child, duration, and room pricing", () => {
  const base = calculateBookingPrice({
    basePricePerPerson: 14000,
    baseDurationDays: 5,
    durationDays: 5,
    adults: 2,
    children: 0,
    rooms: 1,
  });
  assert.equal(base.totalAmount, 28000);
  assert.equal(base.roomSurcharge, 0);

  const familyExtended = calculateBookingPrice({
    basePricePerPerson: 10000,
    baseDurationDays: 5,
    durationDays: 10,
    adults: 2,
    children: 2,
    rooms: 2,
  });
  // 2 adults + 2*0.5 children = 3 guest units; duration multiplier = 2; per person = 20000; baseSubtotal = 60000
  // 1 extra room above included (ceil(2/2)=1) => 10000 * 0.25 * 2 = 5000
  assert.equal(familyExtended.baseSubtotal, 60000);
  assert.equal(familyExtended.roomSurcharge, 5000);
  assert.equal(familyExtended.totalAmount, 65000);
});

test("computeDaysBetween computes valid date range days with safe fallback", () => {
  assert.equal(computeDaysBetween("2026-09-10", "2026-09-15", 5), 5);
  assert.equal(computeDaysBetween("2026-09-10", "2026-09-17", 5), 7);
  assert.equal(computeDaysBetween("2026-09-15", "2026-09-10", 5), 5);
});

test("generateBookingRef produces TRZ-2026-XXXX format", () => {
  const ref = generateBookingRef(2026);
  assert.match(ref, /^TRZ-2026-[A-Z0-9]{4}$/);
});

test("filterAndSortDestinations filters by query, category, and price sort", () => {
  const kashmir = filterAndSortDestinations(SEED_DESTINATIONS, { q: "kashmir" });
  assert.equal(kashmir.length, 1);
  assert.equal(kashmir[0].location, "Kashmir");

  const mountains = filterAndSortDestinations(SEED_DESTINATIONS, {
    category: "mountains",
    sort: "price_desc",
  });
  assert.equal(mountains.length, 2);
  assert.equal(mountains[0].location, "Ladakh");
  assert.equal(mountains[1].location, "Kashmir");

  const budgetSorted = filterAndSortDestinations(SEED_DESTINATIONS, {
    maxPrice: 10000,
    sort: "price_asc",
  });
  assert.ok(budgetSorted.length >= 3);
  assert.equal(budgetSorted[0].location, "Manali");
});

test("validateBookingPayload rejects invalid fields and accepts valid bookings", () => {
  const invalid = validateBookingPayload({
    destinationId: 0,
    travelerName: "A",
    travelerEmail: "bad-email",
    travelerPhone: "12",
    travelDate: "not-a-date",
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.length >= 4);

  const valid = validateBookingPayload({
    destinationId: 1,
    travelerName: "Aarav Sharma",
    travelerEmail: "aarav@example.com",
    travelerPhone: "+91 98765 43210",
    travelDate: "2026-12-20",
    adults: 2,
    children: 1,
    rooms: 1,
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.sanitized.adults, 2);
});

test("validateInquiryPayload enforces category on support tickets", () => {
  const missingCategory = validateInquiryPayload({
    inquiryType: "support",
    fullName: "Priya Verma",
    email: "priya@example.com",
    message: "Need help updating my travel date.",
  });
  assert.equal(missingCategory.valid, false);

  const ok = validateInquiryPayload({
    inquiryType: "support",
    fullName: "Priya Verma",
    email: "priya@example.com",
    category: "booking",
    message: "Need help updating my travel date.",
  });
  assert.equal(ok.valid, true);
});

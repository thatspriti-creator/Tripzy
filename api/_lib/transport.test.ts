import test from "node:test";
import assert from "node:assert/strict";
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
} from "./transport.js";

test("searchFlightsList returns seeded DEL -> BOM flights sorted by fare", () => {
  const res = searchFlightsList(SEED_FLIGHTS, { from: "DEL", to: "BOM", class: "Economy" });
  assert.equal(res.isGenerated, false);
  assert.ok(res.flights.length >= 4);
  assert.ok(res.flights[0].displayFare <= res.flights[1].displayFare);
  assert.equal(res.flights[0].fromCode, "DEL");
  assert.equal(res.flights[0].toCode, "BOM");
});

test("searchFlightsList deterministically generates flights for unseeded city pairs", () => {
  const first = searchFlightsList(SEED_FLIGHTS, { from: "COK", to: "JAI", class: "Business" });
  const second = searchFlightsList(SEED_FLIGHTS, { from: "COK", to: "JAI", class: "Business" });
  assert.equal(first.isGenerated, true);
  assert.equal(first.flights.length, 5);
  assert.equal(first.flights[0].flightNumber, second.flights[0].flightNumber);
  assert.equal(first.flights[0].displayFare, second.flights[0].displayFare);
});

test("searchTrainsList returns seeded NDLS -> GKP train with full intermediate route stops", () => {
  const res = searchTrainsList(SEED_TRAINS, { from: "NDLS", to: "GKP", class: "ALL", quota: "General" });
  assert.equal(res.isGenerated, false);
  assert.ok(res.trains.length >= 1);
  const gorakhdham = res.trains.find((t: { trainNumber: string }) => t.trainNumber === "12556");
  assert.ok(gorakhdham);
  assert.ok(gorakhdham.stops.length >= 7);
  assert.equal(gorakhdham.stops[0].stationCode, "NDLS");
  assert.equal(gorakhdham.stops[gorakhdham.stops.length - 1].stationCode, "GKP");
});

test("searchTrainsList deterministically generates trains & route stops for unseeded corridors", () => {
  const res = searchTrainsList(SEED_TRAINS, { from: "JP", to: "PUNE", class: "ALL", quota: "Tatkal" });
  assert.equal(res.isGenerated, true);
  assert.equal(res.trains.length, 3);
  res.trains.forEach((train: { stops: Array<{ stationCode: string }> }) => {
    assert.ok(train.stops.length >= 4);
    assert.equal(train.stops[0].stationCode, "JP");
    assert.equal(train.stops[train.stops.length - 1].stationCode, "PUNE");
  });
});

test("server-side flight & train pricing computes base fare + taxes accurately", () => {
  const flt = calculateFlightBookingPrice({
    baseFare: 5000,
    cabinClass: "Economy",
    adults: 2,
    children: 1,
    infants: 0,
    tripType: "roundtrip",
  });
  assert.ok(flt.baseSubtotal > 20000);
  assert.ok(flt.taxesAndFees > 0);
  assert.equal(flt.totalAmount, flt.baseSubtotal + flt.taxesAndFees);

  const trn = calculateTrainBookingPrice({
    baseFare: 1200,
    coachCode: "3A",
    quota: "Tatkal",
    adults: 2,
    children: 0,
  });
  assert.ok(trn.unitPrice > 1200);
  assert.ok(trn.taxesAndFees > 0);
  assert.equal(trn.totalAmount, trn.baseSubtotal + trn.taxesAndFees);
});

test("generateFlightRef and generateTrainPNR produce valid formats", () => {
  const fltRef = generateFlightRef();
  const pnr = generateTrainPNR();
  assert.match(fltRef, /^TRZ-FLT-[A-Z2-9]{4}$/);
  assert.match(pnr, /^[2468]\d{9}$/);
});

test("validateTransportBookingPayload rejects invalid dates and accepts valid payloads", () => {
  const bad = validateTransportBookingPayload({
    bookingType: "train",
    travelerName: "A",
    travelerEmail: "bad",
    travelerPhone: "123",
    travelDate: "invalid",
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.length >= 4);

  const good = validateTransportBookingPayload({
    bookingType: "flight",
    travelerName: "Priya Sharma",
    travelerEmail: "priya@example.com",
    travelerPhone: "+91 98765 43210",
    travelDate: "2026-12-20",
    adults: 2,
    children: 0,
    infants: 0,
    travelDetails: {
      fromCode: "DEL",
      toCode: "BOM",
      flightNumber: "6E-2045",
      cabinClass: "Economy",
    },
  });
  assert.equal(good.valid, true);
});

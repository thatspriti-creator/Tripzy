// ============================================================================
// Tripzy — Context-Aware Multi-Mode Booking Engine
// Handles Hotels/Packages, Flights (IATA autocomplete + Travellers/Class +
// Filters), Trains (IRCTC Station autocomplete + Route & Stops Timeline +
// Clickable Coach Strip), and Unified Checkout + Printable E-Ticket / PNR.
// ============================================================================
import { apiFetch, getAuthState } from "./supabase-client.js";

const AIRPORTS = [
  { code: "DEL", city: "New Delhi", airport: "Indira Gandhi Intl (T3)" },
  { code: "BOM", city: "Mumbai", airport: "Chhatrapati Shivaji Intl (T2)" },
  { code: "LKO", city: "Lucknow", airport: "Chaudhary Charan Singh Intl" },
  { code: "GOI", city: "Goa", airport: "Dabolim / Mopa Intl" },
  { code: "BLR", city: "Bengaluru", airport: "Kempegowda Intl (T1/T2)" },
  { code: "SXR", city: "Srinagar", airport: "Sheikh ul-Alam Intl" },
  { code: "IXL", city: "Leh", airport: "Kushok Bakula Rimpochee" },
  { code: "UDR", city: "Udaipur", airport: "Maharana Pratap Airport" },
  { code: "COK", city: "Kochi", airport: "Cochin Intl Airport" },
  { code: "VNS", city: "Varanasi", airport: "Lal Bahadur Shastri Intl" },
  { code: "CCU", city: "Kolkata", airport: "Netaji Subhas Chandra Bose Intl" },
  { code: "HYD", city: "Hyderabad", airport: "Rajiv Gandhi Intl" },
  { code: "MAA", city: "Chennai", airport: "Chennai Intl Airport" },
  { code: "AMD", city: "Ahmedabad", airport: "Sardar Vallabhbhai Patel Intl" },
  { code: "JAI", city: "Jaipur", airport: "Jaipur Intl Airport" },
  { code: "PNQ", city: "Pune", airport: "Pune Intl Airport" },
  { code: "DED", city: "Dehradun", airport: "Jolly Grant Airport" },
];

const STATIONS = [
  { code: "NDLS", name: "New Delhi", city: "Delhi" },
  { code: "LKO", name: "Lucknow NR", city: "Lucknow" },
  { code: "GKP", name: "Gorakhpur Jn", city: "Gorakhpur" },
  { code: "BSB", name: "Varanasi Jn", city: "Varanasi" },
  { code: "BCT", name: "Mumbai Central", city: "Mumbai" },
  { code: "HWH", name: "Howrah Jn", city: "Kolkata" },
  { code: "MAO", name: "Madgaon Jn", city: "Goa" },
  { code: "CNB", name: "Kanpur Central", city: "Kanpur" },
  { code: "PRYJ", name: "Prayagraj Jn", city: "Prayagraj" },
  { code: "SBC", name: "KSR Bengaluru", city: "Bengaluru" },
  { code: "MAS", name: "MGR Chennai Ctrl", city: "Chennai" },
  { code: "JP", name: "Jaipur Jn", city: "Jaipur" },
  { code: "ADI", name: "Ahmedabad Jn", city: "Ahmedabad" },
  { code: "UDZ", name: "Udaipur City", city: "Udaipur" },
  { code: "ERS", name: "Ernakulam Jn", city: "Kochi" },
  { code: "CDG", name: "Chandigarh Jn", city: "Chandigarh" },
  { code: "YNRK", name: "Yog Nagari Rishikesh", city: "Rishikesh" },
  { code: "PUNE", name: "Pune Jn", city: "Pune" },
];

const ALL_DAYS = ["M", "T", "W", "T", "F", "S", "S"];

const engineState = {
  activeMode: "hotel", // "hotel" | "flight" | "train"
  flight: {
    tripType: "oneway", // "oneway" | "roundtrip"
    adults: 1,
    children: 0,
    infants: 0,
    cabinClass: "Economy",
    lastSearchMeta: null,
    rawResults: [],
    filters: {
      nonStop: false,
      sort: "cheapest", // "cheapest" | "fastest"
      timeSlot: "all", // "all" | "morning" | "evening"
      airline: "all",
    },
  },
  train: {
    lastSearchMeta: null,
    rawResults: [],
    filters: {
      acOnly: false,
      availableOnly: false,
      premiumOnly: false,
      timeSlot: "all", // "all" | "morning" | "evening"
    },
  },
  activeRouteTrain: null,
};

function escapeHtml(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatINR(num) {
  return "₹" + Math.max(0, Math.round(Number(num) || 0)).toLocaleString("en-IN");
}

function defaultFutureISO(daysAhead = 5) {
  const d = new Date(Date.now() + daysAhead * 86400000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseHour(clockStr) {
  const h = parseInt(String(clockStr || "0").split(":")[0], 10);
  return Number.isFinite(h) ? h : 12;
}

// ---------------------------------------------------------------------------
// 1. Context-Aware Tab Switching (Hides Room Selector for Flights & Trains)
// ---------------------------------------------------------------------------
export function switchBookingTab(mode) {
  const valid = ["hotel", "flight", "train"].includes(mode) ? mode : "hotel";
  engineState.activeMode = valid;
  if (window.TripzyApp?.setBookingMode) {
    window.TripzyApp.setBookingMode(valid);
  }

  const tabs = Array.from(document.querySelectorAll(".tab-btn"));
  const pill = document.getElementById("tab-active-pill");
  const idx = tabs.findIndex((b) => b.getAttribute("data-tab") === valid);

  tabs.forEach((btn) => {
    const isActive = btn.getAttribute("data-tab") === valid;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-selected", String(isActive));
  });

  if (pill && idx >= 0) {
    pill.style.transform = `translateX(${idx * 100}%)`;
  }

  const hotelPanel = document.getElementById("hotel-panel");
  const flightPanel = document.getElementById("flight-panel");
  const trainPanel = document.getElementById("train-panel");
  if (hotelPanel) hotelPanel.hidden = valid !== "hotel";
  if (flightPanel) flightPanel.hidden = valid !== "flight";
  if (trainPanel) trainPanel.hidden = valid !== "train";

  const ctaLabel = document.getElementById("hero-search-cta-label");
  if (ctaLabel) {
    ctaLabel.textContent =
      valid === "flight"
        ? "Search Flights"
        : valid === "train"
          ? "Search Trains"
          : "Search Packages";
  }

  window.TripzyApp?.closeAllPopovers?.();
}

// ---------------------------------------------------------------------------
// 2. Airport & Station Autocomplete Dropdowns
// ---------------------------------------------------------------------------
function bindDirectoryAutocomplete(inputId, listId, items, formatter) {
  const input = document.getElementById(inputId);
  const box = document.getElementById(listId);
  if (!input || !box) return;

  const render = (query) => {
    const q = String(query || "").trim().toLowerCase();
    const filtered = items
      .filter((item) => {
        if (!q) return true;
        return (
          item.code.toLowerCase().includes(q) ||
          (item.city || "").toLowerCase().includes(q) ||
          (item.name || item.airport || "").toLowerCase().includes(q)
        );
      })
      .slice(0, 7);

    if (filtered.length === 0) {
      box.classList.remove("show");
      return;
    }

    box.innerHTML = filtered
      .map((item) => {
        const display = formatter(item);
        return `
          <button type="button" class="suggestion-item" data-pick-val="${escapeHtml(display)}">
            <span class="sugg-code-badge">${escapeHtml(item.code)}</span>
            <div>
              <strong>${escapeHtml(item.city || item.name)}</strong>
              <small>${escapeHtml(item.airport || item.name)}</small>
            </div>
          </button>
        `;
      })
      .join("");
    box.classList.add("show");
  };

  input.addEventListener("focus", () => render(input.value));
  input.addEventListener("input", () => render(input.value));
  box.addEventListener("click", (e) => {
    const item = e.target.closest(".suggestion-item");
    if (!item) return;
    input.value = item.getAttribute("data-pick-val") || "";
    box.classList.remove("show");
  });
}

// ---------------------------------------------------------------------------
// 3. Flight Travellers & Cabin Class Popover / Mobile Bottom Sheet
// ---------------------------------------------------------------------------
function updateFlightTravellersDisplay() {
  const { adults, children, infants, cabinClass } = engineState.flight;
  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val);
  };
  setVal("flt-count-adults", adults);
  setVal("flt-count-children", children);
  setVal("flt-count-infants", infants);

  const total = adults + children + infants;
  const disp = document.getElementById("flight-travellers-display");
  if (disp) {
    disp.textContent = `${total} ${total === 1 ? "Traveller" : "Travellers"} • ${cabinClass}`;
  }

  document.querySelectorAll("[data-cabin-pick]").forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-cabin-pick") === cabinClass);
  });
}

function initFlightControls() {
  // Default departure & return dates
  const depDate = document.getElementById("flight-dep-date");
  const retDate = document.getElementById("flight-ret-date");
  const retGroup = document.getElementById("flight-return-group");
  const todayISO = defaultFutureISO(0);
  if (depDate) {
    depDate.min = todayISO;
    if (!depDate.value) depDate.value = defaultFutureISO(5);
  }
  if (retDate) {
    retDate.min = todayISO;
    if (!retDate.value) retDate.value = defaultFutureISO(9);
  }

  // Trip Type Pills (One-Way / Round-Trip)
  document.querySelectorAll("[data-flight-triptype]").forEach((pill) => {
    pill.addEventListener("click", () => {
      const tt = pill.getAttribute("data-flight-triptype") || "oneway";
      engineState.flight.tripType = tt;
      document.querySelectorAll("[data-flight-triptype]").forEach((b) => {
        const active = b === pill;
        b.classList.toggle("active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      if (retGroup) retGroup.hidden = tt !== "roundtrip";
    });
  });

  // Swap From <-> To Airports
  const swapBtn = document.getElementById("flight-swap-btn");
  swapBtn?.addEventListener("click", () => {
    const fromEl = document.getElementById("flight-from-input");
    const toEl = document.getElementById("flight-to-input");
    if (!fromEl || !toEl) return;
    const tmp = fromEl.value;
    fromEl.value = toEl.value;
    toEl.value = tmp;
    swapBtn.classList.toggle("rotated");
  });

  // Airport Autocomplete
  bindDirectoryAutocomplete("flight-from-input", "flight-from-suggestions", AIRPORTS, (a) => `${a.code} - ${a.city}`);
  bindDirectoryAutocomplete("flight-to-input", "flight-to-suggestions", AIRPORTS, (a) => `${a.code} - ${a.city}`);

  // Travellers & Cabin Class Popover / Bottom Sheet
  const trigger = document.getElementById("flight-travellers-trigger");
  const popup = document.getElementById("flight-travellers-popup");
  const backdrop = document.getElementById("sheet-backdrop");

  trigger?.addEventListener("click", (e) => {
    e.stopPropagation();
    const wasOpen = popup?.classList.contains("show");
    window.TripzyApp?.closeAllPopovers?.();
    if (!wasOpen && popup) {
      if (window.innerWidth > 768) {
        const rect = trigger.getBoundingClientRect();
        const width = Math.min(360, window.innerWidth - 32);
        const left = Math.max(16, Math.min(rect.left, window.innerWidth - width - 16));
        const top = Math.min(rect.bottom + 8, window.innerHeight - 360);
        popup.style.width = `${width}px`;
        popup.style.left = `${left}px`;
        popup.style.top = `${Math.max(84, top)}px`;
      } else {
        popup.style.top = "";
        popup.style.left = "";
        popup.style.width = "";
        backdrop?.classList.add("show");
      }
      popup.classList.add("show");
      trigger.setAttribute("aria-expanded", "true");
    }
  });

  popup?.addEventListener("click", (e) => {
    const counterBtn = e.target.closest("[data-flt-counter]");
    if (counterBtn) {
      const key = counterBtn.getAttribute("data-flt-counter");
      const delta = Number(counterBtn.getAttribute("data-delta")) || 0;
      if (key === "adults") {
        engineState.flight.adults = Math.max(1, Math.min(9, engineState.flight.adults + delta));
        if (engineState.flight.infants > engineState.flight.adults) {
          engineState.flight.infants = engineState.flight.adults;
        }
      } else if (key === "children") {
        engineState.flight.children = Math.max(0, Math.min(9, engineState.flight.children + delta));
      } else if (key === "infants") {
        engineState.flight.infants = Math.max(
          0,
          Math.min(engineState.flight.adults, engineState.flight.infants + delta),
        );
      }
      updateFlightTravellersDisplay();
      return;
    }

    const cabinBtn = e.target.closest("[data-cabin-pick]");
    if (cabinBtn) {
      engineState.flight.cabinClass = cabinBtn.getAttribute("data-cabin-pick") || "Economy";
      updateFlightTravellersDisplay();
    }
  });

  document.getElementById("flight-travellers-done")?.addEventListener("click", () => {
    window.TripzyApp?.closeAllPopovers?.();
  });

  updateFlightTravellersDisplay();
}

// ---------------------------------------------------------------------------
// 4. Train Controls (Station Autocomplete, Swap, Date, Coach & Quota)
// ---------------------------------------------------------------------------
function initTrainControls() {
  const trainDate = document.getElementById("train-date-input");
  if (trainDate) {
    trainDate.min = defaultFutureISO(0);
    if (!trainDate.value) trainDate.value = defaultFutureISO(4);
  }

  const swapBtn = document.getElementById("train-swap-btn");
  swapBtn?.addEventListener("click", () => {
    const fromEl = document.getElementById("train-from-input");
    const toEl = document.getElementById("train-to-input");
    if (!fromEl || !toEl) return;
    const tmp = fromEl.value;
    fromEl.value = toEl.value;
    toEl.value = tmp;
    swapBtn.classList.toggle("rotated");
  });

  bindDirectoryAutocomplete("train-from-input", "train-from-suggestions", STATIONS, (s) => `${s.code} - ${s.name}`);
  bindDirectoryAutocomplete("train-to-input", "train-to-suggestions", STATIONS, (s) => `${s.code} - ${s.name}`);
}

// ---------------------------------------------------------------------------
// 5. Execute Live Search via GET /api/search (Flights / Trains / Hotels)
// ---------------------------------------------------------------------------
export async function executeMultiModeSearch() {
  const mode = engineState.activeMode;

  if (mode === "hotel") {
    return window.TripzyApp?.performHotelSearch?.();
  }

  const section = document.getElementById("search-results-section");
  const titleEl = document.getElementById("search-results-title");
  const metaEl = document.getElementById("search-results-meta");
  const filterBar = document.getElementById("search-filter-bar");
  const grid = document.getElementById("search-results-grid");
  const transportList = document.getElementById("transport-results-list");
  if (!section || !transportList) return;

  section.hidden = false;
  if (grid) grid.hidden = true;
  transportList.hidden = false;
  if (filterBar) filterBar.hidden = false;
  transportList.innerHTML = `
    <div class="skeleton-card" style="min-height: 120px;"><div class="skeleton-box" style="height: 100%;"></div></div>
    <div class="skeleton-card" style="min-height: 120px;"><div class="skeleton-box" style="height: 100%;"></div></div>
  `;
  section.scrollIntoView({ behavior: "smooth", block: "start" });

  try {
    if (mode === "flight") {
      const fromVal = document.getElementById("flight-from-input")?.value.trim() || "DEL - New Delhi";
      const toVal = document.getElementById("flight-to-input")?.value.trim() || "BOM - Mumbai";
      const depDate = document.getElementById("flight-dep-date")?.value || defaultFutureISO(5);
      const retDate =
        engineState.flight.tripType === "roundtrip"
          ? document.getElementById("flight-ret-date")?.value || defaultFutureISO(9)
          : "";

      const params = new URLSearchParams({
        type: "flights",
        from: fromVal,
        to: toVal,
        date: depDate,
        returnDate: retDate,
        tripType: engineState.flight.tripType,
        class: engineState.flight.cabinClass,
        adults: String(engineState.flight.adults),
        children: String(engineState.flight.children),
        infants: String(engineState.flight.infants),
      });

      const data = await apiFetch(`/api/search?${params.toString()}`);
      engineState.flight.lastSearchMeta = data;
      engineState.flight.rawResults = data.results || [];
      engineState.flight.filters = {
        nonStop: false,
        sort: "cheapest",
        timeSlot: "all",
        airline: "all",
      };

      if (titleEl) {
        titleEl.textContent = `${data.origin.city} (${data.origin.code}) → ${data.destination.city} (${data.destination.code})`;
      }
      if (metaEl) {
        const totalPax = data.adults + data.children + data.infants;
        metaEl.textContent = `${depDate}${retDate ? ` – ${retDate}` : ""} • ${totalPax} Traveller(s) • ${data.cabinClass} • ${data.count} flights found`;
      }
      renderFlightFiltersAndCards();
      return;
    }

    if (mode === "train") {
      const fromVal = document.getElementById("train-from-input")?.value.trim() || "NDLS - New Delhi";
      const toVal = document.getElementById("train-to-input")?.value.trim() || "GKP - Gorakhpur Jn";
      const journeyDate = document.getElementById("train-date-input")?.value || defaultFutureISO(4);
      const coachClass = document.getElementById("train-coach-select")?.value || "ALL";
      const quota = document.getElementById("train-quota-select")?.value || "General";

      const params = new URLSearchParams({
        type: "trains",
        from: fromVal,
        to: toVal,
        date: journeyDate,
        class: coachClass,
        quota,
      });

      const data = await apiFetch(`/api/search?${params.toString()}`);
      engineState.train.lastSearchMeta = data;
      engineState.train.rawResults = data.results || [];
      engineState.train.filters = {
        acOnly: false,
        availableOnly: false,
        premiumOnly: false,
        timeSlot: "all",
      };

      if (titleEl) {
        titleEl.textContent = `${data.origin.name} (${data.origin.code}) → ${data.destination.name} (${data.destination.code})`;
      }
      if (metaEl) {
        metaEl.textContent = `${journeyDate} • ${quota} Quota • ${coachClass === "ALL" ? "All Classes" : coachClass} • ${data.count} train(s) available`;
      }
      renderTrainFiltersAndCards();
    }
  } catch (err) {
    transportList.innerHTML = `
      <div class="empty-state">
        <span class="material-symbols-rounded" aria-hidden="true">error_outline</span>
        <h3>Unable to load live schedules</h3>
        <p>${escapeHtml(err.message || "Please try another route or date.")}</p>
      </div>
    `;
  }
}

// ---------------------------------------------------------------------------
// 6. Flight Search Filter Chips & Glassmorphic Result Cards
// ---------------------------------------------------------------------------
function renderFlightFiltersAndCards() {
  const filterBar = document.getElementById("search-filter-bar");
  const listEl = document.getElementById("transport-results-list");
  if (!filterBar || !listEl) return;

  const f = engineState.flight.filters;
  const airlines = [...new Set(engineState.flight.rawResults.map((x) => x.airline))];

  filterBar.innerHTML = `
    <button type="button" class="search-filter-chip ${f.nonStop ? "active" : ""}" data-flt-filter="nonStop">
      <span class="material-symbols-rounded" aria-hidden="true">flight_takeoff</span> Non-Stop Only
    </button>
    <button type="button" class="search-filter-chip ${f.sort === "cheapest" ? "active" : ""}" data-flt-sort="cheapest">
      <span class="material-symbols-rounded" aria-hidden="true">savings</span> Cheapest
    </button>
    <button type="button" class="search-filter-chip ${f.sort === "fastest" ? "active" : ""}" data-flt-sort="fastest">
      <span class="material-symbols-rounded" aria-hidden="true">bolt</span> Fastest
    </button>
    <button type="button" class="search-filter-chip ${f.timeSlot === "morning" ? "active" : ""}" data-flt-time="morning">
      Morning (Before 12 PM)
    </button>
    <button type="button" class="search-filter-chip ${f.timeSlot === "evening" ? "active" : ""}" data-flt-time="evening">
      Evening (After 4 PM)
    </button>
    ${airlines
      .map(
        (air) => `
      <button type="button" class="search-filter-chip ${f.airline === air ? "active" : ""}" data-flt-airline="${escapeHtml(air)}">
        ${escapeHtml(air)}
      </button>
    `,
      )
      .join("")}
  `;

  filterBar.querySelectorAll("[data-flt-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      engineState.flight.filters.nonStop = !engineState.flight.filters.nonStop;
      renderFlightFiltersAndCards();
    });
  });
  filterBar.querySelectorAll("[data-flt-sort]").forEach((btn) => {
    btn.addEventListener("click", () => {
      engineState.flight.filters.sort = btn.getAttribute("data-flt-sort");
      renderFlightFiltersAndCards();
    });
  });
  filterBar.querySelectorAll("[data-flt-time]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = btn.getAttribute("data-flt-time");
      engineState.flight.filters.timeSlot =
        engineState.flight.filters.timeSlot === val ? "all" : val;
      renderFlightFiltersAndCards();
    });
  });
  filterBar.querySelectorAll("[data-flt-airline]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = btn.getAttribute("data-flt-airline");
      engineState.flight.filters.airline =
        engineState.flight.filters.airline === val ? "all" : val;
      renderFlightFiltersAndCards();
    });
  });

  let results = [...engineState.flight.rawResults];
  if (f.nonStop) results = results.filter((x) => x.stops === 0);
  if (f.airline !== "all") results = results.filter((x) => x.airline === f.airline);
  if (f.timeSlot === "morning") results = results.filter((x) => parseHour(x.departureTime) < 12);
  if (f.timeSlot === "evening") results = results.filter((x) => parseHour(x.departureTime) >= 16);

  if (f.sort === "fastest") {
    results.sort((a, b) => a.durationMins - b.durationMins);
  } else {
    results.sort((a, b) => a.displayFare - b.displayFare);
  }

  if (results.length === 0) {
    listEl.innerHTML = `
      <div class="empty-state">
        <span class="material-symbols-rounded" aria-hidden="true">flight_land</span>
        <h3>No flights match these filters</h3>
        <p>Try clearing the airline or departure time filters above.</p>
      </div>
    `;
    return;
  }

  const tripLabel =
    engineState.flight.tripType === "roundtrip" ? "per adult • Round-trip eligible" : "per adult • One-way";

  listEl.innerHTML = results
    .map(
      (flt) => `
    <article class="flight-result-card" data-flight-num="${escapeHtml(flt.flightNumber)}">
      <div class="airline-identity">
        <div class="airline-badge carrier-${escapeHtml(flt.airlineCode)}">${escapeHtml(flt.airlineCode)}</div>
        <div class="airline-meta">
          <strong>${escapeHtml(flt.airline)}</strong>
          <span>${escapeHtml(flt.flightNumber)} • ${escapeHtml(flt.aircraft)}</span>
          <div class="flight-baggage-row">
            <span class="baggage-chip">
              <span class="material-symbols-rounded" aria-hidden="true">luggage</span>
              ${escapeHtml(flt.baggageCheckin)} • ${escapeHtml(flt.baggageCabin)}
            </span>
          </div>
        </div>
      </div>

      <div class="flight-timeline">
        <div class="flight-endpoint">
          <span class="flight-time">${escapeHtml(flt.departureTime)}</span>
          <span class="flight-code">${escapeHtml(flt.fromCode)}</span>
          <span class="flight-city">${escapeHtml(flt.fromCity)}</span>
        </div>

        <div class="flight-path-track">
          <span class="flight-duration">${escapeHtml(flt.durationFormatted)}</span>
          <div class="flight-path-line">
            <span class="material-symbols-rounded" aria-hidden="true">flight</span>
          </div>
          <span class="flight-stops-tag ${flt.stops > 0 ? "has-stop" : ""}">
            ${escapeHtml(flt.stopInfo)}
          </span>
        </div>

        <div class="flight-endpoint align-end">
          <span class="flight-time">${escapeHtml(flt.arrivalTime)}</span>
          <span class="flight-code">${escapeHtml(flt.toCode)}</span>
          <span class="flight-city">${escapeHtml(flt.toCity)}</span>
        </div>
      </div>

      <div class="flight-fare-col">
        <div>
          <div class="flight-fare-amount">${escapeHtml(flt.formattedFare)}</div>
          <div class="flight-fare-sub">${tripLabel}</div>
        </div>
        <button
          type="button"
          class="btn btn-primary"
          data-book-flight="${escapeHtml(flt.flightNumber)}"
        >
          Select &amp; Book
          <span class="material-symbols-rounded" aria-hidden="true">arrow_forward</span>
        </button>
      </div>
    </article>
  `,
    )
    .join("");

  listEl.querySelectorAll("[data-book-flight]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const fn = btn.getAttribute("data-book-flight");
      const flightObj = results.find((x) => x.flightNumber === fn);
      if (flightObj) openFlightCheckout(flightObj);
    });
  });
}

// ---------------------------------------------------------------------------
// 7. Train Search Filter Chips, Glassmorphic Cards & Route Timeline Viewer
// ---------------------------------------------------------------------------
function renderTrainFiltersAndCards() {
  const filterBar = document.getElementById("search-filter-bar");
  const listEl = document.getElementById("transport-results-list");
  if (!filterBar || !listEl) return;

  const f = engineState.train.filters;
  filterBar.innerHTML = `
    <button type="button" class="search-filter-chip ${f.acOnly ? "active" : ""}" data-trn-filter="acOnly">
      <span class="material-symbols-rounded" aria-hidden="true">ac_unit</span> AC Only
    </button>
    <button type="button" class="search-filter-chip ${f.availableOnly ? "active" : ""}" data-trn-filter="availableOnly">
      <span class="material-symbols-rounded" aria-hidden="true">event_seat</span> Available Seats Only
    </button>
    <button type="button" class="search-filter-chip ${f.premiumOnly ? "active" : ""}" data-trn-filter="premiumOnly">
      <span class="material-symbols-rounded" aria-hidden="true">train</span> Vande Bharat / Superfast
    </button>
    <button type="button" class="search-filter-chip ${f.timeSlot === "morning" ? "active" : ""}" data-trn-time="morning">
      Morning Departure
    </button>
    <button type="button" class="search-filter-chip ${f.timeSlot === "evening" ? "active" : ""}" data-trn-time="evening">
      Evening / Night
    </button>
  `;

  filterBar.querySelectorAll("[data-trn-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-trn-filter");
      engineState.train.filters[key] = !engineState.train.filters[key];
      renderTrainFiltersAndCards();
    });
  });
  filterBar.querySelectorAll("[data-trn-time]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = btn.getAttribute("data-trn-time");
      engineState.train.filters.timeSlot =
        engineState.train.filters.timeSlot === val ? "all" : val;
      renderTrainFiltersAndCards();
    });
  });

  let results = [...engineState.train.rawResults];
  if (f.acOnly) {
    results = results.filter((t) => t.coaches.some((c) => !["SL", "2S"].includes(c.code)));
  }
  if (f.availableOnly) {
    results = results.filter((t) => t.coaches.some((c) => c.availability === "available"));
  }
  if (f.premiumOnly) {
    results = results.filter((t) =>
      ["Vande Bharat", "Superfast", "Shatabdi", "Rajdhani"].includes(t.trainType),
    );
  }
  if (f.timeSlot === "morning") results = results.filter((t) => parseHour(t.departureTime) < 12);
  if (f.timeSlot === "evening") results = results.filter((t) => parseHour(t.departureTime) >= 16);

  if (results.length === 0) {
    listEl.innerHTML = `
      <div class="empty-state">
        <span class="material-symbols-rounded" aria-hidden="true">train</span>
        <h3>No trains match the selected filters</h3>
        <p>Reset filters above to see all scheduled trains on this corridor.</p>
      </div>
    `;
    return;
  }

  listEl.innerHTML = results
    .map((trn) => {
      const visibleCoaches = f.acOnly
        ? trn.coaches.filter((c) => !["SL", "2S"].includes(c.code))
        : trn.coaches;

      return `
      <article class="train-result-card" data-train-num="${escapeHtml(trn.trainNumber)}">
        <div class="train-card-top">
          <div class="train-title-group">
            <span class="train-num-badge">${escapeHtml(trn.trainNumber)}</span>
            <h3 class="train-name-title">${escapeHtml(trn.trainName)}</h3>
            <span class="train-type-badge">${escapeHtml(trn.trainType)}</span>
          </div>
          <div class="train-days-row" aria-label="Running days">
            ${ALL_DAYS.map((day, i) => {
              const runs = Array.isArray(trn.runningDays) && trn.runningDays[i] === day;
              const fallbackRuns =
                Array.isArray(trn.runningDays) && trn.runningDays.length === 7
                  ? true
                  : (trn.runningDays || []).includes(day);
              const active = runs || fallbackRuns;
              return `<span class="train-day-pill ${active ? "runs" : ""}">${day}</span>`;
            }).join("")}
          </div>
        </div>

        <div class="train-schedule-row">
          <div class="flight-endpoint">
            <span class="flight-time">${escapeHtml(trn.departureTime)}</span>
            <span class="flight-code">${escapeHtml(trn.fromCode)}</span>
            <span class="flight-city">${escapeHtml(trn.fromStation)}</span>
          </div>

          <div class="train-track-mid">
            <span class="flight-duration">${escapeHtml(trn.durationFormatted)}</span>
            <div class="train-track-line"></div>
            <span class="train-dist-label">${escapeHtml(trn.distanceKm)} km • ${trn.stops?.length || 0} stops</span>
          </div>

          <div class="flight-endpoint align-end">
            <span class="flight-time">${escapeHtml(trn.arrivalTime)}</span>
            <span class="flight-code">${escapeHtml(trn.toCode)}</span>
            <span class="flight-city">${escapeHtml(trn.toStation)}</span>
          </div>

          <button
            type="button"
            class="view-route-btn"
            data-view-route="${escapeHtml(trn.trainNumber)}"
          >
            <span class="material-symbols-rounded" aria-hidden="true">alt_route</span>
            View Route &amp; Stops
          </button>
        </div>

        <div class="coach-strip" role="list" aria-label="Coach classes and availability">
          ${visibleCoaches
            .map(
              (c) => `
            <button
              type="button"
              class="coach-card"
              role="listitem"
              data-book-train="${escapeHtml(trn.trainNumber)}"
              data-book-coach="${escapeHtml(c.code)}"
            >
              <div class="coach-card-top">
                <span class="coach-code">${escapeHtml(c.code)}</span>
                <span class="coach-price">${escapeHtml(c.formattedFare || formatINR(c.fare))}</span>
              </div>
              <span class="coach-name">${escapeHtml(c.name)}</span>
              <span class="coach-avail ${escapeHtml(c.availability || "available")}">${escapeHtml(c.status)}</span>
            </button>
          `,
            )
            .join("")}
        </div>
      </article>
    `;
    })
    .join("");

  listEl.querySelectorAll("[data-view-route]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const num = btn.getAttribute("data-view-route");
      const trainObj = results.find((t) => String(t.trainNumber) === String(num));
      if (trainObj) openRouteTimelineModal(trainObj);
    });
  });

  listEl.querySelectorAll("[data-book-train]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const num = btn.getAttribute("data-book-train");
      const coachCode = btn.getAttribute("data-book-coach");
      const trainObj = results.find((t) => String(t.trainNumber) === String(num));
      const coachObj = trainObj?.coaches.find((c) => c.code === coachCode) || trainObj?.coaches[0];
      if (trainObj && coachObj) openTrainCheckout(trainObj, coachObj);
    });
  });
}

// ---------------------------------------------------------------------------
// 8. Interactive Train Route & Stops Vertical Timeline Modal / Bottom Sheet
// ---------------------------------------------------------------------------
export function openRouteTimelineModal(train) {
  engineState.activeRouteTrain = train;
  const titleEl = document.getElementById("route-modal-title");
  const subEl = document.getElementById("route-modal-subtitle");
  const summaryEl = document.getElementById("route-summary-banner");
  const listEl = document.getElementById("route-timeline-list");

  if (titleEl) titleEl.textContent = `${train.trainNumber} — ${train.trainName}`;
  if (subEl) subEl.textContent = `${train.trainType} • Full station-by-station schedule & halts`;
  if (summaryEl) {
    summaryEl.innerHTML = `
      <div>
        <strong>${escapeHtml(train.fromStation)} (${escapeHtml(train.fromCode)}) → ${escapeHtml(train.toStation)} (${escapeHtml(train.toCode)})</strong>
        <span>Runs from ${escapeHtml(train.fromCode)} at ${escapeHtml(train.departureTime)} to ${escapeHtml(train.toCode)} at ${escapeHtml(train.arrivalTime)}</span>
      </div>
      <div>
        <strong>${escapeHtml(train.distanceKm)} km</strong>
        <span>${escapeHtml(train.durationFormatted)} • ${train.stops.length} stations</span>
      </div>
    `;
  }

  if (listEl) {
    listEl.innerHTML = (train.stops || [])
      .map((st, idx, arr) => {
        const isFirst = idx === 0;
        const isLast = idx === arr.length - 1;
        const cls = isFirst ? "is-origin" : isLast ? "is-destination" : "";
        return `
        <div class="route-stop-item ${cls}">
          <div class="route-stop-rail">
            <span class="route-stop-dot"></span>
          </div>
          <div class="route-stop-main">
            <strong>
              ${escapeHtml(st.stationName)}
              <span class="route-stop-code">${escapeHtml(st.stationCode)}</span>
            </strong>
            <div class="route-stop-meta">
              <span>Day ${st.dayNumber}</span>
              <span>•</span>
              <span>${st.distanceKm} km</span>
              <span>•</span>
              <span>${st.haltMins > 0 ? `${st.haltMins} min halt` : isFirst ? "Originating Station" : "Final Destination"}</span>
              <span>•</span>
              <span>${escapeHtml(st.platform)}</span>
            </div>
          </div>
          <div class="route-stop-times">
            <strong>${isFirst ? escapeHtml(st.departureTime) : escapeHtml(st.arrivalTime)}</strong>
            <span>${isFirst ? "Departs" : isLast ? "Arrives" : `Dep ${escapeHtml(st.departureTime)}`}</span>
          </div>
        </div>
      `;
      })
      .join("");
  }

  window.TripzyApp?.openModal?.("route-modal");
}

// ---------------------------------------------------------------------------
// 9. Unified Multi-Mode Checkout Triggers (Flight & Train)
// ---------------------------------------------------------------------------
function openFlightCheckout(flight) {
  const meta = engineState.flight.lastSearchMeta || {};
  const { adults, children, infants, cabinClass, tripType } = engineState.flight;
  const travelDate = meta.date || document.getElementById("flight-dep-date")?.value || defaultFutureISO(5);
  const returnDate =
    tripType === "roundtrip"
      ? meta.returnDate || document.getElementById("flight-ret-date")?.value || defaultFutureISO(9)
      : null;

  window.TripzyApp?.openUnifiedBookingModal?.({
    bookingType: "flight",
    title: `${flight.airline} ${flight.flightNumber}`,
    subtitle: `${flight.fromCode} (${flight.departureTime}) → ${flight.toCode} (${flight.arrivalTime}) • ${cabinClass}`,
    travelDate,
    returnDate,
    adults,
    children,
    infants,
    baseUnitFare: flight.displayFare,
    travelDetails: {
      airline: flight.airline,
      airlineCode: flight.airlineCode,
      flightNumber: flight.flightNumber,
      fromCode: flight.fromCode,
      fromCity: flight.fromCity,
      toCode: flight.toCode,
      toCity: flight.toCity,
      departureTime: flight.departureTime,
      arrivalTime: flight.arrivalTime,
      durationFormatted: flight.durationFormatted,
      stopInfo: flight.stopInfo,
      baggageCheckin: flight.baggageCheckin,
      baggageCabin: flight.baggageCabin,
      cabinClass,
      tripType,
    },
  });
}

function openTrainCheckout(train, coach) {
  const meta = engineState.train.lastSearchMeta || {};
  const travelDate = meta.date || document.getElementById("train-date-input")?.value || defaultFutureISO(4);
  const quota = coach.quota || meta.quota || document.getElementById("train-quota-select")?.value || "General";

  window.TripzyApp?.openUnifiedBookingModal?.({
    bookingType: "train",
    title: `${train.trainNumber} ${train.trainName}`,
    subtitle: `${train.fromCode} → ${train.toCode} • ${coach.code} (${coach.name}) • ${quota} Quota`,
    travelDate,
    returnDate: null,
    adults: 1,
    children: 0,
    infants: 0,
    baseUnitFare: coach.fare,
    travelDetails: {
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
      coachCode: coach.code,
      coachName: coach.name,
      quota,
    },
  });
}

// ---------------------------------------------------------------------------
// 10. Printable E-Ticket / PNR Voucher Renderer (Called on Step 3 Confirmed)
// ---------------------------------------------------------------------------
export function renderETicketVoucher(booking) {
  const host = document.getElementById("eticket-printable");
  if (!host || !booking) return;

  const td = booking.travelDetails || {};
  const type = booking.bookingType || "package";
  const badgeText =
    type === "train"
      ? `PNR: ${booking.pnrNumber || booking.bookingRef}`
      : booking.bookingRef;

  let routeHtml = "";
  let extraFieldsHtml = "";

  if (type === "flight") {
    routeHtml = `
      <div>
        <strong style="font-size: 1.15rem;">${escapeHtml(td.fromCode || "")} → ${escapeHtml(td.toCode || "")}</strong>
        <div style="font-size: 0.8rem; color: var(--text-muted);">
          ${escapeHtml(td.airline || "")} ${escapeHtml(td.flightNumber || "")} • ${escapeHtml(td.departureTime || "")} – ${escapeHtml(td.arrivalTime || "")}
        </div>
      </div>
      <span class="booking-status status-confirmed">E-Ticket Confirmed</span>
    `;
    extraFieldsHtml = `
      <div class="eticket-field"><span>Cabin &amp; Trip</span><strong>${escapeHtml(td.cabinClass || "Economy")} (${td.tripType === "roundtrip" ? "Round-Trip" : "One-Way"})</strong></div>
      <div class="eticket-field"><span>Seat Preference</span><strong>${escapeHtml(td.seatPreference || "Window")}</strong></div>
      <div class="eticket-field"><span>Baggage</span><strong>${escapeHtml(td.baggageCheckin || "15kg")} • ${escapeHtml(td.baggageCabin || "7kg")}</strong></div>
      <div class="eticket-field"><span>Total Paid</span><strong>${escapeHtml(booking.formattedTotal)}</strong></div>
    `;
  } else if (type === "train") {
    routeHtml = `
      <div>
        <strong style="font-size: 1.08rem;">${escapeHtml(td.trainNumber || "")} ${escapeHtml(td.trainName || "")}</strong>
        <div style="font-size: 0.8rem; color: var(--text-muted);">
          ${escapeHtml(td.fromStation || td.fromCode || "")} (${escapeHtml(td.departureTime || "")}) → ${escapeHtml(td.toStation || td.toCode || "")} (${escapeHtml(td.arrivalTime || "")})
        </div>
      </div>
      <span class="booking-status status-confirmed">CNF / Confirmed</span>
    `;
    extraFieldsHtml = `
      <div class="eticket-field"><span>Coach &amp; Seat</span><strong>${escapeHtml(td.coachAllocation || `${td.coachCode || "3A"} / Confirmed`)}</strong></div>
      <div class="eticket-field"><span>Quota &amp; Class</span><strong>${escapeHtml(td.quota || "General")} • ${escapeHtml(td.coachCode || "3A")}</strong></div>
      <div class="eticket-field"><span>Distance</span><strong>${escapeHtml(td.distanceKm || "--")} km</strong></div>
      <div class="eticket-field"><span>Total Paid</span><strong>${escapeHtml(booking.formattedTotal)}</strong></div>
    `;
  } else {
    routeHtml = `
      <div>
        <strong style="font-size: 1.08rem;">${escapeHtml(booking.packageTitle)}</strong>
        <div style="font-size: 0.8rem; color: var(--text-muted);">${escapeHtml(booking.destinationLocation)} • ${booking.durationDays} Days</div>
      </div>
      <span class="booking-status status-confirmed">Reserved</span>
    `;
    extraFieldsHtml = `
      <div class="eticket-field"><span>Guests &amp; Rooms</span><strong>${booking.adults} Adult(s)${booking.children ? `, ${booking.children} Child(ren)` : ""} • ${booking.rooms} Room(s)</strong></div>
      <div class="eticket-field"><span>Total Paid</span><strong>${escapeHtml(booking.formattedTotal)}</strong></div>
    `;
  }

  host.innerHTML = `
    <div class="eticket-header">
      <span class="eticket-header-brand">Tripzy E-Ticket</span>
      <span class="eticket-pnr-pill">${escapeHtml(badgeText)}</span>
    </div>
    <div class="eticket-body">
      <div class="eticket-route-bar">${routeHtml}</div>
      <div class="eticket-grid">
        <div class="eticket-field"><span>Lead Passenger</span><strong>${escapeHtml(booking.travelerName)}</strong></div>
        <div class="eticket-field"><span>Journey Date</span><strong>${escapeHtml(booking.travelDate)}</strong></div>
        ${extraFieldsHtml}
      </div>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// 11. Bootstrap Booking Engine
// ---------------------------------------------------------------------------
export function initBookingEngine() {
  // Tab click handlers
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      switchBookingTab(btn.getAttribute("data-tab") || "hotel");
    });
  });

  initFlightControls();
  initTrainControls();

  // Route modal "Book First Available Coach" shortcut
  document.getElementById("route-book-train-btn")?.addEventListener("click", () => {
    const trn = engineState.activeRouteTrain;
    if (!trn) return;
    window.TripzyApp?.closeModal?.("route-modal");
    const preferred =
      trn.coaches.find((c) => c.availability === "available") || trn.coaches[0];
    if (preferred) openTrainCheckout(trn, preferred);
  });

  // Printable voucher trigger
  document.getElementById("print-eticket-btn")?.addEventListener("click", () => {
    window.print();
  });

  // Expose API on window for app.js & app-shell.js coordination
  window.TripzyBookingEngine = {
    switchTab: switchBookingTab,
    executeSearch: executeMultiModeSearch,
    renderETicketVoucher,
    getActiveMode: () => engineState.activeMode,
  };

  // Initialize cleanly to Hotels tab
  switchBookingTab("hotel");
}

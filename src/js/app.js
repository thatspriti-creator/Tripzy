// ============================================================================
// Tripzy — Upgraded Full-Stack Frontend Application
// Connects all UI controls to /api/* Vercel Serverless Functions & Supabase Auth
// Features: Live search/filtering, Bottom-sheet date/guest pickers on mobile,
// Swipeable carousels, IntersectionObserver 60fps animations, Destination Detail
// modal with live price calculator, 3-step Booking modal, My Trips & Wishlist
// drawer, AI Trip Planner modal, Contact/Help inquiries, and Toast alerts.
// ============================================================================
import {
  apiFetch,
  escapeHtml,
  getAuthState,
  initAuthClient,
  onAuthChange,
  requestPasswordReset,
  resolveMediaUrl,
  signInWithEmail,
  signOutUser,
  signUpWithEmail,
} from "./supabase-client.js";
import { initAppShell } from "./app-shell.js";
import { initBookingEngine, renderETicketVoucher } from "./booking-engine.js";

// ---------------------------------------------------------------------------
// Application State
// ---------------------------------------------------------------------------
const state = {
  siteData: null,
  destinations: [],
  deals: [],
  wishlistIds: new Set(),
  bookings: [],
  activeCategory: "all",
  activeSort: "featured",
  bookingMode: "hotel",
  guests: { adults: 2, children: 0, rooms: 1 },
  dates: {
    checkin: null,
    checkout: null,
    selecting: "checkin",
    viewYear: new Date().getFullYear(),
    viewMonth: new Date().getMonth(),
  },
  selectedDestination: null,
  activeBookingContext: null,
  pendingBookingPayload: null,
  offerSlideIndex: 0,
  offerSlides: [],
  offerIntervalId: null,
};

function notifyCountsUpdated() {
  window.dispatchEvent(new CustomEvent("tripzy:counts-updated"));
}

const LOCAL_WISHLIST_KEY = "tripzy_guest_wishlist";

function formatINR(amount) {
  const safe = Math.max(0, Math.round(Number(amount) || 0));
  return `₹${safe.toLocaleString("en-IN")}`;
}

function formatShortDate(date) {
  if (!date) return "Select Date";
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function toISODate(date) {
  if (!date) return "";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function daysBetween(start, end, fallback = 5) {
  if (!start || !end) return fallback;
  const diff = Math.round(
    (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24),
  );
  return diff >= 1 && diff <= 30 ? diff : fallback;
}

function computeClientEstimate(dest, adults, children, rooms, days) {
  const baseDays = Math.max(1, Number(dest?.durationDays) || 5);
  const effectiveDays = Math.max(1, Math.min(30, Number(days) || baseDays));
  const durationFactor = Math.max(0.5, effectiveDays / baseDays);
  const perPerson = Math.round(
    (Number(dest?.priceValue) || 0) * durationFactor,
  );
  const adultSubtotal = perPerson * Math.max(1, adults);
  const childSubtotal = Math.round(perPerson * 0.5) * Math.max(0, children);
  const includedRooms = Math.max(1, Math.ceil((adults + children * 0.5) / 2));
  const extraRooms = Math.max(0, rooms - includedRooms);
  const extraRoomFee = extraRooms * Math.round(perPerson * 0.25);
  const totalAmount = adultSubtotal + childSubtotal + extraRoomFee;
  return {
    perPerson,
    adultSubtotal,
    childSubtotal,
    extraRoomFee,
    totalAmount,
    effectiveDays,
  };
}

// ---------------------------------------------------------------------------
// Toast Notifications
// ---------------------------------------------------------------------------
function showToast(message, type = "info") {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const iconMap = {
    success: "check_circle",
    error: "error",
    info: "info",
  };
  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="material-symbols-rounded" aria-hidden="true">${iconMap[type] || "info"}</span>
    <span>${escapeHtml(message)}</span>
  `;
  container.appendChild(toast);

  requestAnimationFrame(() => toast.classList.add("show"));
  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 260);
  }, 3600);
}

// ---------------------------------------------------------------------------
// Modal & Bottom-Sheet Management
// ---------------------------------------------------------------------------
function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  closeAllPopovers();
  modal.classList.add("active");
  document.body.style.overflow = "hidden";
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.classList.remove("active");
  const anyOpen = document.querySelector(
    ".modal-overlay.active, .trips-drawer-overlay.active",
  );
  if (!anyOpen) {
    document.body.style.overflow = "";
  }
}

function closeAllPopovers() {
  document.getElementById("custom-datepicker")?.classList.remove("show");
  document.getElementById("guests-popup")?.classList.remove("show");
  document.getElementById("flight-travellers-popup")?.classList.remove("show");
  document.getElementById("search-suggestions")?.classList.remove("show");
  document.getElementById("flight-from-suggestions")?.classList.remove("show");
  document.getElementById("flight-to-suggestions")?.classList.remove("show");
  document.getElementById("train-from-suggestions")?.classList.remove("show");
  document.getElementById("train-to-suggestions")?.classList.remove("show");
  document.getElementById("user-dropdown")?.classList.remove("open");
  document.getElementById("sheet-backdrop")?.classList.remove("show");
  document
    .getElementById("checkin-trigger")
    ?.setAttribute("aria-expanded", "false");
  document
    .getElementById("checkout-trigger")
    ?.setAttribute("aria-expanded", "false");
  document
    .getElementById("guests-trigger")
    ?.setAttribute("aria-expanded", "false");
  document
    .getElementById("flight-travellers-trigger")
    ?.setAttribute("aria-expanded", "false");
  document
    .getElementById("user-avatar-btn")
    ?.setAttribute("aria-expanded", "false");
}

function isMobileViewport() {
  return window.innerWidth <= 768;
}

// ---------------------------------------------------------------------------
// Navbar Pill Indicator, Sticky Scroll & Slide-out Mobile Drawer
// ---------------------------------------------------------------------------
function updateNavActivePill(activeLink) {
  const pill = document.getElementById("nav-active-pill");
  const menu = document.getElementById("nav-menu");
  if (!pill || !menu || !activeLink) return;
  const menuRect = menu.getBoundingClientRect();
  const linkRect = activeLink.getBoundingClientRect();
  if (linkRect.width === 0) return;
  pill.style.width = `${linkRect.width}px`;
  pill.style.transform = `translateX(${linkRect.left - menuRect.left - 5}px)`;
}

function initNavigation() {
  const header = document.getElementById("site-header");
  const navLinks = Array.from(document.querySelectorAll(".nav-link"));

  const syncHeaderScroll = () => {
    if (!header) return;
    header.classList.toggle("scrolled", window.scrollY > 36);
  };
  window.addEventListener("scroll", syncHeaderScroll, { passive: true });
  syncHeaderScroll();

  navLinks.forEach((link) => {
    link.addEventListener("click", () => {
      navLinks.forEach((l) => l.classList.remove("active"));
      link.classList.add("active");
      updateNavActivePill(link);
    });
  });

  // Update active pill on resize
  window.addEventListener(
    "resize",
    () => {
      const active = document.querySelector(".nav-link.active");
      if (active) updateNavActivePill(active);
    },
    { passive: true },
  );

  // Sync pill after fonts settle
  const initialActive = document.querySelector(".nav-link.active");
  if (initialActive) {
    requestAnimationFrame(() => updateNavActivePill(initialActive));
    setTimeout(() => updateNavActivePill(initialActive), 350);
  }

  // Mobile Slide-out Drawer
  const mobileBtn = document.getElementById("mobile-menu-btn");
  const drawer = document.getElementById("mobile-drawer");
  const backdrop = document.getElementById("mobile-drawer-backdrop");
  const closeBtn = document.getElementById("mobile-drawer-close");

  const setDrawerOpen = (open) => {
    drawer?.classList.toggle("open", open);
    backdrop?.classList.toggle("open", open);
    drawer?.setAttribute("aria-hidden", String(!open));
    mobileBtn?.setAttribute("aria-expanded", String(open));
    document.body.style.overflow = open ? "hidden" : "";
  };

  mobileBtn?.addEventListener("click", () => setDrawerOpen(true));
  closeBtn?.addEventListener("click", () => setDrawerOpen(false));
  backdrop?.addEventListener("click", () => setDrawerOpen(false));
  document.querySelectorAll("[data-drawer-link]").forEach((el) => {
    el.addEventListener("click", () => setDrawerOpen(false));
  });

  document.getElementById("mobile-ai-btn")?.addEventListener("click", () => {
    setDrawerOpen(false);
    openModal("ai-planner-modal");
  });
  document.getElementById("mobile-trips-btn")?.addEventListener("click", () => {
    setDrawerOpen(false);
    openTripsDrawer("bookings");
  });
  document.getElementById("mobile-auth-btn")?.addEventListener("click", () => {
    setDrawerOpen(false);
    const { user } = getAuthState();
    if (user) {
      openTripsDrawer("bookings");
    } else {
      openModal("login-modal");
    }
  });
}

// ---------------------------------------------------------------------------
// Scroll Reveal + Achievement Counters + Offer Video Auto-Pause
// ---------------------------------------------------------------------------
function initObservers() {
  const prefersReduced = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const reveals = document.querySelectorAll(".reveal");

  if (prefersReduced || typeof IntersectionObserver === "undefined") {
    reveals.forEach((el) => el.classList.add("is-visible"));
  } else {
    const revealObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            revealObs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" },
    );
    reveals.forEach((el) => revealObs.observe(el));
  }

  // Auto-pause background video when off-screen
  const offerVideo = document.getElementById("offer-bg-video");
  if (offerVideo && typeof IntersectionObserver !== "undefined") {
    const videoObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!offerVideo.src && !offerVideo.querySelector("source")) return;
          if (entry.isIntersecting) {
            offerVideo.play().catch(() => {});
          } else {
            offerVideo.pause();
          }
        });
      },
      { threshold: 0.2 },
    );
    videoObs.observe(offerVideo);
  }
}

function animateCounter(el, target, decimals = 0) {
  const prefersReduced = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (prefersReduced) {
    el.textContent = decimals > 0 ? target.toFixed(decimals) : String(target);
    return;
  }
  const duration = 1100;
  const start = performance.now();
  const tick = (now) => {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    const val = target * eased;
    el.textContent =
      decimals > 0 ? val.toFixed(decimals) : String(Math.round(val));
    if (progress < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function initAchievementObserver() {
  const section = document.getElementById("achievements");
  if (!section) return;
  let animated = false;
  const run = () => {
    if (animated) return;
    animated = true;
    section.querySelectorAll("[data-count]").forEach((el) => {
      const target = Number(el.getAttribute("data-count")) || 0;
      const decimals = Number(el.getAttribute("data-decimals")) || 0;
      animateCounter(el, target, decimals);
    });
  };
  if (typeof IntersectionObserver === "undefined") {
    run();
    return;
  }
  const obs = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        run();
        obs.disconnect();
      }
    },
    { threshold: 0.25 },
  );
  obs.observe(section);
}

// ---------------------------------------------------------------------------
// Hero Interactive Booking Bar (Tabs, Autocomplete, Datepicker, Guests)
// ---------------------------------------------------------------------------
function initHeroBookingBar() {
  // Tab switching is coordinated by booking-engine.js; keep hotel autocomplete,
  // datepicker, and rooms/guests popup wired here.

  // Live Destination Autocomplete
  const destInput = document.getElementById("dest-input");
  const suggBox = document.getElementById("search-suggestions");

  const renderSuggestions = (query) => {
    if (!suggBox) return;
    const q = query.trim().toLowerCase();
    const matches = state.destinations
      .filter(
        (d) =>
          !q ||
          d.location.toLowerCase().includes(q) ||
          d.title.toLowerCase().includes(q) ||
          d.category.toLowerCase().includes(q),
      )
      .slice(0, 6);

    if (matches.length === 0) {
      suggBox.classList.remove("show");
      return;
    }

    suggBox.innerHTML = matches
      .map(
        (d) => `
      <button type="button" class="suggestion-item" data-sugg-location="${escapeHtml(d.location)}" data-sugg-id="${d.id}">
        <span class="material-symbols-rounded" aria-hidden="true">location_on</span>
        <div>
          <strong>${escapeHtml(d.location)}</strong>
          <small>${escapeHtml(d.title)} • ${escapeHtml(d.price)}</small>
        </div>
      </button>
    `,
      )
      .join("");
    suggBox.classList.add("show");
  };

  destInput?.addEventListener("focus", () =>
    renderSuggestions(destInput.value),
  );
  destInput?.addEventListener("input", () =>
    renderSuggestions(destInput.value),
  );
  suggBox?.addEventListener("click", (e) => {
    const item = e.target.closest(".suggestion-item");
    if (!item || !destInput) return;
    destInput.value = item.getAttribute("data-sugg-location") || "";
    suggBox.classList.remove("show");
  });

  // Custom Calendar Datepicker
  const datepicker = document.getElementById("custom-datepicker");
  const checkinTrigger = document.getElementById("checkin-trigger");
  const checkoutTrigger = document.getElementById("checkout-trigger");
  const sheetBackdrop = document.getElementById("sheet-backdrop");

  const positionPopover = (popoverEl, triggerEl) => {
    if (!popoverEl) return;
    if (isMobileViewport()) {
      popoverEl.style.top = "";
      popoverEl.style.left = "";
      popoverEl.style.width = "";
      return;
    }
    if (!triggerEl) return;
    const rect = triggerEl.getBoundingClientRect();
    const width = Math.min(380, window.innerWidth - 32);
    const left = Math.max(
      16,
      Math.min(rect.left, window.innerWidth - width - 16),
    );
    const top = Math.min(rect.bottom + 8, window.innerHeight - 360);
    popoverEl.style.width = `${width}px`;
    popoverEl.style.left = `${left}px`;
    popoverEl.style.top = `${Math.max(84, top)}px`;
  };

  const openDatepicker = (mode, triggerEl) => {
    state.dates.selecting = mode;
    closeAllPopovers();
    renderCalendar();
    positionPopover(datepicker, triggerEl);
    datepicker?.classList.add("show");
    if (isMobileViewport()) sheetBackdrop?.classList.add("show");
    checkinTrigger?.setAttribute("aria-expanded", String(mode === "checkin"));
    checkoutTrigger?.setAttribute("aria-expanded", String(mode === "checkout"));
  };

  checkinTrigger?.addEventListener("click", (e) => {
    e.stopPropagation();
    openDatepicker("checkin", checkinTrigger);
  });
  checkoutTrigger?.addEventListener("click", (e) => {
    e.stopPropagation();
    openDatepicker("checkout", checkoutTrigger);
  });

  document.getElementById("cal-prev-month")?.addEventListener("click", () => {
    state.dates.viewMonth -= 1;
    if (state.dates.viewMonth < 0) {
      state.dates.viewMonth = 11;
      state.dates.viewYear -= 1;
    }
    renderCalendar();
  });

  document.getElementById("cal-next-month")?.addEventListener("click", () => {
    state.dates.viewMonth += 1;
    if (state.dates.viewMonth > 11) {
      state.dates.viewMonth = 0;
      state.dates.viewYear += 1;
    }
    renderCalendar();
  });

  document.getElementById("cal-clear-btn")?.addEventListener("click", () => {
    state.dates.checkin = null;
    state.dates.checkout = null;
    updateDateDisplays();
    renderCalendar();
  });

  document
    .getElementById("cal-done-btn")
    ?.addEventListener("click", closeAllPopovers);

  // Guests Popup / Bottom Sheet
  const guestsTrigger = document.getElementById("guests-trigger");
  const guestsPopup = document.getElementById("guests-popup");

  guestsTrigger?.addEventListener("click", (e) => {
    e.stopPropagation();
    const wasOpen = guestsPopup?.classList.contains("show");
    closeAllPopovers();
    if (!wasOpen) {
      positionPopover(guestsPopup, guestsTrigger);
      guestsPopup?.classList.add("show");
      guestsTrigger.setAttribute("aria-expanded", "true");
      if (isMobileViewport()) sheetBackdrop?.classList.add("show");
    }
  });

  guestsPopup?.addEventListener("click", (e) => {
    const btn = e.target.closest(".counter-btn");
    if (!btn) return;
    const key = btn.getAttribute("data-counter");
    const delta = Number(btn.getAttribute("data-delta")) || 0;
    if (!key || !(key in state.guests)) return;

    const limits = { adults: [1, 16], children: [0, 12], rooms: [1, 8] };
    const [min, max] = limits[key];
    state.guests[key] = Math.max(min, Math.min(max, state.guests[key] + delta));
    updateGuestsDisplay();
  });

  document
    .getElementById("guests-done-btn")
    ?.addEventListener("click", closeAllPopovers);
  sheetBackdrop?.addEventListener("click", closeAllPopovers);

  // Close popovers on outside click
  document.addEventListener("click", (e) => {
    if (
      !e.target.closest(".hero-form-container") &&
      !e.target.closest("#custom-datepicker") &&
      !e.target.closest("#guests-popup") &&
      !e.target.closest("#flight-travellers-popup") &&
      !e.target.closest(".user-area")
    ) {
      closeAllPopovers();
    }
  });

  // Hero Search Submit -> dispatches to Hotels, Flights, or Trains search engine
  const searchForm = document.getElementById("hero-search-form");
  searchForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    closeAllPopovers();
    if (window.TripzyBookingEngine?.executeSearch) {
      await window.TripzyBookingEngine.executeSearch();
    } else {
      await performLiveSearch();
    }
  });

  document.getElementById("clear-search-btn")?.addEventListener("click", () => {
    const section = document.getElementById("search-results-section");
    if (section) section.hidden = true;
    if (destInput) destInput.value = "";
  });

  updateDateDisplays();
  updateGuestsDisplay();
}

function updateDateDisplays() {
  const inEl = document.getElementById("checkin-display");
  const outEl = document.getElementById("checkout-display");
  if (inEl) inEl.textContent = formatShortDate(state.dates.checkin);
  if (outEl) outEl.textContent = formatShortDate(state.dates.checkout);
}

function updateGuestsDisplay() {
  const { adults, children, rooms } = state.guests;
  const aEl = document.getElementById("count-adults");
  const cEl = document.getElementById("count-children");
  const rEl = document.getElementById("count-rooms");
  if (aEl) aEl.textContent = String(adults);
  if (cEl) cEl.textContent = String(children);
  if (rEl) rEl.textContent = String(rooms);

  const parts = [`${adults} ${adults === 1 ? "Adult" : "Adults"}`];
  if (children > 0)
    parts.push(`${children} ${children === 1 ? "Child" : "Children"}`);
  parts.push(`${rooms} ${rooms === 1 ? "Room" : "Rooms"}`);
  const disp = document.getElementById("guests-display");
  if (disp) disp.textContent = parts.join(", ");
}

function renderCalendar() {
  const label = document.getElementById("cal-month-label");
  const grid = document.getElementById("cal-days-grid");
  if (!label || !grid) return;

  const { viewYear, viewMonth, checkin, checkout } = state.dates;
  const firstDay = new Date(viewYear, viewMonth, 1);
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const startOffset = firstDay.getDay();

  label.textContent = firstDay.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let html = "";
  for (let i = 0; i < startOffset; i += 1) {
    html += `<span></span>`;
  }

  for (let d = 1; d <= daysInMonth; d += 1) {
    const dt = new Date(viewYear, viewMonth, d);
    dt.setHours(0, 0, 0, 0);
    const disabled = dt < today;
    const isStart = checkin && dt.getTime() === checkin.getTime();
    const isEnd = checkout && dt.getTime() === checkout.getTime();
    const inRange = checkin && checkout && dt > checkin && dt < checkout;

    const cls = [
      "datepicker-day",
      isStart || isEnd ? "selected" : "",
      inRange ? "in-range" : "",
    ]
      .filter(Boolean)
      .join(" ");

    html += `<button type="button" class="${cls}" data-day="${d}" ${disabled ? "disabled" : ""}>${d}</button>`;
  }

  grid.innerHTML = html;
  grid.querySelectorAll(".datepicker-day:not(:disabled)").forEach((btn) => {
    btn.addEventListener("click", () => {
      const day = Number(btn.getAttribute("data-day"));
      const picked = new Date(viewYear, viewMonth, day);
      picked.setHours(0, 0, 0, 0);

      if (
        state.dates.selecting === "checkin" ||
        !state.dates.checkin ||
        picked < state.dates.checkin
      ) {
        state.dates.checkin = picked;
        if (state.dates.checkout && state.dates.checkout <= picked) {
          state.dates.checkout = null;
        }
        state.dates.selecting = "checkout";
      } else {
        state.dates.checkout = picked;
        state.dates.selecting = "checkin";
      }
      updateDateDisplays();
      renderCalendar();
    });
  });
}

async function performLiveSearch() {
  const destInput = document.getElementById("dest-input");
  const q = (destInput?.value || "").trim();
  const totalGuests = state.guests.adults + state.guests.children;
  const params = new URLSearchParams();
  params.set("type", "hotels");
  if (q) params.set("q", q);
  if (state.dates.checkin)
    params.set("checkin", toISODate(state.dates.checkin));
  if (state.dates.checkout)
    params.set("checkout", toISODate(state.dates.checkout));
  params.set("guests", String(totalGuests));
  params.set("sort", state.activeSort);

  const section = document.getElementById("search-results-section");
  const titleEl = document.getElementById("search-results-title");
  const metaEl = document.getElementById("search-results-meta");
  const filterBar = document.getElementById("search-filter-bar");
  const grid = document.getElementById("search-results-grid");
  const transportList = document.getElementById("transport-results-list");
  if (!section || !grid) return;

  section.hidden = false;
  if (filterBar) filterBar.hidden = true;
  if (transportList) transportList.hidden = true;
  grid.hidden = false;
  grid.innerHTML = renderSkeletonCards(3);
  section.scrollIntoView({ behavior: "smooth", block: "start" });

  try {
    const data = await apiFetch(`/api/search?${params.toString()}`);
    const list = data.results || data.destinations || [];
    if (titleEl) {
      titleEl.textContent = q
        ? `Stays & Packages for "${q}" (${list.length})`
        : `Available Holiday Packages (${list.length})`;
    }
    if (metaEl) {
      const dateStr =
        state.dates.checkin && state.dates.checkout
          ? `${formatShortDate(state.dates.checkin)} – ${formatShortDate(state.dates.checkout)}`
          : "Flexible Dates";
      metaEl.textContent = `Hotels & Packages • ${dateStr} • ${totalGuests} guest(s), ${state.guests.rooms} room(s)`;
    }

    if (list.length === 0) {
      grid.innerHTML = `
        <div class="search-no-results" style="grid-column: 1 / -1;">
          <span class="material-symbols-rounded" aria-hidden="true">travel_explore</span>
          <h3>No matching packages found</h3>
          <p>Try searching for Kashmir, Goa, Udaipur, Kerala, Leh, or Rishikesh, or use our AI Trip Planner.</p>
        </div>
      `;
    } else {
      grid.innerHTML = list
        .map((dest) => buildDestinationCardHtml(dest))
        .join("");
      bindCardInteractions(grid);
    }
  } catch (err) {
    showToast(err.message || "Search failed. Please try again.", "error");
    grid.innerHTML = "";
  }
}

// ---------------------------------------------------------------------------
// Rendering Site Data, Deals & Destinations
// ---------------------------------------------------------------------------
function renderSkeletonCards(count = 3) {
  return Array.from({ length: count })
    .map(
      () => `
    <div class="skeleton-card">
      <div class="skeleton-box skeleton-img"></div>
      <div class="skeleton-box skeleton-line"></div>
      <div class="skeleton-box skeleton-line short"></div>
    </div>
  `,
    )
    .join("");
}

function renderSiteMetadata(data) {
  // Hero
  if (data.hero) {
    const heroWrapper = document.getElementById("home");
    if (heroWrapper && data.hero.backgroundImage) {
      heroWrapper.style.backgroundImage = `url('${resolveMediaUrl(data.hero.backgroundImage, "/images/hero.jpg")}')`;
    }
    const badge = document.getElementById("hero-badge-text");
    if (badge) badge.textContent = data.hero.badgeText;
    const title = document.getElementById("hero-title");
    if (title) {
      title.innerHTML = `${escapeHtml(data.hero.titleLine1)}<br />${escapeHtml(data.hero.titleLine2)}`;
    }
    const desc = document.getElementById("hero-desc");
    if (desc) desc.textContent = data.hero.description;
  }

  // Who we are
  if (data.whoWeAre) {
    const badge = document.getElementById("who-badge-text");
    if (badge) badge.textContent = data.whoWeAre.badgeText;
    const stmt = document.getElementById("who-statement");
    if (stmt && Array.isArray(data.whoWeAre.statementParts)) {
      stmt.innerHTML = data.whoWeAre.statementParts
        .map((part) =>
          part.isBlack
            ? `<span class="text-dark">${escapeHtml(part.text)}</span>`
            : escapeHtml(part.text),
        )
        .join("");
    }
  }

  // Achievements
  if (data.achievements?.items) {
    const badge = document.getElementById("achievements-badge-text");
    if (badge) badge.textContent = data.achievements.badgeText;
    const grid = document.getElementById("achievements-grid");
    if (grid) {
      grid.innerHTML = data.achievements.items
        .map(
          (item) => `
        <article class="achievement-card">
          <div class="achievement-number">
            <span data-count="${Number(item.count)}" data-decimals="${Number(item.decimals || 0)}">0</span>
            <span class="achievement-suffix">${escapeHtml(item.suffix)}</span>
          </div>
          <p class="achievement-label">${escapeHtml(item.label)}</p>
        </article>
      `,
        )
        .join("");
      initAchievementObserver();
    }
  }

  // About Us Split
  if (data.aboutUs) {
    const badge = document.getElementById("about-us-badge");
    const title = document.getElementById("about-us-title");
    const subtitle = document.getElementById("about-us-subtitle");
    const img = document.getElementById("about-right-img");
    const stack = document.getElementById("about-cards-stack");
    if (badge) badge.textContent = data.aboutUs.badgeText;
    if (title) title.textContent = data.aboutUs.title;
    if (subtitle) subtitle.textContent = data.aboutUs.subtitle;
    if (img && data.aboutUs.rightImage) {
      img.src = resolveMediaUrl(
        data.aboutUs.rightImage,
        "/images/about-us.jpg",
      );
    }
    if (stack && Array.isArray(data.aboutUs.cards)) {
      stack.innerHTML = data.aboutUs.cards
        .map(
          (c) => `
        <article class="about-card">
          <div class="about-icon-box">
            <span class="material-symbols-rounded" aria-hidden="true">${escapeHtml(c.icon || "public")}</span>
          </div>
          <h3 class="about-card-title">${escapeHtml(c.title)}</h3>
          <p class="about-card-desc">${escapeHtml(c.desc)}</p>
        </article>
      `,
        )
        .join("");
    }
  }

  // Testimonials
  if (data.testimonials) {
    const t = data.testimonials;
    const set = (id, text) => {
      const el = document.getElementById(id);
      if (el && text) el.textContent = text;
    };
    set("testi-badge", t.badgeText);
    set("testi-title", t.title);
    set("testi-subtitle", t.subtitle);

    if (t.featuredVideo) {
      const img = document.getElementById("testi-featured-img");
      if (img)
        img.src = resolveMediaUrl(
          t.featuredVideo.image,
          "/images/testimonial-1.jpg",
        );
      set("testi-featured-quote", t.featuredVideo.quote);
      set("testi-featured-name", t.featuredVideo.name);
      set("testi-featured-role", t.featuredVideo.role);
    }

    const stack = document.getElementById("testi-reviews-stack");
    if (stack && Array.isArray(t.reviews)) {
      stack.innerHTML = t.reviews
        .map(
          (r) => `
        <article class="review-card">
          <div class="review-content">
            <h3 class="review-heading">${escapeHtml(r.heading)}</h3>
            <p class="review-comment">${escapeHtml(r.comment)}</p>
          </div>
          <div class="review-footer">
            <div class="review-author-box">
              <img
                src="${escapeHtml(resolveMediaUrl(r.author?.avatar, "/images/testimonial-2.jpg"))}"
                alt="${escapeHtml(r.author?.name || "Traveler")}"
                class="author-avatar"
                loading="lazy"
              />
              <div>
                <div class="author-name">${escapeHtml(r.author?.name || "")}</div>
                <div class="author-role">${escapeHtml(r.author?.role || "")}</div>
              </div>
            </div>
            <div class="review-stars" aria-label="5 out of 5 stars">
              ${'<span class="material-symbols-rounded" aria-hidden="true">star</span>'.repeat(5)}
            </div>
          </div>
        </article>
      `,
        )
        .join("");
    }
  }

  // Special Offers Banner
  if (data.offerSection) {
    const slides = data.offerSection.slides || [];
    state.offerSlides = slides;
    const banner = document.getElementById("offer-banner-container");
    const poster = resolveMediaUrl(
      data.offerSection.posterImage,
      "/images/deals-1.jpg",
    );
    if (banner) banner.style.backgroundImage = `url('${poster}')`;
    renderOfferDots();
    if (slides.length > 0) {
      applyOfferSlide(0, false);
      startOfferAutoplay();
    }
  }

  // Footer
  if (data.footer) {
    const set = (id, text) => {
      const el = document.getElementById(id);
      if (el && text) el.textContent = text;
    };
    set("footer-brand", data.footer.brandName);
    set("footer-tagline", data.footer.tagline);
    set("footer-copyright", data.footer.copyright);
  }
}

function renderOfferDots() {
  const dots = document.getElementById("offer-dots");
  if (!dots) return;
  dots.innerHTML = state.offerSlides
    .map(
      (_, idx) => `
    <button
      type="button"
      class="offer-dot ${idx === state.offerSlideIndex ? "active" : ""}"
      data-offer-idx="${idx}"
      aria-label="Show offer ${idx + 1}"
      aria-selected="${idx === state.offerSlideIndex}"
    ></button>
  `,
    )
    .join("");

  dots.querySelectorAll(".offer-dot").forEach((dot) => {
    dot.addEventListener("click", () => {
      const idx = Number(dot.getAttribute("data-offer-idx")) || 0;
      applyOfferSlide(idx, true);
    });
  });
}

function applyOfferSlide(index, animate = true) {
  const slide = state.offerSlides[index];
  if (!slide) return;
  state.offerSlideIndex = index;

  const titleEl = document.getElementById("offer-title");
  const subEl = document.getElementById("offer-subtitle");
  const discEl = document.getElementById("offer-discount");

  const updateText = () => {
    if (titleEl) titleEl.textContent = slide.title;
    if (subEl) subEl.textContent = slide.subtitle;
    if (discEl) discEl.textContent = slide.discount;
    titleEl?.classList.remove("is-swapping");
    discEl?.classList.remove("is-swapping");
  };

  if (animate) {
    titleEl?.classList.add("is-swapping");
    discEl?.classList.add("is-swapping");
    setTimeout(updateText, 220);
  } else {
    updateText();
  }

  document.querySelectorAll(".offer-dot").forEach((dot, idx) => {
    dot.classList.toggle("active", idx === index);
    dot.setAttribute("aria-selected", String(idx === index));
  });
}

function startOfferAutoplay() {
  if (state.offerIntervalId) clearInterval(state.offerIntervalId);
  const prefersReduced = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (prefersReduced || state.offerSlides.length < 2) return;
  state.offerIntervalId = setInterval(() => {
    const next = (state.offerSlideIndex + 1) % state.offerSlides.length;
    applyOfferSlide(next, true);
  }, 5500);
}

function renderDeals(deals) {
  const grid = document.getElementById("deals-grid");
  if (!grid) return;

  const featured = deals.slice(0, 2);
  grid.innerHTML = featured
    .map(
      (deal) => `
    <button
      type="button"
      class="deal-card"
      data-deal-dest="${deal.destinationId || ""}"
      style="background-image: url('${escapeHtml(resolveMediaUrl(deal.bgImage, "/images/deals-1.jpg"))}')"
    >
      <div class="deal-top">
        <div class="deal-icon-circle">
          <span class="material-symbols-rounded" aria-hidden="true">percent</span>
        </div>
        <span class="deal-validity-pill">${escapeHtml(deal.validity)}</span>
      </div>
      <div class="deal-bottom">
        <span class="deal-tagline">${escapeHtml(deal.tagline)}</span>
        <div class="deal-discount">${escapeHtml(deal.discount)}</div>
        <p class="deal-desc">${escapeHtml(deal.description)}</p>
      </div>
    </button>
  `,
    )
    .join("");

  grid.querySelectorAll(".deal-card").forEach((card) => {
    card.addEventListener("click", () => {
      const destId = Number(card.getAttribute("data-deal-dest"));
      const match =
        state.destinations.find((d) => d.id === destId) ||
        state.destinations[0];
      if (match) openDestinationDetails(match.id);
    });
  });

  // Also populate All Deals modal
  const allGrid = document.getElementById("deals-all-grid");
  if (allGrid) {
    allGrid.innerHTML = deals
      .map(
        (deal) => `
      <article class="deal-all-card">
        <img
          src="${escapeHtml(resolveMediaUrl(deal.bgImage, "/images/deals-1.jpg"))}"
          alt="${escapeHtml(deal.tagline)}"
          loading="lazy"
        />
        <div class="deal-all-info">
          <span style="font-size: 0.76rem; font-weight: 700; color: var(--accent-blue);">${escapeHtml(deal.discount)} OFF • ${escapeHtml(deal.validity)}</span>
          <h4>${escapeHtml(deal.tagline)}</h4>
          <p style="font-size: 0.82rem; color: var(--text-muted);">${escapeHtml(deal.description)}</p>
          <div class="deal-all-actions">
            <button type="button" class="btn btn-outline" data-deal-view="${deal.destinationId || 1}">
              View Package
            </button>
            <button type="button" class="btn btn-primary" data-deal-book="${deal.destinationId || 1}">
              Book Now
            </button>
          </div>
        </div>
      </article>
    `,
      )
      .join("");

    allGrid.querySelectorAll("[data-deal-view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        closeModal("deals-modal");
        openDestinationDetails(Number(btn.getAttribute("data-deal-view")));
      });
    });
    allGrid.querySelectorAll("[data-deal-book]").forEach((btn) => {
      btn.addEventListener("click", () => {
        closeModal("deals-modal");
        openBookingModal(Number(btn.getAttribute("data-deal-book")));
      });
    });
  }
}

function buildDestinationCardHtml(dest) {
  const isSaved = state.wishlistIds.has(dest.id);
  const imgs = (
    dest.images && dest.images.length > 0
      ? dest.images
      : ["/images/kashmir-1.jpg"]
  ).map((img) => resolveMediaUrl(img, "/images/kashmir-1.jpg"));

  return `
    <article class="dest-card" data-dest-id="${dest.id}">
      <div class="dest-img-container">
        <div class="dest-carousel" data-carousel-id="${dest.id}">
          ${imgs
            .map(
              (src, idx) => `
            <img
              src="${escapeHtml(src)}"
              alt="${escapeHtml(dest.title)} — photo ${idx + 1}"
              loading="lazy"
              data-open-details="${dest.id}"
            />
          `,
            )
            .join("")}
        </div>
        <button
          type="button"
          class="save-btn ${isSaved ? "saved" : ""}"
          data-wishlist-toggle="${dest.id}"
          aria-label="${isSaved ? "Remove from wishlist" : "Save to wishlist"}"
          aria-pressed="${isSaved}"
        >
          <span class="material-symbols-rounded" aria-hidden="true">${isSaved ? "favorite" : "favorite_border"}</span>
        </button>
        <div class="carousel-dots" aria-hidden="true">
          ${imgs.map((_, idx) => `<span class="dot ${idx === 0 ? "active" : ""}"></span>`).join("")}
        </div>
      </div>

      <h3 class="dest-card-title" data-open-details="${dest.id}">${escapeHtml(dest.title)}</h3>

      <div class="dest-meta-row">
        <span class="dest-meta-item">
          <span class="material-symbols-rounded" aria-hidden="true">location_on</span>
          ${escapeHtml(dest.location)}
        </span>
        <span class="meta-divider">•</span>
        <span class="dest-meta-item">
          <span class="material-symbols-rounded" aria-hidden="true">schedule</span>
          ${escapeHtml(dest.duration)}
        </span>
        <span class="meta-divider">•</span>
        <span class="dest-meta-item">
          <span class="material-symbols-rounded" style="color: #f5cb44; font-variation-settings: 'FILL' 1" aria-hidden="true">star</span>
          ${escapeHtml(dest.rating)}
        </span>
      </div>

      <div class="dest-footer-row">
        <div class="dest-price-box">
          <div class="price-main">${escapeHtml(dest.price)} <span>/ person</span></div>
          <div class="price-note">${escapeHtml(dest.note)}</div>
        </div>
        <div class="dest-card-actions">
          <button type="button" class="btn view-details-btn" data-open-details="${dest.id}">
            Details
          </button>
          <button type="button" class="btn btn-primary book-now-btn" data-book-dest="${dest.id}">
            Book Now
          </button>
        </div>
      </div>
    </article>
  `;
}

function bindCardInteractions(container) {
  if (!container) return;

  // Touch-swipe carousel dot sync
  container.querySelectorAll(".dest-carousel").forEach((carousel) => {
    const dots = carousel.parentElement?.querySelectorAll(
      ".carousel-dots .dot",
    );
    if (!dots || dots.length === 0) return;

    carousel.addEventListener(
      "scroll",
      () => {
        const w = carousel.clientWidth || 1;
        const idx = Math.round(carousel.scrollLeft / w);
        dots.forEach((d, i) => d.classList.toggle("active", i === idx));
      },
      { passive: true },
    );
  });

  container.querySelectorAll("[data-open-details]").forEach((el) => {
    el.addEventListener("click", () => {
      openDestinationDetails(Number(el.getAttribute("data-open-details")));
    });
  });

  container.querySelectorAll("[data-book-dest]").forEach((el) => {
    el.addEventListener("click", () => {
      openBookingModal(Number(el.getAttribute("data-book-dest")));
    });
  });

  container.querySelectorAll("[data-wishlist-toggle]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleWishlist(Number(btn.getAttribute("data-wishlist-toggle")));
    });
  });
}

async function fetchAndRenderDestinations() {
  const grid = document.getElementById("dest-grid");
  if (!grid) return;
  grid.innerHTML = renderSkeletonCards(3);

  try {
    const params = new URLSearchParams();
    if (state.activeCategory && state.activeCategory !== "all") {
      params.set("category", state.activeCategory);
    }
    if (state.activeSort) params.set("sort", state.activeSort);

    const data = await apiFetch(`/api/destinations?${params.toString()}`);
    const list = data.destinations || [];

    if (list.length === 0) {
      grid.innerHTML = `
        <div class="search-no-results" style="grid-column: 1 / -1;">
          <span class="material-symbols-rounded" aria-hidden="true">landscape</span>
          <h3>No destinations in this category yet</h3>
          <p>Try selecting "All Destinations" to browse all available packages.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = list.map((d) => buildDestinationCardHtml(d)).join("");
    bindCardInteractions(grid);
  } catch (err) {
    showToast(err.message || "Could not load destinations.", "error");
    grid.innerHTML = "";
  }
}

function initDestinationFilters() {
  const filterContainer = document.getElementById("dest-filters");
  filterContainer?.addEventListener("click", (e) => {
    const badge = e.target.closest(".filter-badge");
    if (!badge) return;
    state.activeCategory = badge.getAttribute("data-category") || "all";
    filterContainer.querySelectorAll(".filter-badge").forEach((b) => {
      b.classList.toggle("active", b === badge);
    });
    fetchAndRenderDestinations();
  });

  const sortSelect = document.getElementById("dest-sort-select");
  sortSelect?.addEventListener("change", () => {
    state.activeSort = sortSelect.value || "featured";
    fetchAndRenderDestinations();
  });
}

// ---------------------------------------------------------------------------
// Wishlist Sync (Supabase / Preview API + Guest fallback)
// ---------------------------------------------------------------------------
function loadGuestWishlist() {
  try {
    const raw = localStorage.getItem(LOCAL_WISHLIST_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    if (Array.isArray(arr)) {
      state.wishlistIds = new Set(arr.map(Number).filter(Boolean));
    }
  } catch {
    state.wishlistIds = new Set();
  }
}

function saveGuestWishlist() {
  try {
    localStorage.setItem(
      LOCAL_WISHLIST_KEY,
      JSON.stringify(Array.from(state.wishlistIds)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

function syncWishlistButtonsUI() {
  document.querySelectorAll("[data-wishlist-toggle]").forEach((btn) => {
    const id = Number(btn.getAttribute("data-wishlist-toggle"));
    const saved = state.wishlistIds.has(id);
    btn.classList.toggle("saved", saved);
    btn.setAttribute("aria-pressed", String(saved));
    const icon = btn.querySelector(".material-symbols-rounded");
    if (icon) icon.textContent = saved ? "favorite" : "favorite_border";
  });

  if (state.selectedDestination) {
    updateDetailsWishlistButton(state.selectedDestination.id);
  }
}

function updateDetailsWishlistButton(destId) {
  const btn = document.getElementById("details-wishlist-btn");
  if (!btn) return;
  const saved = state.wishlistIds.has(destId);
  btn.innerHTML = `
    <span class="material-symbols-rounded" style="${saved ? "color:#ef4444; font-variation-settings:'FILL' 1" : ""}" aria-hidden="true">${saved ? "favorite" : "favorite_border"}</span>
    <span>${saved ? "Saved" : "Save"}</span>
  `;
}

async function toggleWishlist(destId) {
  if (!destId) return;
  const wasSaved = state.wishlistIds.has(destId);
  if (wasSaved) {
    state.wishlistIds.delete(destId);
  } else {
    state.wishlistIds.add(destId);
  }
  syncWishlistButtonsUI();
  notifyCountsUpdated();

  const { user } = getAuthState();
  if (user) {
    try {
      await apiFetch("/api/wishlists", {
        method: wasSaved ? "DELETE" : "POST",
        body: JSON.stringify({ destinationId: destId }),
      });
      showToast(
        wasSaved ? "Removed from your wishlist." : "Saved to your wishlist!",
        "success",
      );
    } catch (err) {
      // Revert on failure
      if (wasSaved) state.wishlistIds.add(destId);
      else state.wishlistIds.delete(destId);
      syncWishlistButtonsUI();
      notifyCountsUpdated();
      showToast(err.message || "Could not update wishlist.", "error");
    }
  } else {
    saveGuestWishlist();
    showToast(
      wasSaved
        ? "Removed from saved list."
        : "Saved! Sign in to sync your wishlist across devices.",
      "info",
    );
  }
}

async function syncUserData() {
  const { user } = getAuthState();
  if (!user) {
    state.bookings = [];
    loadGuestWishlist();
    syncWishlistButtonsUI();
    return;
  }

  try {
    const [wishRes, bookRes] = await Promise.all([
      apiFetch("/api/wishlists"),
      apiFetch("/api/bookings"),
    ]);
    state.wishlistIds = new Set((wishRes.destinationIds || []).map(Number));
    state.bookings = bookRes.bookings || [];
    syncWishlistButtonsUI();
  } catch (err) {
    console.warn("[Tripzy] failed to sync user data:", err);
  }
}

// ---------------------------------------------------------------------------
// Destination Detail Modal (4-Image Gallery + Live Price Calculator)
// ---------------------------------------------------------------------------
function openDestinationDetails(destId) {
  const dest = state.destinations.find((d) => d.id === destId);
  if (!dest) return;
  state.selectedDestination = dest;

  const imgs = (
    dest.images && dest.images.length > 0
      ? dest.images
      : ["/images/kashmir-1.jpg"]
  ).map((img) => resolveMediaUrl(img, "/images/kashmir-1.jpg"));

  const titleEl = document.getElementById("details-title");
  const metaEl = document.getElementById("details-meta");
  const mainImg = document.getElementById("details-main-img");
  const thumbs = document.getElementById("details-thumbs");
  const descEl = document.getElementById("details-desc");
  const basePriceEl = document.getElementById("details-base-price");
  const noteEl = document.getElementById("details-price-note");

  if (titleEl) titleEl.textContent = dest.title;
  if (metaEl) {
    metaEl.innerHTML = `
      <span><span class="material-symbols-rounded" aria-hidden="true">location_on</span>${escapeHtml(dest.location)}</span>
      <span><span class="material-symbols-rounded" aria-hidden="true">schedule</span>${escapeHtml(dest.duration)}</span>
      <span><span class="material-symbols-rounded" aria-hidden="true">calendar_month</span>${escapeHtml(dest.dateRange)}</span>
      <span><span class="material-symbols-rounded" style="color:#f5cb44;font-variation-settings:'FILL' 1" aria-hidden="true">star</span>${escapeHtml(dest.rating)}</span>
    `;
  }
  if (mainImg) {
    mainImg.src = imgs[0];
    mainImg.alt = dest.title;
  }
  if (thumbs) {
    thumbs.innerHTML = imgs
      .slice(0, 4)
      .map(
        (src, i) => `
      <button type="button" class="details-thumb-btn ${i === 0 ? "active" : ""}" data-thumb-src="${escapeHtml(src)}" aria-label="View image ${i + 1}">
        <img src="${escapeHtml(src)}" alt="${escapeHtml(dest.title)} thumbnail ${i + 1}" />
      </button>
    `,
      )
      .join("");
    thumbs.querySelectorAll(".details-thumb-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (mainImg)
          mainImg.src = btn.getAttribute("data-thumb-src") || imgs[0];
        thumbs
          .querySelectorAll(".details-thumb-btn")
          .forEach((b) => b.classList.toggle("active", b === btn));
      });
    });
  }

  if (descEl) descEl.textContent = dest.description;
  if (basePriceEl)
    basePriceEl.innerHTML = `${escapeHtml(dest.price)} <small>/ person</small>`;
  if (noteEl) noteEl.textContent = dest.note;

  const setList = (id, items, icon) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = (items || [])
      .map(
        (item) => `
      <li>
        <span class="material-symbols-rounded" aria-hidden="true">${icon}</span>
        <span>${escapeHtml(item)}</span>
      </li>
    `,
      )
      .join("");
  };
  setList("details-highlights", dest.highlights, "auto_awesome");
  setList("details-inclusions", dest.inclusions, "check_circle");
  setList("details-exclusions", dest.exclusions, "cancel");

  const itinEl = document.getElementById("details-itinerary");
  if (itinEl) {
    itinEl.innerHTML = (dest.itinerary || [])
      .map((day) => `<div class="itin-day">${escapeHtml(day)}</div>`)
      .join("");
  }

  // Initialize live calculator inputs from hero booking bar state
  const calcAdults = document.getElementById("calc-adults");
  const calcChildren = document.getElementById("calc-children");
  const calcRooms = document.getElementById("calc-rooms");
  const calcDays = document.getElementById("calc-days");
  if (calcAdults) calcAdults.value = String(state.guests.adults);
  if (calcChildren) calcChildren.value = String(state.guests.children);
  if (calcRooms) calcRooms.value = String(state.guests.rooms);
  if (calcDays) {
    calcDays.value = String(
      daysBetween(
        state.dates.checkin,
        state.dates.checkout,
        dest.durationDays || 5,
      ),
    );
  }

  updateDetailsCalculator();
  updateDetailsWishlistButton(dest.id);
  openModal("details-modal");
}

function updateDetailsCalculator() {
  const dest = state.selectedDestination;
  const breakdown = document.getElementById("details-calc-breakdown");
  if (!dest || !breakdown) return;

  const adults = Math.max(
    1,
    Number(document.getElementById("calc-adults")?.value) || 1,
  );
  const children = Math.max(
    0,
    Number(document.getElementById("calc-children")?.value) || 0,
  );
  const rooms = Math.max(
    1,
    Number(document.getElementById("calc-rooms")?.value) || 1,
  );
  const days = Math.max(
    2,
    Number(document.getElementById("calc-days")?.value) ||
      dest.durationDays ||
      5,
  );

  const est = computeClientEstimate(dest, adults, children, rooms, days);
  breakdown.innerHTML = `
    <div class="calc-row">
      <span>${adults} Adult(s) × ${formatINR(est.perPerson)}</span>
      <span>${formatINR(est.adultSubtotal)}</span>
    </div>
    ${
      children > 0
        ? `<div class="calc-row">
      <span>${children} Child(ren) (50% fare)</span>
      <span>${formatINR(est.childSubtotal)}</span>
    </div>`
        : ""
    }
    ${
      est.extraRoomFee > 0
        ? `<div class="calc-row">
      <span>Extra room supplement (${rooms} rooms)</span>
      <span>${formatINR(est.extraRoomFee)}</span>
    </div>`
        : ""
    }
    <div class="calc-row total">
      <span>Estimated Total (${est.effectiveDays} days)</span>
      <span>${formatINR(est.totalAmount)}</span>
    </div>
  `;
}

function initDetailsModal() {
  ["calc-adults", "calc-children", "calc-rooms", "calc-days"].forEach((id) => {
    document
      .getElementById(id)
      ?.addEventListener("input", updateDetailsCalculator);
  });

  document
    .getElementById("details-wishlist-btn")
    ?.addEventListener("click", () => {
      if (state.selectedDestination)
        toggleWishlist(state.selectedDestination.id);
    });

  document.getElementById("details-book-btn")?.addEventListener("click", () => {
    if (!state.selectedDestination) return;
    const adults = Math.max(
      1,
      Number(document.getElementById("calc-adults")?.value) || 2,
    );
    const children = Math.max(
      0,
      Number(document.getElementById("calc-children")?.value) || 0,
    );
    const rooms = Math.max(
      1,
      Number(document.getElementById("calc-rooms")?.value) || 1,
    );
    const days = Math.max(
      2,
      Number(document.getElementById("calc-days")?.value) || 5,
    );
    closeModal("details-modal");
    openBookingModal(state.selectedDestination.id, {
      adults,
      children,
      rooms,
      days,
    });
  });

  document
    .getElementById("details-inquire-btn")
    ?.addEventListener("click", () => {
      if (!state.selectedDestination) return;
      closeModal("details-modal");
      const inqDest = document.getElementById("inq-destination");
      if (inqDest)
        inqDest.value = `${state.selectedDestination.title} (${state.selectedDestination.location})`;
      openModal("inquiry-modal");
    });
}

// ---------------------------------------------------------------------------
// 3-Step Booking Modal (Connected to POST /api/bookings)
// ---------------------------------------------------------------------------
function setBookingStep(step) {
  [1, 2, 3].forEach((n) => {
    const pane = document.getElementById(`booking-step-${n}`);
    if (pane) pane.hidden = n !== step;
    const indicator = document.querySelector(`.booking-step[data-step="${n}"]`);
    if (indicator) {
      indicator.classList.toggle("active", n === step);
      indicator.classList.toggle("done", n < step);
    }
  });
}

function configureBookingModalFields(bookingType) {
  const daysWrap = document.getElementById("book-days-wrap");
  const prefWrap = document.getElementById("book-pref-wrap");
  const prefLabel = document.getElementById("book-pref-label");
  const prefSelect = document.getElementById("book-preference");
  const paxMetaRow = document.getElementById("book-passenger-meta-row");
  const dateLabel = document.getElementById("book-date-label");

  const isTransport = bookingType === "flight" || bookingType === "train";
  if (daysWrap) daysWrap.hidden = isTransport;
  if (prefWrap) prefWrap.hidden = !isTransport;
  if (paxMetaRow) paxMetaRow.hidden = !isTransport;

  if (dateLabel) {
    dateLabel.textContent =
      bookingType === "train" ? "Journey Date" : "Departure Date";
  }

  if (prefLabel && prefSelect) {
    if (bookingType === "train") {
      prefLabel.textContent = "Berth Preference";
      prefSelect.innerHTML = `
        <option value="Lower Berth">Lower Berth</option>
        <option value="Middle Berth">Middle Berth</option>
        <option value="Upper Berth">Upper Berth</option>
        <option value="Side Lower">Side Lower</option>
        <option value="Side Upper">Side Upper</option>
        <option value="No Preference">No Preference</option>
      `;
    } else if (bookingType === "flight") {
      prefLabel.textContent = "Seat Preference";
      prefSelect.innerHTML = `
        <option value="Window">Window Seat</option>
        <option value="Aisle">Aisle Seat</option>
        <option value="Extra Legroom">Extra Legroom</option>
        <option value="No Preference">No Preference</option>
      `;
    }
  }
}

function openUnifiedBookingModal(context) {
  state.activeBookingContext = context;
  state.selectedDestination = context.destination || null;

  const { user } = getAuthState();
  const titleEl = document.getElementById("booking-modal-title");
  const subtitle = document.getElementById("booking-pkg-subtitle");
  if (titleEl) {
    titleEl.textContent =
      context.bookingType === "flight"
        ? "Flight Booking & E-Ticket"
        : context.bookingType === "train"
          ? "Train Ticket & PNR Reservation"
          : "Complete Your Reservation";
  }
  if (subtitle) subtitle.textContent = context.subtitle || context.title || "";

  configureBookingModalFields(context.bookingType);

  const nameInput = document.getElementById("book-name");
  const emailInput = document.getElementById("book-email");
  const phoneInput = document.getElementById("book-phone");
  const dateInput = document.getElementById("book-date");
  const daysInput = document.getElementById("book-days");
  const adultsInput = document.getElementById("book-adults");
  const childrenInput = document.getElementById("book-children");
  const notesInput = document.getElementById("book-notes");

  if (nameInput) nameInput.value = user?.fullName || nameInput.value || "";
  if (emailInput) emailInput.value = user?.email || emailInput.value || "";
  if (phoneInput) phoneInput.value = user?.phone || phoneInput.value || "";

  if (dateInput) {
    dateInput.min = toISODate(new Date());
    dateInput.value =
      context.travelDate || toISODate(new Date(Date.now() + 5 * 86400000));
  }
  if (daysInput) daysInput.value = String(context.days || 5);
  if (adultsInput) adultsInput.value = String(context.adults ?? 1);
  if (childrenInput) childrenInput.value = String(context.children ?? 0);
  if (notesInput) notesInput.value = "";

  state.pendingBookingPayload = {
    rooms: context.rooms ?? state.guests.rooms ?? 1,
  };

  const err1 = document.getElementById("booking-step1-error");
  const err2 = document.getElementById("booking-step2-error");
  if (err1) err1.textContent = "";
  if (err2) err2.textContent = "";

  setBookingStep(1);
  openModal("booking-modal");
}

function openBookingModal(destId, overrides = {}) {
  const dest = state.destinations.find((d) => d.id === destId);
  if (!dest) return;

  const defaultDate =
    state.dates.checkin || new Date(Date.now() + 7 * 86400000);
  openUnifiedBookingModal({
    bookingType: "package",
    destination: dest,
    title: dest.title,
    subtitle: `${dest.title} • ${dest.location}`,
    travelDate: toISODate(defaultDate),
    days:
      overrides.days ||
      daysBetween(
        state.dates.checkin,
        state.dates.checkout,
        dest.durationDays || 5,
      ),
    adults: overrides.adults ?? state.guests.adults,
    children: overrides.children ?? state.guests.children,
    rooms: overrides.rooms ?? state.guests.rooms,
  });
}

function initBookingModal() {
  const step1Form = document.getElementById("booking-step-1");
  step1Form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const err1 = document.getElementById("booking-step1-error");
    if (err1) err1.textContent = "";

    const ctx = state.activeBookingContext;
    if (!ctx) return;

    const travelerName =
      document.getElementById("book-name")?.value.trim() || "";
    const travelerEmail =
      document.getElementById("book-email")?.value.trim() || "";
    const travelerPhone =
      document.getElementById("book-phone")?.value.trim() || "";
    const travelDate = document.getElementById("book-date")?.value || "";
    const adults = Math.max(
      1,
      Number(document.getElementById("book-adults")?.value) || 1,
    );
    const children = Math.max(
      0,
      Number(document.getElementById("book-children")?.value) || 0,
    );
    const specialNotes =
      document.getElementById("book-notes")?.value.trim() || "";
    const preference =
      document.getElementById("book-preference")?.value || "No Preference";
    const paxAge = Math.max(
      2,
      Number(document.getElementById("book-pax-age")?.value) || 28,
    );
    const paxGender =
      document.getElementById("book-pax-gender")?.value || "Other";

    if (travelerName.length < 2) {
      if (err1)
        err1.textContent = "Please enter the lead traveler's full name.";
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(travelerEmail)) {
      if (err1) err1.textContent = "Please enter a valid email address.";
      return;
    }
    if (travelerPhone.replace(/\D/g, "").length < 7) {
      if (err1) err1.textContent = "Please enter a valid contact phone number.";
      return;
    }
    if (!travelDate) {
      if (err1) err1.textContent = "Please select a journey date.";
      return;
    }

    const summary = document.getElementById("booking-summary-rows");

    // A. Flight Fare Review
    if (ctx.bookingType === "flight") {
      const td = ctx.travelDetails || {};
      const infants = Math.min(adults, Number(ctx.infants) || 0);
      const legMul = td.tripType === "roundtrip" ? 2 : 1;
      const baseFare =
        (adults * ctx.baseUnitFare +
          children * Math.round(ctx.baseUnitFare * 0.78) +
          infants * 1250) *
        legMul;
      const taxes = Math.round(baseFare * 0.12) + 399 * (adults + children);
      const total = baseFare + taxes;

      state.pendingBookingPayload = {
        bookingType: "flight",
        travelerName,
        travelerEmail,
        travelerPhone,
        travelDate,
        returnDate: ctx.returnDate || null,
        adults,
        children,
        infants,
        specialNotes,
        travelDetails: {
          ...td,
          seatPreference: preference,
          passengers: [
            { name: travelerName, age: paxAge, gender: paxGender, preference },
          ],
        },
      };

      if (summary) {
        summary.innerHTML = `
          <div class="summary-row"><span>Flight</span><strong>${escapeHtml(td.airline)} ${escapeHtml(td.flightNumber)} (${escapeHtml(td.fromCode)} → ${escapeHtml(td.toCode)})</strong></div>
          <div class="summary-row"><span>Schedule</span><strong>${escapeHtml(travelDate)} • ${escapeHtml(td.departureTime)} – ${escapeHtml(td.arrivalTime)}</strong></div>
          <div class="summary-row"><span>Cabin &amp; Seat</span><strong>${escapeHtml(td.cabinClass)} • ${escapeHtml(preference)}</strong></div>
          <div class="summary-row"><span>Passengers</span><strong>${adults} Adult(s)${children ? `, ${children} Child(ren)` : ""}${infants ? `, ${infants} Infant(s)` : ""}</strong></div>
          <div class="summary-row"><span>Base Fare</span><strong>${formatINR(baseFare)}</strong></div>
          <div class="summary-row"><span>Airport Taxes &amp; GST</span><strong>${formatINR(taxes)}</strong></div>
          <div class="summary-row total"><span>Total Payable</span><strong>${formatINR(total)}</strong></div>
        `;
      }
      setBookingStep(2);
      return;
    }

    // B. Train Fare Review
    if (ctx.bookingType === "train") {
      const td = ctx.travelDetails || {};
      const isAC = !["SL", "2S"].includes(
        String(td.coachCode || "3A").toUpperCase(),
      );
      const baseFare = Math.round(ctx.baseUnitFare * (adults + children * 0.5));
      const taxes =
        (isAC ? 60 : 20) * (adults + children) +
        (isAC ? Math.round(baseFare * 0.05) : 0);
      const total = baseFare + taxes;

      state.pendingBookingPayload = {
        bookingType: "train",
        travelerName,
        travelerEmail,
        travelerPhone,
        travelDate,
        adults,
        children,
        infants: 0,
        specialNotes,
        travelDetails: {
          ...td,
          berthPreference: preference,
          passengers: [
            { name: travelerName, age: paxAge, gender: paxGender, preference },
          ],
        },
      };

      if (summary) {
        summary.innerHTML = `
          <div class="summary-row"><span>Train</span><strong>${escapeHtml(td.trainNumber)} ${escapeHtml(td.trainName)}</strong></div>
          <div class="summary-row"><span>Route</span><strong>${escapeHtml(td.fromStation)} (${escapeHtml(td.fromCode)}) → ${escapeHtml(td.toStation)} (${escapeHtml(td.toCode)})</strong></div>
          <div class="summary-row"><span>Class &amp; Quota</span><strong>${escapeHtml(td.coachCode)} (${escapeHtml(td.coachName)}) • ${escapeHtml(td.quota)}</strong></div>
          <div class="summary-row"><span>Berth Preference</span><strong>${escapeHtml(preference)} (${adults} Adult${children ? `, ${children} Child` : ""})</strong></div>
          <div class="summary-row"><span>Ticket Base Fare</span><strong>${formatINR(baseFare)}</strong></div>
          <div class="summary-row"><span>Reservation Fee &amp; GST</span><strong>${formatINR(taxes)}</strong></div>
          <div class="summary-row total"><span>Total Payable</span><strong>${formatINR(total)}</strong></div>
        `;
      }
      setBookingStep(2);
      return;
    }

    // C. Package / Hotel Fare Review
    const dest = state.selectedDestination;
    if (!dest) return;
    const durationDays = Math.max(
      2,
      Number(document.getElementById("book-days")?.value) ||
        dest.durationDays ||
        5,
    );
    const rooms = state.pendingBookingPayload?.rooms || state.guests.rooms || 1;

    state.pendingBookingPayload = {
      bookingType: "package",
      destinationId: dest.id,
      bookingMode: "hotel",
      travelerName,
      travelerEmail,
      travelerPhone,
      travelDate,
      durationDays,
      adults,
      children,
      rooms,
      specialNotes,
    };

    const est = computeClientEstimate(
      dest,
      adults,
      children,
      rooms,
      durationDays,
    );
    if (summary) {
      summary.innerHTML = `
        <div class="summary-row"><span>Package</span><strong>${escapeHtml(dest.title)}</strong></div>
        <div class="summary-row"><span>Destination</span><strong>${escapeHtml(dest.location)}</strong></div>
        <div class="summary-row"><span>Lead Traveler</span><strong>${escapeHtml(travelerName)}</strong></div>
        <div class="summary-row"><span>Departure Date</span><strong>${escapeHtml(travelDate)} (${durationDays} days)</strong></div>
        <div class="summary-row"><span>Guests &amp; Rooms</span><strong>${adults} Adult(s)${children ? `, ${children} Child(ren)` : ""} • ${rooms} Room(s)</strong></div>
        <div class="summary-row total"><span>Validated Total</span><strong>${formatINR(est.totalAmount)}</strong></div>
      `;
    }
    setBookingStep(2);
  });

  document
    .getElementById("booking-back-btn")
    ?.addEventListener("click", () => setBookingStep(1));

  const confirmBtn = document.getElementById("booking-confirm-btn");
  confirmBtn?.addEventListener("click", async () => {
    if (!state.pendingBookingPayload) return;
    const err2 = document.getElementById("booking-step2-error");
    if (err2) err2.textContent = "";
    confirmBtn.disabled = true;
    confirmBtn.textContent = "Issuing Ticket...";

    try {
      const res = await apiFetch("/api/bookings", {
        method: "POST",
        body: JSON.stringify(state.pendingBookingPayload),
      });
      const booking = res.booking;
      const refEl = document.getElementById("confirmed-ref-id");
      const textEl = document.getElementById("confirmed-summary-text");
      if (refEl) {
        refEl.textContent =
          booking.bookingType === "train" && booking.pnrNumber
            ? `PNR: ${booking.pnrNumber}`
            : booking.bookingRef;
      }
      if (textEl) {
        textEl.textContent = `${booking.packageTitle} • ${booking.travelDate} • Total ${booking.formattedTotal}`;
      }

      renderETicketVoucher(booking);

      // Add immediately to in-memory list for My Trips drawer & mobile badge
      state.bookings.unshift(booking);
      notifyCountsUpdated();
      setBookingStep(3);
      showToast(
        booking.bookingType === "train" && booking.pnrNumber
          ? `Train ticket booked! PNR: ${booking.pnrNumber}`
          : `Booking confirmed! Reference: ${booking.bookingRef}`,
        "success",
      );
    } catch (err) {
      if (err2)
        err2.textContent = err.message || "Booking failed. Please try again.";
      showToast(err.message || "Booking could not be completed.", "error");
    } finally {
      confirmBtn.disabled = false;
      confirmBtn.innerHTML = `Confirm &amp; Issue Ticket <span class="material-symbols-rounded" aria-hidden="true">check_circle</span>`;
    }
  });

  document
    .getElementById("confirmed-view-trips-btn")
    ?.addEventListener("click", () => {
      closeModal("booking-modal");
      openTripsDrawer("bookings");
    });
}

// ---------------------------------------------------------------------------
// Auth Modal + Navbar User Menu + My Trips & Wishlist Drawer
// ---------------------------------------------------------------------------
function renderAuthStateUI(authState) {
  const loginBtn = document.getElementById("login-btn");
  const userArea = document.getElementById("user-area");
  const userNameText = document.getElementById("user-name-text");
  const dropName = document.getElementById("dropdown-user-name");
  const dropEmail = document.getElementById("dropdown-user-email");
  const dropAdmin = document.getElementById("dropdown-admin-link");
  const mobileAuthBtn = document.getElementById("mobile-auth-btn");

  const { user } = authState;
  if (user) {
    if (loginBtn) loginBtn.hidden = true;
    if (userArea) userArea.hidden = false;
    if (userNameText)
      userNameText.textContent = user.fullName?.split(" ")[0] || "Account";
    if (dropName) dropName.textContent = user.fullName || "Traveler";
    if (dropEmail) dropEmail.textContent = user.email || "";
    if (dropAdmin) dropAdmin.hidden = !user.isAdmin;
    if (mobileAuthBtn) {
      mobileAuthBtn.innerHTML = `<span class="material-symbols-rounded" aria-hidden="true">account_circle</span> ${escapeHtml(user.fullName || "My Account")}`;
    }
  } else {
    if (loginBtn) loginBtn.hidden = false;
    if (userArea) userArea.hidden = true;
    if (mobileAuthBtn) {
      mobileAuthBtn.innerHTML = `<span class="material-symbols-rounded" aria-hidden="true">login</span> Sign In / Create Account`;
    }
  }
}

function initAuthUI() {
  const loginBtn = document.getElementById("login-btn");
  const avatarBtn = document.getElementById("user-avatar-btn");
  const dropdown = document.getElementById("user-dropdown");

  loginBtn?.addEventListener("click", () => openModal("login-modal"));

  avatarBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = dropdown?.classList.toggle("open");
    avatarBtn.setAttribute("aria-expanded", String(Boolean(isOpen)));
  });

  document.getElementById("open-trips-btn")?.addEventListener("click", () => {
    closeAllPopovers();
    openTripsDrawer("bookings");
  });

  document.getElementById("logout-btn")?.addEventListener("click", async () => {
    closeAllPopovers();
    await signOutUser();
    showToast("Signed out successfully.", "info");
  });

  // Auth modal tabs
  const tabs = document.querySelectorAll(".auth-tab");
  const loginForm = document.getElementById("login-form");
  const signupForm = document.getElementById("signup-form");
  const forgotForm = document.getElementById("forgot-form");

  const switchAuthTab = (tab) => {
    tabs.forEach((t) => {
      const active = t.getAttribute("data-auth-tab") === tab;
      t.classList.toggle("active", active);
      t.setAttribute("aria-selected", String(active));
    });
    if (loginForm) loginForm.hidden = tab !== "signin";
    if (signupForm) signupForm.hidden = tab !== "signup";
    if (forgotForm) forgotForm.hidden = tab !== "forgot";
  };

  tabs.forEach((t) => {
    t.addEventListener("click", () =>
      switchAuthTab(t.getAttribute("data-auth-tab")),
    );
  });

  document.getElementById("show-forgot-btn")?.addEventListener("click", (e) => {
    e.preventDefault();
    switchAuthTab("forgot");
  });
  document
    .getElementById("back-to-login-btn")
    ?.addEventListener("click", () => {
      switchAuthTab("signin");
    });

  loginForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = document.getElementById("login-msg");
    const btn = document.getElementById("login-submit-btn");
    const email = document.getElementById("login-email")?.value.trim() || "";
    const password = document.getElementById("login-password")?.value || "";

    if (msg) {
      msg.textContent = "";
      msg.className = "auth-msg";
    }
    if (btn) btn.disabled = true;

    try {
      await signInWithEmail({ email, password });
      closeModal("login-modal");
      loginForm.reset();
      showToast("Welcome back to Tripzy!", "success");
    } catch (err) {
      if (msg) {
        msg.textContent = err.message || "Sign in failed.";
        msg.className = "auth-msg error";
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  signupForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = document.getElementById("signup-msg");
    const btn = document.getElementById("signup-submit-btn");
    const fullName = document.getElementById("signup-name")?.value.trim() || "";
    const email = document.getElementById("signup-email")?.value.trim() || "";
    const phone = document.getElementById("signup-phone")?.value.trim() || "";
    const password = document.getElementById("signup-password")?.value || "";

    if (msg) {
      msg.textContent = "";
      msg.className = "auth-msg";
    }
    if (btn) btn.disabled = true;

    try {
      const result = await signUpWithEmail({
        fullName,
        email,
        phone,
        password,
      });
      if (result.needsEmailConfirmation) {
        if (msg) {
          msg.textContent =
            "Account created! Please check your email to confirm.";
          msg.className = "auth-msg success";
        }
      } else {
        closeModal("login-modal");
        signupForm.reset();
        showToast("Account created! Welcome to Tripzy.", "success");
      }
    } catch (err) {
      if (msg) {
        msg.textContent = err.message || "Sign up failed.";
        msg.className = "auth-msg error";
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  forgotForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = document.getElementById("forgot-msg");
    const email = document.getElementById("forgot-email")?.value.trim() || "";
    try {
      const res = await requestPasswordReset(email);
      if (msg) {
        msg.textContent = res.message;
        msg.className = "auth-msg success";
      }
    } catch (err) {
      if (msg) {
        msg.textContent = err.message;
        msg.className = "auth-msg error";
      }
    }
  });
}

// My Trips & Wishlist Slide-Over Drawer
async function openTripsDrawer(initialTab = "bookings") {
  const overlay = document.getElementById("trips-drawer-overlay");
  if (!overlay) return;
  overlay.classList.add("active");
  document.body.style.overflow = "hidden";

  const { user } = getAuthState();
  const sub = document.getElementById("trips-drawer-sub");
  if (sub) {
    sub.textContent = user
      ? `Signed in as ${user.email}`
      : "Sign in to sync bookings & wishlists across devices";
  }

  if (user) {
    await syncUserData();
  }
  switchTripsTab(initialTab);
}

function closeTripsDrawer() {
  const overlay = document.getElementById("trips-drawer-overlay");
  overlay?.classList.remove("active");
  document.body.style.overflow = "";
}

function switchTripsTab(tab) {
  document.querySelectorAll(".trips-tab").forEach((btn) => {
    const active = btn.getAttribute("data-trips-tab") === tab;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", String(active));
  });
  const bookList = document.getElementById("trips-bookings-list");
  const wishList = document.getElementById("trips-wishlist-list");
  if (bookList) bookList.hidden = tab !== "bookings";
  if (wishList) wishList.hidden = tab !== "wishlist";

  renderTripsBookingsList();
  renderTripsWishlist();
}

function renderTripsBookingsList() {
  const list = document.getElementById("trips-bookings-list");
  if (!list) return;

  if (state.bookings.length === 0) {
    list.innerHTML = `
      <div class="trip-item-card" style="text-align: center; padding: 28px 16px;">
        <span class="material-symbols-rounded" style="font-size: 40px; color: #94a3b8; margin: 0 auto;" aria-hidden="true">luggage</span>
        <strong>No trips booked yet</strong>
        <p style="font-size: 0.85rem; color: var(--text-muted);">Explore destinations and reserve your first getaway to see it here.</p>
      </div>
    `;
    return;
  }

  list.innerHTML = state.bookings
    .map((b) => {
      const statusCls = `status-${String(b.status || "Confirmed").toLowerCase()}`;
      const type = b.bookingType || "package";
      const icon =
        type === "flight" ? "flight" : type === "train" ? "train" : "luggage";
      const refBadge =
        type === "train" && b.pnrNumber ? `PNR ${b.pnrNumber}` : b.bookingRef;
      const subMeta =
        type === "train"
          ? `${escapeHtml(b.destinationLocation)} • ${escapeHtml(b.travelDate)} • ${escapeHtml(b.travelDetails?.coachAllocation || b.travelDetails?.coachCode || "CNF")}`
          : type === "flight"
            ? `${escapeHtml(b.destinationLocation)} • ${escapeHtml(b.travelDate)} • ${escapeHtml(b.travelDetails?.cabinClass || "Economy")}`
            : `${escapeHtml(b.destinationLocation)} • ${escapeHtml(b.travelDate)} (${b.durationDays} days)`;

      return `
      <article class="trip-item-card">
        <div class="trip-item-top">
          <span class="booking-id-label" style="display:inline-flex;align-items:center;gap:4px;">
            <span class="material-symbols-rounded" style="font-size:15px;" aria-hidden="true">${icon}</span>
            ${escapeHtml(refBadge)}
          </span>
          <span class="booking-status ${statusCls}">${escapeHtml(b.status)}</span>
        </div>
        <strong style="font-size: 0.96rem;">${escapeHtml(b.packageTitle)}</strong>
        <p style="font-size: 0.84rem; color: var(--text-muted);">${subMeta}</p>
        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.86rem; padding-top: 6px; border-top: 1px solid #eceeef;">
          <span>${b.adults} Adult(s)${b.children ? `, ${b.children} Child(ren)` : ""}</span>
          <strong>${escapeHtml(b.formattedTotal || formatINR(b.totalAmount))}</strong>
        </div>
      </article>
    `;
    })
    .join("");
}

function renderTripsWishlist() {
  const list = document.getElementById("trips-wishlist-list");
  if (!list) return;

  const savedDests = state.destinations.filter((d) =>
    state.wishlistIds.has(d.id),
  );
  if (savedDests.length === 0) {
    list.innerHTML = `
      <div class="trip-item-card" style="text-align: center; padding: 28px 16px;">
        <span class="material-symbols-rounded" style="font-size: 40px; color: #94a3b8; margin: 0 auto;" aria-hidden="true">favorite_border</span>
        <strong>Your wishlist is empty</strong>
        <p style="font-size: 0.85rem; color: var(--text-muted);">Tap the heart icon on any destination card to save it for later.</p>
      </div>
    `;
    return;
  }

  list.innerHTML = savedDests
    .map(
      (d) => `
    <article class="wishlist-mini-card">
      <img src="${escapeHtml(resolveMediaUrl(d.images?.[0], "/images/kashmir-1.jpg"))}" alt="${escapeHtml(d.title)}" />
      <div style="flex: 1; min-width: 0;">
        <strong style="display: block; font-size: 0.9rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(d.title)}</strong>
        <span style="font-size: 0.8rem; color: var(--text-muted);">${escapeHtml(d.location)} • ${escapeHtml(d.price)}</span>
        <div style="display: flex; gap: 6px; margin-top: 6px;">
          <button type="button" class="btn btn-primary" data-wish-book="${d.id}" style="min-height: 34px; padding: 4px 12px; font-size: 0.78rem;">
            Book
          </button>
          <button type="button" class="btn btn-outline" data-wish-remove="${d.id}" style="min-height: 34px; padding: 4px 10px; font-size: 0.78rem;">
            Remove
          </button>
        </div>
      </div>
    </article>
  `,
    )
    .join("");

  list.querySelectorAll("[data-wish-book]").forEach((btn) => {
    btn.addEventListener("click", () => {
      closeTripsDrawer();
      openBookingModal(Number(btn.getAttribute("data-wish-book")));
    });
  });
  list.querySelectorAll("[data-wish-remove]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await toggleWishlist(Number(btn.getAttribute("data-wish-remove")));
      renderTripsWishlist();
    });
  });
}

function initTripsDrawer() {
  document
    .getElementById("close-trips-drawer")
    ?.addEventListener("click", closeTripsDrawer);
  document
    .getElementById("trips-drawer-overlay")
    ?.addEventListener("click", (e) => {
      if (e.target.id === "trips-drawer-overlay") closeTripsDrawer();
    });
  document.querySelectorAll(".trips-tab").forEach((btn) => {
    btn.addEventListener("click", () =>
      switchTripsTab(btn.getAttribute("data-trips-tab")),
    );
  });
}

// ---------------------------------------------------------------------------
// AI Trip Planner Modal (Connected to POST /api/ai-planner)
// ---------------------------------------------------------------------------
function initAiPlannerModal() {
  document
    .getElementById("open-ai-planner-nav")
    ?.addEventListener("click", () => openModal("ai-planner-modal"));
  document
    .getElementById("open-ai-planner-hero")
    ?.addEventListener("click", () => openModal("ai-planner-modal"));

  const form = document.getElementById("ai-planner-form");
  const output = document.getElementById("ai-plan-output");
  const errEl = document.getElementById("ai-planner-error");
  const btn = document.getElementById("ai-generate-btn");

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (errEl) errEl.textContent = "";
    if (output) {
      output.hidden = false;
      output.innerHTML = `
        <div class="skeleton-card">
          <div class="skeleton-box skeleton-line"></div>
          <div class="skeleton-box skeleton-line short"></div>
          <div class="skeleton-box skeleton-line"></div>
        </div>
      `;
    }
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Crafting your itinerary...";
    }

    try {
      const payload = {
        travelType:
          document.getElementById("ai-travel-type")?.value || "mountains",
        budget: document.getElementById("ai-budget")?.value || "mid",
        days: Number(document.getElementById("ai-days")?.value) || 5,
        travelers: Number(document.getElementById("ai-travelers")?.value) || 2,
        preferences:
          document.getElementById("ai-preferences")?.value.trim() || "",
      };

      const data = await apiFetch("/api/ai-planner", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      const plan = data.plan;
      const matched = data.matchedPackages || [];

      if (output) {
        output.hidden = false;
        output.innerHTML = `
          <div class="ai-plan-banner">
            <h4>${escapeHtml(plan.tripTitle)}</h4>
            <p>${escapeHtml(plan.summary)}</p>
            <div style="display: flex; flex-wrap: wrap; gap: 14px; margin-top: 10px; font-size: 0.82rem; color: var(--accent-gold);">
              <span>Est. Budget: ${formatINR(plan.estimatedBudgetPerPersonINR)} / person</span>
              ${plan.bestTimeToVisit ? `<span>Best Season: ${escapeHtml(plan.bestTimeToVisit)}</span>` : ""}
            </div>
          </div>

          <div style="display: flex; flex-direction: column; gap: 10px;">
            ${(plan.days || [])
              .map(
                (day) => `
              <div class="ai-day-card">
                <h5>Day ${Number(day.day)}: ${escapeHtml(day.title)}</h5>
                <div class="ai-day-slots">
                  <div><strong>Morning:</strong> ${escapeHtml(day.morning)}</div>
                  <div><strong>Afternoon:</strong> ${escapeHtml(day.afternoon)}</div>
                  <div><strong>Evening:</strong> ${escapeHtml(day.evening)}</div>
                  ${day.localDish ? `<div><strong>Must Try:</strong> ${escapeHtml(day.localDish)}</div>` : ""}
                </div>
              </div>
            `,
              )
              .join("")}
          </div>

          ${
            matched.length > 0
              ? `
            <div>
              <h4 style="font-size: 1.05rem; margin-bottom: 10px;">Matching Tripzy Packages</h4>
              <div style="display: flex; flex-direction: column; gap: 10px;">
                ${matched
                  .map(
                    (pkg) => `
                  <div class="wishlist-mini-card">
                    <img src="${escapeHtml(resolveMediaUrl(pkg.images?.[0], "/images/kashmir-1.jpg"))}" alt="${escapeHtml(pkg.title)}" />
                    <div style="flex: 1; min-width: 0;">
                      <strong style="display: block; font-size: 0.92rem;">${escapeHtml(pkg.title)}</strong>
                      <span style="font-size: 0.82rem; color: var(--text-muted);">${escapeHtml(pkg.location)} • ${escapeHtml(pkg.duration)} • ${escapeHtml(pkg.price)}</span>
                    </div>
                    <button type="button" class="btn btn-primary" data-ai-book="${pkg.id}" style="min-height: 40px; padding: 6px 14px; font-size: 0.82rem;">
                      Book Now
                    </button>
                  </div>
                `,
                  )
                  .join("")}
              </div>
            </div>
          `
              : ""
          }
        `;

        output.querySelectorAll("[data-ai-book]").forEach((b) => {
          b.addEventListener("click", () => {
            closeModal("ai-planner-modal");
            openBookingModal(Number(b.getAttribute("data-ai-book")));
          });
        });
      }
      showToast("Your personalized itinerary is ready!", "success");
    } catch (err) {
      if (output) output.hidden = true;
      if (errEl)
        errEl.textContent = err.message || "Could not generate itinerary.";
      showToast(err.message || "AI Planner unavailable right now.", "error");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `<span class="material-symbols-rounded" aria-hidden="true">auto_awesome</span> Generate Personalized Itinerary`;
      }
    }
  });
}

// ---------------------------------------------------------------------------
// Contact, Help & Package Inquiry Forms (POST /api/inquiries) + FAQ + Chat
// ---------------------------------------------------------------------------
function initFormsAndSupport() {
  // Contact Form
  const contactForm = document.getElementById("contact-form");
  contactForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("contact-error");
    const btn = document.getElementById("contact-submit-btn");
    if (errEl) errEl.textContent = "";
    if (btn) btn.disabled = true;

    try {
      const res = await apiFetch("/api/inquiries", {
        method: "POST",
        body: JSON.stringify({
          inquiryType: "contact",
          fullName: document.getElementById("contact-name")?.value.trim(),
          email: document.getElementById("contact-email")?.value.trim(),
          phone: document.getElementById("contact-phone")?.value.trim(),
          destination: document
            .getElementById("contact-destination")
            ?.value.trim(),
          message: document.getElementById("contact-message")?.value.trim(),
        }),
      });
      contactForm.reset();
      showToast(
        `Inquiry received (${res.referenceId}). Our team will reply shortly!`,
        "success",
      );
    } catch (err) {
      if (errEl) errEl.textContent = err.message;
      showToast(err.message || "Please check your inquiry fields.", "error");
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  // Help Category Buttons
  const helpCats = document.getElementById("help-category-list");
  const helpCatInput = document.getElementById("help-category-input");
  helpCats?.addEventListener("click", (e) => {
    const btn = e.target.closest(".help-cat-btn");
    if (!btn) return;
    helpCats
      .querySelectorAll(".help-cat-btn")
      .forEach((b) => b.classList.toggle("active", b === btn));
    if (helpCatInput)
      helpCatInput.value = btn.getAttribute("data-help-cat") || "General";
  });

  // Help Support Form
  const helpForm = document.getElementById("help-form");
  helpForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("help-error");
    const btn = document.getElementById("help-submit-btn");
    if (errEl) errEl.textContent = "";
    if (btn) btn.disabled = true;

    try {
      const res = await apiFetch("/api/inquiries", {
        method: "POST",
        body: JSON.stringify({
          inquiryType: "support",
          category: helpCatInput?.value || "General",
          fullName: document.getElementById("help-name")?.value.trim(),
          email: document.getElementById("help-email")?.value.trim(),
          bookingRef: document.getElementById("help-booking-ref")?.value.trim(),
          message: document.getElementById("help-message")?.value.trim(),
        }),
      });
      helpForm.reset();
      showToast(`Support ticket logged (${res.referenceId}).`, "success");
    } catch (err) {
      if (errEl) errEl.textContent = err.message;
      showToast(err.message || "Could not submit ticket.", "error");
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  // Package Inquiry Modal Form
  const inqForm = document.getElementById("inquiry-form");
  inqForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("inq-error");
    const btn = document.getElementById("inq-submit-btn");
    if (errEl) errEl.textContent = "";
    if (btn) btn.disabled = true;

    try {
      const res = await apiFetch("/api/inquiries", {
        method: "POST",
        body: JSON.stringify({
          inquiryType: "package",
          destination: document.getElementById("inq-destination")?.value.trim(),
          fullName: document.getElementById("inq-name")?.value.trim(),
          email: document.getElementById("inq-email")?.value.trim(),
          phone: document.getElementById("inq-phone")?.value.trim(),
          message: document.getElementById("inq-message")?.value.trim(),
        }),
      });
      inqForm.reset();
      closeModal("inquiry-modal");
      showToast(`Package inquiry sent (${res.referenceId})!`, "success");
    } catch (err) {
      if (errEl) errEl.textContent = err.message;
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  // FAQ Accordion
  document.querySelectorAll(".faq-question").forEach((btn) => {
    btn.addEventListener("click", () => {
      const expanded = btn.getAttribute("aria-expanded") === "true";
      const answer = btn.nextElementSibling;
      btn.setAttribute("aria-expanded", String(!expanded));
      if (answer) {
        answer.style.maxHeight = !expanded
          ? `${answer.scrollHeight + 16}px`
          : "0px";
      }
    });
  });

  // Deals, Privacy, Terms, Video Testimonial triggers
  document
    .getElementById("see-all-deals-btn")
    ?.addEventListener("click", () => openModal("deals-modal"));
  document
    .getElementById("see-all-deals-mobile-btn")
    ?.addEventListener("click", () => openModal("deals-modal"));
  document
    .getElementById("open-privacy-link")
    ?.addEventListener("click", (e) => {
      e.preventDefault();
      openModal("privacy-modal");
    });
  document.getElementById("open-terms-link")?.addEventListener("click", (e) => {
    e.preventDefault();
    openModal("terms-modal");
  });
  document.getElementById("testi-play-btn")?.addEventListener("click", () => {
    showToast(
      "Featured story: Aarav explored Srinagar, Gulmarg & Dal Lake with Tripzy.",
      "info",
    );
  });

  // Modal Close Buttons & Backdrop / Escape Key
  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () =>
      closeModal(btn.getAttribute("data-close-modal")),
    );
  });
  document.querySelectorAll(".modal-overlay").forEach((overlay) => {
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closeModal(overlay.id);
    });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeAllPopovers();
      closeTripsDrawer();
      document
        .querySelectorAll(".modal-overlay.active")
        .forEach((m) => closeModal(m.id));
    }
  });

  // Concierge Chat Widget
  const chatToggle = document.getElementById("chat-widget-toggle");
  const chatPanel = document.getElementById("chat-panel");
  const chatClose = document.getElementById("chat-close-btn");
  const chatForm = document.getElementById("chat-form");
  const chatInput = document.getElementById("chat-input");
  const chatMsgs = document.getElementById("chat-messages");

  chatToggle?.addEventListener("click", () => {
    const isOpen = chatPanel?.classList.toggle("open");
    chatToggle.setAttribute("aria-expanded", String(Boolean(isOpen)));
  });
  chatClose?.addEventListener("click", () => {
    chatPanel?.classList.remove("open");
    chatToggle?.setAttribute("aria-expanded", "false");
  });

  chatForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = (chatInput?.value || "").trim();
    if (!text || !chatMsgs) return;
    chatMsgs.insertAdjacentHTML(
      "beforeend",
      `<div class="chat-msg user">${escapeHtml(text)}</div>`,
    );
    if (chatInput) chatInput.value = "";

    const q = text.toLowerCase();
    let reply =
      "We offer curated packages across Kashmir, Goa, Udaipur, Kerala, Leh-Ladakh, Varanasi, Rishikesh, and Manali. Click any card for full itineraries or try the AI Planner!";
    if (q.includes("cancel") || q.includes("refund")) {
      reply =
        "Free cancellation and date changes are included up to 7 days before departure.";
    } else if (
      q.includes("price") ||
      q.includes("cost") ||
      q.includes("budget")
    ) {
      reply =
        "Packages start from ₹4,999/person (Varanasi) up to ₹22,000/person (Royal Udaipur) with server-validated transparent pricing.";
    } else if (q.includes("kashmir")) {
      reply =
        "Our 5-Day Kashmir Valley package starts at ₹13,999/person including Dal Lake Shikara ride, Gulmarg Gondola, and meals.";
    } else if (q.includes("goa")) {
      reply =
        "Our 7-Day Goa Culinary & Beach Journey is ₹8,500/person with beachside stays, breakfast, and Mandovi sunset cruise.";
    } else if (q.includes("admin")) {
      reply =
        "Authorized Tripzy staff can manage destinations, deals, and bookings at /admin.html.";
    }

    setTimeout(() => {
      chatMsgs.insertAdjacentHTML(
        "beforeend",
        `<div class="chat-msg bot">${escapeHtml(reply)}</div>`,
      );
      chatMsgs.scrollTop = chatMsgs.scrollHeight;
    }, 280);
  });
}

// ---------------------------------------------------------------------------
// Bootstrap Application
// ---------------------------------------------------------------------------
window.TripzyApp = {
  openModal,
  closeModal,
  closeAllPopovers,
  openTripsDrawer,
  closeTripsDrawer,
  openUnifiedBookingModal,
  performHotelSearch: performLiveSearch,
  showToast,
  setBookingMode: (mode) => {
    state.bookingMode = mode;
  },
  getCurrentUser: () => getAuthState().user,
  getCounts: () => ({
    bookings: state.bookings.length,
    wishlist: state.wishlistIds.size,
  }),
};

async function bootstrap() {
  loadGuestWishlist();
  initNavigation();
  initObservers();
  initHeroBookingBar();
  initBookingEngine();
  initDestinationFilters();
  initDetailsModal();
  initBookingModal();
  initAuthUI();
  initTripsDrawer();
  initAiPlannerModal();
  initFormsAndSupport();
  initAppShell();

  onAuthChange((authState) => {
    renderAuthStateUI(authState);
    syncUserData().then(notifyCountsUpdated);
  });

  await initAuthClient();
  notifyCountsUpdated();

  try {
    const data = await apiFetch("/api/site-data");
    state.siteData = data;
    state.destinations = data.destinations || [];
    state.deals = data.deals || [];
    renderSiteMetadata(data);
    renderDeals(state.deals);

    const destGrid = document.getElementById("dest-grid");
    if (destGrid) {
      destGrid.innerHTML = state.destinations
        .map((d) => buildDestinationCardHtml(d))
        .join("");
      bindCardInteractions(destGrid);
    }
  } catch (err) {
    console.error("[Tripzy] initial load failed:", err);
    showToast("Failed to load live travel catalog. Please refresh.", "error");
  }
}

bootstrap();

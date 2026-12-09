// ============================================================================
// Tripzy — Dual-Mode App Shell & PWA Controller
// Handles: Service Worker registration, Install App Banner + iOS Guide,
// 5-Tab Mobile Bottom Navigation Bar, Swipe-Down Bottom Sheets, Offline Pill.
// ============================================================================

let deferredInstallPrompt = null;

function isStandaloneMode() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

function isIOSDevice() {
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

// ---------------------------------------------------------------------------
// 1. Register Service Worker + In-App PWA Install Prompt
// ---------------------------------------------------------------------------
function initPWA() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
        // Non-blocking in restricted preview iframes
      });
    });
  }

  const installNavBtn = document.getElementById("pwa-install-nav-btn");
  const banner = document.getElementById("pwa-install-banner");
  const bannerInstallBtn = document.getElementById("pwa-banner-install-btn");
  const bannerCloseBtn = document.getElementById("pwa-banner-close-btn");

  if (isStandaloneMode()) {
    if (installNavBtn) installNavBtn.hidden = true;
    if (banner) banner.hidden = true;
    return;
  }

  const dismissed = sessionStorage.getItem("tripzy_pwa_banner_dismissed") === "1";

  const showInstallControls = () => {
    if (installNavBtn) installNavBtn.hidden = false;
    if (banner && !dismissed) {
      banner.hidden = false;
      requestAnimationFrame(() => banner.classList.add("visible"));
    }
  };

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    showInstallControls();
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    if (installNavBtn) installNavBtn.hidden = true;
    if (banner) {
      banner.classList.remove("visible");
      banner.hidden = true;
    }
    window.TripzyApp?.showToast?.("Tripzy installed on your device!", "success");
  });

  // Always expose Install button on iOS Safari or mobile browsers with guided fallback
  if (isIOSDevice()) {
    showInstallControls();
  } else if (window.innerWidth <= 768 && !dismissed) {
    // Subtle reveal after user settles so mobile visitors know Tripzy is installable
    setTimeout(() => {
      if (!isStandaloneMode() && installNavBtn) {
        installNavBtn.hidden = false;
      }
    }, 1200);
  }

  const triggerInstall = async () => {
    if (deferredInstallPrompt) {
      await deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice?.outcome === "accepted") {
        deferredInstallPrompt = null;
        if (banner) banner.hidden = true;
        if (installNavBtn) installNavBtn.hidden = true;
      }
      return;
    }

    // Guided modal for iOS Safari / desktop browsers without native prompt fired yet
    window.TripzyApp?.openModal?.("pwa-install-modal");
  };

  installNavBtn?.addEventListener("click", triggerInstall);
  bannerInstallBtn?.addEventListener("click", triggerInstall);
  bannerCloseBtn?.addEventListener("click", () => {
    sessionStorage.setItem("tripzy_pwa_banner_dismissed", "1");
    if (banner) {
      banner.classList.remove("visible");
      setTimeout(() => {
        banner.hidden = true;
      }, 280);
    }
  });
}

// ---------------------------------------------------------------------------
// 2. Online / Offline Connectivity Indicator
// ---------------------------------------------------------------------------
function initConnectivityIndicator() {
  const pill = document.getElementById("offline-status-pill");
  if (!pill) return;

  const update = () => {
    pill.hidden = navigator.onLine;
  };
  window.addEventListener("online", () => {
    update();
    window.TripzyApp?.showToast?.("Back online — live fares synced.", "success");
  });
  window.addEventListener("offline", update);
  update();
}

// ---------------------------------------------------------------------------
// 3. Native 5-Tab Mobile Bottom Navigation Bar
// ---------------------------------------------------------------------------
function setActiveBottomTab(tabKey) {
  document.querySelectorAll(".bottom-nav-item").forEach((btn) => {
    const active = btn.getAttribute("data-bottom-tab") === tabKey;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-current", active ? "page" : "false");
  });
}

function updateBottomNavBadges() {
  const tripsBadge = document.getElementById("bnav-trips-badge");
  const savedBadge = document.getElementById("bnav-saved-badge");
  const counts = window.TripzyApp?.getCounts?.() || { bookings: 0, wishlist: 0 };

  if (tripsBadge) {
    tripsBadge.textContent = String(counts.bookings);
    tripsBadge.hidden = counts.bookings <= 0;
  }
  if (savedBadge) {
    savedBadge.textContent = String(counts.wishlist);
    savedBadge.hidden = counts.wishlist <= 0;
  }
}

function initMobileBottomNav() {
  const nav = document.getElementById("mobile-bottom-nav");
  if (!nav) return;

  nav.addEventListener("click", (e) => {
    const btn = e.target.closest(".bottom-nav-item");
    if (!btn) return;
    const key = btn.getAttribute("data-bottom-tab");
    if (!key) return;

    setActiveBottomTab(key);

    if (key === "home") {
      window.TripzyApp?.closeTripsDrawer?.();
      document.getElementById("home")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (key === "explore") {
      window.TripzyApp?.closeTripsDrawer?.();
      const target =
        document.getElementById("search-results-section")?.hidden === false
          ? document.getElementById("search-results-section")
          : document.getElementById("destinations");
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (key === "trips") {
      window.TripzyApp?.openTripsDrawer?.("bookings");
    } else if (key === "saved") {
      window.TripzyApp?.openTripsDrawer?.("wishlist");
    } else if (key === "account") {
      window.TripzyApp?.closeTripsDrawer?.();
      const user = window.TripzyApp?.getCurrentUser?.();
      if (user) {
        window.TripzyApp?.openTripsDrawer?.("bookings");
      } else {
        window.TripzyApp?.openModal?.("login-modal");
      }
    }
  });

  // Sync active tab subtly on scroll (passive)
  window.addEventListener(
    "scroll",
    () => {
      if (window.innerWidth > 768) return;
      const destEl = document.getElementById("destinations");
      if (destEl && destEl.getBoundingClientRect().top <= 240) {
        setActiveBottomTab("explore");
      } else {
        setActiveBottomTab("home");
      }
    },
    { passive: true },
  );

  // Listen for booking/wishlist count updates
  window.addEventListener("tripzy:counts-updated", updateBottomNavBadges);
  updateBottomNavBadges();
}

// ---------------------------------------------------------------------------
// 4. Swipe-Down-To-Close Gesture for Mobile Bottom Sheets (< 768px)
// ---------------------------------------------------------------------------
function initSwipeToCloseSheets() {
  const attachSwipe = (sheetEl, onClose) => {
    if (!sheetEl) return;
    let startY = 0;
    let deltaY = 0;
    let dragging = false;

    sheetEl.addEventListener(
      "touchstart",
      (e) => {
        if (window.innerWidth > 768) return;
        const target = e.target;
        const isHandle = target.closest(".sheet-handle, .modal-sheet-handle");
        const atTop = sheetEl.scrollTop <= 2;
        if (!isHandle && !atTop) return;
        startY = e.touches[0].clientY;
        deltaY = 0;
        dragging = true;
        sheetEl.style.transition = "none";
      },
      { passive: true },
    );

    sheetEl.addEventListener(
      "touchmove",
      (e) => {
        if (!dragging) return;
        deltaY = e.touches[0].clientY - startY;
        if (deltaY > 0) {
          sheetEl.style.transform = `translateY(${Math.min(deltaY, 260)}px)`;
        }
      },
      { passive: true },
    );

    const finishDrag = () => {
      if (!dragging) return;
      dragging = false;
      sheetEl.style.transition = "";
      sheetEl.style.transform = "";
      if (deltaY > 95) {
        onClose();
      }
    };

    sheetEl.addEventListener("touchend", finishDrag, { passive: true });
    sheetEl.addEventListener("touchcancel", finishDrag, { passive: true });
  };

  // Popover sheets
  ["custom-datepicker", "guests-popup", "flight-travellers-popup"].forEach((id) => {
    attachSwipe(document.getElementById(id), () => {
      window.TripzyApp?.closeAllPopovers?.();
    });
  });

  // Modal bottom sheets
  document.querySelectorAll(".modal-overlay").forEach((overlay) => {
    const container = overlay.querySelector(".modal-container");
    attachSwipe(container, () => {
      window.TripzyApp?.closeModal?.(overlay.id);
    });
  });
}

// ---------------------------------------------------------------------------
// 5. Handle PWA Manifest Shortcut Hash Deep-Links (#home?tab=flight, etc.)
// ---------------------------------------------------------------------------
function initShortcutDeepLinks() {
  const hash = window.location.hash || "";
  if (hash.includes("tab=flight")) {
    window.TripzyBookingEngine?.switchTab?.("flight");
  } else if (hash.includes("tab=train")) {
    window.TripzyBookingEngine?.switchTab?.("train");
  } else if (hash === "#my-trips") {
    setTimeout(() => window.TripzyApp?.openTripsDrawer?.("bookings"), 400);
  }
}

export function initAppShell() {
  initPWA();
  initConnectivityIndicator();
  initMobileBottomNav();
  initSwipeToCloseSheets();
  initShortcutDeepLinks();
}

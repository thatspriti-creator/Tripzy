// ============================================================================
// Tripzy — Protected Admin Dashboard Logic (/admin.html)
// Verifies Supabase Auth (profiles.is_admin = true) or server-verified preview
// admin session, and provides full CRUD for Destinations, Travel Deals,
// Bookings status management, and Inquiries triage.
// ============================================================================
import {
  apiFetch,
  claimPreviewAdmin,
  escapeHtml,
  getAuthState,
  initAuthClient,
  onAuthChange,
  resolveMediaUrl,
  signInPreviewAdmin,
  signInWithEmail,
  signOutUser,
} from "./supabase-client.js";

const adminState = {
  destinations: [],
  deals: [],
  bookings: [],
  inquiries: [],
  activeTab: "destinations",
};

function formatINR(amount) {
  return `₹${Math.max(0, Math.round(Number(amount) || 0)).toLocaleString("en-IN")}`;
}

function showToast(message, type = "info") {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const iconMap = { success: "check_circle", error: "error", info: "info" };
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
  }, 3400);
}

function openModal(id) {
  document.getElementById(id)?.classList.add("active");
  document.body.style.overflow = "hidden";
}

function closeModal(id) {
  document.getElementById(id)?.classList.remove("active");
  document.body.style.overflow = "";
}

// ---------------------------------------------------------------------------
// Auth Gate Rendering
// ---------------------------------------------------------------------------
function updateGateUI(authState) {
  const gate = document.getElementById("admin-auth-gate");
  const workspace = document.getElementById("admin-workspace");
  const logoutBtn = document.getElementById("admin-logout-btn");
  const loginForm = document.getElementById("admin-login-form");
  const deniedBox = document.getElementById("admin-denied-box");
  const title = document.getElementById("admin-gate-title");
  const desc = document.getElementById("admin-gate-desc");
  const badge = document.getElementById("admin-gate-badge");
  const submitBtn = document.getElementById("admin-auth-submit");
  const signedInAs = document.getElementById("admin-signed-in-as");

  const { user, mode, adminSetupRequired } = authState;

  if (user && user.isAdmin) {
    if (gate) gate.hidden = true;
    if (workspace) workspace.hidden = false;
    if (logoutBtn) logoutBtn.hidden = false;
    if (signedInAs) {
      signedInAs.textContent = `Signed in as ${user.email} (${mode === "supabase" ? "Supabase RLS Verified" : "Preview Admin Session"})`;
    }
    loadAllAdminData();
    return;
  }

  if (gate) gate.hidden = false;
  if (workspace) workspace.hidden = true;
  if (logoutBtn) logoutBtn.hidden = !user;

  if (user && !user.isAdmin) {
    if (loginForm) loginForm.hidden = true;
    if (deniedBox) deniedBox.hidden = false;
    if (title) title.textContent = "Admin Privileges Required";
    if (desc)
      desc.textContent = `Signed in as ${user.email}, which is not flagged as an administrator.`;
    return;
  }

  if (loginForm) loginForm.hidden = false;
  if (deniedBox) deniedBox.hidden = true;

  if (mode === "preview" && adminSetupRequired) {
    if (badge) badge.textContent = "First-Run Admin Setup";
    if (title) title.textContent = "Create Preview Admin";
    if (desc) {
      desc.textContent =
        "Set your one-time administrator email and password (8+ characters) to unlock the dashboard. In production, Supabase profiles.is_admin enforces access.";
    }
    if (submitBtn) submitBtn.textContent = "Claim Admin & Enter Dashboard";
  } else {
    if (badge)
      badge.textContent =
        mode === "supabase" ? "Supabase Auth Protected" : "Admin Sign In";
    if (title) title.textContent = "Admin Sign In";
    if (desc) {
      desc.textContent =
        "Sign in with your verified administrator credentials to manage destinations, deals, and bookings.";
    }
    if (submitBtn) submitBtn.textContent = "Unlock Admin Dashboard";
  }
}

// ---------------------------------------------------------------------------
// Load & Render Dashboard Data
// ---------------------------------------------------------------------------
async function loadAllAdminData() {
  try {
    const [destRes, dealsRes, bookRes, inqRes] = await Promise.all([
      apiFetch("/api/destinations"),
      apiFetch("/api/deals"),
      apiFetch("/api/bookings?scope=all"),
      apiFetch("/api/inquiries"),
    ]);

    adminState.destinations = destRes.destinations || [];
    adminState.deals = dealsRes.deals || [];
    adminState.bookings = bookRes.bookings || [];
    adminState.inquiries = inqRes.inquiries || [];

    renderKPIs();
    renderDestinationsTable();
    renderDealsTable();
    renderBookingsTable();
    renderInquiriesTable();
  } catch (err) {
    showToast(err.message || "Failed to load admin data.", "error");
  }
}

function renderKPIs() {
  const confirmedRev = adminState.bookings
    .filter((b) => b.status !== "Cancelled")
    .reduce((sum, b) => sum + (Number(b.totalAmount) || 0), 0);
  const openInq = adminState.inquiries.filter(
    (i) => i.status !== "Resolved",
  ).length;

  const set = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val);
  };
  set("kpi-destinations", adminState.destinations.length);
  set("kpi-deals", adminState.deals.length);
  set("kpi-bookings", adminState.bookings.length);
  set("kpi-revenue", formatINR(confirmedRev));
  set("kpi-inquiries", openInq);
}

function renderDestinationsTable() {
  const tbody = document.getElementById("admin-dest-tbody");
  if (!tbody) return;

  if (adminState.destinations.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:24px;">No destinations yet. Click "Add Destination" to create one.</td></tr>`;
    return;
  }

  tbody.innerHTML = adminState.destinations
    .map(
      (d) => `
    <tr>
      <td><img src="${escapeHtml(resolveMediaUrl(d.images?.[0], "/images/kashmir-1.jpg"))}" alt="${escapeHtml(d.title)}" class="admin-thumb" /></td>
      <td>
        <strong>${escapeHtml(d.title)}</strong><br />
        <small style="color:var(--text-muted);">${escapeHtml(d.location)}</small>
      </td>
      <td style="text-transform:capitalize;">${escapeHtml(d.category)}</td>
      <td>${escapeHtml(d.duration)}</td>
      <td><strong>${escapeHtml(d.price)}</strong></td>
      <td>${escapeHtml(d.rating)}</td>
      <td>
        <div class="admin-row-actions">
          <button type="button" class="admin-icon-btn" data-edit-dest="${d.id}" aria-label="Edit ${escapeHtml(d.title)}">
            <span class="material-symbols-rounded" aria-hidden="true">edit</span>
          </button>
          <button type="button" class="admin-icon-btn danger" data-del-dest="${d.id}" aria-label="Delete ${escapeHtml(d.title)}">
            <span class="material-symbols-rounded" aria-hidden="true">delete</span>
          </button>
        </div>
      </td>
    </tr>
  `,
    )
    .join("");

  tbody.querySelectorAll("[data-edit-dest]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const dest = adminState.destinations.find(
        (x) => x.id === Number(btn.getAttribute("data-edit-dest")),
      );
      if (dest) openDestinationEditor(dest);
    });
  });

  tbody.querySelectorAll("[data-del-dest]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = Number(btn.getAttribute("data-del-dest"));
      try {
        await apiFetch(`/api/destinations?id=${id}`, { method: "DELETE" });
        showToast("Destination removed.", "success");
        await loadAllAdminData();
      } catch (err) {
        showToast(err.message || "Delete failed.", "error");
      }
    });
  });
}

function renderDealsTable() {
  const tbody = document.getElementById("admin-deals-tbody");
  if (!tbody) return;

  if (adminState.deals.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:24px;">No active deals yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = adminState.deals
    .map(
      (deal) => `
    <tr>
      <td><img src="${escapeHtml(resolveMediaUrl(deal.bgImage, "/images/deals-1.jpg"))}" alt="${escapeHtml(deal.tagline)}" class="admin-thumb" /></td>
      <td><strong>${escapeHtml(deal.tagline)}</strong></td>
      <td><span class="booking-status status-confirmed">${escapeHtml(deal.discount)}</span></td>
      <td>${escapeHtml(deal.description)}</td>
      <td>${escapeHtml(deal.validity)}</td>
      <td>
        <div class="admin-row-actions">
          <button type="button" class="admin-icon-btn" data-edit-deal="${deal.id}" aria-label="Edit deal">
            <span class="material-symbols-rounded" aria-hidden="true">edit</span>
          </button>
          <button type="button" class="admin-icon-btn danger" data-del-deal="${deal.id}" aria-label="Delete deal">
            <span class="material-symbols-rounded" aria-hidden="true">delete</span>
          </button>
        </div>
      </td>
    </tr>
  `,
    )
    .join("");

  tbody.querySelectorAll("[data-edit-deal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const deal = adminState.deals.find(
        (x) => x.id === Number(btn.getAttribute("data-edit-deal")),
      );
      if (deal) openDealEditor(deal);
    });
  });

  tbody.querySelectorAll("[data-del-deal]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = Number(btn.getAttribute("data-del-deal"));
      try {
        await apiFetch(`/api/deals?id=${id}`, { method: "DELETE" });
        showToast("Deal removed.", "success");
        await loadAllAdminData();
      } catch (err) {
        showToast(err.message || "Delete failed.", "error");
      }
    });
  });
}

function renderBookingsTable() {
  const tbody = document.getElementById("admin-bookings-tbody");
  if (!tbody) return;

  if (adminState.bookings.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:24px;">No bookings recorded yet. Reserve a package on the storefront to see it appear live here.</td></tr>`;
    return;
  }

  tbody.innerHTML = adminState.bookings
    .map(
      (b) => `
    <tr>
      <td><strong class="booking-id-label">${escapeHtml(b.bookingRef)}</strong></td>
      <td>
        <strong>${escapeHtml(b.travelerName)}</strong><br />
        <small style="color:var(--text-muted);">${escapeHtml(b.travelerEmail)} • ${escapeHtml(b.travelerPhone)}</small>
      </td>
      <td>
        <strong>${escapeHtml(b.packageTitle)}</strong><br />
        <small style="color:var(--text-muted);">${escapeHtml(b.destinationLocation)}</small>
      </td>
      <td>
        ${escapeHtml(b.travelDate)} (${b.durationDays}d)<br />
        <small style="color:var(--text-muted);">${b.adults} Adult(s)${b.children ? `, ${b.children} Child` : ""} • ${b.rooms} Room(s)</small>
      </td>
      <td><strong>${escapeHtml(b.formattedTotal || formatINR(b.totalAmount))}</strong></td>
      <td>
        <select class="admin-status-select" data-booking-status="${escapeHtml(b.id)}" aria-label="Booking status">
          ${["Confirmed", "Pending", "Completed", "Cancelled"]
            .map(
              (st) =>
                `<option value="${st}" ${b.status === st ? "selected" : ""}>${st}</option>`,
            )
            .join("")}
        </select>
      </td>
    </tr>
  `,
    )
    .join("");

  tbody.querySelectorAll("[data-booking-status]").forEach((sel) => {
    sel.addEventListener("change", async () => {
      const id = sel.getAttribute("data-booking-status");
      const status = sel.value;
      try {
        await apiFetch("/api/bookings", {
          method: "PATCH",
          body: JSON.stringify({ id, status }),
        });
        showToast(`Booking status updated to ${status}.`, "success");
        await loadAllAdminData();
      } catch (err) {
        showToast(err.message || "Update failed.", "error");
      }
    });
  });
}

function renderInquiriesTable() {
  const tbody = document.getElementById("admin-inquiries-tbody");
  if (!tbody) return;

  if (adminState.inquiries.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:24px;">No inquiries yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = adminState.inquiries
    .map(
      (inq) => `
    <tr>
      <td>
        <strong class="booking-id-label">${escapeHtml(inq.reference_id || inq.id)}</strong><br />
        <small style="text-transform:uppercase;color:var(--text-muted);">${escapeHtml(inq.inquiry_type || "contact")}</small>
      </td>
      <td>
        <strong>${escapeHtml(inq.full_name)}</strong><br />
        <small style="color:var(--text-muted);">${escapeHtml(inq.email)}</small>
      </td>
      <td>${escapeHtml(inq.destination || inq.category || "General")}</td>
      <td style="max-width:300px;">${escapeHtml(inq.message)}</td>
      <td>
        <select class="admin-status-select" data-inquiry-status="${escapeHtml(inq.id)}" aria-label="Inquiry status">
          ${["Open", "In Progress", "Resolved"]
            .map(
              (st) =>
                `<option value="${st}" ${inq.status === st ? "selected" : ""}>${st}</option>`,
            )
            .join("")}
        </select>
      </td>
    </tr>
  `,
    )
    .join("");

  tbody.querySelectorAll("[data-inquiry-status]").forEach((sel) => {
    sel.addEventListener("change", async () => {
      const id = sel.getAttribute("data-inquiry-status");
      const status = sel.value;
      try {
        await apiFetch("/api/inquiries", {
          method: "PATCH",
          body: JSON.stringify({ id, status }),
        });
        showToast(`Inquiry marked ${status}.`, "success");
        await loadAllAdminData();
      } catch (err) {
        showToast(err.message || "Update failed.", "error");
      }
    });
  });
}

// ---------------------------------------------------------------------------
// Editors (Destinations & Deals Modals)
// ---------------------------------------------------------------------------
function openDestinationEditor(dest = null) {
  const titleEl = document.getElementById("dest-editor-title");
  if (titleEl)
    titleEl.textContent = dest ? "Edit Destination" : "Add Destination";
  const set = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.value = val ?? "";
  };
  set("edit-dest-id", dest?.id || "");
  set("edit-dest-title", dest?.title || "");
  set("edit-dest-location", dest?.location || "");
  set("edit-dest-category", dest?.category || "mountains");
  set("edit-dest-price", dest?.priceValue || "");
  set("edit-dest-duration", dest?.duration || "5 Days / 4 Nights");
  set("edit-dest-rating", dest?.ratingValue || 4.9);
  set("edit-dest-daterange", dest?.dateRange || "Flexible Dates");
  set("edit-dest-note", dest?.note || "*including breakfast & local guide");
  set(
    "edit-dest-images",
    (dest?.images || ["/images/kashmir-1.jpg"]).join("\n"),
  );
  set("edit-dest-desc", dest?.description || "");
  set("edit-dest-highlights", (dest?.highlights || []).join("\n"));
  set("edit-dest-itinerary", (dest?.itinerary || []).join("\n"));

  const err = document.getElementById("dest-editor-error");
  if (err) err.textContent = "";
  openModal("dest-editor-modal");
}

function openDealEditor(deal = null) {
  const titleEl = document.getElementById("deal-editor-title");
  if (titleEl)
    titleEl.textContent = deal ? "Edit Travel Deal" : "Add Travel Deal";

  const select = document.getElementById("edit-deal-dest-id");
  if (select) {
    select.innerHTML =
      `<option value="">All Destinations</option>` +
      adminState.destinations
        .map(
          (d) =>
            `<option value="${d.id}" ${deal?.destinationId === d.id ? "selected" : ""}>${escapeHtml(d.location)} — ${escapeHtml(d.title)}</option>`,
        )
        .join("");
  }

  const set = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.value = val ?? "";
  };
  set("edit-deal-id", deal?.id || "");
  set("edit-deal-tagline", deal?.tagline || "");
  set("edit-deal-discount", deal?.discount || "20%");
  set("edit-deal-percent", deal?.discountPercent || 20);
  set("edit-deal-desc", deal?.description || "");
  set("edit-deal-validity", deal?.validity || "Limited Time Offer");
  set("edit-deal-bg", deal?.bgImage || "/images/deals-1.jpg");

  const err = document.getElementById("deal-editor-error");
  if (err) err.textContent = "";
  openModal("deal-editor-modal");
}

// ---------------------------------------------------------------------------
// Wire Events & Bootstrap
// ---------------------------------------------------------------------------
function initAdminHandlers() {
  // Login / First-run claim form
  document
    .getElementById("admin-login-form")
    ?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const msg = document.getElementById("admin-auth-msg");
      const submitBtn = document.getElementById("admin-auth-submit");
      const email = document.getElementById("admin-email")?.value.trim() || "";
      const password = document.getElementById("admin-password")?.value || "";
      if (msg) {
        msg.textContent = "";
        msg.className = "auth-msg";
      }
      if (submitBtn) submitBtn.disabled = true;

      try {
        const { mode, adminSetupRequired } = getAuthState();
        if (mode === "supabase") {
          await signInWithEmail({ email, password });
        } else if (adminSetupRequired) {
          await claimPreviewAdmin({ email, password });
        } else {
          await signInPreviewAdmin({ email, password });
        }
        showToast("Admin dashboard unlocked.", "success");
      } catch (err) {
        if (msg) {
          msg.textContent = err.message || "Authentication failed.";
          msg.className = "auth-msg error";
        }
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });

  const doSignOut = async () => {
    await signOutUser();
    showToast("Signed out of Admin Panel.", "info");
  };
  document
    .getElementById("admin-logout-btn")
    ?.addEventListener("click", doSignOut);
  document
    .getElementById("admin-denied-signout")
    ?.addEventListener("click", doSignOut);
  document
    .getElementById("admin-refresh-btn")
    ?.addEventListener("click", loadAllAdminData);

  // Tabs
  document.querySelectorAll("[data-admin-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.getAttribute("data-admin-tab");
      adminState.activeTab = tab;
      document.querySelectorAll("[data-admin-tab]").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", String(active));
      });
      ["destinations", "deals", "bookings", "inquiries"].forEach((name) => {
        const panel = document.getElementById(`panel-${name}`);
        if (panel) panel.hidden = name !== tab;
      });
    });
  });

  document
    .getElementById("add-dest-btn")
    ?.addEventListener("click", () => openDestinationEditor(null));
  document
    .getElementById("add-deal-btn")
    ?.addEventListener("click", () => openDealEditor(null));

  // Destination save
  document
    .getElementById("dest-editor-form")
    ?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const err = document.getElementById("dest-editor-error");
      const btn = document.getElementById("dest-editor-save");
      if (err) err.textContent = "";
      if (btn) btn.disabled = true;

      const id = document.getElementById("edit-dest-id")?.value;
      const payload = {
        id: id ? Number(id) : undefined,
        title: document.getElementById("edit-dest-title")?.value.trim(),
        location: document.getElementById("edit-dest-location")?.value.trim(),
        category: document.getElementById("edit-dest-category")?.value,
        priceValue: Number(document.getElementById("edit-dest-price")?.value),
        duration: document.getElementById("edit-dest-duration")?.value.trim(),
        ratingValue:
          Number(document.getElementById("edit-dest-rating")?.value) || 4.9,
        dateRange: document.getElementById("edit-dest-daterange")?.value.trim(),
        note: document.getElementById("edit-dest-note")?.value.trim(),
        images: document.getElementById("edit-dest-images")?.value,
        description: document.getElementById("edit-dest-desc")?.value.trim(),
        highlights: document.getElementById("edit-dest-highlights")?.value,
        itinerary: document.getElementById("edit-dest-itinerary")?.value,
      };

      try {
        await apiFetch("/api/destinations", {
          method: id ? "PUT" : "POST",
          body: JSON.stringify(payload),
        });
        closeModal("dest-editor-modal");
        showToast(
          id ? "Destination updated!" : "Destination created!",
          "success",
        );
        await loadAllAdminData();
      } catch (error) {
        if (err) err.textContent = error.message;
      } finally {
        if (btn) btn.disabled = false;
      }
    });

  // Deal save
  document
    .getElementById("deal-editor-form")
    ?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const err = document.getElementById("deal-editor-error");
      const btn = document.getElementById("deal-editor-save");
      if (err) err.textContent = "";
      if (btn) btn.disabled = true;

      const id = document.getElementById("edit-deal-id")?.value;
      const payload = {
        id: id ? Number(id) : undefined,
        tagline: document.getElementById("edit-deal-tagline")?.value.trim(),
        discount: document.getElementById("edit-deal-discount")?.value.trim(),
        discountPercent: Number(
          document.getElementById("edit-deal-percent")?.value,
        ),
        description: document.getElementById("edit-deal-desc")?.value.trim(),
        validity: document.getElementById("edit-deal-validity")?.value.trim(),
        bgImage: document.getElementById("edit-deal-bg")?.value.trim(),
        destinationId:
          document.getElementById("edit-deal-dest-id")?.value || null,
      };

      try {
        await apiFetch("/api/deals", {
          method: id ? "PUT" : "POST",
          body: JSON.stringify(payload),
        });
        closeModal("deal-editor-modal");
        showToast(id ? "Deal updated!" : "Deal created!", "success");
        await loadAllAdminData();
      } catch (error) {
        if (err) err.textContent = error.message;
      } finally {
        if (btn) btn.disabled = false;
      }
    });

  // Modal close buttons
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
}

async function bootstrapAdmin() {
  initAdminHandlers();
  onAuthChange(updateGateUI);
  const state = await initAuthClient();
  updateGateUI(state);
}

bootstrapAdmin();

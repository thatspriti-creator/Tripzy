/* ==========================================================================
   Tripzy — Complete Application Script
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  console.log("Tripzy Website Initialized.");
  loadTravelData();
  initNavigationSlider();
  initStickyNavbar();
  initSmoothNavigation();
  initTermsModal();
  initModals();
  initMobileMenu();
  initGetStarted();
  initAuthSystem();
  initSearchSystem();
  initSearchSuggestions();
  initBookingSystem();
  initInquirySystem();
  initContactForm();
  initHelpForm();
  initMyBookings();
  initFaqAccordion();
  initSeeAllDeals();
  initPrivacyPolicy();
  initTripPlanner();
  initWishlist();
  initChatWidget();
  updateAuthUI();
});

let allDestinationsData = [];
let carouselTimers = [];
let currentBookingDest = null;
let _dropdownClickHandler = null;

/* ==========================================================================
   Data Loading
   ========================================================================== */
async function loadTravelData() {
  try {
    const response = await fetch("data.json");
    if (!response.ok) throw new Error("Data fetch issue");
    const data = await response.json();

    setupHeroSection(data.hero);
    setupWhoWeAreSection(data.whoWeAre);
    setupAchievementsSection(data.achievements);
    setupDealsSection(data.deals);
    setupDestinationsSection(data.destinations);
    setupAboutSection(data.aboutUs);
    setupTestimonialsSection(data.testimonials);
    setupOfferSection(data.offerSection);
    setupFooterSection(data.footer);
  } catch (error) {
    console.error("Error loading element:", error);
  }
}

/* ==========================================================================
   Sticky Navbar
   ========================================================================== */
function initStickyNavbar() {
  const header = document.querySelector(".site-header");
  if (!header) return;
  let lastScroll = 0;
  const navMenu = header.querySelector(".nav-menu-wrapper");
  window.addEventListener("scroll", () => {
    const currentScroll = window.scrollY;
    header.classList.toggle("scrolled", currentScroll > 50);
    /* Smart hide/show nav menu pill */
    if (navMenu && currentScroll > 200) {
      if (currentScroll > lastScroll + 5) {
        navMenu.classList.add("nav-hidden");
      } else if (currentScroll < lastScroll - 5) {
        navMenu.classList.remove("nav-hidden");
      }
    } else if (navMenu) {
      navMenu.classList.remove("nav-hidden");
    }
    lastScroll = currentScroll;
  });
}

/* ==========================================================================
   Hero Section
   ========================================================================== */
function setupHeroSection(heroData) {
  if (!heroData) return;
  const wrapper = document.getElementById("hero-wrapper");
  if (wrapper)
    wrapper.style.backgroundImage = `url(${heroData.backgroundImage})`;
  const badgeTextEl = document.querySelector("#hero-badge .badge-text");
  if (badgeTextEl) badgeTextEl.textContent = heroData.badgeText;
  const titleEl = document.getElementById("hero-title");
  if (titleEl) titleEl.innerHTML = "Explore the World,<br>Your Way.";
  const descEl = document.getElementById("hero-desc");
  if (descEl) descEl.textContent = heroData.description;
  initBookingFormLogic();
}

/* ==========================================================================
   Navigation Slider
   ========================================================================== */
function initNavigationSlider() {
  const navlinks = document.querySelectorAll(".nav-link");
  const activePill = document.querySelector(".nav-active-pill");
  function updatePill(link) {
    if (!link || !activePill) return;
    activePill.style.width = `${link.offsetWidth}px`;
    activePill.style.left = `${link.offsetLeft}px`;
  }
  const defaultActive = document.querySelector(".nav-link.active");
  setTimeout(() => updatePill(defaultActive), 150);
  navlinks.forEach((link) => {
    link.addEventListener("click", () => {
      navlinks.forEach((l) => l.classList.remove("active"));
      link.classList.add("active");
      updatePill(link);
    });
  });
  window.addEventListener("resize", () =>
    updatePill(document.querySelector(".nav-link.active")),
  );
}

/* ==========================================================================
   Booking Form Logic (Tabs, Placeholder, Date Picker, Guest Counter)
   ========================================================================== */
function initBookingFormLogic() {
  initTabSlider();
  initPlaceholderAnimation();
  initCustomDatePicker();
  initGuestsPopupLogic();
  initExploreSearch();

  const today = new Date().toISOString().split("T")[0];
  ["flight-depart-date", "flight-return-date", "train-journey-date"].forEach(
    (id) => {
      const el = document.getElementById(id);
      if (el) el.setAttribute("min", today);
    },
  );

  const flightDepart = document.getElementById("flight-depart-date");
  const flightReturn = document.getElementById("flight-return-date");
  if (flightDepart && flightReturn) {
    flightDepart.addEventListener("change", () => {
      flightReturn.setAttribute("min", flightDepart.value);
      if (flightReturn.value && flightReturn.value < flightDepart.value)
        flightReturn.value = "";
    });
  }
}

function initTabSlider() {
  const tabBtns = document.querySelectorAll(".tab-btn");
  const tabActivePill = document.querySelector(".tab-active-pill");
  const flightFields = document.getElementById("flight-fields");
  const trainFields = document.getElementById("train-fields");
  function updateTabPill(tab) {
    if (!tab || !tabActivePill) return;
    tabActivePill.style.width = `${tab.offsetWidth}px`;
    tabActivePill.style.left = `${tab.offsetLeft}px`;
  }
  const defaultTab = document.querySelector(".tab-btn.active");
  setTimeout(() => updateTabPill(defaultTab), 100);
  tabBtns.forEach((tab) => {
    tab.addEventListener("click", () => {
      tabBtns.forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      updateTabPill(tab);
      const mode = tab.getAttribute("data-tab");
      /* Show/hide tab-specific fields */
      if (flightFields)
        flightFields.style.display = mode === "flight" ? "block" : "none";
      if (trainFields)
        trainFields.style.display = mode === "train" ? "block" : "none";
      /* Update explore button text */
      const exploreBtn = document.querySelector(
        ".form-explore-btn .btn-content",
      );
      if (exploreBtn) {
        const labels = {
          hotel: "Search Hotels",
          flight: "Search Flights",
          train: "Search Trains",
        };
        exploreBtn.innerHTML = `${labels[mode] || "Explore Now"}<span class="material-symbols-rounded">arrow_right_alt</span>`;
      }
    });
  });
  window.addEventListener("resize", () =>
    updateTabPill(document.querySelector(".tab-btn.active")),
  );
}

function initPlaceholderAnimation() {
  const input = document.getElementById("destination-input");
  if (!input) return;
  const places = ["Kashmir", "Ladakh", "Kerala", "Goa", "Manali"];
  let placeIdx = 0,
    charIdx = 0,
    isDeleting = false,
    typingSpeed = 150;
  function typeEffect() {
    const currentPlace = places[placeIdx];
    if (isDeleting) {
      input.placeholder = "e.g " + currentPlace.substring(0, charIdx - 1);
      charIdx--;
      typingSpeed = 75;
    } else {
      input.placeholder = "e.g " + currentPlace.substring(0, charIdx + 1);
      charIdx++;
      typingSpeed = 150;
    }
    if (!isDeleting && charIdx === currentPlace.length) {
      typingSpeed = 1500;
    } else if (isDeleting && charIdx === 0) {
      isDeleting = false;
      placeIdx = (placeIdx + 1) % places.length;
      typingSpeed = 400;
    }
    if (!isDeleting && charIdx === currentPlace.length) {
      isDeleting = true;
    }
    setTimeout(typeEffect, typingSpeed);
  }
  typeEffect();
}

function initCustomDatePicker() {
  const datepicker = document.getElementById("custom-datepicker");
  const checkinTrigger = document.getElementById("checkin-trigger");
  const checkoutTrigger = document.getElementById("checkout-trigger");
  const checkinText = document.getElementById("checkin-text");
  const checkoutText = document.getElementById("checkout-text");
  const monthYearEl = document.getElementById("calendar-month-year");
  const daysContainer = document.getElementById("datepicker-days");
  const prevBtn = document.getElementById("prev-month");
  const nextBtn = document.getElementById("next-month");
  if (!datepicker || !checkinTrigger || !daysContainer) return;

  let currentDate = new Date();
  let currentMonth = currentDate.getMonth();
  let currentYear = currentDate.getFullYear();
  let checkinDate = null;
  let checkoutDate = null;
  let activeTarget = "checkin";

  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  function formatDateStr(date) {
    if (!date) return "Select Date";
    return `${days[date.getDay()]}, ${String(date.getDate()).padStart(2, "0")} ${months[date.getMonth()]} ${date.getFullYear()}`;
  }

  checkinTrigger.addEventListener("click", (e) => {
    e.stopPropagation();
    activeTarget = "checkin";
    datepicker.classList.add("show");
    const popup = document.getElementById("guest-popup");
    if (popup) popup.classList.remove("show");
  });

  checkoutTrigger.addEventListener("click", (e) => {
    e.stopPropagation();
    activeTarget = "checkout";
    datepicker.classList.add("show");
    const popup = document.getElementById("guest-popup");
    if (popup) popup.classList.remove("show");
  });

  document.addEventListener("click", (e) => {
    if (
      !datepicker.contains(e.target) &&
      e.target !== checkinTrigger &&
      e.target !== checkoutTrigger
    ) {
      datepicker.classList.remove("show");
    }
  });

  function renderCalendar() {
    monthYearEl.textContent = `${months[currentMonth]} ${currentYear}`;
    daysContainer.innerHTML = "";
    const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay();
    const lastDay = new Date(currentYear, currentMonth + 1, 0).getDate();
    for (let i = 0; i < firstDayIndex; i++) {
      daysContainer.appendChild(document.createElement("div"));
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (let day = 1; day <= lastDay; day++) {
      const dayDiv = document.createElement("div");
      dayDiv.classList.add("datepicker-day");
      dayDiv.textContent = day;
      const thisDate = new Date(currentYear, currentMonth, day);
      if (thisDate < today) {
        dayDiv.classList.add("disabled");
      } else {
        if (checkinDate && thisDate.getTime() === checkinDate.getTime())
          dayDiv.classList.add("selected");
        if (checkoutDate && thisDate.getTime() === checkoutDate.getTime())
          dayDiv.classList.add("selected");
        if (
          checkinDate &&
          checkoutDate &&
          thisDate > checkinDate &&
          thisDate < checkoutDate
        )
          dayDiv.classList.add("in-range");
        dayDiv.addEventListener("click", (e) => {
          e.stopPropagation();
          if (activeTarget === "checkin") {
            if (checkoutDate && thisDate >= checkoutDate) {
              checkoutDate = null;
              checkoutText.textContent = "Select Date";
            }
            checkinDate = thisDate;
            checkinText.textContent = formatDateStr(checkinDate);
            activeTarget = "checkout";
          } else {
            if (checkinDate && thisDate <= checkinDate) {
              checkinDate = thisDate;
              checkinText.textContent = formatDateStr(checkinDate);
              checkoutDate = null;
              checkoutText.textContent = "Select Date";
            } else {
              checkoutDate = thisDate;
              checkoutText.textContent = formatDateStr(checkoutDate);
              datepicker.classList.remove("show");
            }
          }
          renderCalendar();
        });
      }
      daysContainer.appendChild(dayDiv);
    }
  }

  prevBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    currentMonth--;
    if (currentMonth < 0) {
      currentMonth = 11;
      currentYear--;
    }
    renderCalendar();
  });
  nextBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    currentMonth++;
    if (currentMonth > 11) {
      currentMonth = 0;
      currentYear++;
    }
    renderCalendar();
  });
  renderCalendar();
}

function initGuestsPopupLogic() {
  const trigger = document.getElementById("guests-trigger");
  const popup = document.getElementById("guest-popup");
  const applyBtn = document.getElementById("apply-guests");
  const textDisplay = document.getElementById("guests-text");
  if (!trigger || !popup || !applyBtn) return;

  let adults = 2,
    children = 0,
    rooms = 1;

  function updateUI() {
    const ac = document.getElementById("adult-count");
    const cc = document.getElementById("child-count");
    const rc = document.getElementById("room-count");
    if (ac) ac.textContent = adults;
    if (cc) cc.textContent = children;
    if (rc) rc.textContent = rooms;
  }

  trigger.addEventListener("click", (e) => {
    e.stopPropagation();
    popup.classList.toggle("show");
    const dp = document.getElementById("custom-datepicker");
    if (dp) dp.classList.remove("show");
  });

  document.addEventListener("click", (e) => {
    if (!popup.contains(e.target) && e.target !== trigger)
      popup.classList.remove("show");
  });

  const aInc = document.getElementById("adult-inc");
  if (aInc)
    aInc.addEventListener("click", (e) => {
      e.stopPropagation();
      adults++;
      updateUI();
    });
  const aDec = document.getElementById("adult-dec");
  if (aDec)
    aDec.addEventListener("click", (e) => {
      e.stopPropagation();
      if (adults > 1) adults--;
      updateUI();
    });
  const cInc = document.getElementById("child-inc");
  if (cInc)
    cInc.addEventListener("click", (e) => {
      e.stopPropagation();
      children++;
      updateUI();
    });
  const cDec = document.getElementById("child-dec");
  if (cDec)
    cDec.addEventListener("click", (e) => {
      e.stopPropagation();
      if (children > 0) children--;
      updateUI();
    });
  const rInc = document.getElementById("room-inc");
  if (rInc)
    rInc.addEventListener("click", (e) => {
      e.stopPropagation();
      rooms = Math.min(rooms + 1, 5);
      updateUI();
    });
  const rDec = document.getElementById("room-dec");
  if (rDec)
    rDec.addEventListener("click", (e) => {
      e.stopPropagation();
      rooms = Math.max(rooms - 1, 1);
      updateUI();
    });

  applyBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (textDisplay)
      textDisplay.textContent = `${adults} Adults, ${children} Children, ${rooms} Rooms`;
    popup.classList.remove("show");
  });
}

function initExploreSearch() {
  const form = document.querySelector(".booking-form-fields");
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const query = document.getElementById("destination-input").value.trim();
    if (query) performSearch(query);
  });
}

/* ==========================================================================
   Who We Are Section
   ========================================================================== */
function setupWhoWeAreSection(whoData) {
  if (!whoData) return;
  const badgeEl = document.getElementById("who-badge-text");
  if (badgeEl && whoData.badgeText) badgeEl.textContent = whoData.badgeText;
  const statementEl = document.getElementById("who-statement");
  if (statementEl && whoData.statementParts) {
    statementEl.innerHTML = "";
    whoData.statementParts.forEach((part) => {
      const span = document.createElement("span");
      span.textContent = part.text;
      if (part.isBlack) span.classList.add("text-dark");
      statementEl.appendChild(span);
    });
  }
}

/* ==========================================================================
   Achievements Section
   ========================================================================== */
function setupAchievementsSection(achievementsData) {
  if (!achievementsData) return;
  const badgeEl = document.getElementById("achievements-badge-text");
  if (badgeEl && achievementsData.badgeText)
    badgeEl.textContent = achievementsData.badgeText;
  const gridEl = document.getElementById("achievements-grid");
  if (!gridEl || !achievementsData.items) return;
  gridEl.innerHTML = "";
  achievementsData.items.forEach((item) => {
    const card = document.createElement("div");
    card.classList.add("achievement-card");
    card.innerHTML = `<div class="achievement-number"><span class="counter-val" data-target="${item.count}" data-decimals="${item.decimals || 0}">0</span><span class="achievement-suffix">${item.suffix || ""}</span></div><div class="achievement-label">${item.label}</div>`;
    gridEl.appendChild(card);
  });
  initCounterAnimation();
}

function initCounterAnimation() {
  const counters = document.querySelectorAll(".counter-val");
  const section = document.querySelector(".achievements-section");
  if (!section || counters.length === 0) return;
  let animated = false;
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries[0].isIntersecting && !animated) {
        animated = true;
        counters.forEach((counter) => {
          const target = parseFloat(counter.getAttribute("data-target"));
          const decimals = parseInt(counter.getAttribute("data-decimals"), 10);
          const totalFrames = Math.round(2000 / (1000 / 60));
          let currentFrame = 0;
          const interval = setInterval(() => {
            currentFrame++;
            const progress = 1 - Math.pow(1 - currentFrame / totalFrames, 3);
            counter.textContent = (target * progress).toFixed(decimals);
            if (currentFrame >= totalFrames) {
              counter.textContent = target.toFixed(decimals);
              clearInterval(interval);
            }
          }, 1000 / 60);
        });
      }
    },
    { threshold: 0.3 },
  );
  observer.observe(section);
}

/* ==========================================================================
   Deals Section
   ========================================================================== */
function setupDealsSection(dealsData) {
  const gridEl = document.getElementById("deals-grid");
  if (!gridEl || !dealsData) return;
  gridEl.innerHTML = "";
  dealsData.forEach((deal) => {
    const card = document.createElement("div");
    card.classList.add("deal-card");
    card.style.backgroundImage = `url('${deal.bgImage}')`;
    card.innerHTML = `<div class="deal-top"><div class="deal-icon-circle"><span class="material-symbols-rounded">percent</span></div><div class="deal-validity-pill">${deal.validity}</div></div><div class="deal-bottom"><span class="deal-tagline">${deal.tagline}</span><div class="deal-discount">${deal.discount}</div><p class="deal-desc">${deal.description}</p></div>`;
    gridEl.appendChild(card);
  });
}

/* ==========================================================================
   Destinations Section
   ========================================================================== */
function setupDestinationsSection(destinations) {
  if (!destinations) return;
  allDestinationsData = destinations;
  renderDestinations("all");
  initCategoryFilters();
}

function renderDestinations(category) {
  const gridEl = document.getElementById("dest-grid");
  if (!gridEl) return;
  carouselTimers.forEach((t) => clearInterval(t));
  carouselTimers = [];
  gridEl.innerHTML = "";
  const filtered =
    category === "all"
      ? allDestinationsData
      : allDestinationsData.filter((d) => d.category === category);
  filtered.forEach((item) => {
    const card = document.createElement("div");
    card.classList.add("dest-card");
    const slidesHtml = item.images
      .map((img) => `<img src="${img}" alt="${item.title}" loading="lazy">`)
      .join("");
    const dotsHtml = item.images
      .map((_, idx) => `<div class="dot ${idx === 0 ? "active" : ""}"></div>`)
      .join("");
    card.innerHTML = `<div class="dest-img-container"><button type="button" class="save-btn" aria-label="Save"><span class="material-symbols-rounded">favorite</span></button><div class="dest-carousel" id="carousel-${item.id}">${slidesHtml}</div><div class="carousel-dots" id="dots-${item.id}">${dotsHtml}</div></div><h3 class="dest-card-title">${item.title}</h3><div class="dest-meta-row"><span class="dest-meta-item"><span class="material-symbols-rounded">location_on</span>${item.location}</span><span class="meta-divider">|</span><span class="dest-meta-item"><span class="material-symbols-rounded">calendar_today</span>${item.duration || item.dateRange}</span><span class="meta-divider">|</span><span class="dest-meta-item"><span class="material-symbols-rounded">star</span>${item.rating}</span></div><div class="dest-footer-row"><div class="dest-price-box"><div class="price-main">${item.price} <span>/ person</span></div><div class="price-note">${item.note}</div></div><div class="dest-card-actions"><button type="button" class="btn view-details-btn" data-id="${item.id}">View Details</button><button type="button" class="btn btn-primary book-now-btn" data-id="${item.id}">Book Now</button></div></div>`;
    gridEl.appendChild(card);
    initCardCarousel(item.id, item.images.length);
  });
  initSaveButtons();
  initViewDetailsButtons();
  initBookNowButtons();
}

function initCategoryFilters() {
  const filterBtns = document.querySelectorAll("#dest-filters .filter-badge");
  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderDestinations(btn.getAttribute("data-filter"));
    });
  });
}

function initCardCarousel(cardId, slideCount) {
  const carousel = document.getElementById(`carousel-${cardId}`);
  const dotsContainer = document.getElementById(`dots-${cardId}`);
  if (!carousel || !dotsContainer || slideCount <= 1) return;
  const dots = dotsContainer.querySelectorAll(".dot");
  carousel.addEventListener("scroll", () => {
    const activeIndex = Math.round(carousel.scrollLeft / carousel.offsetWidth);
    dots.forEach((d, i) => d.classList.toggle("active", i === activeIndex));
  });
  const timer = setInterval(() => {
    const sw = carousel.offsetWidth;
    const maxScroll = sw * (slideCount - 1);
    if (carousel.scrollLeft >= maxScroll - 10)
      carousel.scrollTo({ left: 0, behavior: "smooth" });
    else carousel.scrollBy({ left: sw, behavior: "smooth" });
  }, 4000);
  carouselTimers.push(timer);
}

function initSaveButtons() {
  const saved = JSON.parse(localStorage.getItem("tripzy_wishlist") || "[]");
  document.querySelectorAll(".dest-card .save-btn").forEach((btn) => {
    const card = btn.closest(".dest-card");
    const viewBtn = card ? card.querySelector(".view-details-btn") : null;
    const destId = viewBtn
      ? parseInt(viewBtn.getAttribute("data-id"), 10)
      : null;
    if (destId && saved.includes(destId)) {
      btn.classList.add("saved");
      const icon = btn.querySelector(".material-symbols-rounded");
      if (icon) icon.style.fontVariationSettings = "'FILL' 1";
    }
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      btn.classList.toggle("saved");
      const icon = btn.querySelector(".material-symbols-rounded");
      const isSaved = btn.classList.contains("saved");
      if (icon)
        icon.style.fontVariationSettings = isSaved ? "'FILL' 1" : "'FILL' 0";
      /* Persist to localStorage */
      const wish = JSON.parse(localStorage.getItem("tripzy_wishlist") || "[]");
      if (destId) {
        if (isSaved && !wish.includes(destId)) wish.push(destId);
        if (!isSaved) {
          const idx = wish.indexOf(destId);
          if (idx > -1) wish.splice(idx, 1);
        }
        localStorage.setItem("tripzy_wishlist", JSON.stringify(wish));
        showToast(
          isSaved ? "Added to Saved Trips" : "Removed from Saved Trips",
          "success",
        );
      }
    });
  });
}

/* ==========================================================================
   About Us Section
   ========================================================================== */
function setupAboutSection(aboutData) {
  if (!aboutData) return;
  const badgeEl = document.getElementById("about-badge-text");
  if (badgeEl && aboutData.badgeText) badgeEl.textContent = aboutData.badgeText;
  const titleEl = document.getElementById("about-heading");
  if (titleEl && aboutData.title) titleEl.textContent = aboutData.title;
  const subtitleEl = document.getElementById("about-subtitle");
  if (subtitleEl && aboutData.subtitle)
    subtitleEl.textContent = aboutData.subtitle;
  const mainImgEl = document.getElementById("about-main-img");
  if (mainImgEl && aboutData.rightImage) mainImgEl.src = aboutData.rightImage;
  const cardsStack = document.getElementById("about-cards-stack");
  if (!cardsStack || !aboutData.cards) return;
  cardsStack.innerHTML = "";
  aboutData.cards.forEach((card) => {
    const cardDiv = document.createElement("div");
    cardDiv.classList.add("about-card");
    cardDiv.innerHTML = `<div class="about-icon-box"><span class="material-symbols-rounded">${card.icon}</span></div><div class="about-card-title">${card.title}</div><div class="about-card-desc">${card.desc}</div>`;
    cardsStack.appendChild(cardDiv);
  });
}

/* ==========================================================================
   Testimonials Section
   ========================================================================== */
function setupTestimonialsSection(testiData) {
  if (!testiData) return;
  const badgeEl = document.getElementById("testi-badge-text");
  if (badgeEl && testiData.badgeText) badgeEl.textContent = testiData.badgeText;
  const titleEl = document.getElementById("testi-heading");
  if (titleEl && testiData.title) titleEl.textContent = testiData.title;
  const subtitleEl = document.getElementById("testi-subtitle");
  if (subtitleEl && testiData.subtitle)
    subtitleEl.textContent = testiData.subtitle;
  if (testiData.featuredVideo) {
    const bg = document.getElementById("testi-video-bg");
    if (bg) bg.src = testiData.featuredVideo.image;
    const q = document.getElementById("video-quote-text");
    if (q) q.textContent = testiData.featuredVideo.quote;
    const n = document.getElementById("video-author-name");
    if (n) n.textContent = testiData.featuredVideo.name;
    const r = document.getElementById("video-author-role");
    if (r) r.textContent = testiData.featuredVideo.role;
  }
  const stack = document.getElementById("testi-reviews-stac");
  if (!stack || !testiData.reviews) return;
  stack.innerHTML = "";
  testiData.reviews.forEach((rev) => {
    const c = document.createElement("div");
    c.classList.add("review-card");
    c.innerHTML = `<div class="review-content"><h3 class="review-heading">${rev.heading}</h3><p class="review-comment">${rev.comment}</p></div><div class="review-footer"><div class="review-author-box"><img src="${rev.author.avatar}" class="author-avatar" alt="${rev.author.name}"><div><div class="author-name">${rev.author.name}</div><div class="author-role">${rev.author.role}</div></div></div><div class="review-stars">${'<span class="material-symbols-rounded">star</span>'.repeat(5)}</div></div>`;
    stack.appendChild(c);
  });
}

/* ==========================================================================
   Offer Section
   ========================================================================== */
function setupOfferSection(offerData) {
  if (!offerData) return;
  const videoEl = document.getElementById("offer-video");
  if (videoEl && offerData.videoUrl) videoEl.src = offerData.videoUrl;
  const titleEl = document.getElementById("offer-main-title");
  if (titleEl && offerData.title) titleEl.textContent = offerData.title;
  const subEl = document.getElementById("offer-sublabel");
  if (subEl && offerData.subtitle) subEl.textContent = offerData.subtitle;
  const discEl = document.getElementById("offer-discount-val");
  if (discEl && offerData.discount) discEl.textContent = offerData.discount;
  const offers = [
    {
      title: offerData.title || "Discover Special Prices for Top Destinations",
      subtitle: offerData.subtitle || "Special Offers",
      discount: offerData.discount || "45% OFF Prices",
    },
    {
      title: "Exclusive Packages for Honeymoon Couples",
      subtitle: "Romantic Escapes",
      discount: "Flat 30% OFF",
    },
    {
      title: "Adventure Seekers Expedition Offers",
      subtitle: "Thrilling Treks",
      discount: "Up to 50% OFF",
    },
  ];
  initOfferScrollAnimation(offers);
}

function initOfferScrollAnimation(offers) {
  const timeline = document.getElementById("offer-scroll-timeline");
  const section = document.getElementById("offer-section");
  const banner = document.getElementById("offer-banner-container");
  const titleEl = document.getElementById("offer-main-title");
  const sublabelEl = document.getElementById("offer-sublabel");
  const discountEl = document.getElementById("offer-discount-val");
  const dots = document.querySelectorAll(".offer-dot");
  if (!timeline || !banner || !section) return;
  let currentOfferIndex = 0;
  let offerRafId = null;
  let textSwapTimeout = null;
  window.addEventListener("scroll", () => {
    if (offerRafId) cancelAnimationFrame(offerRafId);
    offerRafId = requestAnimationFrame(() => {
      const rect = timeline.getBoundingClientRect();
      const pinStart = (window.innerHeight - 720) / 2;
      const scrollDistance = rect.height - 720;
      if (scrollDistance <= 0) return;
      let progress = Math.max(
        0,
        Math.min(1, (pinStart - rect.top) / scrollDistance),
      );
      const startH = 720,
        targetH = window.innerHeight,
        startT = (window.innerHeight - 720) / 2;
      let newH = startH,
        newT = startT;
      if (progress < 0.2) {
        const p = progress / 0.2;
        newH = startH + (targetH - startH) * p;
        newT = startT + (0 - startT) * p;
      } else if (progress > 0.8) {
        const p = (progress - 0.8) / 0.2;
        newH = targetH - (targetH - startH) * p;
        newT = 0 - (0 - startT) * p;
      } else {
        newH = targetH;
        newT = 0;
      }
      banner.style.height = `${newH}px`;
      section.style.top = `${newT}px`;
      let offerIndex = progress < 0.45 ? 0 : progress < 0.7 ? 1 : 2;
      if (offerIndex !== currentOfferIndex) {
        currentOfferIndex = offerIndex;
        if (titleEl) {
          titleEl.style.opacity = "0";
          titleEl.style.transform = "translateY(-20px)";
        }
        if (discountEl) {
          discountEl.style.opacity = "0";
          discountEl.style.transform = "translateY(20px)";
        }
        if (textSwapTimeout) clearTimeout(textSwapTimeout);
        textSwapTimeout = setTimeout(() => {
          const o = offers[offerIndex];
          if (titleEl) {
            titleEl.textContent = o.title;
            titleEl.style.opacity = "1";
            titleEl.style.transform = "translateY(0)";
          }
          if (sublabelEl) sublabelEl.textContent = o.subtitle;
          if (discountEl) {
            discountEl.textContent = o.discount;
            discountEl.style.opacity = "1";
            discountEl.style.transform = "translateY(0)";
          }
          dots.forEach((d, i) =>
            d.classList.toggle("active", i === offerIndex),
          );
        }, 300);
      }
    });
  });
}

/* ==========================================================================
   Footer Section
   ========================================================================== */
function setupFooterSection(footerData) {
  if (!footerData) return;
  const brandEl = document.getElementById("footer-brand-title");
  if (brandEl && footerData.brandName)
    brandEl.textContent = footerData.brandName;
  const taglineEl = document.getElementById("footer-tagline");
  if (taglineEl && footerData.tagline)
    taglineEl.textContent = footerData.tagline;
  const copyEl = document.getElementById("footer-copyright");
  if (copyEl && footerData.copyright) copyEl.textContent = footerData.copyright;
}

/* ==========================================================================
   Smooth Navigation & Get Started
   ========================================================================== */
function initSmoothNavigation() {
  document.querySelectorAll(".nav-link").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const text = link.textContent.trim().toLowerCase();
      const map = {
        home: "#home",
        about: "#about-page",
        discover: "#destinations",
        destination: "#destinations",
        contact: "#contact-section",
      };
      const target = map[text];
      if (target) {
        const el = document.querySelector(target);
        if (el) el.scrollIntoView({ behavior: "smooth" });
      }
    });
  });
  /* Footer nav links */
  document.querySelectorAll(".footer-nav-link").forEach((link) => {
    link.addEventListener("click", (e) => {
      const href = link.getAttribute("href");
      if (href === "#privacy-modal") {
        e.preventDefault();
        openModal("privacy-modal");
      } else if (href && href.startsWith("#")) {
        e.preventDefault();
        const el = document.querySelector(href);
        if (el) el.scrollIntoView({ behavior: "smooth" });
      }
    });
  });
}

function initGetStarted() {
  const btn = document.getElementById("get-started-btn");
  if (!btn) return;
  btn.addEventListener("click", () => {
    const dest = document.getElementById("destinations");
    if (dest) dest.scrollIntoView({ behavior: "smooth" });
  });
}

function initMobileMenu() {
  const btn = document.getElementById("mobile-menu-btn");
  const menu = document.querySelector(".nav-menu-wrapper");
  if (!btn || !menu) return;
  btn.addEventListener("click", () => {
    menu.classList.toggle("open");
    const icon = btn.querySelector(".material-symbols-rounded");
    if (icon)
      icon.textContent = menu.classList.contains("open") ? "close" : "menu";
  });
  document.querySelectorAll(".nav-link").forEach((link) => {
    link.addEventListener("click", () => {
      menu.classList.remove("open");
      const icon = btn.querySelector(".material-symbols-rounded");
      if (icon) icon.textContent = "menu";
    });
  });
}

/* ==========================================================================
   Modal System
   ========================================================================== */
function initModals() {
  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-close");
      closeModal(id);
    });
  });
  document.querySelectorAll(".modal-overlay").forEach((overlay) => {
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closeModal(overlay.id);
    });
  });
  /* ESC key to close any open modal */
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      document
        .querySelectorAll(".modal-overlay.active")
        .forEach((m) => closeModal(m.id));
    }
  });
}

function openModal(id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.classList.add("active");
    document.body.style.overflow = "hidden";
  }
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.classList.remove("active");
    document.body.style.overflow = "";
  }
}

/* ==========================================================================
   Terms Modal
   ========================================================================== */
function initTermsModal() {
  const termsLink = document.getElementById("footer-terms-link");
  if (termsLink) {
    termsLink.addEventListener("click", (e) => {
      e.preventDefault();
      const termsSection = document.getElementById("terms");
      if (termsSection) {
        termsSection.classList.add("active");
        document.body.style.overflow = "hidden";
      }
    });
  }
  const closeBtn = document.getElementById("terms-close-btn");
  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      document.body.style.overflow = "";
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }
}

/* ==========================================================================
   Search System
   ========================================================================== */
function initSearchSystem() {
  const clearBtn = document.getElementById("clear-search-btn");
  if (clearBtn) clearBtn.addEventListener("click", clearSearch);
  const destInput = document.getElementById("destination-input");
  if (destInput) {
    destInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        performSearch(destInput.value.trim());
      }
    });
  }
}

function performSearch(query) {
  if (!query) return;
  const activeTab = document.querySelector(".tab-btn.active");
  const searchMode = activeTab ? activeTab.getAttribute("data-tab") : "hotel";
  const section = document.getElementById("search-results");
  const grid = document.getElementById("search-results-grid");
  const noResults = document.getElementById("search-no-results");
  const queryText = document.getElementById("search-query-text");
  if (!section || !grid) return;
  grid.innerHTML = "";
  const q = query.toLowerCase().trim();
  const results = allDestinationsData.filter(
    (d) =>
      d.title.toLowerCase().includes(q) ||
      d.location.toLowerCase().includes(q) ||
      d.category.toLowerCase().includes(q) ||
      (d.description && d.description.toLowerCase().includes(q)),
  );
  section.style.display = "block";
  if (results.length === 0) {
    if (noResults) {
      noResults.style.display = "block";
    }
    if (queryText) queryText.textContent = query;
    grid.style.display = "none";
  } else {
    if (noResults) noResults.style.display = "none";
    grid.style.display = "grid";
    results.forEach((item) => {
      const card = document.createElement("div");
      card.classList.add("dest-card", "search-result-card");
      const modeLabel = `<span class="search-result-mode" style="display:inline-block;margin-bottom:8px;font-weight:600;font-size:0.85rem;color:var(--primary);">${searchMode === "flight" ? "✈ Flight Search" : searchMode === "train" ? "🚂 Train Search" : "🏨 Hotel Search"}</span>`;
      card.innerHTML = `<div class="dest-img-container"><img src="${item.images[0]}" alt="${item.title}" loading="lazy" style="width:100%;height:100%;object-fit:cover;border-radius:var(--radius-md);"></div>${modeLabel}<h3 class="dest-card-title">${item.title}</h3><div class="dest-meta-row"><span class="dest-meta-item"><span class="material-symbols-rounded">location_on</span>${item.location}</span><span class="meta-divider">|</span><span class="dest-meta-item"><span class="material-symbols-rounded">calendar_today</span>${item.duration || item.dateRange}</span><span class="meta-divider">|</span><span class="dest-meta-item"><span class="material-symbols-rounded">star</span>${item.rating}</span></div><p class="search-result-desc" style="color:var(--text-muted);font-size:0.9rem;margin:0.5rem 0;">${(item.description || "").substring(0, 120)}...</p><div class="dest-footer-row"><div class="dest-price-box"><div class="price-main">${item.price} <span>/ person</span></div></div><div class="dest-card-actions"><button type="button" class="btn view-details-btn" data-id="${item.id}">View Details</button><button type="button" class="btn btn-primary book-now-btn" data-id="${item.id}">Book Now</button></div></div>`;
      grid.appendChild(card);
    });
    initViewDetailsButtons();
    initBookNowButtons();
  }
  section.scrollIntoView({ behavior: "smooth" });
}

function clearSearch() {
  const section = document.getElementById("search-results");
  if (section) section.style.display = "none";
  const input = document.getElementById("destination-input");
  if (input) input.value = "";
}

/* ==========================================================================
   View Details
   ========================================================================== */
function initViewDetailsButtons() {
  document.querySelectorAll(".view-details-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = parseInt(btn.getAttribute("data-id"), 10);
      showViewDetails(id);
    });
  });
}

function showViewDetails(id) {
  const dest = allDestinationsData.find((d) => d.id === id);
  if (!dest) return;
  const body = document.getElementById("details-modal-body");
  if (!body) return;
  const imgsHtml = dest.images
    .map(
      (img, i) =>
        `<img src="${img}" alt="${dest.title}" class="details-gallery-img ${i === 0 ? "active" : ""}" data-idx="${i}">`,
    )
    .join("");
  const dotsHtml = dest.images
    .map(
      (_, i) =>
        `<span class="details-dot ${i === 0 ? "active" : ""}" data-idx="${i}"></span>`,
    )
    .join("");
  const highlightsHtml = (dest.highlights || [])
    .map(
      (h) =>
        `<li><span class="material-symbols-rounded">check_circle</span>${h}</li>`,
    )
    .join("");
  const inclHtml = (dest.inclusions || [])
    .map(
      (h) => `<li><span class="material-symbols-rounded">check</span>${h}</li>`,
    )
    .join("");
  const exclHtml = (dest.exclusions || [])
    .map(
      (h) => `<li><span class="material-symbols-rounded">close</span>${h}</li>`,
    )
    .join("");
  const itinHtml = (dest.itinerary || [])
    .map((d) => `<div class="itin-day">${d}</div>`)
    .join("");
  body.innerHTML = `
    <div class="details-gallery">${imgsHtml}<div class="details-gallery-dots">${dotsHtml}</div></div>
    <div class="details-info">
      <h2 class="details-title">${dest.title}</h2>
      <div class="details-meta"><span><span class="material-symbols-rounded">location_on</span>${dest.location}</span><span><span class="material-symbols-rounded">calendar_today</span>${dest.duration || dest.dateRange}</span><span><span class="material-symbols-rounded">star</span>${dest.rating}</span></div>
      <div class="details-price-row"><span class="details-price">${dest.price} <small>/ person</small></span></div>
      <p class="details-desc">${dest.description || ""}</p>
      ${highlightsHtml ? `<div class="details-block"><h4>Highlights</h4><ul class="details-list">${highlightsHtml}</ul></div>` : ""}
      ${inclHtml ? `<div class="details-block"><h4>Inclusions</h4><ul class="details-list incl-list">${inclHtml}</ul></div>` : ""}
      ${exclHtml ? `<div class="details-block"><h4>Exclusions</h4><ul class="details-list excl-list">${exclHtml}</ul></div>` : ""}
      ${itinHtml ? `<div class="details-block"><h4>Itinerary</h4><div class="details-itinerary">${itinHtml}</div></div>` : ""}
      <div class="details-actions"><button type="button" class="btn btn-primary book-now-btn" data-id="${dest.id}" onclick="closeModal('details-modal')">Book Now</button><button type="button" class="btn btn-outline inquiry-btn" data-id="${dest.id}" onclick="closeModal('details-modal')">Send Inquiry</button></div>
    </div>`;
  /* Gallery navigation */
  const imgs = body.querySelectorAll(".details-gallery-img");
  const dots = body.querySelectorAll(".details-dot");
  dots.forEach((dot) => {
    dot.addEventListener("click", () => {
      const idx = parseInt(dot.getAttribute("data-idx"), 10);
      imgs.forEach((im) => im.classList.remove("active"));
      dots.forEach((d) => d.classList.remove("active"));
      imgs[idx].classList.add("active");
      dots[idx].classList.add("active");
    });
  });
  /* Wire Book Now / Inquiry inside modal */
  body.querySelectorAll(".book-now-btn").forEach((b) => {
    b.addEventListener("click", () => {
      openBookingModal(id);
    });
  });
  body.querySelectorAll(".inquiry-btn").forEach((b) => {
    b.addEventListener("click", () => {
      openInquiryModal(id);
    });
  });
  openModal("details-modal");
}

/* ==========================================================================
   Book Now & Booking System
   ========================================================================== */
function initBookNowButtons() {
  document.querySelectorAll(".dest-card .book-now-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = parseInt(btn.getAttribute("data-id"), 10);
      openBookingModal(id);
    });
  });
}

function initBookingSystem() {
  const form = document.getElementById("booking-form");
  const backBtn = document.getElementById("bkg-back-btn");
  const confirmBtn = document.getElementById("bkg-confirm-btn");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      showBookingSummary();
    });
  }
  if (backBtn) backBtn.addEventListener("click", () => showBookingStep(1));
  if (confirmBtn) confirmBtn.addEventListener("click", confirmBooking);
}

function openBookingModal(id) {
  const dest = allDestinationsData.find((d) => d.id === id);
  if (!dest) return;
  currentBookingDest = dest;
  const pkgField = document.getElementById("bkg-package");
  if (pkgField) pkgField.value = dest.title;
  const bkgDate = document.getElementById("bkg-date");
  if (bkgDate) {
    const today = new Date().toISOString().split("T")[0];
    bkgDate.setAttribute("min", today);
  }
  showBookingStep(1);
  openModal("booking-modal");
}

function showBookingStep(step) {
  for (let i = 1; i <= 3; i++) {
    const panel = document.getElementById(`booking-step-${i}`);
    if (panel) panel.style.display = i === step ? "block" : "none";
  }
  document.querySelectorAll(".booking-step").forEach((s) => {
    const n = parseInt(s.getAttribute("data-step"), 10);
    s.classList.toggle("active", n === step);
    s.classList.toggle("done", n < step);
  });
}

function showBookingSummary() {
  const dest = currentBookingDest;
  if (!dest) return;
  const name = document.getElementById("bkg-name").value;
  const email = document.getElementById("bkg-email").value;
  const phone = document.getElementById("bkg-phone").value;
  const date = document.getElementById("bkg-date").value;
  const adults = parseInt(document.getElementById("bkg-adults").value, 10) || 2;
  const children =
    parseInt(document.getElementById("bkg-children").value, 10) || 0;
  const total = dest.priceValue * (adults + children * 0.5);
  const summary = document.getElementById("booking-summary");
  if (summary) {
    summary.innerHTML = `
      <div class="summary-row"><span>Package</span><strong>${dest.title}</strong></div>
      <div class="summary-row"><span>Destination</span><strong>${dest.location}</strong></div>
      <div class="summary-row"><span>Travel Date</span><strong>${date}</strong></div>
      <div class="summary-row"><span>Travellers</span><strong>${adults} Adults, ${children} Children</strong></div>
      <div class="summary-row"><span>Price / Person</span><strong>${dest.price}</strong></div>
      <div class="summary-row total"><span>Estimated Total</span><strong>₹${total.toLocaleString("en-IN")}</strong></div>`;
  }
  showBookingStep(2);
}

function confirmBooking() {
  const dest = currentBookingDest;
  if (!dest) return;
  const bookingId =
    "TRP-BKG-" + Math.random().toString(36).substring(2, 7).toUpperCase();
  const booking = {
    id: bookingId,
    package: dest.title,
    destination: dest.location,
    date: document.getElementById("bkg-date").value,
    adults: document.getElementById("bkg-adults").value,
    children: document.getElementById("bkg-children").value,
    amount: dest.price,
    status: "Confirmed",
    createdAt: new Date().toISOString(),
  };
  const bookings = JSON.parse(localStorage.getItem("tripzy_bookings") || "[]");
  bookings.push(booking);
  localStorage.setItem("tripzy_bookings", JSON.stringify(bookings));
  document.getElementById("booking-id-display").textContent = bookingId;
  showBookingStep(3);
  showToast(`Booking confirmed! ID: ${bookingId}`, "success");
}

/* ==========================================================================
   Inquiry System
   ========================================================================== */
function initInquirySystem() {
  const form = document.getElementById("inquiry-form");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const inqId =
        "TRP-INQ-" + Math.random().toString(36).substring(2, 7).toUpperCase();
      const inquiry = {
        id: inqId,
        name: document.getElementById("inq-name").value,
        email: document.getElementById("inq-email").value,
        destination: document.getElementById("inq-destination").value,
        date: document.getElementById("inq-date").value,
        travelers: document.getElementById("inq-travelers").value,
        message: document.getElementById("inq-message").value,
        createdAt: new Date().toISOString(),
      };
      const inquiries = JSON.parse(
        localStorage.getItem("tripzy_inquiries") || "[]",
      );
      inquiries.push(inquiry);
      localStorage.setItem("tripzy_inquiries", JSON.stringify(inquiries));
      const msg = document.getElementById("inquiry-msg");
      if (msg) {
        msg.textContent = `Inquiry submitted! ID: ${inqId}`;
        msg.className = "auth-msg success";
      }
      showToast(`Inquiry submitted! ID: ${inqId}`, "success");
      setTimeout(() => {
        closeModal("inquiry-modal");
        form.reset();
        if (msg) msg.textContent = "";
      }, 2000);
    });
  }
}

function openInquiryModal(id) {
  const dest = allDestinationsData.find((d) => d.id === id);
  if (!dest) return;
  const destField = document.getElementById("inq-destination");
  if (destField) destField.value = dest.location;
  openModal("inquiry-modal");
}

/* ==========================================================================
   Auth System (Login / Sign Up)
   ========================================================================== */
function initAuthSystem() {
  const authTabs = document.querySelectorAll(".auth-tab");
  const loginForm = document.getElementById("login-form");
  const signupForm = document.getElementById("signup-form");
  const forgotForm = document.getElementById("forgot-form");
  const forgotLink = document.querySelector(".form-options .forgot-link");
  const backToLogin = document.getElementById("back-to-login-link");
  authTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      authTabs.forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      const mode = tab.getAttribute("data-auth");
      if (loginForm)
        loginForm.style.display = mode === "login" ? "block" : "none";
      if (signupForm)
        signupForm.style.display = mode === "signup" ? "block" : "none";
      if (forgotForm) forgotForm.style.display = "none";
    });
  });
  if (forgotLink) {
    forgotLink.addEventListener("click", (e) => {
      e.preventDefault();
      if (loginForm) loginForm.style.display = "none";
      if (signupForm) signupForm.style.display = "none";
      if (forgotForm) forgotForm.style.display = "block";
    });
  }
  if (backToLogin) {
    backToLogin.addEventListener("click", (e) => {
      e.preventDefault();
      if (forgotForm) forgotForm.style.display = "none";
      if (loginForm) loginForm.style.display = "block";
    });
  }
  if (loginForm)
    loginForm.addEventListener("submit", (e) => {
      e.preventDefault();
      handleLogin();
    });
  if (signupForm)
    signupForm.addEventListener("submit", (e) => {
      e.preventDefault();
      handleSignup();
    });
  if (forgotForm)
    forgotForm.addEventListener("submit", (e) => {
      e.preventDefault();
      handleForgotPassword();
    });
  document.querySelectorAll('[data-open="login"]').forEach((btn) => {
    btn.addEventListener("click", () => openModal("login-modal"));
  });
}

function handleLogin() {
  const email = document.getElementById("login-email").value;
  const password = document.getElementById("login-password").value;
  const msgEl = document.getElementById("login-msg");
  const users = JSON.parse(localStorage.getItem("tripzy_users") || "[]");
  const user = users.find((u) => u.email === email && u.password === password);
  if (user) {
    localStorage.setItem("tripzy_current_user", JSON.stringify(user));
    if (msgEl) {
      msgEl.textContent = `Welcome back, ${user.name}!`;
      msgEl.className = "auth-msg success";
    }
    showToast(`Welcome back, ${user.name}!`, "success");
    updateAuthUI();
    setTimeout(() => {
      closeModal("login-modal");
      if (msgEl) msgEl.textContent = "";
    }, 1500);
  } else {
    if (msgEl) {
      msgEl.textContent = "Invalid email or password.";
      msgEl.className = "auth-msg error";
    }
  }
}

function handleSignup() {
  const name = document.getElementById("signup-name").value;
  const email = document.getElementById("signup-email").value;
  const phone = document.getElementById("signup-phone").value;
  const password = document.getElementById("signup-password").value;
  const confirm = document.getElementById("signup-confirm").value;
  const msgEl = document.getElementById("signup-msg");
  if (password.length < 6) {
    if (msgEl) {
      msgEl.textContent = "Password must be at least 6 characters.";
      msgEl.className = "auth-msg error";
    }
    return;
  }
  if (password !== confirm) {
    if (msgEl) {
      msgEl.textContent = "Passwords do not match.";
      msgEl.className = "auth-msg error";
    }
    return;
  }
  const users = JSON.parse(localStorage.getItem("tripzy_users") || "[]");
  if (users.find((u) => u.email === email)) {
    if (msgEl) {
      msgEl.textContent = "Email already registered.";
      msgEl.className = "auth-msg error";
    }
    return;
  }
  const user = { name, email, phone, password };
  users.push(user);
  localStorage.setItem("tripzy_users", JSON.stringify(users));
  localStorage.setItem("tripzy_current_user", JSON.stringify(user));
  if (msgEl) {
    msgEl.textContent = "Account created successfully!";
    msgEl.className = "auth-msg success";
  }
  showToast(`Welcome, ${name}!`, "success");
  updateAuthUI();
  setTimeout(() => {
    closeModal("login-modal");
    if (msgEl) msgEl.textContent = "";
  }, 1500);
}

function updateAuthUI() {
  const user = JSON.parse(
    localStorage.getItem("tripzy_current_user") || "null",
  );
  const getStartedBtn = document.getElementById("get-started-btn");
  let userArea = document.getElementById("user-area");
  if (!userArea) {
    userArea = document.createElement("div");
    userArea.id = "user-area";
    userArea.className = "user-area";
    if (getStartedBtn && getStartedBtn.parentElement) {
      getStartedBtn.parentElement.insertBefore(userArea, getStartedBtn);
    }
  }
  if (user) {
    userArea.innerHTML = `<button type="button" class="user-avatar-btn" id="user-avatar-btn" title="${user.name}"><span class="material-symbols-rounded">account_circle</span><span class="user-name-text">${user.name.split(" ")[0]}</span></button><div class="user-dropdown" id="user-dropdown"><a href="#my-bookings" class="dropdown-item" id="my-bookings-link"><span class="material-symbols-rounded">confirmation_number</span>My Bookings</a><button type="button" class="dropdown-item" id="logout-btn"><span class="material-symbols-rounded">logout</span>Logout</button></div>`;
    if (getStartedBtn) getStartedBtn.style.display = "none";
    const avatarBtn = document.getElementById("user-avatar-btn");
    const dropdown = document.getElementById("user-dropdown");
    if (avatarBtn && dropdown) {
      avatarBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        dropdown.classList.toggle("open");
      });
      if (_dropdownClickHandler) {
        document.removeEventListener("click", _dropdownClickHandler);
      }
      _dropdownClickHandler = () => dropdown.classList.remove("open");
      document.addEventListener("click", _dropdownClickHandler);
    }
    const logoutBtn = document.getElementById("logout-btn");
    if (logoutBtn) logoutBtn.addEventListener("click", logout);
    const mbLink = document.getElementById("my-bookings-link");
    if (mbLink) {
      mbLink.addEventListener("click", (e) => {
        e.preventDefault();
        toggleMyBookings();
        dropdown.classList.remove("open");
      });
    }
  } else {
    userArea.innerHTML = "";
    if (getStartedBtn) getStartedBtn.style.display = "";
  }
}

function logout() {
  localStorage.removeItem("tripzy_current_user");
  showToast("Logged out successfully.", "success");
  updateAuthUI();
  const bkgSection = document.getElementById("my-bookings");
  if (bkgSection) bkgSection.style.display = "none";
}

/* ==========================================================================
   My Bookings
   ========================================================================== */
function initMyBookings() {
  renderMyBookings();
}

function toggleMyBookings() {
  const section = document.getElementById("my-bookings");
  if (!section) return;
  const isVisible = section.style.display !== "none";
  section.style.display = isVisible ? "none" : "block";
  if (!isVisible) {
    renderMyBookings();
    section.scrollIntoView({ behavior: "smooth" });
  }
}

function renderMyBookings() {
  const list = document.getElementById("bookings-list");
  const empty = document.getElementById("bookings-empty");
  if (!list) return;
  const bookings = JSON.parse(localStorage.getItem("tripzy_bookings") || "[]");
  if (bookings.length === 0) {
    list.innerHTML = "";
    if (empty) empty.style.display = "block";
    return;
  }
  if (empty) empty.style.display = "none";
  list.innerHTML = "";
  bookings.reverse().forEach((b) => {
    const card = document.createElement("div");
    card.className = "booking-card";
    card.innerHTML = `<div class="booking-card-top"><span class="booking-id-label">${b.id}</span><span class="booking-status status-${(b.status || "confirmed").toLowerCase()}">${b.status || "Confirmed"}</span></div><div class="booking-card-body"><h4>${b.package}</h4><div class="booking-meta"><span><span class="material-symbols-rounded">location_on</span>${b.destination}</span><span><span class="material-symbols-rounded">calendar_today</span>${b.date}</span><span><span class="material-symbols-rounded">people</span>${b.adults}A + ${b.children || 0}C</span><span><span class="material-symbols-rounded">payments</span>${b.amount}</span></div></div>`;
    list.appendChild(card);
  });
}

/* ==========================================================================
   Contact Form
   ========================================================================== */
function initContactForm() {
  const form = document.getElementById("contact-form");
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const msg = {
      name: document.getElementById("contact-name").value,
      email: document.getElementById("contact-email").value,
      phone: document.getElementById("contact-phone").value,
      subject: document.getElementById("contact-subject").value,
      message: document.getElementById("contact-message").value,
      createdAt: new Date().toISOString(),
    };
    const messages = JSON.parse(
      localStorage.getItem("tripzy_messages") || "[]",
    );
    messages.push(msg);
    localStorage.setItem("tripzy_messages", JSON.stringify(messages));
    showToast("Message sent successfully!", "success");
    form.reset();
  });
}

/* ==========================================================================
   Help Form
   ========================================================================== */
function initHelpForm() {
  const form = document.getElementById("help-form");
  const catBtns = document.querySelectorAll(".help-cat-btn");
  const catSelect = document.getElementById("help-category");
  catBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      catBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const cat = btn.getAttribute("data-category");
      if (catSelect) catSelect.value = cat;
    });
  });
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const refId =
      "TRP-REF-" + Math.random().toString(36).substring(2, 7).toUpperCase();
    const ticket = {
      id: refId,
      name: document.getElementById("help-name").value,
      email: document.getElementById("help-email").value,
      category: document.getElementById("help-category").value,
      bookingId: document.getElementById("help-booking-id").value,
      message: document.getElementById("help-message").value,
      createdAt: new Date().toISOString(),
    };
    const tickets = JSON.parse(
      localStorage.getItem("tripzy_help_tickets") || "[]",
    );
    tickets.push(ticket);
    localStorage.setItem("tripzy_help_tickets", JSON.stringify(tickets));
    showToast(`Problem submitted! Reference: ${refId}`, "success");
    form.reset();
    catBtns.forEach((b) => b.classList.remove("active"));
  });
}

/* ==========================================================================
   Toast Notifications
   ========================================================================== */
function showToast(message, type) {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const toast = document.createElement("div");
  toast.className = `toast toast-${type || "info"}`;
  const icon =
    type === "success" ? "check_circle" : type === "error" ? "error" : "info";
  toast.innerHTML = `<span class="material-symbols-rounded">${icon}</span><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add("show");
  }, 10);
  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

/* ==========================================================================
   Phase 3: Search Suggestions Autocomplete
   ========================================================================== */
function initSearchSuggestions() {
  const input = document.getElementById("destination-input");
  const dropdown = document.getElementById("search-suggestions");
  if (!input || !dropdown) return;
  input.addEventListener("input", () => {
    const val = input.value.trim().toLowerCase();
    dropdown.innerHTML = "";
    if (val.length < 2) {
      dropdown.classList.remove("show");
      return;
    }
    const matches = allDestinationsData
      .filter(
        (d) =>
          d.location.toLowerCase().includes(val) ||
          d.title.toLowerCase().includes(val) ||
          d.category.toLowerCase().includes(val),
      )
      .slice(0, 5);
    if (matches.length === 0) {
      dropdown.classList.remove("show");
      return;
    }
    matches.forEach((d) => {
      const item = document.createElement("div");
      item.className = "suggestion-item";
      item.innerHTML = `<span class="material-symbols-rounded">location_on</span><div><strong>${d.location}</strong><small>${d.title.substring(0, 40)}...</small></div>`;
      item.addEventListener("click", () => {
        input.value = d.location;
        dropdown.classList.remove("show");
        performSearch(d.location);
      });
      dropdown.appendChild(item);
    });
    dropdown.classList.add("show");
  });
  document.addEventListener("click", (e) => {
    if (!dropdown.contains(e.target) && e.target !== input)
      dropdown.classList.remove("show");
  });
}

/* ==========================================================================
   Phase 3: FAQ Accordion
   ========================================================================== */
function initFaqAccordion() {
  const items = document.querySelectorAll(".faq-question");
  items.forEach((btn) => {
    btn.addEventListener("click", () => {
      const answer = btn.nextElementSibling;
      const isOpen = btn.getAttribute("aria-expanded") === "true";
      /* Close all */
      items.forEach((b) => {
        b.setAttribute("aria-expanded", "false");
        const a = b.nextElementSibling;
        if (a) a.style.maxHeight = null;
      });
      /* Open clicked if was closed */
      if (!isOpen) {
        btn.setAttribute("aria-expanded", "true");
        if (answer) answer.style.maxHeight = answer.scrollHeight + "px";
      }
    });
  });
}

/* ==========================================================================
   Phase 3: See All Deals
   ========================================================================== */
function initSeeAllDeals() {
  document.querySelectorAll(".deals-cta-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      showAllDeals();
    });
  });
}

function showAllDeals() {
  const grid = document.getElementById("deals-all-grid");
  if (!grid) return;
  grid.innerHTML = "";
  allDestinationsData.forEach((d) => {
    const card = document.createElement("div");
    card.className = "deal-all-card";
    card.innerHTML = `<img src="${d.images[0]}" alt="${d.title}" loading="lazy"><div class="deal-all-info"><h4>${d.title}</h4><div class="deal-all-meta"><span>${d.location}</span><span>${d.duration || d.dateRange}</span><span>${d.price}</span></div><div class="deal-all-actions"><button type="button" class="btn view-details-btn" data-id="${d.id}">View Details</button><button type="button" class="btn btn-primary book-now-btn" data-id="${d.id}">Book Now</button></div></div>`;
    grid.appendChild(card);
  });
  initViewDetailsButtons();
  initBookNowButtons();
  openModal("deals-modal");
}

/* ==========================================================================
   Phase 3: Privacy Policy
   ========================================================================== */
function initPrivacyPolicy() {
  const privacyLink = document.getElementById("footer-privacy-link");
  if (privacyLink) {
    privacyLink.addEventListener("click", (e) => {
      e.preventDefault();
      openModal("privacy-modal");
    });
  }
  const body = document.getElementById("privacy-body");
  if (!body) return;
  body.innerHTML = `
    <div class="privacy-item"><h4>1. Introduction</h4><p>Welcome to Tripzy. This Privacy Policy explains how we handle your personal information when you use our travel discovery and booking platform. This demo version stores data locally in your browser using localStorage and does not transmit any data to external servers.</p></div>
    <div class="privacy-item"><h4>2. Information We Collect</h4><p>When using Tripzy, you may provide: name, email address, phone number, travel preferences, booking details, and account credentials. All information is stored locally in your browser for demonstration purposes only.</p></div>
    <div class="privacy-item"><h4>3. Use of Information</h4><p>Information collected is used to: process demo bookings, manage your account, display your booking history, provide search suggestions, and improve the platform experience. No data is shared with third parties.</p></div>
    <div class="privacy-item"><h4>4. Booking Information</h4><p>Booking details including travel dates, destinations, and traveler information are stored locally to enable the My Bookings feature. In a production environment, this data would be securely transmitted to travel service providers.</p></div>
    <div class="privacy-item"><h4>5. Cookies & Local Storage</h4><p>This platform uses browser localStorage to persist your preferences, bookings, and account information. No tracking cookies or third-party analytics are employed.</p></div>
    <div class="privacy-item"><h4>6. Data Security</h4><p>As a demo platform, no production-grade security measures are implemented. In a production version, data would be encrypted in transit and at rest, with proper access controls and compliance with data protection regulations.</p></div>
    <div class="privacy-item"><h4>7. Third-Party Services</h4><p>This demo platform does not integrate with any third-party services. A production version would connect to payment gateways, travel APIs, and notification services under strict data processing agreements.</p></div>
    <div class="privacy-item"><h4>8. Your Rights</h4><p>You can clear all locally stored data at any time through your browser settings. In a production version, you would have rights to access, modify, export, and delete your personal data in compliance with GDPR and applicable privacy laws.</p></div>
    <div class="privacy-item"><h4>9. Changes to This Policy</h4><p>Tripzy reserves the right to update this Privacy Policy at any time. Changes will be reflected on this page with an updated effective date.</p></div>
    <div class="privacy-item"><h4>10. Contact</h4><p>For privacy-related questions, contact us at: <strong>Tripzy Travel Services</strong>, Email: contact@example.com, Phone: +91 98765 43210, Address: Lucknow, Uttar Pradesh, India.</p></div>`;
}

/* ==========================================================================
   Phase 3: Forgot Password
   ========================================================================== */
function handleForgotPassword() {
  const email = document.getElementById("forgot-email").value;
  const msgEl = document.getElementById("forgot-msg");
  const users = JSON.parse(localStorage.getItem("tripzy_users") || "[]");
  if (users.find((u) => u.email === email)) {
    if (msgEl) {
      msgEl.textContent = "Reset link sent! Check your email (demo).";
      msgEl.className = "auth-msg success";
    }
    showToast("Password reset link sent to your email (demo).", "success");
    setTimeout(() => {
      if (msgEl) msgEl.textContent = "";
    }, 3000);
  } else {
    if (msgEl) {
      msgEl.textContent = "No account found with this email.";
      msgEl.className = "auth-msg error";
    }
  }
}

/* ==========================================================================
   Phase 3: Trip Planner
   ========================================================================== */
function initTripPlanner() {
  const form = document.getElementById("planner-form");
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const type = document.getElementById("plan-type").value;
    const budget = document.getElementById("plan-budget").value;
    const duration = document.getElementById("plan-duration").value;
    let results = allDestinationsData.slice();
    if (type) results = results.filter((d) => d.category === type);
    if (budget) {
      const ranges = {
        low: [0, 5000],
        mid: [5000, 15000],
        high: [15000, 30000],
        premium: [30000, Infinity],
      };
      const [min, max] = ranges[budget] || [0, Infinity];
      results = results.filter(
        (d) => d.priceValue >= min && d.priceValue <= max,
      );
    }
    if (duration) {
      results = results.filter((d) => {
        const days = parseInt((d.duration || "0").split(" ")[0], 10);
        if (duration === "short") return days <= 3;
        if (duration === "medium") return days >= 4 && days <= 6;
        return days >= 7;
      });
    }
    const container = document.getElementById("planner-results");
    if (!container) return;
    if (results.length === 0) {
      container.innerHTML =
        '<p style="color:var(--text-muted);text-align:center;padding:16px;">No matching packages found. Try adjusting your preferences.</p>';
      return;
    }
    container.innerHTML = results
      .map(
        (d) =>
          `<div class="planner-card"><img src="${d.images[0]}" alt="${d.title}" loading="lazy"><div><h4>${d.location}</h4><p style="font-size:0.85rem;color:var(--text-muted);">${d.duration || d.dateRange} · ${d.price}</p><button type="button" class="btn btn-primary" onclick="closeModal('planner-modal');openBookingModal(${d.id})">Book Now</button></div></div>`,
      )
      .join("");
  });
}

/* ==========================================================================
   Phase 3: Wishlist (already handled in initSaveButtons)
   ========================================================================== */
function initWishlist() {
  /* Wishlist save/load is integrated into initSaveButtons via localStorage */
}

/* ==========================================================================
   Chat Widget
   ========================================================================== */
function initChatWidget() {
  const toggleBtn = document.getElementById("chat-toggle-btn");
  const closeBtn = document.getElementById("chat-close-btn");
  const panel = document.getElementById("chat-panel");
  const input = document.getElementById("chat-input");
  const sendBtn = document.getElementById("chat-send-btn");
  const messagesEl = document.getElementById("chat-messages");
  if (!toggleBtn || !panel || !messagesEl) return;

  const STORAGE_KEY = "tripzy_chat_messages";
  const botReplies = [
    "Thanks for reaching out! How can I help you today?",
    "I'd be happy to help with your travel query. Could you provide more details?",
    "Our team typically responds within a few hours. Is there anything specific you need?",
    "For booking-related issues, please have your booking ID ready.",
    "You can browse our destinations section for the latest travel packages!",
    "Need help with cancellations? Check our FAQ section or describe your issue here.",
    "This is a demo chat. In production, a real support agent would respond here.",
    "Thanks for your patience! Let me look into that for you.",
    "Have you checked our Help & Support section? It covers most common questions.",
  ];

  function loadMessages() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch {
      return [];
    }
  }

  function saveMessages(msgs) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(msgs));
  }

  function renderMessages() {
    const msgs = loadMessages();
    messagesEl.innerHTML = "";
    if (msgs.length === 0) {
      const welcome = document.createElement("div");
      welcome.className = "chat-msg bot";
      welcome.innerHTML =
        'Hello! 👋 Welcome to Tripzy Support. How can we help you today?<span class="chat-msg-time">Support Bot</span>';
      messagesEl.appendChild(welcome);
    } else {
      msgs.forEach((m) => {
        const div = document.createElement("div");
        div.className = "chat-msg " + m.sender;
        div.innerHTML =
          escapeHtml(m.text) +
          '<span class="chat-msg-time">' +
          m.time +
          "</span>";
        messagesEl.appendChild(div);
      });
    }
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function sendMessage() {
    const text = input.value.trim();
    if (!text) return;
    const msgs = loadMessages();
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    msgs.push({ sender: "user", text, time: timeStr });
    saveMessages(msgs);
    input.value = "";
    renderMessages();

    // Auto-reply after delay
    setTimeout(
      () => {
        const reply = botReplies[Math.floor(Math.random() * botReplies.length)];
        const replyMsgs = loadMessages();
        const replyTime = new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        });
        replyMsgs.push({ sender: "bot", text: reply, time: replyTime });
        saveMessages(replyMsgs);
        renderMessages();
      },
      800 + Math.random() * 1200,
    );
  }

  toggleBtn.addEventListener("click", () => {
    const isOpen = panel.classList.contains("open");
    if (isOpen) {
      panel.classList.remove("open");
      toggleBtn.querySelector(".material-symbols-rounded").textContent = "chat";
    } else {
      panel.classList.add("open");
      toggleBtn.querySelector(".material-symbols-rounded").textContent =
        "close";
      renderMessages();
      if (input) input.focus();
    }
  });

  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      panel.classList.remove("open");
      toggleBtn.querySelector(".material-symbols-rounded").textContent = "chat";
    });
  }

  if (sendBtn) sendBtn.addEventListener("click", sendMessage);
  if (input) {
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        sendMessage();
      }
    });
  }
}

// Terms of Use & Privacy Modal Open Handler
document.addEventListener("DOMContentLoaded", function () {
  const termsLink =
    document.getElementById("footer-terms-link") ||
    document.querySelector('a[href*="terms"]');
  const termsModal =
    document.getElementById("terms-modal") ||
    document.getElementById("terms-container") ||
    document.querySelector(".terms-modal");

  if (termsLink && termsModal) {
    termsLink.addEventListener("click", function (e) {
      e.preventDefault();
      termsModal.classList.add("active");
      termsModal.style.display = "flex";
    });
  }

  // मोडल क्लोज (Close) बटन के लिए
  const closeBtns = document.querySelectorAll(
    ".modal-close, .close-modal, [data-close]",
  );
  closeBtns.forEach((btn) => {
    btn.addEventListener("click", function () {
      if (termsModal) {
        termsModal.classList.remove("active");
        termsModal.style.display = "none";
      }
    });
  });
});
// =========================================================
// Privacy Policy & Terms of Use Modal Full Setup
// =========================================================
document.addEventListener("DOMContentLoaded", function () {
  // 1. Terms of Use लिंक और उसके मोडल को ढूंढना
  const termsLinks = document.querySelectorAll(
    'a[href*="terms"], #footer-terms-link, .footer-nav-link:last-child',
  );
  const termsModal = document.querySelector(
    '#terms-modal, .terms-modal, .terms-container, div[id*="terms"], div[class*="terms-backdrop"]',
  );

  // 2. Terms of Use लिंक पर क्लिक करने पर मोडल खोलना
  termsLinks.forEach((link) => {
    if (link.textContent.toLowerCase().includes("terms")) {
      link.addEventListener("click", function (e) {
        e.preventDefault();
        if (termsModal) {
          termsModal.classList.add("active", "show", "open");
          termsModal.style.setProperty("display", "flex", "important");
          termsModal.style.setProperty("opacity", "1", "important");
          termsModal.style.setProperty("visibility", "visible", "important");
          termsModal.style.setProperty("pointer-events", "auto", "important");
          document.body.style.overflow = "hidden";
        }
      });
    }
  });

  // 3. कट (✕) बटन या मोडल के बाहर क्लिक करने पर तुरंत बंद करना
  document.addEventListener("click", function (e) {
    if (
      e.target.matches(
        ".modal-close, .close-modal, .btn-close, [data-close], .close, .close-btn, .close-icon",
      ) ||
      e.target.closest(
        ".modal-close, .close-modal, .btn-close, [data-close], .close, .close-btn",
      ) ||
      e.target.classList.contains("modal-overlay") ||
      e.target.classList.contains("modal-backdrop") ||
      e.target.classList.contains("terms-backdrop")
    ) {
      e.preventDefault();
      const allModals = document.querySelectorAll(
        ".modal, .terms-modal, .privacy-modal, #terms-modal, #privacy-modal, .terms-container, .modal-backdrop, .modal-overlay",
      );
      allModals.forEach((m) => {
        m.classList.remove("active", "show", "open");
        m.style.setProperty("display", "none", "important");
        m.style.setProperty("opacity", "0", "important");
        m.style.setProperty("visibility", "hidden", "important");
      });
      document.body.style.overflow = "auto";
    }
  });

  // 4. Escape बटन दबाने पर भी बंद हो
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      document
        .querySelectorAll(
          ".modal, .terms-modal, .privacy-modal, #terms-modal, #privacy-modal, .terms-container",
        )
        .forEach((m) => {
          m.classList.remove("active", "show", "open");
          m.style.setProperty("display", "none", "important");
        });
      document.body.style.overflow = "auto";
    }
  });
});

/* ================= TERMS MODAL FIX ================= */
const termsModalStyles = `
#terms-modal,
.terms-modal,
.terms-container {
  display: none;
  position: fixed !important;
  inset: 0 !important;
  width: 100vw !important;
  height: 100vh !important;
  background: rgba(0, 0, 0, 0.6) !important;
  backdrop-filter: blur(5px) !important;
  -webkit-backdrop-filter: blur(5px) !important;
  z-index: 999999 !important;
  justify-content: center !important;
  align-items: center !important;
  padding: 20px !important;
  box-sizing: border-box !important;
}

#terms-modal.active,
.terms-modal.active,
.terms-container.active {
  display: flex !important;
}

#terms-modal .modal-content,
#terms-modal .terms-card,
.terms-modal .modal-content,
.terms-container > div:first-child {
  background: #ffffff !important;
  color: #222222 !important;
  width: 100% !important;
  max-width: 650px !important;
  max-height: 85vh !important;
  overflow-y: auto !important;
  border-radius: 24px !important;
  padding: 35px 30px !important;
  position: relative !important;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.25) !important;
  display: flex !important;
  flex-direction: column !important;
  text-align: left !important;
}

#terms-modal .modal-body,
#terms-modal .terms-body,
.terms-modal .terms-body {
  display: block !important;
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
  width: 100% !important;
  margin-bottom: 12px !important;
}

#terms-modal .modal-close,
#terms-modal .close-btn,
.terms-modal .modal-close {
  position: absolute !important;
  top: 18px !important;
  right: 18px !important;
  width: 34px !important;
  height: 34px !important;
  border-radius: 50% !important;
  background: #f1f3f5 !important;
  color: #222222 !important;
  border: none !important;
  font-size: 16px !important;
  font-weight: bold !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  cursor: pointer !important;
  z-index: 1000 !important;
}
`;
/* ==================================================== */
/* =========================================================
   Terms of Use Modal - Click & Force Scroll Handler
   ========================================================= */

function openTermsPopup() {
  const modal =
    document.getElementById("terms-popup-modal") ||
    document.getElementById("terms-modal-popup") ||
    document.getElementById("terms");
  if (modal) {
    modal.style.setProperty("display", "flex", "important");
    document.body.style.overflow = "hidden";
  }
}

function closeTermsPopup() {
  const modal =
    document.getElementById("terms-popup-modal") ||
    document.getElementById("terms-modal-popup") ||
    document.getElementById("terms");
  if (modal) {
    modal.style.setProperty("display", "none", "important");
    document.body.style.overflow = "auto";
  }
}

// Global functions for inline HTML onclick attributes
window.openTermsPopup = openTermsPopup;
window.closeTermsPopup = closeTermsPopup;

document.addEventListener("DOMContentLoaded", function () {
  const modal =
    document.getElementById("terms-popup-modal") ||
    document.getElementById("terms-modal-popup") ||
    document.getElementById("terms");
  const card = modal ? modal.querySelector("div") : null;

  // 1. Mouse Wheel Force Scroll
  if (card) {
    card.addEventListener(
      "wheel",
      function (e) {
        e.stopPropagation();
        card.scrollTop += e.deltaY;
      },
      { passive: false },
    );

    // Touchpad & Touchscreen Scroll
    let startY = 0;
    card.addEventListener(
      "touchstart",
      function (e) {
        startY = e.touches[0].pageY;
      },
      { passive: true },
    );

    card.addEventListener(
      "touchmove",
      function (e) {
        e.stopPropagation();
        const moveY = startY - e.touches[0].pageY;
        card.scrollTop += moveY;
        startY = e.touches[0].pageY;
      },
      { passive: true },
    );
  }

  // 2. Footer Link Click Trigger
  document
    .querySelectorAll("a, .footer-nav-link, button")
    .forEach(function (el) {
      const txt = (el.textContent || "").trim().toLowerCase();
      if (txt.includes("terms") || txt.includes("conditions")) {
        el.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          openTermsPopup();
        });
      }
    });

  // 3. Close on Outside Backdrop Click
  if (modal) {
    modal.addEventListener("click", function (e) {
      if (e.target === modal) {
        closeTermsPopup();
      }
    });
  }

  // 4. Close on Escape Key
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      closeTermsPopup();
    }
  });
});
/* =========================================================
   Terms Modal Direct DOM Scroll Logic
   ========================================================= */

function openTermsPopup() {
  const modal =
    document.getElementById("terms-popup-modal") ||
    document.getElementById("terms-modal-popup") ||
    document.getElementById("terms");
  if (modal) {
    modal.style.setProperty("display", "flex", "important");
    document.body.style.overflow = "hidden";
  }
}

function closeTermsPopup() {
  const modal =
    document.getElementById("terms-popup-modal") ||
    document.getElementById("terms-modal-popup") ||
    document.getElementById("terms");
  if (modal) {
    modal.style.setProperty("display", "none", "important");
    document.body.style.overflow = "auto";
  }
}

window.openTermsPopup = openTermsPopup;
window.closeTermsPopup = closeTermsPopup;

// Direct Mousewheel event delegation
document.addEventListener(
  "wheel",
  function (e) {
    const modal =
      document.getElementById("terms-popup-modal") ||
      document.getElementById("terms-modal-popup") ||
      document.getElementById("terms");
    if (
      modal &&
      (modal.style.display === "flex" || modal.classList.contains("active"))
    ) {
      const card = modal.querySelector("div");
      if (card && (e.target === card || card.contains(e.target))) {
        card.scrollTop += e.deltaY;
      }
    }
  },
  { passive: true },
);

// Keyboard Arrow Up / Down scroll support
document.addEventListener("keydown", function (e) {
  const modal =
    document.getElementById("terms-popup-modal") ||
    document.getElementById("terms-modal-popup") ||
    document.getElementById("terms");
  if (modal && modal.style.display === "flex") {
    const card = modal.querySelector("div");
    if (card) {
      if (e.key === "ArrowDown") {
        card.scrollTop += 60;
      } else if (e.key === "ArrowUp") {
        card.scrollTop -= 60;
      }
    }
  }
});
// Terms of Use Close Button Direct Fix
document.addEventListener("click", function (e) {
  if (
    e.target.innerText === "✕" ||
    e.target.closest("button")?.innerText?.includes("✕") ||
    e.target.id === "terms-close-btn" ||
    e.target.classList.contains("modal-close-btn")
  ) {
    const terms =
      document.getElementById("terms-modal") ||
      document.getElementById("terms");
    if (terms) {
      terms.style.setProperty("display", "none", "important");
      document.body.style.overflow = "auto";
    }
  }
});

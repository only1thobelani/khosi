/* Site behaviour — content comes from Supabase (or data.js until it is connected) */
(async function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const root = document.documentElement;

  /* ---------- Intro curtain (plays on every load) ---------- */
  const intro = $("[data-intro]");
  if (root.classList.contains("no-intro")) {
    intro.remove();
  } else {
    setTimeout(() => intro.classList.add("done"), 1700);
    intro.addEventListener("transitionend", () => intro.remove());
  }

  /* ---------- Load content (the intro curtain covers the wait) ---------- */
  const DATA = await KhosiStore.load();
  const { SITE, GALLERY, RATES, RATE_NOTES, TRAVEL, BOOKING_MODE } = DATA;
  let BOOKINGS = DATA.BOOKINGS;
  const instantMode = BOOKING_MODE === "instant";
  // Draft notes disappear once the site is connected (the stock-photo note stays until she uploads)
  if (DATA.live) $$("[data-draft]").forEach(el => { if (!(DATA.STOCK_GALLERY && el.matches(".gallery-note"))) el.remove(); });

  /* ---------- Basic text ---------- */
  $$("[data-name]").forEach(el => { el.textContent = SITE.name; });
  $("[data-tagline]").textContent = SITE.tagline;
  $("[data-location]").textContent = SITE.location;
  $("[data-bio]").textContent = SITE.bio;
  $("[data-quote]").textContent = SITE.quote || "";
  $(".sticky-book").textContent = "Book " + SITE.name;
  const emailLink = $("[data-email]");
  emailLink.textContent = SITE.email;
  emailLink.href = "mailto:" + SITE.email;
  $("[data-instagram]").href = SITE.instagram;
  $("[data-year]").textContent = new Date().getFullYear();

  // WhatsApp click-to-chat (only when a number is set)
  const waNumber = String(SITE.whatsapp || "").replace(/[^\d]/g, "");
  if (waNumber) {
    const waText = encodeURIComponent(`Hi ${SITE.name}, I'd like to enquire about a booking.`);
    [$("[data-whatsapp]"), $("[data-whatsapp-footer]")].forEach(a => {
      a.href = `https://wa.me/${waNumber}?text=${waText}`;
      a.hidden = false;
    });
  }
  $("[data-stats]").innerHTML = SITE.stats
    .map(s => `<li><span>${esc(s.label)}</span><strong>${esc(s.value)}</strong></li>`).join("");

  // Hero: her main gallery photo once she's uploaded one; until then the blush sample photo
  const usingSamples = !DATA.live || DATA.STOCK_GALLERY;
  const heroPhoto = usingSamples && typeof HERO !== "undefined" ? HERO : GALLERY.find(g => g.src);
  if (heroPhoto) {
    const hero = $(".hero-image");
    hero.classList.remove("placeholder");
    hero.style.backgroundImage = `url("${heroPhoto.src}")`;
    document.body.classList.toggle("hero-blush", !!heroPhoto.blush);
  }

  /* ---------- Scroll: progress line, nav style, sticky Book button ---------- */
  const nav = $(".nav"), hero = $(".hero"), bar = $("[data-progress]");
  const sticky = $("[data-sticky-book]"), book = $("#book");
  function onScroll() {
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(y / max, 1) : 0})`;
    const heroEnd = hero.offsetHeight - nav.offsetHeight;
    nav.classList.toggle("on-hero", y < heroEnd);
    sticky.classList.toggle("show", y > heroEnd * 0.6 && book.getBoundingClientRect().top > window.innerHeight);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  /* ---------- Fade-up on scroll ---------- */
  const revealIO = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add("in"); revealIO.unobserve(e.target); }
  }), { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  const reveal = el => { el.classList.add("reveal"); revealIO.observe(el); };
  $$(".section-head, .about-bio, .about-side, .quote blockquote, .filters, .cal-wrap, .rates, .rate-notes, .book-form").forEach(reveal);

  // On touch screens there's no hover, so photos turn to colour
  // as they pass through the middle of the screen instead.
  const touch = window.matchMedia("(hover: none)").matches;
  const litIO = touch ? new IntersectionObserver(entries => entries.forEach(e =>
    e.target.classList.toggle("lit", e.isIntersecting)), { rootMargin: "-35% 0px -35% 0px" }) : null;

  /* ---------- Gallery, filters + lightbox ---------- */
  const media = item => item.src
    ? `<img src="${esc(item.src)}" alt="${esc(item.caption)}" loading="lazy" />`
    : `<div class="placeholder" data-label="Add photo"></div>`;

  let shown = GALLERY;
  const grid = $("[data-gallery]");
  function renderGallery(cat) {
    shown = cat === "All" ? GALLERY : GALLERY.filter(g => g.category === cat);
    grid.innerHTML = shown.map((item, i) => `
      <figure class="tile ${esc(item.shape || "square")}" data-index="${i}">
        ${media(item)}
        <figcaption>${esc(item.caption)}</figcaption>
      </figure>`).join("");
    $$(".tile", grid).forEach((t, i) => {
      t.style.transitionDelay = (i % 4) * 90 + "ms";
      reveal(t);
      if (litIO) litIO.observe(t);
      t.addEventListener("click", () => showLb(i));
    });
  }

  const cats = ["All", ...new Set(GALLERY.map(g => g.category).filter(Boolean))];
  const filters = $("[data-filters]");
  filters.innerHTML = cats.map((c, i) =>
    `<button class="filter${i === 0 ? " active" : ""}" role="tab" aria-selected="${i === 0}" data-cat="${esc(c)}">${esc(c)}</button>`).join("");
  $$(".filter", filters).forEach(btn => btn.addEventListener("click", () => {
    $$(".filter", filters).forEach(b => { b.classList.toggle("active", b === btn); b.setAttribute("aria-selected", b === btn); });
    renderGallery(btn.dataset.cat);
  }));
  renderGallery("All");

  const lb = $("[data-lightbox]");
  let lbIndex = 0;
  const showLb = i => {
    lbIndex = (i + shown.length) % shown.length;
    $("[data-lb-media]").innerHTML = media(shown[lbIndex]);
    $("[data-lb-caption]").textContent = shown[lbIndex].caption;
    lb.hidden = false;
    document.body.style.overflow = "hidden";
  };
  const closeLb = () => { lb.hidden = true; document.body.style.overflow = ""; };
  $("[data-lb-close]").addEventListener("click", closeLb);
  $("[data-lb-prev]").addEventListener("click", () => showLb(lbIndex - 1));
  $("[data-lb-next]").addEventListener("click", () => showLb(lbIndex + 1));
  lb.addEventListener("click", e => { if (e.target === lb) closeLb(); });
  document.addEventListener("keydown", e => {
    if (lb.hidden) return;
    if (e.key === "Escape") closeLb();
    if (e.key === "ArrowLeft") showLb(lbIndex - 1);
    if (e.key === "ArrowRight") showLb(lbIndex + 1);
  });

  /* ---------- Calendar ---------- */
  // Dates are handled as "YYYY-MM-DD" strings so time zones can't shift a day.
  const pad = n => String(n).padStart(2, "0");
  const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
  const now = new Date();
  const todayIso = iso(now.getFullYear(), now.getMonth(), now.getDate());
  const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const STATUS = {
    open:        { label: "Available",        short: "Open" },
    hold:        { label: "Provisional hold", short: "Hold" },
    requested:   { label: "Pending request",  short: "Pending" },
    booked:      { label: "Booked",           short: "Booked" },
    unavailable: { label: "Unavailable",      short: "Away" }
  };

  const bookingFor = dateIso => BOOKINGS.find(b => dateIso >= b.start && dateIso <= (b.end || b.start));
  const publicName = b => b.status === "requested" ? "Someone has asked for this date"
    : b.status === "unavailable" ? b.type
    : (b.showClient ? b.client : "Private client") + (b.type ? " · " + b.type : "");
  const prettyDate = (dateIso, opts = { weekday: "long", day: "numeric", month: "long", year: "numeric" }) => {
    const [y, m, d] = dateIso.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-ZA", opts);
  };

  /* ---------- Travel ---------- */
  const TRIPS = (typeof TRAVEL === "undefined" ? [] : TRAVEL)
    .filter(t => t.city && t.start && (t.end || t.start) >= todayIso)
    .sort((a, b) => a.start.localeCompare(b.start));
  const tripFor = dateIso => TRIPS.find(t => dateIso >= t.start && dateIso <= (t.end || t.start));
  const tripDates = t => {
    const [sy, sm] = t.start.split("-"), end = t.end || t.start, [ey, em] = end.split("-");
    if (end === t.start) return prettyDate(t.start, { day: "numeric", month: "short" });
    if (sy === ey && sm === em) return prettyDate(t.start, { day: "numeric" }) + "–" + prettyDate(end, { day: "numeric", month: "short" });
    return prettyDate(t.start, { day: "numeric", month: "short" }) + " – " + prettyDate(end, { day: "numeric", month: "short" });
  };
  const daysUntil = dateIso => {
    const [y, m, d] = dateIso.split("-").map(Number);
    return Math.round((new Date(y, m - 1, d) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
  };
  const isNow = t => t.start <= todayIso;
  const tripHeadline = t => isNow(t)
    ? `Now in ${t.city} until ${prettyDate(t.end || t.start, { day: "numeric", month: "short" })}`
    : `Coming to ${t.city} · ${tripDates(t)}`;

  function renderTravel() {
    const panel = $("[data-travel]"), alert = $("[data-hero-alert]");
    if (!TRIPS.length) return;
    const next = TRIPS[0];
    alert.hidden = false;
    $("span", alert).textContent = tripHeadline(next);
    alert.addEventListener("click", () => { panel.open = true; });

    panel.hidden = false;
    $("[data-travel-headline]").innerHTML = esc(tripHeadline(next)) +
      (TRIPS.length > 1 ? ` <em class="more">+${TRIPS.length - 1} more ${TRIPS.length > 2 ? "trips" : "trip"}</em>` : "");
    $("[data-travel-list]").innerHTML = TRIPS.map((t, i) => {
      const n = daysUntil(t.start);
      const when = isNow(t) ? "Here now" : n === 1 ? "Tomorrow" : n < 14 ? `In ${n} days` : "Upcoming";
      return `<li class="${isNow(t) ? "now" : ""}">
        <div class="trip-when"><span>${esc(tripDates(t))}</span><em>${when}</em></div>
        <div class="trip-what">
          <h4>${esc(t.city)}${t.region ? `<small>${esc(t.region)}</small>` : ""}</h4>
          ${t.note ? `<p>${esc(t.note)}</p>` : ""}
        </div>
        <a href="#book" class="btn btn-line" data-trip="${i}">Book in ${esc(t.city)}</a>
      </li>`;
    }).join("");
    $$("[data-trip]").forEach(a => a.addEventListener("click", () => {
      const t = TRIPS[a.dataset.trip];
      $('[name="date"]').value = t.start > todayIso ? t.start : todayIso;
      $('[name="location"]').value = t.city;
      checkDate();
    }));
  }

  let viewY = now.getFullYear(), viewM = now.getMonth();
  let selected = null;

  function renderCalendar() {
    $("[data-month-label]").textContent = `${MONTHS[viewM]} ${viewY}`;
    $("[data-prev]").disabled = viewY === now.getFullYear() && viewM === now.getMonth();

    const firstWeekday = (new Date(viewY, viewM, 1).getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(viewY, viewM + 1, 0).getDate();
    let html = "";
    for (let i = 0; i < firstWeekday; i++) html += `<span class="day empty"></span>`;

    for (let d = 1; d <= daysInMonth; d++) {
      const dIso = iso(viewY, viewM, d);
      const past = dIso < todayIso;
      const b = bookingFor(dIso);
      const status = b ? b.status : "open";
      const cls = ["day", past ? "past" : status];
      if (dIso === todayIso) cls.push("today");
      const trip = !past && tripFor(dIso);
      if (trip) cls.push("on-tour");
      if (dIso === selected) cls.push("selected");
      html += `<button class="${cls.join(" ")}" data-date="${dIso}" ${past ? "disabled" : ""}
                 aria-label="${prettyDate(dIso)}: ${STATUS[status].label}${trip ? ", in " + esc(trip.city) : ""}">
                 <span>${d}</span>${past || DATA.offline ? "" : `<small>${STATUS[status].short}</small>`}
               </button>`;
    }
    $("[data-cal-grid]").innerHTML = html;
    $$(".day[data-date]:not(.past)").forEach(el => el.addEventListener("click", () => selectDay(el.dataset.date)));
  }

  function selectDay(dIso) {
    selected = dIso;
    renderCalendar();
    const b = bookingFor(dIso);
    const status = b ? b.status : "open";
    if (DATA.offline) {
      $("[data-day-detail]").innerHTML = `<p class="eyebrow">Selected date</p><h4>${prettyDate(dIso)}</h4>
        <p class="day-detail-text">The latest dates didn't load, so this date can't be checked right now. You can still send a request and ${esc(SITE.name)} will confirm.</p>
        <a href="#book" class="btn btn-line" data-book-date="${dIso}">Request this date</a>`;
      $("[data-book-date]").addEventListener("click", () => { $('[name="date"]').value = dIso; });
      return;
    }
    let body = `<p class="eyebrow">Selected date</p><h4>${prettyDate(dIso)}</h4>
                <span class="status-pill">${STATUS[status].label}</span>`;
    const trip = tripFor(dIso);
    if (trip) body += `<p class="travel-note">In ${esc(trip.city)} · ${esc(tripDates(trip))}</p>`;
    if (status === "open") {
      body += `<p class="day-detail-text">This date is open for bookings.</p>
               <a href="#book" class="btn btn-red" data-book-date="${dIso}">${instantMode ? "Book this date" : "Request this date"}</a>`;
    } else if (status === "hold" || status === "requested") {
      body += `<p class="day-detail-text">${esc(publicName(b))}. ${status === "hold" ? "This date has a provisional hold." : "It's waiting for confirmation."} You can still request it as a second option.</p>
               <a href="#book" class="btn btn-line" data-book-date="${dIso}">Request 2nd option</a>`;
    } else {
      body += `<p class="day-detail-text">${esc(publicName(b))}. Not available on this date.</p>`;
    }
    $("[data-day-detail]").innerHTML = body;
    const btn = $("[data-book-date]");
    if (btn) btn.addEventListener("click", () => {
      $('[name="date"]').value = dIso;
      if (trip) $('[name="location"]').value = trip.city;
      checkDate();
    });
  }

  function renderUpcoming() {
    const list = BOOKINGS
      .filter(b => (b.status === "booked" || b.status === "hold") && (b.end || b.start) >= todayIso)
      .sort((a, b) => a.start.localeCompare(b.start))
      .slice(0, 5);
    $("[data-upcoming]").innerHTML = list.length ? list.map(b => {
      const when = prettyDate(b.start, { day: "numeric", month: "short" }) +
        (b.end ? "–" + prettyDate(b.end, { day: "numeric" }) : "");
      return `<li><span class="when">${when}</span>
              <span class="what">${esc(b.showClient ? b.client : "Private client")}<em>${esc(b.type || "")} · ${STATUS[b.status].label}</em></span></li>`;
    }).join("") : DATA.offline ? `<li><span class="what">The latest bookings didn't load.</span></li>`
                : `<li><span class="what">No upcoming bookings. All dates are open.</span></li>`;
  }

  $("[data-prev]").addEventListener("click", () => { if (--viewM < 0) { viewM = 11; viewY--; } renderCalendar(); });
  $("[data-next]").addEventListener("click", () => { if (++viewM > 11) { viewM = 0; viewY++; } renderCalendar(); });
  if (DATA.offline) {
    // Say so plainly instead of showing every date as open
    const note = document.createElement("p");
    note.className = "cal-offline";
    note.innerHTML = `The latest dates and trips didn't load. <button type="button">Try again</button>`;
    $(".cal-wrap").before(note);
    $("button", note).addEventListener("click", () => location.reload());
    $(".cal-legend").style.display = "none"; // the key means nothing without dates
  }
  renderCalendar();
  renderUpcoming();
  renderTravel();

  /* ---------- Rates ---------- */
  $("[data-rates]").innerHTML = RATES.map(r => `
    <article class="rate ${r.featured ? "featured" : ""}">
      <p class="eyebrow">${r.featured ? "Most requested" : "&nbsp;"}</p>
      <h3>${esc(r.title)}</h3>
      <p class="price">${esc(r.price)}</p>
      <p class="unit">${esc(r.unit)}</p>
      <ul>${r.features.map(f => `<li>${esc(f)}</li>`).join("")}</ul>
      <a href="#book" class="btn btn-line" data-rate="${esc(r.title)}">Enquire</a>
    </article>`).join("");
  $("[data-rate-notes]").innerHTML = RATE_NOTES.map(n => `<li>${esc(n)}</li>`).join("");
  $$("[data-rate]").forEach(a => a.addEventListener("click", () => {
    const sel = $('[name="type"]');
    [...sel.options].forEach(o => { if (o.text === a.dataset.rate) sel.value = o.value; });
  }));

  /* ---------- Booking form ---------- */
  const form = $("[data-book-form]");
  const dateInput = $('[name="date"]');
  dateInput.min = todayIso;

  // Wording depends on whether she approves requests or takes instant bookings
  if (instantMode) {
    $("[data-book-title]").textContent = "Book a date";
    $("[data-book-sub]").textContent = "Pick an open date and it's yours. You'll get a confirmation by email straight away.";
    $("[data-book-submit]").textContent = "Book this date";
  }
  const warn = $("[data-form-warning]");
  const submitBtn = $("[data-book-submit]");

  function checkDate() {
    const b = dateInput.value && bookingFor(dateInput.value);
    const t = dateInput.value && tripFor(dateInput.value);
    const notes = [
      !b ? "" :
      b.status === "hold" || b.status === "requested"
        ? "Heads up: someone already has this date pending. Your request will go in as a second option."
        : "This date is already taken. Please choose another open date.",
      t ? `${SITE.name} will be in ${t.city} on this date.` : ""
    ];
    warn.classList.remove("ok");
    warn.textContent = notes.filter(Boolean).join(" ");
  }
  dateInput.addEventListener("change", checkDate);

  function mailtoFallback(f) {
    const subject = `Booking request: ${f.type} on ${prettyDate(f.date, { day: "numeric", month: "long", year: "numeric" })}`;
    const body = [
      `Name: ${f.name}`, `Company: ${f.company || "-"}`, `Email: ${f.email}`, `Phone: ${f.phone || "-"}`,
      `Date: ${f.date}`, `Type of work: ${f.type}`, `Location: ${f.location || "-"}`, "", f.message || ""
    ].join("\n");
    window.location.href = `mailto:${SITE.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    warn.textContent = `Your email app should open with this request. If it doesn't, email ${SITE.email} directly.`;
  }

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    const b = bookingFor(f.date);
    if (b && (b.status === "booked" || b.status === "unavailable")) { checkDate(); return; }
    if (!KhosiStore.configured) return mailtoFallback(f);

    const label = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = "Sending…";
    try {
      const r = await fetch("/api/book", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f)
      });
      const out = await r.json().catch(() => ({}));
      if (r.status === 503 || r.status === 404) return mailtoFallback(f); // online booking not switched on yet
      if (!r.ok) throw new Error(out.error || "Something went wrong. Please try again.");
      const when = prettyDate(f.date, { day: "numeric", month: "long" });
      warn.classList.add("ok");
      warn.textContent = out.status === "booked"
        ? `You're booked for ${when}. A confirmation is on its way to ${f.email}.`
        : `Request sent for ${when}. ${SITE.name} will confirm by email${out.emailed === false ? "" : ` (a copy went to ${f.email})`}.`;
      form.reset();
      const fresh = await KhosiStore.loadCalendar().catch(() => null);
      if (fresh) { BOOKINGS = fresh; renderCalendar(); renderUpcoming(); }
    } catch (err) {
      warn.classList.remove("ok");
      warn.textContent = err.message;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = label;
    }
  });
})();

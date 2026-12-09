/* Loads the site's content.
   Connected: reads from Supabase (photos, calendar, travel, profile, rates).
   Not connected yet: uses the sample content in data.js. */
window.KhosiStore = (function () {
  const cfg = window.KHOSI_CONFIG || {};
  const configured = Boolean(cfg.supabaseUrl && cfg.supabaseKey);

  // New Supabase keys go in the apikey header only; old JWT-style keys also need Authorization.
  const headers = () => {
    const h = { apikey: cfg.supabaseKey };
    if (cfg.supabaseKey.startsWith("eyJ")) h.Authorization = "Bearer " + cfg.supabaseKey;
    return h;
  };
  const get = async path => {
    // Give up after 8 seconds rather than leaving the page waiting on a bad connection
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const r = await fetch(`${cfg.supabaseUrl}/rest/v1/${path}`, { headers: headers(), signal: ctrl.signal });
      if (!r.ok) throw new Error(`${path}: ${r.status}`);
      return r.json();
    } finally { clearTimeout(timer); }
  };
  const wait = ms => new Promise(r => setTimeout(r, ms));

  const monthStart = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
  };

  function sample() {
    return {
      live: false,
      SITE, GALLERY, BOOKINGS, RATES, RATE_NOTES,
      TRAVEL: typeof TRAVEL === "undefined" ? [] : TRAVEL,
      BOOKING_MODE: "request"
    };
  }

  // Database rows → the shapes script.js already understands.
  const toBooking = b => ({
    start: b.start_date,
    end: b.end_date && b.end_date !== b.start_date ? b.end_date : undefined,
    status: b.status, client: b.client || "", type: b.type || "", showClient: !!b.show_client
  });
  const toTrip = t => ({ city: t.city, region: t.region || "", start: t.start_date, end: t.end_date, note: t.note || "" });
  const toPhoto = g => ({ src: g.src, caption: g.caption || "", shape: g.shape || "square", category: g.category || "" });

  // Connected but the database couldn't be reached: never show sample trips or bookings to
  // visitors. Show no trips, no booked dates, and let the page say the dates didn't load.
  function offline() {
    return {
      live: true, offline: true,
      SITE, GALLERY, STOCK_GALLERY: true, RATES, RATE_NOTES,
      BOOKINGS: [], TRAVEL: [], BOOKING_MODE: "request"
    };
  }

  async function load() {
    if (!configured) return sample();
    try { return await loadLive(); }
    catch (e) {
      console.warn("Couldn't reach Supabase, trying once more.", e);
      await wait(1200);
      try { return await loadLive(); }
      catch (e2) {
        console.warn("Still couldn't reach Supabase; showing the page without dates or trips.", e2);
        return offline();
      }
    }
  }

  async function loadLive() {
    const from = monthStart();
    const [settings, gallery, calendar, travel] = await Promise.all([
      get("settings?select=data&id=eq.1"),
      get("gallery?select=src,caption,shape,category&order=sort.asc,created_at.asc"),
      get(`public_calendar?select=*&end_date=gte.${from}&order=start_date.asc`),
      get(`travel?select=*&end_date=gte.${from}&order=start_date.asc`)
    ]);
    const s = (settings[0] && settings[0].data) || {};
    return {
      live: true,
      SITE: Object.assign({}, SITE, s.site || {}),
      GALLERY: gallery.length ? gallery.map(toPhoto) : GALLERY,   // stock photos until she uploads
      STOCK_GALLERY: !gallery.length,
      BOOKINGS: calendar.map(toBooking),
      TRAVEL: travel.map(toTrip),
      RATES: s.rates && s.rates.length ? s.rates : RATES,
      RATE_NOTES: s.rate_notes || RATE_NOTES,
      BOOKING_MODE: s.booking_mode === "instant" ? "instant" : "request"
    };
  }

  // Just the calendar, for refreshing after someone books.
  async function loadCalendar() {
    if (!configured) return null;
    const rows = await get(`public_calendar?select=*&end_date=gte.${monthStart()}&order=start_date.asc`);
    return rows.map(toBooking);
  }

  return { configured, load, loadCalendar };
})();

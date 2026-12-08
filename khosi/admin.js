/* Khosi area: sign in, then manage bookings, gallery, travel, profile and rates.
   Connected: reads and writes Supabase. Not connected: a demo that keeps changes in memory. */
(async function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const cfg = window.KHOSI_CONFIG || {};
  const live = Boolean(cfg.supabaseUrl && cfg.supabaseKey);

  /* ---------- Small helpers ---------- */
  const toastEl = $("[data-toast]");
  let toastTimer;
  function toast(msg, isError = false) {
    toastEl.textContent = msg;
    toastEl.classList.toggle("error", isError);
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), isError ? 5000 : 2200);
  }
  const pad = n => String(n).padStart(2, "0");
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const pretty = (iso, opts = { weekday: "short", day: "numeric", month: "short" }) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-ZA", opts);
  };
  const range = (a, b) => !b || a === b ? pretty(a) : `${pretty(a, { day: "numeric", month: "short" })} – ${pretty(b, { day: "numeric", month: "short" })}`;
  const ago = ts => {
    const mins = Math.round((Date.now() - new Date(ts)) / 60000);
    if (mins < 60) return `${Math.max(mins, 1)} min ago`;
    if (mins < 1440) return `${Math.round(mins / 60)} h ago`;
    return `${Math.round(mins / 1440)} days ago`;
  };
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));
  const STATUS_LABEL = { booked: "Booked", hold: "Hold", unavailable: "Unavailable", requested: "Pending", declined: "Declined" };
  const formData = form => Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, typeof v === "string" ? v.trim() : v]));
  async function busy(btn, fn) {
    btn.disabled = true;
    try { return await fn(); } finally { btn.disabled = false; }
  }

  /* =====================================================
     DATA: Supabase when connected, in-memory demo otherwise
     ===================================================== */
  function demoApi() {
    const settings = { site: { ...SITE, whatsapp: "" }, rates: JSON.parse(JSON.stringify(RATES)), rate_notes: [...RATE_NOTES], booking_mode: "request" };
    const soon = (days) => { const d = new Date(); d.setDate(d.getDate() + days); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
    const bookings = BOOKINGS.map(b => ({
      id: uuid(), start_date: b.start, end_date: b.end || b.start, status: b.status, client: b.client || "",
      type: b.type || "", show_client: !!b.showClient, contact_name: "", contact_email: "", contact_phone: "",
      location: "", message: "", source: "admin", created_at: new Date().toISOString()
    }));
    bookings.push({
      id: uuid(), start_date: soon(6), end_date: soon(6), status: "requested", client: "Studio Aria", type: "Editorial & Campaign",
      show_client: false, contact_name: "Naledi M.", contact_email: "naledi@example.com", contact_phone: "+27 82 000 0000",
      location: "Johannesburg", message: "Two-look editorial for our winter issue. Half day, studio in Rosebank.",
      source: "website", created_at: new Date(Date.now() - 2 * 3600e3).toISOString()
    });
    const travel = (typeof TRAVEL === "undefined" ? [] : TRAVEL).map(t => ({ id: uuid(), city: t.city, region: t.region || "", start_date: t.start, end_date: t.end || t.start, note: t.note || "" }));
    const gallery = [];
    const wait = () => new Promise(r => setTimeout(r, 150));
    return {
      async session() { return null; },
      async signIn() { await wait(); return true; },
      async signOut() {},
      async resetPassword() { await wait(); },
      async setPassword() { await wait(); },
      async loadAll() { return JSON.parse(JSON.stringify({ settings, bookings, travel, gallery })); }, // a copy, like a real database
      async saveSettings(data) { await wait(); Object.assign(settings, data); },
      async saveBooking(row) {
        await wait();
        if (row.id) { Object.assign(bookings.find(b => b.id === row.id), row); return { ...row }; }
        const r = { ...row, id: uuid(), source: "admin", created_at: new Date().toISOString() };
        bookings.push(r); return { ...r };
      },
      async deleteBooking(id) { await wait(); bookings.splice(bookings.findIndex(b => b.id === id), 1); },
      async bookingAction(id, action) { await wait(); bookings.find(b => b.id === id).status = action === "accept" ? "booked" : "declined"; return { emailed: false }; },
      async saveTrip(row) {
        await wait();
        if (row.id) { Object.assign(travel.find(t => t.id === row.id), row); return { ...row }; }
        const r = { ...row, id: uuid() }; travel.push(r); return { ...r };
      },
      async deleteTrip(id) { await wait(); travel.splice(travel.findIndex(t => t.id === id), 1); },
      async uploadPhoto(blob, meta) {
        await wait();
        const r = { id: uuid(), src: URL.createObjectURL(blob), path: null, created_at: new Date().toISOString(), ...meta };
        gallery.push(r); return { ...r };
      },
      async updatePhoto(id, patch) { Object.assign(gallery.find(g => g.id === id), patch); },
      async deletePhoto(row) { gallery.splice(gallery.findIndex(g => g.id === row.id), 1); },
      async saveOrder(rows) { rows.forEach((r, i) => { r.sort = i; const g = gallery.find(x => x.id === r.id); if (g) g.sort = i; }); gallery.sort((a, b) => a.sort - b.sort); }
    };
  }

  function liveApi() {
    const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
    const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
    const emailFor = username => {
      const u = username.trim().toLowerCase();
      if (u.includes("@")) return u;
      const map = cfg.usernames || {};
      const key = Object.keys(map).find(k => k.toLowerCase() === u);
      return key ? map[key] : null;
    };
    async function isAdmin() {
      const { data } = await sb.rpc("is_admin");
      return data === true;
    }
    return {
      sb,
      async session() {
        const { data } = await sb.auth.getSession();
        return data.session && (await isAdmin()) ? data.session : null;
      },
      async signIn(username, password) {
        const email = emailFor(username);
        if (!email) throw new Error("Username or password is incorrect.");
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw new Error("Username or password is incorrect.");
        if (!(await isAdmin())) { await sb.auth.signOut(); throw new Error("This login isn't allowed into the Khosi area."); }
        return true;
      },
      async signOut() { await sb.auth.signOut(); },
      async resetPassword(username) {
        const email = emailFor(username);
        if (!email) throw new Error("Type your username first.");
        must(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }));
      },
      async setPassword(password) { must(await sb.auth.updateUser({ password })); },
      async loadAll() {
        const [s, bookings, travel, gallery] = await Promise.all([
          sb.from("settings").select("data").eq("id", 1).single(),
          sb.from("bookings").select("*").order("start_date"),
          sb.from("travel").select("*").order("start_date"),
          sb.from("gallery").select("*").order("sort").order("created_at")
        ]);
        return { settings: must(s).data, bookings: must(bookings), travel: must(travel), gallery: must(gallery) };
      },
      async saveSettings(data) { must(await sb.from("settings").update({ data, updated_at: new Date().toISOString() }).eq("id", 1)); },
      async saveBooking(row) {
        const { id, ...fields } = row;
        return id ? must(await sb.from("bookings").update(fields).eq("id", id).select().single())
                  : must(await sb.from("bookings").insert(fields).select().single());
      },
      async deleteBooking(id) { must(await sb.from("bookings").delete().eq("id", id)); },
      async bookingAction(id, action) {
        const { data } = await sb.auth.getSession();
        const r = await fetch("/api/booking-action", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session && data.session.access_token}` },
          body: JSON.stringify({ id, action })
        });
        const out = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(out.error || "Couldn't update the booking.");
        return out;
      },
      async saveTrip(row) {
        const { id, ...fields } = row;
        return id ? must(await sb.from("travel").update(fields).eq("id", id).select().single())
                  : must(await sb.from("travel").insert(fields).select().single());
      },
      async deleteTrip(id) { must(await sb.from("travel").delete().eq("id", id)); },
      async uploadPhoto(blob, meta) {
        const path = `${uuid()}.jpg`;
        must(await sb.storage.from("gallery").upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" }));
        const src = sb.storage.from("gallery").getPublicUrl(path).data.publicUrl;
        return must(await sb.from("gallery").insert({ src, path, ...meta }).select().single());
      },
      async updatePhoto(id, patch) { must(await sb.from("gallery").update(patch).eq("id", id)); },
      async deletePhoto(row) {
        must(await sb.from("gallery").delete().eq("id", row.id));
        if (row.path) await sb.storage.from("gallery").remove([row.path]);
      },
      async saveOrder(rows) {
        rows.forEach((r, i) => { r.sort = i; });
        const results = await Promise.all(rows.map(r => sb.from("gallery").update({ sort: r.sort }).eq("id", r.id)));
        results.forEach(must);
      }
    };
  }

  async function loadSupabaseLibrary() {
    await new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
      s.onload = resolve;
      s.onerror = () => reject(new Error("Couldn't load Supabase. Check the internet connection."));
      document.head.appendChild(s);
    });
  }

  // The demo only runs on this computer; online it waits until Supabase is connected.
  const local = ["localhost", "127.0.0.1", ""].includes(location.hostname);
  if (!live && !local) {
    document.body.innerHTML = `<main class="login"><div class="login-card"><p class="eyebrow">Private</p><h1>Khosi</h1>
      <p>This area isn't switched on yet.</p><a href="../" class="back">← Back to site</a></div></main>`;
    return;
  }

  let api;
  try {
    if (live) { await loadSupabaseLibrary(); api = liveApi(); } else { api = demoApi(); }
  } catch (e) {
    document.body.innerHTML = `<p style="padding:2rem">${esc(e.message)}</p>`;
    return;
  }
  $("[data-demo]").hidden = live;

  /* =====================================================
     SIGN IN
     ===================================================== */
  const loginView = $("[data-login]"), appView = $("[data-app]");
  const loginForm = $("[data-login-form]"), resetForm = $("[data-reset-form]");
  const showLogin = () => { appView.hidden = true; loginView.hidden = false; resetForm.hidden = true; loginForm.hidden = false; };

  loginForm.addEventListener("submit", async e => {
    e.preventDefault();
    const { username, password } = formData(loginForm);
    const msg = $("[data-login-msg]");
    msg.textContent = "";
    msg.classList.remove("ok");
    await busy($("button[type=submit]", loginForm), async () => {
      try { await api.signIn(username, password); loginForm.reset(); await openApp(); }
      catch (err) { msg.textContent = err.message; }
    });
  });

  $("[data-forgot]").addEventListener("click", async () => {
    const msg = $("[data-login-msg]");
    try {
      await api.resetPassword($("[name=username]", loginForm).value);
      msg.classList.add("ok");
      msg.textContent = "Check your email for a link to set a new password.";
    } catch (err) { msg.classList.remove("ok"); msg.textContent = err.message; }
  });

  // Arriving from the "reset password" email
  if (live) {
    api.sb.auth.onAuthStateChange(event => {
      if (event === "PASSWORD_RECOVERY") {
        appView.hidden = true; loginView.hidden = false; loginForm.hidden = true; resetForm.hidden = false;
      }
    });
  }
  resetForm.addEventListener("submit", async e => {
    e.preventDefault();
    const msg = $("[data-reset-msg]");
    await busy($("button", resetForm), async () => {
      try { await api.setPassword(formData(resetForm).password); resetForm.reset(); toast("Password saved"); await openApp(); }
      catch (err) { msg.textContent = err.message; }
    });
  });

  $("[data-signout]").addEventListener("click", async () => { await api.signOut(); showLogin(); });

  /* =====================================================
     THE KHOSI AREA
     ===================================================== */
  let S = null; // { settings, bookings, travel, gallery }

  async function openApp() {
    try { S = await api.loadAll(); }
    catch (err) { toast(err.message, true); showLogin(); return; }
    loginView.hidden = true;
    appView.hidden = false;
    renderMode(); renderRequests(); renderEntries(); renderTrips(); renderPhotos(); renderProfile();
  }

  // Tabs
  $$("[data-tab]").forEach(t => t.addEventListener("click", () => {
    $$("[data-tab]").forEach(x => x.classList.toggle("active", x === t));
    $$("[data-panel]").forEach(p => { p.hidden = p.dataset.panel !== t.dataset.tab; });
    window.scrollTo(0, 0);
  }));

  /* ---------- Booking mode ---------- */
  function renderMode() {
    const mode = S.settings.booking_mode === "instant" ? "instant" : "request";
    $$("[data-mode-value]").forEach(b => b.classList.toggle("on", b.dataset.modeValue === mode));
  }
  $$("[data-mode-value]").forEach(b => b.addEventListener("click", async () => {
    const next = { ...S.settings, booking_mode: b.dataset.modeValue };
    try {
      await api.saveSettings(next);
      S.settings = next;
      renderMode();
      toast(next.booking_mode === "instant" ? "Instant booking is on" : "Requests mode is on");
    } catch (err) { toast(err.message, true); }
  }));

  /* ---------- Requests waiting ---------- */
  function renderRequests() {
    const list = S.bookings.filter(b => b.status === "requested" && b.end_date >= todayIso)
      .sort((a, b) => a.start_date.localeCompare(b.start_date));
    const badge = $("[data-badge]");
    badge.hidden = !list.length;
    badge.textContent = list.length;
    $("[data-requests]").innerHTML = list.length ? list.map(b => {
      const phone = (b.contact_phone || "").replace(/[^\d]/g, "").replace(/^0/, "27");
      const rows = [["Name", b.contact_name], ["Company", b.client !== b.contact_name ? b.client : ""], ["Type", b.type], ["Location", b.location], ["Details", b.message]]
        .filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("");
      return `<div class="card request" data-id="${b.id}">
        <p class="when">${esc(range(b.start_date, b.end_date))}</p>
        <p class="meta">${b.source === "website" ? "From the website" : "Added by you"}${b.created_at ? " · " + ago(b.created_at) : ""}</p>
        <dl>${rows}</dl>
        <div class="contact">
          ${b.contact_email ? `<a href="mailto:${esc(b.contact_email)}">✉ ${esc(b.contact_email)}</a>` : ""}
          ${phone ? `<a href="https://wa.me/${phone}" target="_blank" rel="noopener">WhatsApp</a><a href="tel:${esc(b.contact_phone)}">Call</a>` : ""}
        </div>
        <div class="actions">
          <button class="btn btn-green" data-accept>Accept</button>
          <button class="btn btn-line" data-decline>Decline</button>
          <button class="link" data-edit>Edit</button>
        </div>
      </div>`;
    }).join("") : `<p class="empty">No requests waiting. New ones also arrive by email.</p>`;

    $$("[data-requests] .request").forEach(card => {
      const id = card.dataset.id;
      const act = action => async e => {
        const b = S.bookings.find(x => x.id === id);
        if (action === "decline" && !confirm(`Decline ${b.contact_name || "this request"} for ${range(b.start_date, b.end_date)}?${b.contact_email ? " They'll get a polite email." : ""}`)) return;
        await busy(e.currentTarget, async () => {
          try {
            const out = await api.bookingAction(id, action);
            b.status = action === "accept" ? "booked" : "declined";
            toast(action === "accept"
              ? `Booked${out.emailed ? " · confirmation emailed" : ""}`
              : `Declined${out.emailed ? " · they've been emailed" : ""}`);
            renderRequests(); renderEntries();
          } catch (err) { toast(err.message, true); }
        });
      };
      $("[data-accept]", card).addEventListener("click", act("accept"));
      $("[data-decline]", card).addEventListener("click", act("decline"));
      $("[data-edit]", card).addEventListener("click", () => openEntry(S.bookings.find(x => x.id === id)));
    });
  }

  /* ---------- Calendar entries ---------- */
  let showPast = false;
  const entryForm = $("[data-entry-form]");
  function renderEntries() {
    const list = S.bookings
      .filter(b => b.status !== "requested" && b.status !== "declined" && (showPast || b.end_date >= todayIso))
      .sort((a, b) => a.start_date.localeCompare(b.start_date));
    $("[data-entries]").innerHTML = list.length ? list.map(b => `
      <div class="entry">
        <span class="when">${esc(range(b.start_date, b.end_date))}</span>
        <span class="what"><span class="chip ${b.status}">${STATUS_LABEL[b.status]}</span>${esc(b.client || b.type || "")}
          <em>${esc([b.client ? b.type : "", b.show_client ? "name shown on site" : (b.status === "unavailable" ? "" : "shown as Private client"), b.location].filter(Boolean).join(" · "))}</em></span>
        <button class="btn btn-line btn-small" data-edit="${b.id}">Edit</button>
      </div>`).join("") : `<p class="empty">Nothing on the calendar${showPast ? "" : " from today on"}. Every date shows as available.</p>`;
    $$("[data-entries] [data-edit]").forEach(btn => btn.addEventListener("click", () => openEntry(S.bookings.find(b => b.id === btn.dataset.edit))));
  }
  $("[data-show-past]").addEventListener("click", e => {
    showPast = !showPast;
    e.currentTarget.textContent = showPast ? "Hide past dates" : "Show past dates";
    renderEntries();
  });

  let editingEntry = null;
  function openEntry(b) {
    editingEntry = b || null;
    entryForm.reset();
    const v = b || { status: "booked", start_date: todayIso };
    for (const el of entryForm.elements) {
      if (!el.name) continue;
      if (el.type === "checkbox") el.checked = !!v[el.name];
      else el.value = v[el.name] || "";
    }
    $("[data-delete]", entryForm).hidden = !b;
    entryForm.hidden = false;
    entryForm.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  $("[data-add-entry]").addEventListener("click", () => openEntry(null));
  $("[data-cancel]", entryForm).addEventListener("click", () => { entryForm.hidden = true; });
  entryForm.addEventListener("submit", async e => {
    e.preventDefault();
    const f = formData(entryForm);
    const row = {
      ...(editingEntry ? { id: editingEntry.id } : {}),
      start_date: f.start_date, end_date: f.end_date && f.end_date >= f.start_date ? f.end_date : f.start_date,
      status: f.status, type: f.type, client: f.client, show_client: entryForm.elements.show_client.checked,
      contact_name: f.contact_name, contact_email: f.contact_email, contact_phone: f.contact_phone,
      location: f.location, message: f.message
    };
    await busy($("button[type=submit]", entryForm), async () => {
      try {
        const saved = await api.saveBooking(row);
        if (editingEntry) Object.assign(editingEntry, saved); else S.bookings.push(saved);
        entryForm.hidden = true;
        toast("Saved to the calendar");
        renderRequests(); renderEntries();
      } catch (err) { toast(err.message, true); }
    });
  });
  $("[data-delete]", entryForm).addEventListener("click", async () => {
    if (!editingEntry || !confirm("Remove this from the calendar? The date will show as available.")) return;
    try {
      await api.deleteBooking(editingEntry.id);
      S.bookings.splice(S.bookings.indexOf(editingEntry), 1);
      entryForm.hidden = true;
      toast("Removed");
      renderRequests(); renderEntries();
    } catch (err) { toast(err.message, true); }
  });

  /* ---------- Travel ---------- */
  const tripForm = $("[data-trip-form]");
  let editingTrip = null;
  function renderTrips() {
    const list = S.travel.filter(t => t.end_date >= todayIso).sort((a, b) => a.start_date.localeCompare(b.start_date));
    $("[data-trips]").innerHTML = list.length ? list.map(t => `
      <div class="entry">
        <span class="when">${esc(range(t.start_date, t.end_date))}</span>
        <span class="what"><span class="chip travel">${t.start_date <= todayIso ? "Now" : "Trip"}</span>${esc(t.city)}<em>${esc([t.region, t.note].filter(Boolean).join(" · "))}</em></span>
        <button class="btn btn-line btn-small" data-edit="${t.id}">Edit</button>
      </div>`).join("") : `<p class="empty">No trips coming up.</p>`;
    $$("[data-trips] [data-edit]").forEach(btn => btn.addEventListener("click", () => openTrip(S.travel.find(t => t.id === btn.dataset.edit))));
  }
  function openTrip(t) {
    editingTrip = t || null;
    tripForm.reset();
    const v = t || {};
    for (const el of tripForm.elements) if (el.name) el.value = v[el.name] || "";
    $("[data-delete]", tripForm).hidden = !t;
    tripForm.hidden = false;
    tripForm.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  $("[data-add-trip]").addEventListener("click", () => openTrip(null));
  $("[data-cancel]", tripForm).addEventListener("click", () => { tripForm.hidden = true; });
  tripForm.addEventListener("submit", async e => {
    e.preventDefault();
    const f = formData(tripForm);
    if (f.end_date < f.start_date) { toast("The end date is before the start date.", true); return; }
    await busy($("button[type=submit]", tripForm), async () => {
      try {
        const saved = await api.saveTrip({ ...(editingTrip ? { id: editingTrip.id } : {}), ...f });
        if (editingTrip) Object.assign(editingTrip, saved); else S.travel.push(saved);
        tripForm.hidden = true;
        toast("Trip saved");
        renderTrips();
      } catch (err) { toast(err.message, true); }
    });
  });
  $("[data-delete]", tripForm).addEventListener("click", async () => {
    if (!editingTrip || !confirm(`Remove the ${editingTrip.city} trip?`)) return;
    try {
      await api.deleteTrip(editingTrip.id);
      S.travel.splice(S.travel.indexOf(editingTrip), 1);
      tripForm.hidden = true;
      toast("Trip removed");
      renderTrips();
    } catch (err) { toast(err.message, true); }
  });

  /* ---------- Gallery ---------- */
  const DEFAULT_CATS = ["Runway", "Editorial", "Commercial", "Beauty"];
  function renderPhotos() {
    const cats = [...new Set([...DEFAULT_CATS, ...S.gallery.map(g => g.category).filter(Boolean)])];
    $("#categories").innerHTML = cats.map(c => `<option value="${esc(c)}">`).join("");
    const box = $("[data-photos]");
    box.innerHTML = S.gallery.length ? S.gallery.map((g, i) => `
      <div class="photo" data-id="${g.id}">
        <div class="img"><img src="${esc(g.src)}" alt="" loading="lazy" /><span class="num ${i === 0 ? "hero" : ""}">${i === 0 ? "Main photo" : i + 1}</span></div>
        <div class="fields">
          <input name="caption" value="${esc(g.caption)}" placeholder="Caption" />
          <input name="category" value="${esc(g.category)}" list="categories" placeholder="Category" />
          <label class="pos">Position
            <select data-pos>${S.gallery.map((_, k) => `<option value="${k}" ${k === i ? "selected" : ""}>${placeName(k)}</option>`).join("")}</select>
          </label>
          <select name="shape">
            ${["tall", "square", "wide"].map(s => `<option value="${s}" ${g.shape === s ? "selected" : ""}>${s === "tall" ? "Tall tile" : s === "wide" ? "Wide tile" : "Square tile"}</option>`).join("")}
          </select>
        </div>
        <div class="tools">
          <button class="icon-btn" data-move="-1" ${i === 0 ? "disabled" : ""} aria-label="Move earlier">←</button>
          <button class="icon-btn" data-move="1" ${i === S.gallery.length - 1 ? "disabled" : ""} aria-label="Move later">→</button>
          <label class="btn btn-small btn-line upload">Replace<input type="file" accept="image/*" data-replace /></label>
          <button class="link danger" data-remove>Delete</button>
        </div>
      </div>`).join("") : `<p class="empty">No photos yet. Until you add some, the site shows placeholder tiles.</p>`;

    $$(".photo", box).forEach(card => {
      const g = S.gallery.find(x => x.id === card.dataset.id);
      $$("input[name], select[name]", card).forEach(el => el.addEventListener("change", async () => {
        const patch = { [el.name]: el.value.trim() };
        try { await api.updatePhoto(g.id, patch); Object.assign(g, patch); toast("Saved"); if (el.name === "category") renderPhotos(); }
        catch (err) { toast(err.message, true); }
      }));
      $$("[data-move]", card).forEach(btn => btn.addEventListener("click", async () => {
        const i = S.gallery.indexOf(g), j = i + Number(btn.dataset.move);
        [S.gallery[i], S.gallery[j]] = [S.gallery[j], S.gallery[i]];
        renderPhotos();
        try { await api.saveOrder(S.gallery); } catch (err) { toast(err.message, true); }
      }));
      $("[data-pos]", card).addEventListener("change", e => moveTo(g, Number(e.target.value)));
      $("[data-replace]", card).addEventListener("change", e => {
        const file = e.target.files[0]; e.target.value = "";
        if (file) replacePhoto(g, file);
      });
      $("[data-remove]", card).addEventListener("click", async () => {
        if (!confirm("Delete this photo from the gallery?")) return;
        try { await api.deletePhoto(g); S.gallery.splice(S.gallery.indexOf(g), 1); renderPhotos(); toast("Photo deleted"); }
        catch (err) { toast(err.message, true); }
      });
    });
    renderUploadPos();
  }

  // 0 → "Main photo", 1 → "2nd", 2 → "3rd", 10 → "11th"
  const placeName = k => {
    if (k === 0) return "Main photo";
    const n = k + 1, end = (n % 100 >= 11 && n % 100 <= 13) ? "th" : ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th");
    return n + end;
  };

  async function moveTo(g, to) {
    const from = S.gallery.indexOf(g);
    if (from === to) return;
    S.gallery.splice(from, 1);
    S.gallery.splice(to, 0, g);
    renderPhotos();
    try { await api.saveOrder(S.gallery); toast(to === 0 ? "Now the main photo" : `Moved to ${placeName(to)}`); }
    catch (err) { toast(err.message, true); }
  }

  // Where new uploads go: at the end (default), or before a chosen spot.
  const modeSel = $("[data-upload-mode]"), posSel = $("[data-upload-pos]");
  function renderUploadPos() {
    const keep = posSel.value, n = S.gallery.length;
    posSel.innerHTML = `<option value="end">At the end</option>` +
      Array.from({ length: n }, (_, k) => `<option value="${k}">${k === 0 ? "As the main photo" : `As the ${placeName(k)} photo`}</option>`).join("");
    posSel.value = [...posSel.options].some(o => o.value === keep) ? keep : "end";
    $("[data-upload-where]").hidden = modeSel.value === "replace-all" || n === 0;
  }
  modeSel.addEventListener("change", renderUploadPos);

  const shapeOf = (w, h) => h / w > 1.15 ? "tall" : w / h > 1.3 ? "wide" : "square";

  // Swap one photo for a new one, keeping its spot, caption and category.
  async function replacePhoto(g, file) {
    if (uploading) return;
    uploading = true;
    const msg = $("[data-upload-msg]");
    msg.textContent = "Replacing photo…";
    try {
      const { blob, w, h } = await shrink(file);
      const row = await api.uploadPhoto(blob, { caption: g.caption || "", category: g.category || "Editorial", shape: shapeOf(w, h), sort: g.sort ?? S.gallery.indexOf(g) });
      S.gallery[S.gallery.indexOf(g)] = row;
      renderPhotos();
      await api.deletePhoto(g); // only once the new one is safely saved
      await api.saveOrder(S.gallery);
      toast("Photo replaced");
    } catch (err) { toast(err.message, true); }
    msg.textContent = "";
    uploading = false;
  }

  // Shrink photos before upload: max 2000px on the long side, JPEG.
  function shrink(file, max = 2000) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.round(img.naturalWidth * scale), h = Math.round(img.naturalHeight * scale);
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        c.toBlob(b => b ? resolve({ blob: b, w, h }) : reject(new Error("Couldn't read this photo.")), "image/jpeg", 0.86);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(`${file.name} isn't a photo this browser can open.`)); };
      img.src = url;
    });
  }

  let uploading = false;
  $("[data-upload]").addEventListener("change", async e => {
    const files = [...e.target.files];
    e.target.value = "";
    if (uploading || !files.length) return;
    const replaceAll = modeSel.value === "replace-all" && S.gallery.length > 0;
    if (replaceAll && !confirm(`Replace all ${S.gallery.length} photos with the ${files.length} new one${files.length > 1 ? "s" : ""}? The old photos will be deleted.`)) return;
    uploading = true;
    const msg = $("[data-upload-msg]");
    const old = replaceAll ? S.gallery.slice() : [];
    let at = replaceAll || posSel.value === "end" ? null : Number(posSel.value);
    let done = 0;
    for (const file of files) {
      msg.textContent = `Uploading ${done + 1} of ${files.length}…`;
      try {
        const { blob, w, h } = await shrink(file);
        const row = await api.uploadPhoto(blob, { caption: "", category: "Editorial", shape: shapeOf(w, h), sort: S.gallery.length });
        if (at === null) S.gallery.push(row); else S.gallery.splice(at++, 0, row); // keeps the files in the order picked
        done++;
        renderPhotos();
      } catch (err) { toast(err.message, true); }
    }
    try {
      if (replaceAll && done) {
        msg.textContent = "Removing the old photos…";
        for (const g of old) { await api.deletePhoto(g); S.gallery.splice(S.gallery.indexOf(g), 1); }
        modeSel.value = "add"; // back to the safe choice
      }
      posSel.value = "end";   // so the next batch doesn't take the main spot by surprise
      if (done) await api.saveOrder(S.gallery);
    } catch (err) { toast(err.message, true); }
    renderPhotos();
    msg.textContent = !done ? "" : replaceAll ? `Gallery replaced with ${done} new photo${done > 1 ? "s" : ""}. Add a caption and category to each.`
      : `${done} photo${done > 1 ? "s" : ""} added. Add a caption and category to each.`;
    uploading = false;
  });

  /* ---------- Profile & rates ---------- */
  const profileForm = $("[data-profile-form]");
  const SITE_FIELDS = ["name", "location", "tagline", "bio", "quote", "email", "whatsapp", "instagram"];

  function statRow(s = { label: "", value: "" }) {
    return `<div class="stat-row"><label>Label<input data-stat-label value="${esc(s.label)}" /></label>
      <label>Value<input data-stat-value value="${esc(s.value)}" /></label>
      <button type="button" class="icon-btn" data-remove-row aria-label="Remove">×</button></div>`;
  }
  function rateCard(r = { title: "", price: "", unit: "", features: [] }, i) {
    return `<div class="card rate-card">
      <div class="head"><p class="label">Rate ${i + 1}</p><button type="button" class="link danger" data-remove-rate>Remove</button></div>
      <div class="grid">
        <label>Title<input data-rate="title" value="${esc(r.title)}" /></label>
        <label>Price<input data-rate="price" value="${esc(r.price)}" placeholder="R 4,500" /></label>
        <label class="full">Unit<input data-rate="unit" value="${esc(r.unit)}" placeholder="per show" /></label>
        <label class="full">What's included (one per line)<textarea data-rate="features" rows="3">${esc((r.features || []).join("\n"))}</textarea></label>
        <label class="check full"><input type="radio" name="featured" ${r.featured ? "checked" : ""} /> Highlight as "Most requested"</label>
      </div></div>`;
  }
  function renderProfile() {
    const site = S.settings.site || {};
    SITE_FIELDS.forEach(k => { profileForm.elements[k].value = site[k] || ""; });
    $("[data-stats]").innerHTML = (site.stats || []).map(s => statRow(s)).join("");
    $("[data-rates]").innerHTML = (S.settings.rates || []).map(rateCard).join("");
    profileForm.elements.rate_notes.value = (S.settings.rate_notes || []).join("\n");
  }
  profileForm.addEventListener("click", e => {
    if (e.target.matches("[data-remove-row]")) e.target.closest(".stat-row").remove();
    if (e.target.matches("[data-remove-rate]")) e.target.closest(".rate-card").remove();
  });
  $("[data-add-stat]").addEventListener("click", () => $("[data-stats]").insertAdjacentHTML("beforeend", statRow()));
  $("[data-add-rate]").addEventListener("click", () => $("[data-rates]").insertAdjacentHTML("beforeend", rateCard(undefined, $$(".rate-card").length)));

  profileForm.addEventListener("submit", async e => {
    e.preventDefault();
    const site = { ...(S.settings.site || {}) };
    SITE_FIELDS.forEach(k => { site[k] = profileForm.elements[k].value.trim(); });
    site.stats = $$(".stat-row").map(r => ({ label: $("[data-stat-label]", r).value.trim(), value: $("[data-stat-value]", r).value.trim() })).filter(s => s.label);
    const rates = $$(".rate-card").map(c => {
      const get = k => $(`[data-rate="${k}"]`, c).value.trim();
      const r = { title: get("title"), price: get("price"), unit: get("unit"), features: get("features").split("\n").map(x => x.trim()).filter(Boolean) };
      if ($("input[type=radio]", c).checked) r.featured = true;
      return r;
    }).filter(r => r.title);
    const rate_notes = profileForm.elements.rate_notes.value.split("\n").map(x => x.trim()).filter(Boolean);
    const next = { ...S.settings, site, rates, rate_notes };
    await busy($("button[type=submit]", profileForm), async () => {
      try { await api.saveSettings(next); S.settings = next; toast("Profile & rates saved"); }
      catch (err) { toast(err.message, true); }
    });
  });

  $("[data-password-form]").addEventListener("submit", async e => {
    e.preventDefault();
    const form = e.currentTarget;
    await busy($("button", form), async () => {
      try { await api.setPassword(formData(form).password); form.reset(); toast("Password changed"); }
      catch (err) { toast(err.message, true); }
    });
  });

  /* ---------- Start ---------- */
  if (await api.session()) await openApp(); else showLogin();
})();

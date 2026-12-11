/* Shop — products from shop-data.js, a bag kept in this browser,
   and orders sent to Khosi by WhatsApp (or email) to confirm. */
(function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rand = n => "R" + Number(n).toLocaleString("en-ZA");
  const byId = Object.fromEntries(PRODUCTS.map(p => [p.id, p]));

  let site = SITE;   // replaced by her live profile once it loads
  const fillSite = () => {
    $$("[data-name]").forEach(el => { el.textContent = site.name; });
    const mail = $("[data-email]");
    mail.textContent = site.email;
    mail.href = "mailto:" + site.email;
  };
  $("[data-year]").textContent = new Date().getFullYear();
  $("[data-shop-sample]").hidden = !SHOP_SAMPLE;
  fillSite();
  KhosiStore.load().then(d => { site = d.SITE; fillSite(); }).catch(() => {});

  /* ---------- Products ---------- */
  const categories = ["All", ...new Set(PRODUCTS.map(p => p.category))];
  let filter = "All";

  $("[data-shop-filters]").innerHTML = categories.map(c =>
    `<button role="tab" data-filter="${esc(c)}" aria-selected="${c === filter}">${esc(c)}</button>`).join("");
  $("[data-shop-filters]").addEventListener("click", e => {
    const b = e.target.closest("[data-filter]");
    if (!b) return;
    filter = b.dataset.filter;
    $$("[data-filter]").forEach(x => x.setAttribute("aria-selected", x === b));
    renderProducts();
  });

  function renderProducts() {
    const list = PRODUCTS.filter(p => filter === "All" || p.category === filter);
    $("[data-products]").innerHTML = list.map((p, i) => `
      <article class="product">
        <div class="product-img ${p.img ? "" : "placeholder ph-" + (i % 3)}" data-label="${esc(p.category)}">
          ${p.img ? `<img src="${esc(p.img)}" alt="${esc(p.name)}" loading="lazy" />` : ""}
        </div>
        <div class="product-body">
          <div class="product-top">
            <h3>${esc(p.name)}</h3>
            <span class="product-price">${rand(p.price)}</span>
          </div>
          <p class="product-note">${esc(p.note || "")}</p>
          <div class="product-buy">
            ${p.sizes ? `<select data-size aria-label="Size for ${esc(p.name)}">
              <option value="">Size</option>${p.sizes.map(s => `<option>${esc(s)}</option>`).join("")}
            </select>` : ""}
            <button class="btn btn-line" data-add="${esc(p.id)}">Add to bag</button>
          </div>
        </div>
      </article>`).join("");
  }
  renderProducts();

  $("[data-products]").addEventListener("click", e => {
    const b = e.target.closest("[data-add]");
    if (!b) return;
    const sizeSel = $("[data-size]", b.closest(".product"));
    if (sizeSel && !sizeSel.value) {
      sizeSel.classList.add("need");
      sizeSel.focus();
      toast("Choose a size first");
      return;
    }
    add(b.dataset.add, sizeSel ? sizeSel.value : "");
    toast(`${byId[b.dataset.add].name} added to your bag`);
  });
  $("[data-products]").addEventListener("change", e => {
    if (e.target.matches("[data-size]")) e.target.classList.remove("need");
  });

  /* ---------- Bag (kept in this browser) ---------- */
  const KEY = "khosi-bag";
  let bag = [];
  try { bag = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) {}
  bag = bag.filter(l => byId[l.id] && l.qty > 0);   // drop products that no longer exist
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(bag)); } catch (e) {} };
  const lineKey = l => l.id + "|" + (l.size || "");
  const total = () => bag.reduce((t, l) => t + byId[l.id].price * l.qty, 0);
  const count = () => bag.reduce((t, l) => t + l.qty, 0);
  const onlyDigital = () => bag.every(l => byId[l.id].digital);

  function add(id, size) {
    const line = bag.find(l => l.id === id && (l.size || "") === size);
    if (line) line.qty = Math.min(line.qty + 1, 20);
    else bag.push({ id, size, qty: 1 });
    save(); renderBag();
    bump();
  }

  function renderBag() {
    $("[data-bag-count]").textContent = count();
    $$("[data-bag-total]").forEach(el => { el.textContent = rand(total()); });
    $("[data-checkout]").disabled = !bag.length;
    $("[data-bag-items]").innerHTML = bag.length ? bag.map(l => {
      const p = byId[l.id];
      return `<li data-line="${esc(lineKey(l))}">
        <div>
          <strong>${esc(p.name)}</strong>
          ${l.size ? `<span class="bag-size">Size ${esc(l.size)}</span>` : ""}
          <div class="qty">
            <button data-qty="-1" aria-label="One fewer">−</button>
            <span>${l.qty}</span>
            <button data-qty="1" aria-label="One more">+</button>
          </div>
        </div>
        <div class="bag-line-end">
          <span>${rand(p.price * l.qty)}</span>
          <button class="bag-remove" data-remove>Remove</button>
        </div>
      </li>`;
    }).join("") : `<li class="bag-empty">Your bag is empty.</li>`;
  }
  renderBag();

  $("[data-bag-items]").addEventListener("click", e => {
    const li = e.target.closest("[data-line]");
    if (!li) return;
    const line = bag.find(l => lineKey(l) === li.dataset.line);
    if (e.target.closest("[data-remove]")) line.qty = 0;
    const q = e.target.closest("[data-qty]");
    if (q) line.qty = Math.max(0, Math.min(20, line.qty + Number(q.dataset.qty)));
    bag = bag.filter(l => l.qty > 0);
    save(); renderBag();
  });

  /* ---------- Opening, closing and steps ---------- */
  const panel = $("[data-bag]"), scrim = $("[data-bag-scrim]");
  function step(name) {
    $$(".bag-step").forEach(s => { s.hidden = s.dataset.step !== name; });
    $("[data-bag-title]").textContent = name === "details" ? "Your details" : "Your bag";
    if (name === "details") {
      // Digital-only orders need no delivery address
      const digital = onlyDigital();
      $("[data-delivery]").closest("label").hidden = digital;
      showAddress();
      if (digital) $("[data-address]").hidden = true;
    }
  }
  function openBag() {
    step("items");
    panel.classList.add("open"); panel.setAttribute("aria-hidden", "false");
    scrim.hidden = false;
    document.body.classList.add("bag-locked");
    setTimeout(() => $(".bag-close").focus(), 50);
  }
  function closeBag() {
    panel.classList.remove("open"); panel.setAttribute("aria-hidden", "true");
    scrim.hidden = true;
    document.body.classList.remove("bag-locked");
  }
  $("[data-bag-open]").addEventListener("click", openBag);
  $$("[data-bag-close]").forEach(b => b.addEventListener("click", closeBag));
  scrim.addEventListener("click", closeBag);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && panel.classList.contains("open")) closeBag(); });
  $("[data-checkout]").addEventListener("click", () => bag.length && step("details"));
  $("[data-back]").addEventListener("click", () => step("items"));

  const showAddress = () => { $("[data-address]").hidden = $("[data-delivery]").value !== "courier"; };
  $("[data-delivery]").addEventListener("change", showAddress);

  /* ---------- Sending the order ---------- */
  $("[data-order-form]").addEventListener("submit", e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const warn = $("[data-order-warning]");
    const digital = onlyDigital();
    if (!bag.length) { warn.textContent = "Your bag is empty."; return; }
    if (!digital && f.delivery === "courier" && !f.address.trim()) {
      warn.textContent = "Add a delivery address, or choose collection.";
      return;
    }
    warn.textContent = "";

    const lines = bag.map(l => {
      const p = byId[l.id];
      return `• ${l.qty} × ${p.name}${l.size ? ` (size ${l.size})` : ""}: ${rand(p.price * l.qty)}`;
    });
    const delivery = digital ? "Digital: send by email"
      : f.delivery === "collect" ? "Collect in Johannesburg" : `Courier to: ${f.address.trim()}`;
    const text = [
      `Hi ${site.name}, I'd like to order from your shop:`, "",
      ...lines, "", `Subtotal: ${rand(total())}`, "",
      `Name: ${f.name}`, `Email: ${f.email}`, `Phone: ${f.phone || "-"}`,
      `Delivery: ${delivery}`, f.note ? `Note: ${f.note}` : ""
    ].filter((x, i, a) => x !== "" || a[i - 1] !== "").join("\n").trim();

    const wa = String(site.whatsapp || "").replace(/[^\d]/g, "");
    let how;
    if (wa) {
      window.open(`https://wa.me/${wa}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
      how = "WhatsApp has opened with your order: press send there";
    } else {
      window.location.href = `mailto:${site.email}?subject=${encodeURIComponent("Shop order from " + f.name)}&body=${encodeURIComponent(text)}`;
      how = "Your email app has opened with your order: press send there";
    }
    $("[data-done-text]").textContent =
      `${how}, and ${site.name} will reply with payment details${digital ? "" : " and the delivery cost"}.`;

    bag = []; save(); renderBag();
    e.target.reset();
    step("done");
  });

  /* ---------- Little touches ---------- */
  function bump() {
    const c = $("[data-bag-count]");
    c.classList.remove("bump"); void c.offsetWidth; c.classList.add("bump");
  }
  let toastTimer;
  function toast(msg) {
    const t = $("[data-toast]");
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
  }
})();

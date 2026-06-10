/* ============================================================
   app.js — theme studio, live customizer, cart + Stripe stub
   No build step, no dependencies. Plain ES modules-free JS so
   it runs from a static file server.
   ============================================================ */
(function () {
  "use strict";

  const STORE_KEY = "kyler_store_v1";
  const root = document.documentElement;
  const body = document.body;

  /* ---- theme presets shown in the studio ---- */
  const PRESETS = [
    { id: "white",   name: "White Minimal", dots: ["#16161d", "#5b5bff", "#f5f5f7"], unicorns: false, sparkles: false },
    { id: "rainbow", name: "Rainbow",       dots: ["#ff2d8e", "#6a2cff", "#00c2c7"], unicorns: false, sparkles: true  },
    { id: "pink",    name: "Pink Unicorn",  dots: ["#ff4fa3", "#c86bff", "#ffe9f6"], unicorns: true,  sparkles: true  },
    { id: "dark",    name: "Dark Neon",     dots: ["#00e0c6", "#b14bff", "#15151f"], unicorns: false, sparkles: false },
  ];

  /* ---- the variables the user can hand-tune ---- */
  const COLOR_VARS = [
    { var: "--primary", label: "Primary" },
    { var: "--accent",  label: "Accent" },
    { var: "--bg",      label: "Background" },
    { var: "--surface", label: "Cards" },
    { var: "--text",    label: "Text" },
  ];

  /* ---------- persisted state ---------- */
  function load() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; }
    catch { return {}; }
  }
  function save(s) { localStorage.setItem(STORE_KEY, JSON.stringify(s)); }
  let state = load();

  /* ---------- helpers ---------- */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const money = (n) => "$" + n.toFixed(2);
  function toast(msg) {
    let t = $("#toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; body.appendChild(t); }
    t.textContent = msg; t.classList.add("show");
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 2200);
  }
  // computed value of a CSS var, normalized to a #hex for <input type=color>
  function readVar(name) {
    const v = getComputedStyle(root).getPropertyValue(name).trim();
    if (v.startsWith("#")) return v.length === 4
      ? "#" + [...v.slice(1)].map((c) => c + c).join("")
      : v.slice(0, 7);
    const m = v.match(/\d+/g);
    if (m && m.length >= 3) return "#" + m.slice(0, 3).map((n) => (+n).toString(16).padStart(2, "0")).join("");
    return "#888888";
  }

  /* ============================================================
     THEME
     ============================================================ */
  function applyTheme(id, { persistFx = true } = {}) {
    root.setAttribute("data-theme", id);
    // clear any inline custom-color overrides so the preset shows cleanly
    COLOR_VARS.forEach((c) => root.style.removeProperty(c.var));
    root.style.removeProperty("--radius");
    const preset = PRESETS.find((p) => p.id === id) || PRESETS[0];
    if (persistFx) {
      setUnicorns(preset.unicorns);
      setSparkles(preset.sparkles);
    }
    state.theme = id;
    state.custom = null;
    save(state);
    syncStudio();
    refreshSwatches();
  }

  function setUnicorns(on) { body.classList.toggle("show-unicorns", !!on); state.unicorns = !!on; save(state); }
  function setSparkles(on) { body.classList.toggle("show-sparkles", !!on); state.sparkles = !!on; save(state); }

  function applyCustomColor(varName, value) {
    root.style.setProperty(varName, value);
    if (varName === "--primary") {
      // keep contrast readable when primary changes
      root.style.setProperty("--primary-contrast", isLight(value) ? "#16161d" : "#ffffff");
    }
    state.custom = state.custom || {};
    state.custom[varName] = value;
    save(state);
    refreshSwatches();
  }
  function applyRadius(px) {
    root.style.setProperty("--radius", px + "px");
    state.custom = state.custom || {};
    state.custom["--radius"] = px + "px";
    save(state);
  }
  function isLight(hex) {
    const m = hex.replace("#", "");
    const r = parseInt(m.slice(0, 2), 16), g = parseInt(m.slice(2, 4), 16), b = parseInt(m.slice(4, 6), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) > 150;
  }

  function restore() {
    const params = new URLSearchParams(location.search);
    const themeFromUrl = params.get("theme");
    const theme = themeFromUrl || state.theme || "white";
    root.setAttribute("data-theme", theme);
    state.theme = theme;
    // fx
    body.classList.toggle("show-unicorns", state.unicorns ?? (theme === "pink"));
    body.classList.toggle("show-sparkles", state.sparkles ?? (theme === "pink" || theme === "rainbow"));
    // custom overrides
    if (state.custom && !themeFromUrl) {
      Object.entries(state.custom).forEach(([k, v]) => root.style.setProperty(k, v));
    }
    save(state);
  }

  /* ============================================================
     THEME STUDIO (the floating customizer)
     ============================================================ */
  function buildStudio() {
    const drawer = $("#studio");
    if (!drawer) return;
    const body_ = $(".drawer__body", drawer);

    const presetHTML = PRESETS.map((p) => `
      <button class="preset" data-preset="${p.id}">
        <span class="preset__dots">${p.dots.map((d) => `<i style="background:${d}"></i>`).join("")}</span>
        <span class="preset__name">${p.name}</span>
      </button>`).join("");

    const colorHTML = COLOR_VARS.map((c) => `
      <div class="color-row">
        <label for="col${c.var}">${c.label}</label>
        <input type="color" id="col${c.var}" data-var="${c.var}">
      </div>`).join("");

    body_.innerHTML = `
      <div class="field">
        <label>Theme presets</label>
        <div class="preset-grid">${presetHTML}</div>
      </div>
      <div class="field">
        <label>Customize colors</label>
        ${colorHTML}
      </div>
      <div class="field">
        <label>Corner roundness · <span id="radiusVal"></span></label>
        <input type="range" id="radius" min="0" max="32" step="2">
      </div>
      <div class="field">
        <div class="toggle-row">
          <label for="fxUnicorn">🦄 Unicorns</label>
          <span class="switch"><input type="checkbox" id="fxUnicorn"><span class="track"></span></span>
        </div>
        <div class="toggle-row">
          <label for="fxSparkle">✨ Sparkles</label>
          <span class="switch"><input type="checkbox" id="fxSparkle"><span class="track"></span></span>
        </div>
      </div>
      <div class="field">
        <button class="btn btn--accent btn--block" id="copyTheme">Copy theme CSS</button>
        <button class="btn btn--ghost btn--block" id="resetTheme" style="margin-top:10px">Reset to preset</button>
      </div>
      <p class="muted" style="font-size:.8rem">Your choices are saved in this browser. Share a look with a teammate via the “Copy theme CSS” button.</p>
    `;

    // wire presets
    $$(".preset", body_).forEach((b) =>
      b.addEventListener("click", () => applyTheme(b.dataset.preset)));
    // wire colors
    $$("input[type=color]", body_).forEach((inp) =>
      inp.addEventListener("input", () => applyCustomColor(inp.dataset.var, inp.value)));
    // radius
    const radius = $("#radius", body_);
    radius.addEventListener("input", () => { applyRadius(radius.value); $("#radiusVal").textContent = radius.value + "px"; });
    // fx
    $("#fxUnicorn", body_).addEventListener("change", (e) => setUnicorns(e.target.checked));
    $("#fxSparkle", body_).addEventListener("change", (e) => setSparkles(e.target.checked));
    // copy / reset
    $("#copyTheme", body_).addEventListener("click", copyThemeCSS);
    $("#resetTheme", body_).addEventListener("click", () => applyTheme(state.theme));
  }

  function syncStudio() {
    const drawer = $("#studio");
    if (!drawer) return;
    $$(".preset", drawer).forEach((b) => b.classList.toggle("active", b.dataset.preset === state.theme));
    COLOR_VARS.forEach((c) => { const i = $(`#col${c.var}`, drawer); if (i) i.value = readVar(c.var); });
    const r = $("#radius", drawer);
    if (r) { const cur = parseInt(getComputedStyle(root).getPropertyValue("--radius")) || 14; r.value = cur; $("#radiusVal").textContent = cur + "px"; }
    const u = $("#fxUnicorn", drawer); if (u) u.checked = body.classList.contains("show-unicorns");
    const s = $("#fxSparkle", drawer); if (s) s.checked = body.classList.contains("show-sparkles");
  }

  function copyThemeCSS() {
    const vars = ["--bg","--surface","--surface-2","--border","--text","--muted","--primary","--primary-contrast","--accent","--radius"];
    const lines = vars.map((v) => `  ${v}: ${getComputedStyle(root).getPropertyValue(v).trim()};`).join("\n");
    const css = `:root[data-theme="custom"] {\n${lines}\n}`;
    navigator.clipboard?.writeText(css).then(
      () => toast("Theme CSS copied to clipboard"),
      () => toast("Copy failed — clipboard blocked")
    );
  }

  // refresh the little color swatches rendered on product cards
  function refreshSwatches() {
    const cols = [readVar("--primary"), readVar("--accent"), readVar("--text"), "#ffffff"];
    $$(".swatches").forEach((sw) => {
      sw.innerHTML = cols.map((c) => `<span class="swatch" style="background:${c}"></span>`).join("");
    });
  }

  /* ============================================================
     SPARKLES
     ============================================================ */
  function sprinkle() {
    $$(".fx-layer[data-sparkles]").forEach((layer) => {
      if (layer.childElementCount) return;
      const chars = ["✨","⭐","💖","🌈","🦄","💫"];
      for (let i = 0; i < 14; i++) {
        const s = document.createElement("span");
        s.className = "sparkle";
        s.textContent = chars[i % chars.length];
        s.style.left = (i * 7.5 % 96) + "%";
        s.style.top = ((i * 53) % 90) + "%";
        s.style.animationDelay = (i * 0.35 % 3).toFixed(2) + "s";
        s.style.fontSize = (0.9 + (i % 4) * 0.4) + "rem";
        layer.appendChild(s);
      }
    });
  }

  /* ============================================================
     CART + STRIPE STUB
     ============================================================ */
  let cart = state.cart || {};
  function cartCount() { return Object.values(cart).reduce((a, b) => a + b.qty, 0); }
  function cartTotal() { return Object.values(cart).reduce((a, b) => a + b.qty * b.price, 0); }

  function addToCart(p) {
    if (cart[p.id]) cart[p.id].qty++;
    else cart[p.id] = { ...p, qty: 1 };
    state.cart = cart; save(state);
    renderCart(); toast(`Added “${p.name}” to cart`);
  }
  function setQty(id, delta) {
    if (!cart[id]) return;
    cart[id].qty += delta;
    if (cart[id].qty <= 0) delete cart[id];
    state.cart = cart; save(state); renderCart();
  }

  function renderCart() {
    const badge = $("#cartCount");
    if (badge) { const n = cartCount(); badge.textContent = n; badge.style.display = n ? "grid" : "none"; }
    const list = $("#cartItems");
    if (!list) return;
    const items = Object.values(cart);
    if (!items.length) {
      list.innerHTML = `<div class="cart-empty">Your cart is empty.<br>Go grab some merch! 🛍️</div>`;
    } else {
      list.innerHTML = items.map((it) => `
        <div class="cart-item">
          <div class="cart-item__img">${it.emoji}</div>
          <div class="cart-item__meta">
            <div style="font-weight:600">${it.name}</div>
            <div class="muted" style="font-size:.86rem">${money(it.price)}</div>
          </div>
          <div class="qty">
            <button data-dec="${it.id}" aria-label="Decrease">−</button>
            <span>${it.qty}</span>
            <button data-inc="${it.id}" aria-label="Increase">+</button>
          </div>
        </div>`).join("");
      $$("[data-inc]", list).forEach((b) => b.onclick = () => setQty(b.dataset.inc, +1));
      $$("[data-dec]", list).forEach((b) => b.onclick = () => setQty(b.dataset.dec, -1));
    }
    const tot = $("#cartTotal"); if (tot) tot.textContent = money(cartTotal());
    const co = $("#checkoutBtn"); if (co) co.disabled = !items.length;
  }

  /*
   * checkout() — Stripe-ready stub.
   * Real wiring (documented in README): POST the cart to a tiny backend
   * endpoint that creates a Stripe Checkout Session, then redirect to
   * session.url. We simulate that here so the flow is reviewable offline.
   */
  async function checkout() {
    const items = Object.values(cart);
    if (!items.length) return;
    const payload = {
      line_items: items.map((it) => ({ price_data: { currency: "usd", product_data: { name: it.name }, unit_amount: Math.round(it.price * 100) }, quantity: it.qty })),
    };
    toast("Redirecting to secure checkout…");
    try {
      const res = await fetch("/api/create-checkout-session", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      if (res.ok) { const { url } = await res.json(); if (url) { location.href = url; return; } }
      throw new Error("no backend");
    } catch {
      // No backend yet — show the simulated confirmation.
      setTimeout(() => {
        alert(`✅ (Demo) Stripe Checkout would open here.\n\nItems: ${items.length}\nTotal: ${money(cartTotal())}\n\nHook up the /api/create-checkout-session endpoint (see README) to go live.`);
      }, 500);
    }
  }

  /* ============================================================
     DRAWERS
     ============================================================ */
  function openDrawer(id) { $(id)?.classList.add("open"); $("#scrim")?.classList.add("open"); }
  function closeDrawers() { $$(".drawer").forEach((d) => d.classList.remove("open")); $("#scrim")?.classList.remove("open"); }

  /* ============================================================
     INIT
     ============================================================ */
  function init() {
    restore();
    buildStudio();
    syncStudio();
    refreshSwatches();
    sprinkle();
    renderCart();

    // product add-to-cart buttons (data-* on each card)
    $$("[data-add]").forEach((btn) => btn.addEventListener("click", () => {
      const c = btn.closest("[data-product]");
      addToCart({ id: c.dataset.product, name: c.dataset.name, price: +c.dataset.price, emoji: c.dataset.emoji });
    }));

    // header / drawer controls
    $("#cartBtn")?.addEventListener("click", () => openDrawer("#cart"));
    $("#studioToggle")?.addEventListener("click", () => { openDrawer("#studio"); syncStudio(); });
    $("#scrim")?.addEventListener("click", closeDrawers);
    $$("[data-close]").forEach((b) => b.addEventListener("click", closeDrawers));
    $("#checkoutBtn")?.addEventListener("click", checkout);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeDrawers(); });

    // quick theme buttons in the header
    $$("[data-quick-theme]").forEach((b) => b.addEventListener("click", () => applyTheme(b.dataset.quickTheme)));

    // newsletter
    $("#newsletterForm")?.addEventListener("submit", (e) => { e.preventDefault(); e.target.reset(); toast("You’re on the list! 💌"); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

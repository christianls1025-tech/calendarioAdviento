// "Tarjetas sorpresa" (rasca y descubre) y "Fotografías que se revelan"
(function () {
  const { $, escapeHtml, sticker } = OLC.helpers;
  let scratchKey = "";

  // ---------- Rasca y descubre ----------
  function paintCover(canvas) {
    const w = canvas.clientWidth, h = canvas.clientHeight, r = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * r); canvas.height = Math.round(h * r);
    const ctx = canvas.getContext("2d");
    ctx.scale(r, r);
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#b9bfc9"); g.addColorStop(.5, "#eef0f4"); g.addColorStop(1, "#a9b0bb");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = `rgba(255,255,255,${Math.random() * .6})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3);
    }
    ctx.fillStyle = "#8a919d"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = `800 ${Math.max(16, w / 12)}px Nunito, sans-serif`;
    ctx.fillText("✦ Rasca aquí ✦", w / 2, h / 2);
  }

  function makeScratchable(card) {
    const canvas = card.querySelector("canvas");
    let drawing = false, strokes = 0, lastW = 0;

    const init = () => { lastW = canvas.clientWidth; paintCover(canvas); };
    const pos = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };

    function erase(e) {
      const ctx = canvas.getContext("2d"), [x, y] = pos(e);
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath(); ctx.arc(x, y, Math.max(18, canvas.clientWidth / 12), 0, Math.PI * 2); ctx.fill();
      if (++strokes % 8 === 0) check();
    }

    // Si ya se rascó más de la mitad, se revela todo.
    function check() {
      const ctx = canvas.getContext("2d"), { width, height } = canvas;
      const data = ctx.getImageData(0, 0, width, height).data;
      let clear = 0, total = 0;
      for (let i = 3; i < data.length; i += 4 * 24) { total++; if (data[i] < 40) clear++; }
      if (clear / total > .5) done();
    }

    function done() {
      if (card.classList.contains("done")) return;
      card.classList.add("done");
      const b = card.getBoundingClientRect();
      if (OLC.effects && OLC.effects.confetti) OLC.effects.confetti(b.left + b.width / 2, b.top + b.height / 3);
    }

    canvas.addEventListener("pointerdown", e => { drawing = true; canvas.setPointerCapture(e.pointerId); erase(e); });
    canvas.addEventListener("pointermove", e => { if (drawing) erase(e); });
    ["pointerup", "pointercancel"].forEach(ev => canvas.addEventListener(ev, () => { drawing = false; check(); }));
    // Si cambia el ancho (giro de pantalla) y aún no se rasca, se vuelve a dibujar.
    if ("ResizeObserver" in window) new ResizeObserver(() => {
      if (!card.classList.contains("done") && strokes === 0 && canvas.clientWidth && canvas.clientWidth !== lastW) init();
    }).observe(card);
    init();
  }

  function renderScratch(messages) {
    const list = (Array.isArray(messages) && messages.length ? messages : OLC.DEFAULT_SETTINGS.scratchCards).map(m => String(m || "").trim()).filter(Boolean);
    const key = JSON.stringify(list);
    if (key === scratchKey) return;           // sin cambios: no se reinicia lo que ya rascó
    scratchKey = key;
    $("scratchGrid").innerHTML = list.map((m, i) =>
      `<div class="scratch-card"><span class="scratch-tag">Sorpresa ${i + 1}</span><div class="scratch-prize"><img src="${sticker(i + 4)}" alt=""><p>${escapeHtml(m)}</p></div><canvas aria-label="Rasca para descubrir la sorpresa ${i + 1}"></canvas></div>`).join("");
    $("scratchGrid").querySelectorAll(".scratch-card").forEach(makeScratchable);
  }

  // ---------- Fotografías que se revelan ----------
  const NAMES = ["1 (1)", "1 (2)", "1 (3)"], EXT = ["jpeg", "jpg", "png", "webp"];
  const src = (n, e) => `assets/nosotros/${encodeURIComponent(n)}.${e}`;

  const revealed = new Set();   // fotos ya reveladas (no se vuelven a tapar al actualizar)
  let revealKey = null, navReady = false;

  function renderReveal(photos) {
    const box = $("revealGrid");
    const list = photos && photos.length
      ? photos.map((p, i) => ({ key: p.id, url: p.url, i }))
      : NAMES.map((n, i) => ({ key: "local-" + i, url: src(n, EXT[0]), local: n, i }));
    const key = list.map(p => p.key).join("|");
    if (key === revealKey) return;
    revealKey = key;
    box.innerHTML = list.map(p =>
      `<button type="button" class="reveal-photo${revealed.has(p.key) ? " on" : ""}" data-key="${escapeHtml(p.key)}" style="--tilt:${[-2, 1.5, -1][p.i % 3]}deg" aria-label="Revelar fotografía ${p.i + 1}"><span class="frame"><img src="${escapeHtml(p.url)}" ${p.local ? `data-n="${p.i}" data-e="0"` : ""} alt="Recuerdo ${p.i + 1}" loading="lazy"><span class="veil"><b>✨</b>Toca para revelar</span></span></button>`).join("");
    box.querySelectorAll("img[data-n]").forEach(img => img.addEventListener("error", () => {
      const next = Number(img.dataset.e) + 1;
      if (next < EXT.length) { img.dataset.e = next; img.src = src(NAMES[Number(img.dataset.n)], EXT[next]); }
      else { img.closest(".reveal-photo").classList.add("missing"); img.src = sticker(Number(img.dataset.n) + 1); }
    }));
    box.querySelectorAll(".reveal-photo").forEach(b => b.addEventListener("click", () => {
      if (b.classList.contains("on")) return;
      b.classList.add("on");
      revealed.add(b.dataset.key);
      const r = b.getBoundingClientRect();
      if (OLC.effects && OLC.effects.confetti) OLC.effects.confetti(r.left + r.width / 2, r.top + r.height / 3);
    }));
    box.scrollLeft = 0;
    setupNav();
    updateNav();
  }

  // ---------- Carrusel: 3 fotos a la vez (1 en celular) ----------
  const perView = () => window.matchMedia("(max-width: 700px)").matches ? 1 : 3;
  const step = () => { const b = $("revealGrid"), f = b.firstElementChild; return f ? f.getBoundingClientRect().width + parseFloat(getComputedStyle(b).columnGap || 0) : b.clientWidth; };

  function updateNav() {
    const box = $("revealGrid"), total = box.childElementCount, pv = perView();
    const pages = Math.max(1, total - pv + 1), idx = Math.min(pages - 1, Math.round(box.scrollLeft / (step() || 1)));
    const wrap = box.closest(".reveal-carousel");
    wrap.classList.toggle("static", total <= pv);
    wrap.querySelector(".prev").disabled = idx <= 0;
    wrap.querySelector(".next").disabled = idx >= pages - 1;
    $("revealDots").innerHTML = total > pv ? Array.from({ length: pages }, (_, i) => `<i class="${i === idx ? "on" : ""}"></i>`).join("") : "";
  }

  function setupNav() {
    if (navReady) return;
    navReady = true;
    const box = $("revealGrid"), wrap = box.closest(".reveal-carousel");
    wrap.querySelector(".prev").addEventListener("click", () => box.scrollBy({ left: -step(), behavior: "smooth" }));
    wrap.querySelector(".next").addEventListener("click", () => box.scrollBy({ left: step(), behavior: "smooth" }));
    let t; box.addEventListener("scroll", () => { clearTimeout(t); t = setTimeout(updateNav, 60); }, { passive: true });
    window.addEventListener("resize", updateNav);
  }

  OLC.scratch = { renderScratch, renderReveal };
})();

// Calendario: tarjetas, progreso y dibujo de los regalos
(function () {
  const { $, pad, sticker } = OLC.helpers;
  const now = new Date();
  // En enero se sigue mostrando el diciembre anterior.
  const year = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();

  function unlockedUntil() {
    const t = new Date();
    if (t.getFullYear() > year) return 31;
    if (t.getMonth() < 11) return 0;
    return t.getDate();
  }

  const progressRef = uid => OLC.fb.db.collection("progress").doc(`${uid}_${year}`);

  async function loadCards() {
    const db = OLC.fb.db;
    const cal = await db.collection("calendars").doc(String(year)).get();
    if (!cal.exists || cal.data().active !== true) return [];
    const snap = await db.collection("calendars").doc(String(year)).collection("days").orderBy("day").get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(c => c.active === true);
  }

  async function loadProgress(uid) {
    const snap = await progressRef(uid).get();
    return new Set(snap.exists ? (snap.data().openedDays || []).map(Number) : []);
  }

  function saveProgress(uid, opened) {
    return progressRef(uid).set({ uid, year, openedDays: [...opened], updatedAt: OLC.fb.ts() }, { merge: true });
  }

  // Sticker de cada regalo: el que eligió el administrador, o uno distinto por día.
  const stickerFor = (card, day) => sticker(card && Number.isInteger(card.sticker) ? card.sticker : day - 1);

  function render({ cards, opened, totalDays, onOpen }) {
    const limit = unlockedUntil();
    const todayDay = new Date().getMonth() === 11 ? new Date().getDate() : 0;
    const grid = $("calendarGrid");
    grid.innerHTML = "";

    for (let day = 1; day <= totalDays; day++) {
      const card = cards.find(c => Number(c.day) === day);
      const isOpen = opened.has(day) && !!card;
      const ready = day <= limit && !!card;
      const state = isOpen ? "is-open" : ready ? "is-ready" : "is-locked";
      const label = isOpen ? "Abierta" : ready ? "Abrir" : day <= limit ? "Pronto" : "🔒";

      const btn = document.createElement("button");
      btn.className = `gift ${state}${day === todayDay ? " is-today" : ""}`;
      btn.style.setProperty("--i", day);
      btn.setAttribute("aria-label", `Día ${day}: ${isOpen ? "abierta" : ready ? "lista para abrir" : "todavía no disponible"}`);
      btn.innerHTML = `<span class="gift-lid"></span><span class="gift-box"><span class="gift-num">${isOpen ? "♥" : pad(day)}</span><img class="gift-sticker" src="${stickerFor(card, day)}" alt="" loading="lazy"></span><span class="gift-tag">${label}</span>`;
      if (ready) btn.addEventListener("click", () => onOpen(card, btn));
      else btn.setAttribute("aria-disabled", "true");
      grid.appendChild(btn);
    }
    renderProgress(opened, totalDays, todayDay);
  }

  function renderProgress(opened, totalDays, todayDay) {
    const count = [...opened].filter(d => d <= totalDays).length;
    const pct = Math.round(count / totalDays * 100);
    $("progressCount").textContent = count;
    $("progressTotal").textContent = totalDays;
    $("progressTrack").setAttribute("aria-valuenow", pct);
    requestAnimationFrame(() => { $("progressBar").style.width = `${pct}%`; });

    $("progressDots").innerHTML = Array.from({ length: totalDays }, (_, i) =>
      `<i class="${opened.has(i + 1) ? "on" : ""}${i + 1 === todayDay ? " today" : ""}"></i>`).join("");

    const msg = pct >= 100 ? "¡Abriste todas! Feliz Navidad, mi amor ♥"
      : pct >= 75 ? "Ya casi… quedan poquitas sorpresas."
      : pct >= 50 ? "¡Mitad del camino! Cada día más cerquita de Navidad."
      : pct >= 25 ? "Ya vamos por buen camino ♡"
      : count >= 1 ? "¡Primer regalito abierto! Lo mejor está por venir."
      : "Tu historia de diciembre comienza aquí.";
    $("progressText").textContent = msg;
  }

  OLC.calendar = { year, loadCards, loadProgress, saveProgress, render, stickerFor };
})();

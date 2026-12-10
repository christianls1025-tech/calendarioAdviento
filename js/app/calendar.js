// Calendario: tarjetas, progreso, reloj y dibujo de los regalos
(function () {
  const { $, pad, sticker } = OLC.helpers;
  // Año que se muestra: el actual si su calendario está activo; si no, el último año
  // anterior que siga activo y con tarjetas activas (se decide en resolveYear).
  let year = new Date().getFullYear();

  function unlockedUntil() {
    const t = new Date();
    if (t.getFullYear() > year) return 31;
    if (t.getMonth() < 11) return 0;
    return t.getDate();
  }

  const days = y => OLC.fb.db.collection("calendars").doc(String(y)).collection("days");
  const progressRef = uid => OLC.fb.db.collection("progress").doc(`${uid}_${year}`);

  let calActive = false, seq = 0, unsubCards = null;

  // Elige el año a mostrar: el actual si su calendario está activo; si no, el último año
  // anterior activo que aún tenga tarjetas activas.
  async function pick(docs) {
    const cur = new Date().getFullYear();
    const years = docs.map(d => Number(d.id)).filter(y => Number.isInteger(y) && y <= cur).sort((a, b) => b - a);
    if (years.includes(cur)) return { y: cur, act: true };
    for (const y of years) {
      const has = await days(y).where("active", "==", true).limit(1).get();
      if (!has.empty) return { y, act: true };
    }
    return { y: cur, act: false };
  }

  async function resolveYear() {
    try {
      const snap = await OLC.fb.db.collection("calendars").where("active", "==", true).get();
      const r = await pick(snap.docs);
      year = r.y; calActive = r.act;
    } catch (err) { console.error("No se pudo elegir el año:", err); year = new Date().getFullYear(); }
    return year;
  }

  // Tiempo real: si el administrador activa o desactiva calendarios, cambia el año mostrado.
  function watchYears(cb) {
    return OLC.fb.db.collection("calendars").where("active", "==", true).onSnapshot(async snap => {
      const mine = ++seq;
      try {
        const r = await pick(snap.docs);
        if (mine !== seq) return;
        if (r.y !== year || r.act !== calActive) { year = r.y; calActive = r.act; cb(year); }
      } catch (err) { console.error(err); }
    }, err => console.error(err));
  }

  // Tiempo real: tarjetas activas del año mostrado.
  function watchCards(cb) {
    if (unsubCards) unsubCards();
    unsubCards = null;
    if (!calActive) { cb([]); return; }
    unsubCards = days(year).orderBy("day").onSnapshot(
      snap => cb(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(c => c.active === true)),
      err => { console.error(err); cb([]); });
  }

  async function loadProgress(uid) {
    const snap = await progressRef(uid).get();
    return new Set(snap.exists ? (snap.data().openedDays || []).map(Number) : []);
  }

  // El campo "opened" de la tarjeta manda; si la tarjeta no lo tiene (tarjetas antiguas)
  // se usa el progreso guardado de la visitante.
  function openedSet(cards, progress) {
    const set = new Set();
    cards.forEach(c => {
      const d = Number(c.day);
      if (typeof c.opened === "boolean" ? c.opened : progress.has(d)) set.add(d);
    });
    return set;
  }

  function saveProgress(uid, opened) {
    return progressRef(uid).set({ uid, year, openedDays: [...opened], updatedAt: OLC.fb.ts() }, { merge: true });
  }

  // Marca la tarjeta como abierta en la base de datos (campo opened).
  function markCardOpened(card) {
    return days(year).doc(card.id).update({ opened: true, openedAt: OLC.fb.ts() });
  }

  // Sticker de cada regalo: el que eligió el administrador, o uno distinto por día.
  const stickerFor = (card, day) => sticker(card && Number.isInteger(card.sticker) ? card.sticker : day - 1);

  function render({ cards, opened, totalDays, onOpen }) {
    const limit = unlockedUntil();
    const todayDay = new Date().getFullYear() === year && new Date().getMonth() === 11 ? new Date().getDate() : 0;
    const grid = $("calendarGrid");
    const again = grid.dataset.drawn === "1";     // en cambios en vivo no se repite la animación de entrada
    grid.innerHTML = "";
    grid.dataset.drawn = "1";

    for (let day = 1; day <= totalDays; day++) {
      const card = cards.find(c => Number(c.day) === day);
      const isOpen = opened.has(day) && !!card;
      const ready = day <= limit && !!card;
      const state = isOpen ? "is-open" : ready ? "is-ready" : "is-locked";
      const label = isOpen ? "Abierta" : ready ? "Abrir" : day <= limit ? "Pronto" : "🔒";

      const btn = document.createElement("button");
      btn.className = `gift ${state}${day === todayDay ? " is-today" : ""}${again ? " no-anim" : ""}`;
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

  // ---------- Reloj y cuenta regresiva ----------
  // La siguiente tarjeta se abre siempre a las 00:00 del día que le toca.
  function nextUnlock(cards) {
    if (new Date().getFullYear() > year) return null;           // el año ya pasó: todo abierto
    const limit = unlockedUntil();
    const day = cards.map(c => Number(c.day)).filter(d => d > limit).sort((a, b) => a - b)[0];
    return day ? { day, at: new Date(year, 11, day, 0, 0, 0, 0) } : null;
  }

  const two = n => String(n).padStart(2, "0");
  function formatLeft(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
    return `${d ? `${d} d ` : ""}${two(h)}:${two(m)}:${two(sec)}`;
  }

  let clockTimer = null;
  // getCards: devuelve las tarjetas actuales. onUnlock: se llama cuando llega la medianoche.
  function startClock(getCards, onUnlock) {
    clearInterval(clockTimer);
    let lastLimit = unlockedUntil();
    const tick = () => {
      const t = new Date();
      $("clockNow").textContent = `${two(t.getHours())}:${two(t.getMinutes())}:${two(t.getSeconds())}`;
      const limit = unlockedUntil();
      if (limit !== lastLimit) { lastLimit = limit; onUnlock(); }
      const next = nextUnlock(getCards());
      const box = $("clockBox");
      box.classList.toggle("done", !next);
      if (next) {
        $("clockNextLabel").textContent = `🎁 Sorpresa del día ${next.day} en`;
        $("clockLeft").textContent = formatLeft(next.at - t);
      } else {
        $("clockNextLabel").textContent = "🎁 Próxima sorpresa";
        $("clockLeft").textContent = "Todas disponibles ♡";
      }
    };
    tick();
    clockTimer = setInterval(tick, 1000);
  }

  OLC.calendar = {
    get year() { return year; },
    resolveYear, watchYears, watchCards, loadProgress, openedSet, saveProgress, markCardOpened, render, stickerFor, startClock
  };
})();

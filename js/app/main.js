// Punto de entrada de la página pública
(function () {
  const { $, firebaseMessage, wait } = OLC.helpers;
  const { startSnow, confetti, shake } = OLC.effects;
  startSnow($("snow"));
  if (!OLC.helpers.boot()) return;

  const { auth, db } = OLC.fb;
  const cal = OLC.calendar, content = OLC.content, access = OLC.access;

  const state = {
    settings: { ...OLC.DEFAULT_SETTINGS },
    cards: [], letters: [], opened: new Set(), uid: null, ready: false
  };

  async function ensureSession() {
    await OLC.authReady;
    if (!auth.currentUser) await auth.signInAnonymously();
    state.uid = auth.currentUser.uid;
  }

  async function loadPublicData() {
    await ensureSession();
    const snap = await db.collection("settings").doc("main").get();
    if (snap.exists) state.settings = { ...state.settings, ...snap.data() };
    state.settings.totalDays = Math.min(31, Math.max(1, Number(state.settings.totalDays) || 24));
    content.renderSettings(state.settings, cal.year);
    state.ready = true;
  }

  async function enterApp() {
    const [cards, opened, letters] = await Promise.all([
      cal.loadCards(), cal.loadProgress(state.uid), content.loadLetters().catch(() => [])
    ]);
    Object.assign(state, { cards, opened, letters });
    $("loginView").classList.add("hidden");
    $("appView").classList.remove("hidden");
    draw();
  }

  function draw() {
    cal.render({ cards: state.cards, opened: state.opened, totalDays: state.settings.totalDays, onOpen: openGift });
    content.renderMemories(state.cards, state.opened);
    content.renderLetters(state.letters, state.cards, state.opened, cal.year);
  }

  async function openGift(card, btn) {
    const day = Number(card.day);
    const first = !state.opened.has(day);
    if (first) {
      btn.classList.add("is-opening");
      const r = btn.getBoundingClientRect();
      confetti(r.left + r.width / 2, r.top + r.height / 3);
      await wait(550);
    }
    content.openModal(content.dayLabel(day, cal.year), card.title || "Una sorpresa para ti", content.cardHtml(card), content.stickerIndex(card));
    if (first) {
      state.opened.add(day);
      draw();
      cal.saveProgress(state.uid, state.opened).catch(err => console.error("No se guardó el progreso:", err));
    }
  }

  $("pinForm").addEventListener("submit", async e => {
    e.preventDefault();
    const pin = $("pinInput").value.trim();
    const btn = $("pinButton");
    $("loginError").textContent = "";
    if (!pin) { $("loginError").textContent = "Escribe nuestra clave."; shake($("loginCard")); return; }
    btn.disabled = true; btn.textContent = "Comprobando…";
    try {
      if (!state.ready) await loadPublicData();
      if (!(await access.checkPin(pin, state.settings))) {
        $("loginError").textContent = "Esa no es nuestra clave. Inténtalo otra vez ♡";
        shake($("loginCard")); $("pinInput").select();
        return;
      }
      access.remember();
      $("loginCard").classList.add("leaving");
      await wait(450);
      await enterApp();
    } catch (err) {
      console.error(err);
      $("loginCard").classList.remove("leaving");
      $("loginError").textContent = firebaseMessage(err);
    } finally {
      btn.disabled = false; btn.textContent = "Abrir mi diciembre";
    }
  });

  $("logoutButton").addEventListener("click", async () => {
    access.forget();
    await auth.signOut();
    location.reload();
  });
  $("menuToggle").addEventListener("click", () => {
    const open = $("mainNav").classList.toggle("open");
    $("menuToggle").setAttribute("aria-expanded", String(open));
  });
  $("mainNav").querySelectorAll("a").forEach(a => a.addEventListener("click", () => $("mainNav").classList.remove("open")));
  content.setupModal();

  (async () => {
    try {
      await loadPublicData();
      if (access.isUnlocked()) await enterApp();
    } catch (err) {
      console.error(err);
      $("loginError").textContent = firebaseMessage(err);
    }
  })();
})();

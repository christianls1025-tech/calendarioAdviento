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
    cards: [], letters: [], progress: new Set(), uid: null, ready: false, entered: false
  };
  const opened = () => cal.openedSet(state.cards, state.progress);
  // Espera el primer resultado de una escucha en tiempo real.
  const firstOf = start => new Promise((resolve, reject) => start(resolve, reject));

  async function ensureSession() {
    await OLC.authReady;
    if (!auth.currentUser) await auth.signInAnonymously();
    state.uid = auth.currentUser.uid;
  }

  function applySettings(data) {
    state.settings = { ...OLC.DEFAULT_SETTINGS, ...data };
    state.settings.totalDays = Math.min(31, Math.max(1, Number(state.settings.totalDays) || 24));
    content.renderSettings(state.settings, cal.year);
    OLC.scratch.renderScratch(state.settings.scratchCards);
    if (state.entered) draw();
  }

  async function loadPublicData() {
    await ensureSession();
    await cal.resolveYear();
    // Tiempo real: configuración (textos, música, portada, clave...).
    await firstOf((ok, fail) => {
      let first = true;
      db.collection("settings").doc("main").onSnapshot(snap => {
        applySettings(snap.exists ? snap.data() : {});
        if (first) { first = false; ok(); }
      }, err => { if (first) { first = false; fail(err); } else console.error(err); });
    });
    OLC.scratch.renderReveal([]);
    // Tiempo real: fotos de «Fotografías que se revelan» subidas desde el panel.
    db.collection("revealPhotos").orderBy("order").onSnapshot(
      snap => OLC.scratch.renderReveal(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      err => console.error(err));
    // Tiempo real: si el administrador cambia el calendario activo, la página se ajusta sola.
    cal.watchYears(async () => {
      if (!state.entered) { content.renderSettings(state.settings, cal.year); return; }
      state.progress = await cal.loadProgress(state.uid).catch(() => new Set());
      content.renderSettings(state.settings, cal.year);
      watchCards();
    });
    state.ready = true;
  }

  function watchCards() {
    cal.watchCards(cards => { state.cards = cards; draw(); });
  }

  async function enterApp() {
    state.progress = await cal.loadProgress(state.uid).catch(() => new Set());
    state.entered = true;
    // Tiempo real: tarjetas del calendario y cartas especiales.
    await Promise.all([
      firstOf(ok => { let f = true; cal.watchCards(cards => { state.cards = cards; if (state.entered) draw(); if (f) { f = false; ok(); } }); }),
      firstOf(ok => { let f = true; content.watchLetters(l => { state.letters = l; draw(); if (f) { f = false; ok(); } }); })
    ]);
    $("loginView").classList.add("hidden");
    $("appView").classList.remove("hidden");
    content.renderSettings(state.settings, cal.year);
    draw();
    cal.startClock(() => state.cards, draw);
    OLC.idle.start(async () => { OLC.helpers.closeAllModals(); access.forget(); await auth.signOut(); location.reload(); });
  }

  function draw() {
    const set = opened();
    cal.render({ cards: state.cards, opened: set, totalDays: state.settings.totalDays, onOpen: openGift });
    content.renderMemories(state.cards, set);
    content.renderLetters(state.letters, state.cards, set, cal.year);
    OLC.sky.render(set, state.settings.totalDays, state.settings);
  }

  async function openGift(card, btn) {
    const day = Number(card.day);
    const first = !opened().has(day);
    if (first) {
      btn.classList.add("is-opening");
      const r = btn.getBoundingClientRect();
      confetti(r.left + r.width / 2, r.top + r.height / 3);
      await wait(550);
    }
    content.openModal(content.dayLabel(day, cal.year), card.title || "Una sorpresa para ti", content.cardHtml(card), content.stickerIndex(card));
    if (first) {
      state.progress.add(day);
      card.opened = true;
      draw();
      cal.markCardOpened(card).catch(err => console.error("No se marcó la tarjeta como abierta:", err));
      cal.saveProgress(state.uid, state.progress).catch(err => console.error("No se guardó el progreso:", err));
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
    OLC.helpers.closeAllModals();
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
  // Si la sesión termina por cualquier motivo (otra pestaña, expiración…), se cierra todo lo abierto.
  auth.onAuthStateChanged(user => { if (!user) OLC.helpers.closeAllModals(); });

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

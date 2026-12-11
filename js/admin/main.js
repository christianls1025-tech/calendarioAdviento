// Punto de entrada del panel de administración
(function () {
  const { $, firebaseMessage } = OLC.helpers;
  if (!OLC.helpers.boot()) return;

  const { auth, db } = OLC.fb;
  // Año actual según el reloj de la computadora (nunca se permite uno posterior).
  const thisYear = () => new Date().getFullYear();
  let selectedYear = thisYear(), started = false;

  auth.onAuthStateChanged(async user => {
    const isAdmin = !!user && !user.isAnonymous && user.uid === OLC.ADMIN_UID;
    if (user && !user.isAnonymous && !isAdmin) {
      $("adminLoginError").textContent = "Esta cuenta no es la administradora. Revisa ADMIN_UID en js/config/firebase.js.";
      await auth.signOut();
      return;
    }
    if (!isAdmin) { OLC.idle.stop(); OLC.helpers.closeAllModals(); }
    $("adminLogin").classList.toggle("hidden", isAdmin);
    $("adminApp").classList.toggle("hidden", !isAdmin);
    if (isAdmin) start(user);
  });

  $("adminLoginForm").addEventListener("submit", async e => {
    e.preventDefault();
    $("adminLoginError").textContent = "";
    const email = $("adminEmail").value.trim(), pass = $("adminPassword").value;
    if (!email || !pass) { $("adminLoginError").textContent = "Escribe tu correo y contraseña."; OLC.effects.shake($("adminLoginCard")); return; }
    const btn = e.submitter; if (btn) { btn.disabled = true; btn.textContent = "Entrando…"; }
    try {
      await OLC.authReady;
      await auth.signInWithEmailAndPassword(email, pass);
    } catch (err) {
      console.error(err);
      $("adminLoginError").textContent = firebaseMessage(err);
      OLC.effects.shake($("adminLoginCard"));
    } finally { if (btn) { btn.disabled = false; btn.textContent = "Iniciar sesión"; } }
  });

  document.querySelectorAll("[data-logout]").forEach(b => b.addEventListener("click", () => { OLC.helpers.closeAllModals(); auth.signOut(); }));

  async function start(user) {
    $("adminUser").textContent = user.email;
    // 5 minutos sin actividad: aviso con SweetAlert2 y regreso al inicio de sesión.
    OLC.idle.start(() => auth.signOut());
    if (!started) {
      started = true;
      // Desde 2025 hasta el año de la computadora: en 2027, 2028… se agregan solos. Nada de años futuros.
      const first = 2025, last = Math.max(first, thisYear());
      $("yearSelect").innerHTML = Array.from({ length: last - first + 1 }, (_, i) => `<option>${last - i}</option>`).join("");
      $("yearSelect").value = selectedYear;
      const jq = window.jQuery;
      if (jq && jq.fn && jq.fn.select2) {
        // Select2: con buscador y lista con scroll para subir o bajar entre años.
        jq("#yearSelect").select2({ minimumResultsForSearch: 0, width: "150px", language: { noResults: () => "Sin resultados" } })
          .on("change", () => { selectedYear = Number($("yearSelect").value); refresh(); });
        jq("#yearSelect").on("select2:open", () => setTimeout(() => { const f = document.querySelector(".select2-search__field"); if (f) { f.focus(); f.setAttribute("inputmode", "numeric"); } }, 0));
      } else {
        $("yearSelect").addEventListener("change", () => { selectedYear = Number($("yearSelect").value); refresh(); });
      }
      $("adminFooterYear").textContent = thisYear();
      $("todayText").textContent = `${new Date().toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · calendario ${thisYear()}`;
      setupScrollSpy();
      $("publishYear").addEventListener("click", togglePublish);
      OLC.adminCards.setup(refresh);
      OLC.adminSettings.setup();
      OLC.adminPhotos.setup();
    }
    try { await OLC.adminSettings.load(); await enforceYears(); await refresh(); }
    catch (err) { console.error(err); $("publishHelp").textContent = firebaseMessage(err); }
  }

  // Estado en vivo del año que se está viendo
  let lastCards = [], progressSeen = new Set(), progressOk = false, calActive = false, calUnsub = null;

  function paintStats() {
    $("statTotal").textContent = lastCards.length;
    $("statActive").textContent = lastCards.filter(c => c.active).length;
    // Abierta = campo "opened" de la tarjeta (activa); en tarjetas antiguas, el progreso guardado.
    const isOpened = c => c.active && (typeof c.opened === "boolean" ? c.opened : progressOk && progressSeen.has(Number(c.day)));
    $("statOpened").textContent = lastCards.filter(isOpened).length;
  }

  function paintPublish() {
    const isCurrent = selectedYear === thisYear();
    $("publishYear").textContent = calActive ? "Desactivar calendario" : "Activar calendario";
    $("publishYear").dataset.active = calActive;
    // Un año que ya pasó no se puede activar.
    $("publishYear").disabled = !calActive && !isCurrent;
    $("publishHelp").textContent = calActive ? "Visible en la página."
      : selectedYear < thisYear() ? `${selectedYear} ya pasó: no se puede activar su calendario.`
      : "En borrador: la página no lo muestra todavía.";
  }

  async function refresh() {
    $("selectedYearLabel").textContent = `Calendario ${selectedYear}`;
    if (calUnsub) calUnsub();
    const [cards, progress] = await Promise.all([
      OLC.adminCards.load(selectedYear, c => { lastCards = c; paintStats(); }),   // tiempo real
      db.collection("progress").where("year", "==", selectedYear).get().catch(() => null)
    ]);
    lastCards = cards;
    progressOk = !!progress;
    progressSeen = new Set(progress ? progress.docs.flatMap(d => (d.data().openedDays || []).map(Number)) : []);
    paintStats();
    // Tiempo real: estado (activo / borrador) del calendario del año.
    calUnsub = db.collection("calendars").doc(String(selectedYear)).onSnapshot(doc => {
      calActive = doc.exists && doc.data().active === true;
      paintPublish();
    }, err => console.error(err));
  }

  async function togglePublish() {
    const active = $("publishYear").dataset.active === "true";
    if (!active && selectedYear !== thisYear()) { $("publishHelp").textContent = `${selectedYear} ya pasó: no se puede activar su calendario.`; return; }
    try {
      await db.collection("calendars").doc(String(selectedYear)).set({ year: selectedYear, active: !active, updatedAt: OLC.fb.ts() }, { merge: true });
      await enforceYears();
      await refresh();
    } catch (err) { console.error(err); $("publishHelp").textContent = firebaseMessage(err); }
  }

  // Desactiva solas las tarjetas (y el calendario) de años distintos al de la computadora.
  // Excepción: si el calendario del año actual todavía no está activo, se conserva el
  // último año anterior que siga activo y tenga tarjetas activas, para que la página
  // no quede vacía.
  async function enforceYears() {
    try {
      const cur = thisYear();
      const calSnap = await db.collection("calendars").get();
      const cals = new Map(calSnap.docs.map(d => [Number(d.id), d.data().active === true]));
      let keep = null;
      if (!cals.get(cur)) {
        const prev = [...cals].filter(([y, on]) => y < cur && on).map(([y]) => y).sort((a, b) => b - a);
        for (const y of prev) {
          const has = await db.collection("calendars").doc(String(y)).collection("days").where("active", "==", true).limit(1).get();
          if (!has.empty) { keep = y; break; }
        }
      }
      const candidates = new Set([...cals.keys(), cur - 3, cur - 2, cur - 1, cur + 1]);
      let changed = 0;
      for (const y of candidates) {
        if (y === cur || y === keep) continue;
        const ref = db.collection("calendars").doc(String(y));
        const on = await ref.collection("days").where("active", "==", true).get();
        const batch = db.batch();
        on.docs.forEach(d => batch.update(d.ref, { active: false }));
        if (cals.get(y)) batch.update(ref, { active: false, updatedAt: OLC.fb.ts() });
        if (on.size || cals.get(y)) { await batch.commit(); changed += on.size; }
      }
      if (changed) OLC.helpers.toast(`Se desactivaron ${changed} tarjeta${changed === 1 ? "" : "s"} de otros años`);
    } catch (err) { console.error("No se pudieron desactivar los otros años:", err); }
  }

  // Resalta en el menú la sección que se está viendo
  function setupScrollSpy() {
    const links = [...document.querySelectorAll(".side-link[href^='#']")];
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) links.forEach(a => a.classList.toggle("active", a.getAttribute("href") === `#${en.target.id}`));
    }), { rootMargin: "-25% 0px -65% 0px" });
    links.forEach(a => { const t = document.querySelector(a.getAttribute("href")); if (t) io.observe(t); });
  }
})();

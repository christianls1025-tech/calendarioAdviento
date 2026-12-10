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

  document.querySelectorAll("[data-logout]").forEach(b => b.addEventListener("click", () => auth.signOut()));

  async function start(user) {
    $("adminUser").textContent = user.email;
    if (!started) {
      started = true;
      // Solo el año actual y los dos anteriores (estos en modo lectura). Nada de años futuros.
      $("yearSelect").innerHTML = [-2, -1, 0].map(i => `<option>${thisYear() + i}</option>`).join("");
      $("yearSelect").value = selectedYear;
      $("todayText").textContent = `${new Date().toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · calendario ${thisYear()}`;
      setupScrollSpy();
      $("yearSelect").addEventListener("change", () => { selectedYear = Number($("yearSelect").value); refresh(); });
      $("publishYear").addEventListener("click", togglePublish);
      OLC.adminCards.setup(refresh);
      OLC.adminSettings.setup();
    }
    try { await OLC.adminSettings.load(); await refresh(); }
    catch (err) { console.error(err); $("publishHelp").textContent = firebaseMessage(err); }
  }

  async function refresh() {
    $("selectedYearLabel").textContent = `Calendario ${selectedYear}`;
    const [cards, cal, progress] = await Promise.all([
      OLC.adminCards.load(selectedYear),
      db.collection("calendars").doc(String(selectedYear)).get(),
      db.collection("progress").where("year", "==", selectedYear).get().catch(() => null)
    ]);
    $("statTotal").textContent = cards.length;
    $("statActive").textContent = cards.filter(c => c.active).length;
    $("statOpened").textContent = progress ? Math.max(0, ...progress.docs.map(d => (d.data().openedDays || []).length)) : "—";
    const active = cal.exists && cal.data().active === true;
    $("publishYear").textContent = active ? "Desactivar calendario" : "Activar calendario";
    $("publishYear").dataset.active = active;
    $("publishHelp").textContent = active ? "Visible en la página." : "En borrador: la página no lo muestra todavía.";
  }

  async function togglePublish() {
    const active = $("publishYear").dataset.active === "true";
    try {
      await db.collection("calendars").doc(String(selectedYear)).set({ year: selectedYear, active: !active, updatedAt: OLC.fb.ts() }, { merge: true });
      await refresh();
    } catch (err) { console.error(err); $("publishHelp").textContent = firebaseMessage(err); }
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

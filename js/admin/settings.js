// Configuración general y clave de acceso.
// Todo lo que se guarda aquí lo muestra la página "our little christmas ♡".
(function () {
  const { $, isValidPin, firebaseMessage, embedFrom, toast } = OLC.helpers;
  const D = OLC.DEFAULT_SETTINGS;
  let currentPin = null;      // clave guardada en settings/access (solo la ve el administrador)
  let days = D.totalDays;

  const col = name => OLC.fb.db.collection(name);

  function setHero(n) {
    $("heroImage").value = n;
    document.querySelectorAll("#heroPicker [data-hero]").forEach(b => b.classList.toggle("on", Number(b.dataset.hero) === Number(n)));
  }

  function updateHint() {
    const code = $("playlistUrl").value.trim(), e = embedFrom(code), h = $("playlistHint");
    h.classList.toggle("ok", !!e);
    h.textContent = !code ? "En Spotify: ••• → Compartir → Insertar → copia el código y pégalo aquí. Se mostrará centrado en la página."
      : e ? `✓ Se mostrará el reproductor de ${e.kind === "spotify" ? "Spotify" : "YouTube"} centrado en la sección de música.`
      : /<iframe/i.test(code) ? "El código no es un reproductor válido de Spotify o YouTube (revisa que incluya src=\"https://open.spotify.com/embed/...\")."
      : "Otros enlaces se muestran como botón «Escuchar».";
  }

  let dirty = false;      // el formulario tiene cambios sin guardar: no se pisa con los de tiempo real

  function fill(main, pin) {
    const s = { ...D, ...(main || {}) };
    $("recipientName").value = s.recipientName;
    $("senderName").value = s.senderName || "";
    $("welcomeTitle").value = s.welcomeTitle;
    $("welcomeMessage").value = s.welcomeMessage;
    $("totalDays").value = days = Number(s.totalDays) || D.totalDays;
    $("closingMessage").value = s.closingMessage;
    $("skyDedication").value = s.skyDedication || D.skyDedication;
    $("songTitle").value = s.songTitle || "";
    $("songArtist").value = s.songArtist || "";
    $("playlistText").value = s.playlistDescription || "";
    $("playlistUrl").value = s.playlistEmbed || s.playlistUrl || "";
    const sc = Array.isArray(s.scratchCards) ? s.scratchCards : D.scratchCards;
    [1, 2, 3].forEach(n => { $(`scratch${n}`).value = sc[n - 1] || ""; });
    if (pin) $("accessPin").value = pin;
    setHero(Number(s.heroImage) || 1);
    updateHint();
    if (OLC.adminCards) OLC.adminCards.rerender();
  }

  async function load() {
    const [mainSnap, accessSnap] = await Promise.all([col("settings").doc("main").get(), col("settings").doc("access").get()]);
    currentPin = (accessSnap.data() || {}).pin || null;
    fill(mainSnap.data(), currentPin || OLC.DEFAULT_PIN);
    dirty = false;
    // Primera vez: se guarda la clave inicial para que quede en la base de datos.
    if (!currentPin) await savePin(OLC.DEFAULT_PIN);
    watch();
  }

  // Tiempo real: si cambia desde otra pestaña o dispositivo, el formulario se actualiza solo
  // (siempre que no estés editando algo sin guardar).
  let watching = false;
  function watch() {
    if (watching) return;
    watching = true;
    col("settings").doc("main").onSnapshot(snap => { if (!dirty) fill(snap.data(), null); }, err => console.error(err));
    col("settings").doc("access").onSnapshot(snap => {
      const pin = (snap.data() || {}).pin;
      if (pin) { currentPin = pin; if (!dirty) $("accessPin").value = pin; }
    }, err => console.error(err));
  }

  // Guarda la clave en settings/access (para verla aquí) y en accessKeys/{clave}
  // (para validarla en la página), y borra la clave anterior. Todo de una vez.
  async function savePin(pin, extraMain = {}) {
    const ts = OLC.fb.ts();
    const batch = OLC.fb.db.batch();
    batch.set(col("settings").doc("main"), { ...extraMain, pinConfigured: true, updatedAt: ts }, { merge: true });
    batch.set(col("settings").doc("access"), { pin, updatedAt: ts });
    batch.set(col("accessKeys").doc(pin), { active: true, createdAt: ts });
    if (currentPin && currentPin !== pin) batch.delete(col("accessKeys").doc(currentPin));
    await batch.commit();
    currentPin = pin;
  }

  function setup() {
    document.querySelectorAll("#heroPicker [data-hero]").forEach(b => b.addEventListener("click", () => { dirty = true; setHero(b.dataset.hero); }));
    $("playlistUrl").addEventListener("input", updateHint);
    $("settingsForm").addEventListener("input", () => { dirty = true; });

    $("settingsForm").addEventListener("submit", async e => {
      e.preventDefault();
      const msg = $("settingsMessage");
      const pin = $("accessPin").value.trim();
      const totalDays = Number($("totalDays").value);
      if (!$("recipientName").value.trim()) { msg.textContent = "Escribe el nombre de la destinataria."; return; }
      if (!isValidPin(pin)) { msg.textContent = "La clave debe tener de 4 a 12 letras o números, sin espacios."; return; }
      if (!(Number.isInteger(totalDays) && totalDays >= 1 && totalDays <= 31)) { msg.textContent = "Los días del calendario deben estar entre 1 y 31."; return; }
      const btn = e.submitter; if (btn) btn.disabled = true;
      msg.textContent = "Guardando…";
      try {
        await savePin(pin, {
          recipientName: $("recipientName").value.trim(),
          senderName: $("senderName").value.trim(),
          welcomeTitle: $("welcomeTitle").value.trim(),
          welcomeMessage: $("welcomeMessage").value.trim(),
          heroImage: Number($("heroImage").value) || 1,
          totalDays,
          closingMessage: $("closingMessage").value.trim(),
          skyDedication: $("skyDedication").value.trim(),
          songTitle: $("songTitle").value.trim(),
          songArtist: $("songArtist").value.trim(),
          playlistDescription: $("playlistText").value.trim(),
          playlistEmbed: $("playlistUrl").value.trim(),
          playlistUrl: "",
          scratchCards: [1, 2, 3].map(n => $(`scratch${n}`).value.trim()).filter(Boolean)
        });
        dirty = false;
        days = totalDays;
        if (OLC.adminCards) OLC.adminCards.rerender();
        msg.textContent = `Guardado. La clave de acceso ahora es ${pin} ♡`;
        toast("Configuración guardada ♡");
      } catch (err) { console.error(err); msg.textContent = firebaseMessage(err); }
      finally { if (btn) btn.disabled = false; }
    });
  }

  OLC.adminSettings = { load, setup, totalDays: () => days };
})();

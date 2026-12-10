// Configuración general y clave de acceso.
// Todo lo que se guarda aquí lo muestra la página "our little christmas ♡".
(function () {
  const { $, isValidPin, firebaseMessage, embedUrl, toast } = OLC.helpers;
  const D = OLC.DEFAULT_SETTINGS;
  let currentPin = null;      // clave guardada en settings/access (solo la ve el administrador)
  let days = D.totalDays;

  const col = name => OLC.fb.db.collection(name);

  function setHero(n) {
    $("heroImage").value = n;
    document.querySelectorAll("#heroPicker [data-hero]").forEach(b => b.classList.toggle("on", Number(b.dataset.hero) === Number(n)));
  }

  function updateHint() {
    const url = $("playlistUrl").value.trim(), e = embedUrl(url), h = $("playlistHint");
    h.classList.toggle("ok", !!e);
    h.textContent = !url ? "Con un enlace de Spotify o YouTube aparece un reproductor en la página."
      : e ? `✓ Se mostrará un reproductor de ${e.kind === "spotify" ? "Spotify" : "YouTube"} en la sección de música.`
      : "Otros enlaces se muestran como botón «Escuchar».";
  }

  async function load() {
    const [mainSnap, accessSnap] = await Promise.all([col("settings").doc("main").get(), col("settings").doc("access").get()]);
    const s = { ...D, ...(mainSnap.data() || {}) };
    currentPin = (accessSnap.data() || {}).pin || null;
    $("recipientName").value = s.recipientName;
    $("senderName").value = s.senderName || "";
    $("welcomeTitle").value = s.welcomeTitle;
    $("welcomeMessage").value = s.welcomeMessage;
    $("totalDays").value = days = Number(s.totalDays) || D.totalDays;
    $("closingMessage").value = s.closingMessage;
    $("songTitle").value = s.songTitle || "";
    $("songArtist").value = s.songArtist || "";
    $("playlistText").value = s.playlistDescription || "";
    $("playlistUrl").value = s.playlistUrl || "";
    $("accessPin").value = currentPin || OLC.DEFAULT_PIN;
    setHero(Number(s.heroImage) || 1);
    updateHint();
    if (OLC.adminCards) OLC.adminCards.rerender();
    // Primera vez: se guarda la clave inicial para que quede en la base de datos.
    if (!currentPin) await savePin(OLC.DEFAULT_PIN);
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
    document.querySelectorAll("#heroPicker [data-hero]").forEach(b => b.addEventListener("click", () => setHero(b.dataset.hero)));
    $("playlistUrl").addEventListener("input", updateHint);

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
          songTitle: $("songTitle").value.trim(),
          songArtist: $("songArtist").value.trim(),
          playlistDescription: $("playlistText").value.trim(),
          playlistUrl: $("playlistUrl").value.trim()
        });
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

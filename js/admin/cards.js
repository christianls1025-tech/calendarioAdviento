// Listado, filtros y editor de tarjetas del calendario
(function () {
  const { $, escapeHtml, pad, firebaseMessage, compressImage, sticker, formatDate, currentYear, toast, norm } = OLC.helpers;
  const MAX_BYTES = 900000; // Firestore admite 1 MB por documento
  const TYPES = { letter: "Carta", note: "Nota", photo: "Fotografía", music: "Canción", video: "Video", gift: "Regalo" };
  const EMPTY_DROP = "Toca o arrastra tus fotos aquí";

  let cards = [], images = [], onChange = () => {};
  let year = currentYear();               // año que se está viendo
  let stickerTouched = false;
  const filters = { q: "", type: "", status: "", photos: "", sort: "day-asc" };

  const days = y => OLC.fb.db.collection("calendars").doc(String(y)).collection("days");
  // Solo se puede crear o editar el año actual (reloj de la computadora). Se consulta cada vez.
  const canEdit = () => year === currentYear();
  const totalDays = () => (OLC.adminSettings && OLC.adminSettings.totalDays()) || 24;
  const maxDay = () => Math.max(totalDays(), ...cards.map(c => Number(c.day) || 0));
  const stickerOf = c => Number.isInteger(c.sticker) ? c.sticker : Number(c.day) - 1;
  const weekday = d => new Date(year, 11, d).toLocaleDateString("es-MX", { weekday: "short" }).replace(".", "");

  async function load(y) {
    year = y;
    const snap = await days(y).orderBy("day").get();
    cards = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    render();
    return cards;
  }

  function render() { renderNotice(); renderDayMap(); renderList(); }

  function renderNotice() {
    const box = $("yearNotice"), ok = canEdit();
    box.classList.toggle("hidden", ok);
    box.textContent = ok ? "" : `Estás viendo ${year} en modo lectura. Solo se pueden crear o editar tarjetas del año actual (${currentYear()}, según el reloj de tu computadora).`;
    $("newCardButton").disabled = !ok;
    $("cardsIntro").textContent = ok ? `Una sorpresa para cada día de diciembre de ${year}.` : `Tarjetas de diciembre de ${year}.`;
  }

  // ---------- Mapa de días ----------
  function renderDayMap() {
    const byDay = new Map(cards.map(c => [Number(c.day), c]));
    const ok = canEdit();
    let html = "";
    for (let d = 1; d <= maxDay(); d++) {
      const c = byDay.get(d);
      if (c) {
        html += `<button type="button" class="day-cell taken${c.active === false ? " off" : ""}" data-edit="${escapeHtml(c.id)}" ${ok ? "" : "disabled"} title="${escapeHtml(formatDate(year, d))}: ${escapeHtml(c.title || "Sin título")}"><b>${d}</b><img src="${sticker(stickerOf(c))}" alt=""><small>${weekday(d)}</small></button>`;
      } else {
        html += `<button type="button" class="day-cell" data-new="${d}" ${ok && d <= totalDays() ? "" : "disabled"} title="${escapeHtml(formatDate(year, d))}: libre"><b>${d}</b><small>libre</small></button>`;
      }
    }
    const el = $("dayMap");
    el.innerHTML = html;
    el.querySelectorAll("[data-edit]").forEach(b => b.addEventListener("click", () => openEditor(cards.find(c => c.id === b.dataset.edit))));
    el.querySelectorAll("[data-new]").forEach(b => b.addEventListener("click", () => openEditor(null, Number(b.dataset.new))));
  }

  // ---------- Listado con filtros ----------
  const time = c => (c.updatedAt && c.updatedAt.toMillis ? c.updatedAt.toMillis() : 0);

  function visibleCards() {
    const q = norm(filters.q.trim());
    const list = cards.filter(c => {
      const n = (c.images || []).length;
      if (q && !norm(`${c.title || ""} ${c.message || ""}`).includes(q)) return false;
      if (filters.type && c.type !== filters.type) return false;
      if (filters.status === "active" && c.active === false) return false;
      if (filters.status === "off" && c.active !== false) return false;
      if (filters.photos === "with" && !n) return false;
      if (filters.photos === "without" && n) return false;
      return true;
    });
    const sorts = {
      "day-asc": (a, b) => a.day - b.day, "day-desc": (a, b) => b.day - a.day,
      title: (a, b) => (a.title || "").localeCompare(b.title || "", "es"), recent: (a, b) => time(b) - time(a)
    };
    return list.sort(sorts[filters.sort] || sorts["day-asc"]);
  }

  function renderList() {
    const el = $("adminCards"), list = visibleCards(), ok = canEdit();
    const filtering = !!(filters.q || filters.type || filters.status || filters.photos);
    $("filterCount").textContent = cards.length ? `Mostrando ${list.length} de ${cards.length} tarjeta${cards.length === 1 ? "" : "s"}` : "";
    if (!cards.length) {
      el.innerHTML = `<div class="empty-state"><img src="${sticker(2)}" alt=""><span>Todavía no hay tarjetas para ${year}.${ok ? " ¡Crea la primera!" : ""}</span></div>`;
      return;
    }
    if (!list.length) {
      el.innerHTML = `<div class="empty-state"><img src="${sticker(7)}" alt=""><span>Ninguna tarjeta coincide con los filtros.</span></div>`;
      return;
    }
    el.innerHTML = list.map(c => {
      const n = (c.images || []).length, off = c.active === false;
      return `<article class="admin-day-row${off ? " off" : ""}">
        <div class="card-thumb"><span class="admin-day-number">${c.day}</span><img src="${sticker(stickerOf(c))}" alt=""></div>
        <div><h3>${escapeHtml(c.title || "Sin título")}</h3><span class="date">${escapeHtml(formatDate(year, c.day, true))}</span></div>
        <div class="card-meta"><span class="chip">${TYPES[c.type] || "Contenido"}</span><span class="chip gold">📷 ${n}</span><span class="status-pill${off ? " off" : ""}">${off ? "Inactiva" : "Activa"}</span></div>
        <div class="card-actions">${ok ? `<button class="button button-outline button-sm" data-edit="${escapeHtml(c.id)}">✎ Editar</button>` : `<span class="chip">Solo lectura</span>`}</div></article>`;
    }).join("");
    el.querySelectorAll("[data-edit]").forEach(b => b.addEventListener("click", () => openEditor(cards.find(c => c.id === b.dataset.edit))));
  }

  // ---------- Editor ----------
  function renderImages() {
    $("existingImages").innerHTML = images.map((url, i) =>
      `<figure><img src="${escapeHtml(url)}" alt="Foto guardada"><button type="button" data-rm="${i}" aria-label="Quitar foto">×</button></figure>`).join("");
    $("existingImages").querySelectorAll("[data-rm]").forEach(b => b.addEventListener("click", () => { images.splice(Number(b.dataset.rm), 1); renderImages(); }));
  }

  function renderStickerPicker(selected) {
    $("cardSticker").value = selected;
    $("stickerPicker").innerHTML = OLC.helpers.STICKERS.map((src, i) =>
      `<button type="button" data-s="${i}" class="${i === selected ? "on" : ""}" aria-label="Sticker ${i + 1}" aria-pressed="${i === selected}"><img src="${src}" alt=""></button>`).join("");
    $("stickerPicker").querySelectorAll("[data-s]").forEach(b => b.addEventListener("click", () => { stickerTouched = true; renderStickerPicker(Number(b.dataset.s)); }));
  }

  // Días de diciembre: los que ya tienen tarjeta quedan bloqueados.
  function renderDayPicker(selected, ownDay) {
    const used = new Set(cards.map(c => Number(c.day)));
    if (ownDay) used.delete(ownDay);
    $("cardDay").value = selected;
    let html = "";
    for (let d = 1; d <= maxDay(); d++) {
      const taken = used.has(d), beyond = d > totalDays() && d !== ownDay;
      html += `<button type="button" data-d="${d}" class="${d === selected ? "on" : ""}" ${taken || beyond ? "disabled" : ""} title="${taken ? "Ya tiene una tarjeta" : beyond ? "Fuera de los días del calendario" : escapeHtml(formatDate(year, d))}" aria-pressed="${d === selected}">${d}</button>`;
    }
    $("dayPicker").innerHTML = html;
    $("dayHint").textContent = selected ? `📅 ${formatDate(year, selected)}` : "Elige un día libre.";
    $("dayPicker").querySelectorAll("[data-d]").forEach(b => b.addEventListener("click", () => {
      const d = Number(b.dataset.d);
      renderDayPicker(d, ownDay);
      if (!stickerTouched) renderStickerPicker((d - 1) % OLC.helpers.STICKERS.length);
    }));
  }

  function openEditor(card = null, presetDay = null) {
    if (!canEdit()) { toast(`Solo puedes editar el año actual (${currentYear()}).`); return; }
    const used = new Set(cards.filter(c => !card || c.id !== card.id).map(c => Number(c.day)));
    let day = card ? Number(card.day) : presetDay;
    if (!card && (day == null || used.has(day))) {
      day = null;
      for (let d = 1; d <= totalDays(); d++) if (!used.has(d)) { day = d; break; }
    }
    if (day == null) { toast("Ya hay una tarjeta en todos los días del calendario."); return; }

    $("cardForm").reset();
    $("cardFormMessage").textContent = "";
    $("dropText").textContent = EMPTY_DROP;
    images = [...((card && card.images) || [])];
    stickerTouched = !!(card && Number.isInteger(card.sticker));
    $("editorTitle").textContent = card ? `Editar día ${card.day}` : "Nueva tarjeta";
    $("cardId").value = card ? card.id : "";
    $("cardYear").value = currentYear();               // fijo: año de la computadora
    $("cardTitle").value = card ? card.title || "" : "";
    $("cardType").value = card ? card.type || "letter" : "letter";
    $("cardMessage").value = card ? card.message || "" : "";
    $("cardMediaUrl").value = card ? card.mediaUrl || "" : "";
    $("cardActive").checked = card ? card.active !== false : true;
    $("deleteCard").classList.toggle("hidden", !card);
    renderDayPicker(day, card ? Number(card.day) : 0);
    renderStickerPicker(card && Number.isInteger(card.sticker) ? card.sticker : (day - 1) % OLC.helpers.STICKERS.length);
    renderImages();
    $("cardEditor").classList.remove("hidden");
    $("cardTitle").focus();
  }
  const closeEditor = () => $("cardEditor").classList.add("hidden");

  function setup(changed) {
    onChange = changed;
    $("newCardButton").addEventListener("click", () => openEditor());
    $("editorClose").addEventListener("click", closeEditor);
    $("cancelCard").addEventListener("click", closeEditor);
    $("cardEditor").addEventListener("click", e => { if (e.target.dataset.editorClose) closeEditor(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("cardEditor").classList.contains("hidden")) closeEditor(); });

    // Filtros
    const bind = (id, key, ev = "change") => $(id).addEventListener(ev, () => { filters[key] = $(id).value; renderList(); });
    bind("filterSearch", "q", "input"); bind("filterType", "type"); bind("filterStatus", "status"); bind("filterPhotos", "photos"); bind("filterSort", "sort");
    $("filterClear").addEventListener("click", () => {
      Object.assign(filters, { q: "", type: "", status: "", photos: "", sort: "day-asc" });
      ["filterSearch", "filterType", "filterStatus", "filterPhotos"].forEach(id => { $(id).value = ""; });
      $("filterSort").value = "day-asc";
      renderList();
    });

    // Zona para soltar fotos
    const dz = document.querySelector(".dropzone");
    ["dragenter", "dragover"].forEach(ev => dz.addEventListener(ev, () => dz.classList.add("drag")));
    ["dragleave", "drop"].forEach(ev => dz.addEventListener(ev, () => dz.classList.remove("drag")));
    $("cardImages").addEventListener("change", () => {
      const n = $("cardImages").files.length;
      $("dropText").textContent = n ? `${n} foto${n === 1 ? "" : "s"} lista${n === 1 ? "" : "s"} para guardar` : EMPTY_DROP;
    });

    $("cardForm").addEventListener("submit", async e => {
      e.preventDefault();
      const msg = $("cardFormMessage");
      const y = currentYear(), day = Number($("cardDay").value), id = $("cardId").value;
      // El año siempre es el de la computadora: nunca el siguiente ni uno posterior.
      if (year !== y) { msg.textContent = `Solo se pueden crear o editar tarjetas de ${y} (año actual de tu computadora).`; return; }
      if (!(day >= 1 && day <= 31)) { msg.textContent = "Elige el día de la sorpresa."; return; }
      if (!$("cardTitle").value.trim()) { msg.textContent = "Escribe un título."; return; }
      if (cards.some(c => Number(c.day) === day && c.id !== id)) { msg.textContent = "Ya existe una tarjeta para ese día. Elige otro."; return; }
      const btn = e.submitter; if (btn) btn.disabled = true;
      msg.textContent = "Guardando…";
      try {
        // Comprobación en el servidor: otra pestaña pudo crear ya esa fecha.
        const clash = await days(y).doc(pad(day)).get();
        if (clash.exists && clash.id !== id) { msg.textContent = "Ya existe una tarjeta para ese día. Elige otro."; await onChange(); return; }

        const newFiles = [...$("cardImages").files];
        for (const file of newFiles) {
          msg.textContent = `Preparando ${file.name}…`;
          images.push(await compressImage(file));
        }
        const size = images.reduce((n, d) => n + d.length, 0);
        if (size > MAX_BYTES) {
          images = images.slice(0, images.length - newFiles.length);
          $("cardImages").value = ""; $("dropText").textContent = EMPTY_DROP;
          renderImages();
          msg.textContent = "Son demasiadas fotos para una tarjeta (máximo 4 o 5). Quita alguna e inténtalo de nuevo.";
          return;
        }
        const payload = {
          year: y, day, title: $("cardTitle").value.trim(), type: $("cardType").value, message: $("cardMessage").value.trim(),
          mediaUrl: $("cardMediaUrl").value.trim(), images, sticker: Number($("cardSticker").value) || 0,
          active: $("cardActive").checked, updatedAt: OLC.fb.ts()
        };
        if (id && id !== pad(day)) {
          // Cambió el día: se mueve la tarjeta al nuevo ID.
          await days(y).doc(pad(day)).set(payload);
          await days(y).doc(id).delete();
        } else {
          await days(y).doc(pad(day)).set(id ? payload : { ...payload, createdAt: OLC.fb.ts() }, { merge: true });
        }
        closeEditor();
        await onChange();
        toast("Tarjeta guardada ♡");
      } catch (err) { console.error(err); msg.textContent = firebaseMessage(err); }
      finally { if (btn) btn.disabled = false; }
    });

    $("deleteCard").addEventListener("click", async () => {
      const id = $("cardId").value;
      if (!id || !canEdit() || !confirm("¿Eliminar definitivamente esta tarjeta?")) return;
      try { await days(year).doc(id).delete(); closeEditor(); await onChange(); toast("Tarjeta eliminada"); }
      catch (err) { console.error(err); $("cardFormMessage").textContent = firebaseMessage(err); }
    });
  }

  OLC.adminCards = { load, setup, rerender: render };
})();

// Portada, cartitas, música, recuerdos y ventana de sorpresa.
// Todo lo que se guarda en Configuración (panel) se muestra aquí.
(function () {
  const { $, escapeHtml, safeUrl, pad, sticker, embedUrl, embedFrom, embedHtml, iframeHtml, HERO_IMAGES } = OLC.helpers;
  const TYPE_LABEL = { letter: "Carta", note: "Nota", photo: "Fotografía", music: "Canción", video: "Video", gift: "Regalo" };
  let cfg = { ...OLC.DEFAULT_SETTINGS };

  function renderSettings(s, year) {
    cfg = { ...OLC.DEFAULT_SETTINGS, ...s };
    const name = cfg.recipientName || "ti";

    // Portada
    $("heroEyebrow").textContent = name;
    $("heroTitle").innerHTML = escapeHtml(cfg.welcomeTitle).replace(/,\s*/, ",<br>");
    $("heroMessage").textContent = cfg.welcomeMessage || "";
    $("heroPhoto").src = HERO_IMAGES[(Number(cfg.heroImage) || 1) - 1] || HERO_IMAGES[0];
    [["loginName", name], ["closingName", name]].forEach(([id, v]) => { $(id).textContent = v; });
    $("footerYear").textContent = year;
    $("calendarSubtitle").textContent = `Diciembre ${year}: cada día guarda un regalito para ti.`;

    // Música
    $("playlistDescription").textContent = cfg.playlistDescription || "";
    const hasTitle = !!cfg.songTitle, hasArtist = !!cfg.songArtist;
    $("songTitle").textContent = cfg.songTitle || ""; $("songTitle").classList.toggle("hidden", !hasTitle);
    $("songArtist").textContent = cfg.songArtist ? `de ${cfg.songArtist}` : ""; $("songArtist").classList.toggle("hidden", !hasArtist);
    const code = cfg.playlistEmbed || cfg.playlistUrl;
    const embed = embedFrom(code);
    const box = $("musicEmbed");
    box.className = `music-embed${embed && embed.kind === "video" ? " video" : ""}${embed ? "" : " hidden"}`;
    box.innerHTML = iframeHtml(embed);
    // Con reproductor no hace falta el botón; solo se muestra para un enlace suelto no incrustable.
    const link = /<iframe/i.test(code || "") ? "" : safeUrl(code);
    $("playlistLink").href = link || "#";
    $("playlistLink").classList.toggle("hidden", !link || !!embed);

    // Cierre
    $("closingMessage").textContent = cfg.closingMessage || "";
    $("closingFrom").textContent = cfg.senderName ? `, de parte de ${cfg.senderName}` : "";

    const today = new Date(); today.setHours(0, 0, 0, 0);
    const days = Math.round((new Date(year, 11, 25) - today) / 864e5);
    $("countdown").textContent = days > 1 ? `Faltan ${days} días para Navidad ✦`
      : days === 1 ? "¡Mañana es Navidad! ✦" : days === 0 ? "¡Hoy es Navidad! ✦" : "";
  }

  // Tiempo real: cartas especiales activas.
  function watchLetters(cb) {
    return OLC.fb.db.collection("specialLetters").where("active", "==", true).onSnapshot(
      snap => cb(snap.docs.map(d => ({ id: d.id, ...d.data() }))), err => { console.error(err); cb([]); });
  }

  // Cartitas = cartas especiales + las tarjetas de tipo "Carta" que ya abriste.
  function renderLetters(specials, cards, opened, year) {
    const items = [
      ...specials.map(l => ({ title: l.title || "Una carta para ti", day: "Una cartita especial", html: `<p>${escapeHtml(l.message).replace(/\n/g, "<br>")}</p>`, st: 7 })),
      ...cards.filter(c => c.type === "letter" && opened.has(Number(c.day)))
        .map(c => ({ title: c.title || "Una carta para ti", day: dayLabel(c.day, year), html: cardHtml(c), st: stickerIndex(c) }))
    ];
    const box = $("lettersList");
    if (!items.length) {
      box.innerHTML = `<div class="letter-item letter-empty" style="cursor:default"><img src="${sticker(5)}" alt=""><b class="muted">Pronto habrá cartitas por aquí. Se guardan al abrir las sorpresas de tipo carta.</b></div>`;
      return;
    }
    box.innerHTML = items.map((l, i) =>
      `<button class="letter-item" data-i="${i}"><img src="${sticker(l.st)}" alt=""><b>${escapeHtml(l.title)}</b><span>Abrir ✉</span></button>`).join("");
    box.querySelectorAll("[data-i]").forEach(b => b.addEventListener("click", () => {
      const l = items[Number(b.dataset.i)];
      openModal(l.day, l.title, l.html, l.st);
    }));
  }

  function renderMemories(cards, opened) {
    // Solo fotos de sorpresas ya abiertas, para no adelantar nada.
    const photos = cards.filter(c => opened.has(Number(c.day)))
      .flatMap(c => (c.images || []).map(url => ({ url: safeUrl(url), title: c.title }))).filter(p => p.url);
    const box = $("memoryGallery");
    if (!photos.length) {
      box.innerHTML = `<div class="memory-empty"><div class="row"><img src="${sticker(2)}" alt=""><img src="${sticker(5)}" alt=""><img src="${sticker(0)}" alt=""></div><p>Los recuerdos aparecerán aquí al abrir tus sorpresas ♡</p></div>`;
      return;
    }
    box.innerHTML = photos.slice(0, 24).map((p, i) =>
      `<figure class="memory-photo" style="--tilt:${i % 2 ? 2 : -2}deg"><img src="${escapeHtml(p.url)}" alt="${escapeHtml(p.title || "Recuerdo")}" loading="lazy"><p>${escapeHtml(p.title || "Un recuerdo nuestro")}</p></figure>`).join("");
  }

  const stickerIndex = card => Number.isInteger(card.sticker) ? card.sticker : Number(card.day) - 1;

  function cardHtml(card) {
    let html = `<p>${escapeHtml(card.message || "Preparé esta pequeña sorpresa especialmente para ti.").replace(/\n/g, "<br>")}</p>`;
    const imgs = (card.images || []).map(safeUrl).filter(Boolean);
    const gallery = imgs.length ? `<div class="modal-gallery">${imgs.map(u => `<img src="${escapeHtml(u)}" alt="Recuerdo especial" loading="lazy">`).join("")}</div>` : "";
    const code = card.mediaEmbed || card.mediaUrl || "";
    const isCode = /<iframe/i.test(code);
    const embed = ["music", "video"].includes(card.type) || isCode ? embedFrom(code) : null;
    const plain = isCode ? "" : safeUrl(code);
    if (embed && gallery) {
      // Reproductor e imagen en la misma fila.
      html += `<div class="modal-media-row">${embedHtml(embed, "modal-embed")}${gallery}</div>`;
    } else {
      html += (embed ? embedHtml(embed, "modal-embed") : "") + gallery;
    }
    if (plain && !embed) {
      const text = { music: "Escuchar nuestra canción ♫", video: "Ver nuestro video" }[card.type] || "Abrir sorpresa";
      html += `<p><a href="${escapeHtml(plain)}" target="_blank" rel="noopener">${text}</a></p>`;
    }
    if (card.type === "gift") html += `<p class="gift-note"><img src="${sticker(5)}" alt="">Este vale es tuyo. Cóbralo cuando quieras ♡</p>`;
    return html;
  }

  function openModal(dayText, title, html, stickerIdx = 1) {
    $("modalDay").textContent = dayText;
    $("modalTitle").textContent = title;
    $("modalContent").innerHTML = html;
    $("modalSticker").src = sticker(stickerIdx);
    $("modalSignature").textContent = cfg.senderName ? `Con mucho amor, ${cfg.senderName} ♡` : "Con mucho amor, siempre ♡";
    $("surpriseModal").classList.remove("hidden");
    $("closeModal").focus();
  }

  function setupModal() {
    const close = () => { $("surpriseModal").classList.add("hidden"); $("modalContent").innerHTML = ""; };
    $("closeModal").addEventListener("click", close);
    $("surpriseModal").addEventListener("click", e => { if (e.target.dataset.close) close(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
  }

  const dayLabel = (day, year) => `Día ${pad(day)} de diciembre de ${year}`;

  OLC.content = { renderSettings, watchLetters, renderLetters, renderMemories, cardHtml, openModal, setupModal, dayLabel, stickerIndex };
})();

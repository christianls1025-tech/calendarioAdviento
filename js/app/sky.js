// "Nuestro cielo de diciembre": cada sorpresa abierta enciende una estrella.
// Al abrirlas todas, las estrellas se unen en una constelación de corazón con la dedicatoria.
(function () {
  const { $ } = OLC.helpers;
  const NS = "http://www.w3.org/2000/svg";
  const W = 600, H = 420;
  let lastKey = "", wasComplete = null;

  // Puntos repartidos sobre un corazón (curva paramétrica clásica).
  function heartPoints(n) {
    return Array.from({ length: n }, (_, i) => {
      const t = (i / n) * Math.PI * 2;
      const x = 16 * Math.sin(t) ** 3;
      const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      return { x: W / 2 + x * 11, y: H / 2 - 20 - y * 11 };
    });
  }

  // Estrellitas de fondo, siempre en el mismo lugar.
  function backdrop() {
    let s = 7, out = "";
    const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 70; i++) {
      out += `<circle class="sky-dust" cx="${(rnd() * W).toFixed(1)}" cy="${(rnd() * H).toFixed(1)}" r="${(0.6 + rnd() * 1.1).toFixed(2)}" style="--d:${(rnd() * 4).toFixed(2)}s"/>`;
    }
    return out;
  }

  const starPath = (x, y, r) => {
    let d = "";
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 5 * i - Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
      d += `${i ? "L" : "M"}${(x + Math.cos(a) * rr).toFixed(1)} ${(y + Math.sin(a) * rr).toFixed(1)}`;
    }
    return d + "Z";
  };

  function render(opened, totalDays, settings) {
    const svg = $("skySvg");
    if (!svg) return;
    const lit = Array.from({ length: totalDays }, (_, i) => opened.has(i + 1));
    const count = lit.filter(Boolean).length;
    const complete = count === totalDays;
    const dedication = (settings && settings.skyDedication) || OLC.DEFAULT_SETTINGS.skyDedication;
    const key = `${totalDays}|${lit.join("")}|${dedication}`;

    $("skyCount").textContent = count;
    $("skyTotal").textContent = totalDays;
    $("skyHint").textContent = complete ? "Nuestra constelación está completa ♡"
      : count ? `Faltan ${totalDays - count} estrellas para completar nuestra constelación.`
      : "Abre tu primera sorpresa para encender la primera estrella.";
    $("skyDedicationText").textContent = dedication;
    $("skyDedication").classList.toggle("show", complete);
    $("skyCard").classList.toggle("is-complete", complete);
    if (key === lastKey) return;

    const pts = heartPoints(totalDays);
    const celebrate = complete && wasComplete === false;   // se completó justo ahora
    let lines = "";
    if (complete) {
      const d = pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("") + "Z";
      lines = `<path class="sky-line${celebrate ? " draw" : ""}" d="${d}" pathLength="1"/>`;
    }
    const stars = pts.map((p, i) => {
      const on = lit[i];
      return `<g class="sky-star ${on ? "on" : "off"}" style="--i:${i}"><title>Día ${i + 1}${on ? " ✦ encendida" : " · todavía apagada"}</title>` +
        (on ? `<circle class="sky-glow" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="14"/>` : "") +
        `<path d="${starPath(p.x, p.y, on ? 8 : 4.5)}"/>` +
        `<text x="${p.x.toFixed(1)}" y="${(p.y + 22).toFixed(1)}">${i + 1}</text></g>`;
    }).join("");
    svg.innerHTML = backdrop() + lines + stars;
    if (celebrate && OLC.effects.confetti) {
      const r = svg.getBoundingClientRect();
      OLC.effects.confetti(r.left + r.width / 2, r.top + r.height / 2);
    }
    lastKey = key;
    wasComplete = complete;
  }

  OLC.sky = { render };
})();

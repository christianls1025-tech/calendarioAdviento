// Efectos visuales: nieve, confeti y sacudida
window.OLC = window.OLC || {};

(function () {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  OLC.effects = {
    startSnow(container, amount = 28) {
      if (!container || reduced) return;
      const glyphs = ["❄", "❅", "•", "✦"];
      for (let i = 0; i < amount; i++) {
        const f = document.createElement("span");
        f.className = "flake";
        f.textContent = glyphs[i % glyphs.length];
        f.style.left = `${Math.random() * 100}%`;
        f.style.fontSize = `${8 + Math.random() * 14}px`;
        f.style.animationDuration = `${8 + Math.random() * 10}s`;
        f.style.animationDelay = `${-Math.random() * 18}s`;
        f.style.setProperty("--drift", `${(Math.random() - .5) * 120}px`);
        container.appendChild(f);
      }
    },

    confetti(x, y, count = 36) {
      if (reduced) return;
      const colors = ["#c8102e", "#ffffff", "#f2c14e", "#8e0c20"];
      for (let i = 0; i < count; i++) {
        const p = document.createElement("span");
        p.className = "confetti";
        p.style.left = `${x}px`;
        p.style.top = `${y}px`;
        p.style.background = colors[i % colors.length];
        p.style.setProperty("--x", `${(Math.random() - .5) * 360}px`);
        p.style.setProperty("--y", `${(Math.random() - .8) * 320}px`);
        p.style.setProperty("--r", `${Math.random() * 720}deg`);
        if (i % 4 === 1) p.style.boxShadow = "0 0 0 1px #c8102e";
        document.body.appendChild(p);
        setTimeout(() => p.remove(), 1200);
      }
    },

    shake(el) {
      el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake");
    }
  };
})();

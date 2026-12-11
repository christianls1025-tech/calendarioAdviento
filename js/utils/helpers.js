// Utilidades compartidas
window.OLC = window.OLC || {};

OLC.helpers = {
  $: id => document.getElementById(id),

  escapeHtml: value => String(value ?? "").replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])),

  safeUrl: value => {
    const v = String(value || "");
    // Fotos guardadas en Firestore como imagen comprimida (data:image/jpeg;base64,...)
    if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v)) return v;
    try { const u = new URL(v); return ["https:", "http:"].includes(u.protocol) ? u.href : ""; }
    catch { return ""; }
  },

  // Reduce una foto a máx. 1000 px y la convierte en JPEG ligero (~100-200 KB)
  // para guardarla directamente en Firestore, sin necesidad de Storage.
  // Confirmación fuerte para borrados masivos: hay que escribir BORRAR.
  async confirmDanger(title, text) {
    if (window.Swal) {
      const r = await Swal.fire({
        title, html: `${text}<br><br><b>Esta acción no se puede deshacer.</b><br>Escribe <b>BORRAR</b> para confirmar.`,
        icon: "warning", input: "text", inputPlaceholder: "BORRAR", showCancelButton: true,
        confirmButtonText: "Sí, borrar todo", cancelButtonText: "Cancelar", confirmButtonColor: "#b3261e", reverseButtons: true,
        preConfirm: v => { if (String(v || "").trim().toUpperCase() !== "BORRAR") { Swal.showValidationMessage("Escribe BORRAR para continuar"); return false; } return true; }
      });
      return r.isConfirmed;
    }
    return String(prompt(`${title}\n${text}\nEsta acción no se puede deshacer. Escribe BORRAR para confirmar.`) || "").trim().toUpperCase() === "BORRAR";
  },

  // Cierra todo lo que esté abierto (modales, alertas y menú) al terminar la sesión.
  closeAllModals() {
    document.querySelectorAll(".modal").forEach(m => m.classList.add("hidden"));
    const mc = document.getElementById("modalContent");
    if (mc) mc.innerHTML = "";                    // detiene videos o música de la sorpresa
    const nav = document.getElementById("mainNav");
    if (nav) nav.classList.remove("open");
    if (window.Swal && Swal.isVisible()) Swal.close();
    if (window.jQuery && jQuery.fn && jQuery.fn.select2) jQuery(".select2-hidden-accessible").select2("close");
    document.body.style.overflow = "";
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  },

  // Confirmación sencilla con SweetAlert2 (quitar una foto, borrar una tarjeta, activar/desactivar).
  async confirmAsk({ title, text, confirm = "Sí, continuar", icon = "question", danger = false }) {
    if (window.Swal) {
      const r = await Swal.fire({
        title, text, icon, showCancelButton: true, reverseButtons: true, focusCancel: danger,
        confirmButtonText: confirm, cancelButtonText: "Cancelar",
        confirmButtonColor: danger ? "#b3261e" : "#c8102e", cancelButtonColor: "#8a919d"
      });
      return r.isConfirmed;
    }
    return window.confirm(`${title}\n${text || ""}`);
  },

  // Borra documentos en lotes (Firestore admite 500 cambios por lote).
  async deleteDocs(refs) {
    for (let i = 0; i < refs.length; i += 450) {
      const batch = OLC.fb.db.batch();
      refs.slice(i, i + 450).forEach(r => batch.delete(r));
      await batch.commit();
    }
  },

  compressImage(file, maxSize = 1000) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error(`${file.name} no es una imagen válida.`));
        img.onload = () => {
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          let q = 0.75, data = canvas.toDataURL("image/jpeg", q);
          while (data.length > 220000 && q > 0.4) { q -= 0.1; data = canvas.toDataURL("image/jpeg", q); }
          resolve(data);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  },

  // ---------- Stickers de Snoopy (recortes de assets/images) ----------
  STICKERS: ["01-baile", "02-gorrito", "03-woodstock", "04-casita", "05-luces", "06-regalo", "07-abrazo", "08-muerdago", "09-beso"]
    .map(n => `assets/stickers/${n}.png`),
  sticker(i) { const l = OLC.helpers.STICKERS; return l[((Number(i) || 0) % l.length + l.length) % l.length]; },

  // Fotos de portada disponibles (Configuración → Foto de portada)
  HERO_IMAGES: ["assets/images/snoopy.jpg", "assets/images/snoopy2.jpg", "assets/images/snoopy3.jpg", "assets/images/snoopy4.jpg", "assets/images/snoopy5.jpg", "assets/images/snoopy6.jpg", "assets/images/snoopy7.jpg", "assets/images/snoopy8.jpg"],

  // Convierte un enlace de Spotify o YouTube en un reproductor incrustado.
  embedUrl(value) {
    const link = OLC.helpers.safeUrl(value);
    if (!link || link.startsWith("data:")) return null;
    let u; try { u = new URL(link); } catch { return null; }
    const host = u.hostname.replace(/^www\./, "");
    if (host === "open.spotify.com") {
      const m = u.pathname.match(/\/(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]+)/);
      if (m) return { kind: "spotify", src: `https://open.spotify.com/embed/${m[1]}/${m[2]}`, height: ["track", "episode"].includes(m[1]) ? 152 : 352 };
    }
    let id = "";
    if (host === "youtu.be") id = u.pathname.slice(1);
    else if (host.endsWith("youtube.com")) id = u.searchParams.get("v") || (u.pathname.match(/\/(?:embed|shorts)\/([\w-]+)/) || [])[1] || "";
    if (/^[\w-]{6,}$/.test(id)) return { kind: "video", src: `https://www.youtube-nocookie.com/embed/${id}`, height: 0 };
    const list = u.searchParams.get("list");
    if (host.endsWith("youtube.com") && /^[\w-]{6,}$/.test(list || "")) return { kind: "video", src: `https://www.youtube-nocookie.com/embed/videoseries?list=${list}`, height: 0 };
    return null;
  },
  // Acepta el código <iframe ...> pegado desde Spotify/YouTube (o un enlace suelto).
  // Nunca se inserta el HTML pegado: solo se lee el src, se valida el dominio y se
  // reconstruye un iframe propio y seguro.
  embedFrom(value) {
    const raw = String(value || "").trim();
    if (!raw) return null;
    if (!/<iframe/i.test(raw)) return OLC.helpers.embedUrl(raw);
    let el;
    try { el = new DOMParser().parseFromString(raw, "text/html").querySelector("iframe"); } catch { return null; }
    if (!el) return null;
    let u; try { u = new URL(el.getAttribute("src") || ""); } catch { return null; }
    if (u.protocol !== "https:") return null;
    const host = u.hostname.replace(/^www\./, "");
    const h = parseInt(el.getAttribute("height"), 10);
    const given = Number.isFinite(h) ? Math.min(800, Math.max(80, h)) : 0;
    if (host === "open.spotify.com" && /^\/embed\//.test(u.pathname))
      return { kind: "spotify", src: u.href, height: given || (/^\/embed\/(track|episode)\//.test(u.pathname) ? 152 : 352) };
    if (["youtube.com", "youtube-nocookie.com"].includes(host) && /^\/embed\//.test(u.pathname))
      return { kind: "video", src: u.href, height: 0 };
    return null;
  },
  iframeHtml(embed) {
    if (!embed) return "";
    const style = embed.height ? ` style="height:${embed.height}px;border-radius:12px"` : "";
    return `<iframe src="${OLC.helpers.escapeHtml(embed.src)}"${style} loading="lazy" title="Reproductor" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
  },
  embedHtml(embed, cls) {
    return embed ? `<div class="${cls}${embed.kind === "video" ? " video" : ""}">${OLC.helpers.iframeHtml(embed)}</div>` : "";
  },

  // "miércoles, 9 de diciembre de 2026" (el calendario siempre es de diciembre)
  formatDate(year, day, short = false) {
    const d = new Date(year, 11, day);
    return d.toLocaleDateString("es-MX", short ? { weekday: "short", day: "numeric", month: "short" } : { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  },

  // Año actual según el reloj de la computadora (se consulta cada vez, no se guarda).
  currentYear: () => new Date().getFullYear(),

  // Mensaje flotante
  toast(text) {
    let t = document.getElementById("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = text; t.classList.add("show");
    clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("show"), 2800);
  },

  // Texto sin acentos y en minúsculas, para filtrar
  norm: v => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(),

  pad: n => String(n).padStart(2, "0"),

  // Clave válida: 4 a 12 letras o números (se usa como ID de documento).
  isValidPin: pin => /^[A-Za-z0-9]{4,12}$/.test(pin),

  wait: ms => new Promise(r => setTimeout(r, ms)),

  firebaseMessage(err) {
    const code = err?.code || "";
    const map = {
      "auth/invalid-credential": "Correo o contraseña incorrectos.",
      "auth/invalid-login-credentials": "Correo o contraseña incorrectos.",
      "auth/wrong-password": "Correo o contraseña incorrectos.",
      "auth/user-not-found": "No existe un usuario con ese correo.",
      "auth/invalid-email": "El correo no tiene un formato válido.",
      "auth/too-many-requests": "Demasiados intentos. Espera unos minutos.",
      "auth/network-request-failed": "Sin conexión. Revisa tu internet.",
      "auth/operation-not-allowed": "Este método de acceso no está habilitado en Firebase Authentication.",
      "auth/admin-restricted-operation": "Habilita el proveedor Anónimo en Firebase Authentication.",
      "permission-denied": "Firebase negó el permiso. Publica las reglas de la carpeta firebase/.",
      "unavailable": "Firebase no responde. Revisa tu conexión."
    };
    return map[code] || `Error inesperado${code ? ` (${code})` : ""}.`;
  },

  // Quita el aviso de arranque, o lo cambia si Firebase no cargó.
  boot() {
    const w = document.getElementById("bootWarning");
    if (!w) return true;
    if (OLC.firebaseMissing) {
      w.textContent = "No se pudo conectar con Firebase. Revisa tu conexión a internet y recarga.";
      w.style.animationDelay = "0s";
      return false;
    }
    w.remove();
    return true;
  }
};

// Valores por defecto de Configuración (los usa la página y el panel)
OLC.DEFAULT_SETTINGS = {
  recipientName: "Yin Coral",
  senderName: "",
  welcomeTitle: "Feliz Navidad, mi amor.",
  welcomeMessage: "24 pequeños momentos para recordarte lo especial que eres para mí.",
  heroImage: 1,
  totalDays: 24,
  songTitle: "",
  songArtist: "",
  playlistUrl: "",
  playlistEmbed: "",
  scratchCards: [
    "Un abrazo largo, de esos que arreglan todo ♡",
    "Una cena para dos: tú eliges el lugar 🍽️",
    "Una tarde de películas con chocolate caliente ☕"
  ],
  playlistDescription: "Hay canciones que se sienten como un abrazo.",
  closingMessage: "Mi lugar favorito siempre será contigo.",
  skyDedication: "Cada estrella de este cielo es un día en que pensé en ti. Gracias por iluminar mi diciembre, y todos mis días ♡",
  pinConfigured: false
};

// Botón para mostrar u ocultar contraseñas: basta marcar el input con data-pass-toggle.
OLC.helpers.initPasswordToggles = function () {
  document.querySelectorAll("input[data-pass-toggle]").forEach(input => {
    if (input.parentElement.classList.contains("pass-field")) return;
    const wrap = document.createElement("span");
    wrap.className = "pass-field";
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "pass-toggle";
    const paint = () => {
      const shown = input.type === "text";
      btn.textContent = shown ? "🙈" : "👁️";
      btn.setAttribute("aria-label", shown ? "Ocultar contraseña" : "Mostrar contraseña");
      btn.title = btn.getAttribute("aria-label");
      btn.setAttribute("aria-pressed", String(shown));
    };
    btn.addEventListener("click", () => { input.type = input.type === "text" ? "password" : "text"; paint(); input.focus(); });
    paint();
    wrap.appendChild(btn);
  });
};
document.addEventListener("DOMContentLoaded", () => OLC.helpers.initPasswordToggles());
if (document.readyState !== "loading") OLC.helpers.initPasswordToggles();

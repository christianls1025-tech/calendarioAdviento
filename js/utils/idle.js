// Cierre de sesión por inactividad (5 minutos) con SweetAlert2
window.OLC = window.OLC || {};
OLC.idle = (function () {
  const LIMIT = 5 * 60 * 1000;
  const EVENTS = ["mousemove", "mousedown", "keydown", "click", "touchstart", "scroll", "wheel"];
  let last = Date.now(), timer = null, running = false, firing = false, onTimeout = () => {};

  const touch = () => { if (!firing) last = Date.now(); };

  async function fire() {
    firing = true;
    stop();
    try {
      OLC.helpers.closeAllModals();             // primero se cierra cualquier ventana abierta
      if (window.Swal) {
        await Swal.fire({
          icon: "info", title: "Cerrando sesión",
          text: "Pasaron 5 minutos sin actividad. Te llevamos al inicio…",
          timer: 3000, timerProgressBar: true, showConfirmButton: false,
          allowOutsideClick: false, allowEscapeKey: false, confirmButtonColor: "#c8102e"
        });
      }
    } finally { firing = false; await onTimeout(); }
  }

  function start(cb) {
    onTimeout = cb || onTimeout;
    last = Date.now();
    if (running) return;
    running = true;
    EVENTS.forEach(e => window.addEventListener(e, touch, { passive: true }));
    // Se compara con la hora real: también funciona si la pestaña estuvo dormida.
    timer = setInterval(() => { if (Date.now() - last >= LIMIT) fire(); }, 5000);
  }

  function stop() {
    running = false;
    clearInterval(timer);
    EVENTS.forEach(e => window.removeEventListener(e, touch));
  }

  return { start, stop };
})();

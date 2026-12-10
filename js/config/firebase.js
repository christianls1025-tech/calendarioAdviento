// Configuración central de Firebase (versión "compat": funciona abriendo el HTML con doble clic).
window.OLC = window.OLC || {};

(function () {
  const firebaseConfig = {
    apiKey: "AIzaSyCGgGyWaEkni-00P84k3uohSFxNkrvjsxs",
    authDomain: "calendarioadviento-f4eef.firebaseapp.com",
    projectId: "calendarioadviento-f4eef",
    storageBucket: "calendarioadviento-f4eef.firebasestorage.app",
    messagingSenderId: "292180232117",
    appId: "1:292180232117:web:0ffb71cb8c0f8bec48bbfc",
    measurementId: "G-MXBCLSSVHJ"
  };

  if (typeof firebase === "undefined") {
    OLC.firebaseMissing = true; // sin internet o el CDN no respondió
    return;
  }

  firebase.initializeApp(firebaseConfig);
  const auth = firebase.auth();
  const db = firebase.firestore();

  // En file:// algunos navegadores bloquean IndexedDB: se prueba local, luego sesión, luego memoria.
  const P = firebase.auth.Auth.Persistence;
  OLC.authReady = auth.setPersistence(P.LOCAL)
    .catch(() => auth.setPersistence(P.SESSION))
    .catch(() => auth.setPersistence(P.NONE))
    .catch(() => {});

  OLC.fb = {
    auth,
    db,
    ts: () => firebase.firestore.FieldValue.serverTimestamp()
  };

  // UID del administrador (Authentication → Users). Debe coincidir con firebase/firestore.rules.
  OLC.ADMIN_UID = "kGN64QLCRSgsu78lMaIyTpt9Z0w2";
  // Clave inicial: vale solo hasta que guardes una clave desde el panel.
  OLC.DEFAULT_PIN = "0711";
})();

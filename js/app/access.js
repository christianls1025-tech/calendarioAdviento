// Validación de la clave secreta.
// La clave vive en Firestore como ID de documento en accessKeys/{clave}:
// se puede comprobar si existe, pero nadie puede listar las claves.
(function () {
  const KEY = "olc-unlocked";

  OLC.access = {
    async checkPin(pin, settings) {
      // Mientras no se haya guardado una clave desde el panel, vale la clave inicial.
      if (settings.pinConfigured !== true) return pin === OLC.DEFAULT_PIN;
      const snap = await OLC.fb.db.collection("accessKeys").doc(pin).get();
      return snap.exists;
    },
    isUnlocked: () => { try { return sessionStorage.getItem(KEY) === "1"; } catch { return false; } },
    remember: () => { try { sessionStorage.setItem(KEY, "1"); } catch {} },
    forget: () => { try { sessionStorage.removeItem(KEY); } catch {} }
  };
})();

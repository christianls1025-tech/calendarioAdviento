// "Fotografías que se revelan": subir y quitar fotos desde el panel.
(function () {
  const { $, escapeHtml, compressImage, firebaseMessage, toast } = OLC.helpers;
  const col = () => OLC.fb.db.collection("revealPhotos");
  let photos = [], unsub = null;

  function render() {
    $("revealCount").textContent = photos.length;
    $("deleteAllPhotos").disabled = !photos.length;
    $("revealList").innerHTML = photos.length ? photos.map(p =>
      `<figure><img src="${escapeHtml(p.url)}" alt="Foto para revelar"><button type="button" data-rm="${escapeHtml(p.id)}" aria-label="Quitar foto">×</button></figure>`).join("")
      : `<p class="hint">Aún no subes fotos. Mientras tanto se muestran las de la carpeta <code>assets/nosotros</code>.</p>`;
    $("revealList").querySelectorAll("[data-rm]").forEach(b => b.addEventListener("click", async () => {
      if (!(await OLC.helpers.confirmAsk({ title: "¿Quitar esta foto?", text: "Dejará de mostrarse en «Fotografías que se revelan».", confirm: "Sí, quitarla", icon: "warning", danger: true }))) return;
      try { await col().doc(b.dataset.rm).delete(); toast("Foto eliminada"); }
      catch (err) { console.error(err); toast(firebaseMessage(err)); }
    }));
  }

  async function upload(files) {
    const list = [...files].filter(f => f.type.startsWith("image/"));
    if (!list.length) return;
    const dz = $("revealDrop"), label = dz.querySelector("span");
    dz.classList.add("busy");
    let order = photos.reduce((m, p) => Math.max(m, Number(p.order) || 0), 0);
    try {
      for (let i = 0; i < list.length; i++) {
        label.textContent = `Subiendo ${i + 1} de ${list.length}…`;
        const url = await compressImage(list[i], 1200);
        await col().add({ url, order: ++order, createdAt: OLC.fb.ts() });
      }
      toast(list.length > 1 ? `${list.length} fotos agregadas ♡` : "Foto agregada ♡");
    } catch (err) { console.error(err); toast(err.message && !err.code ? err.message : firebaseMessage(err)); }
    finally { dz.classList.remove("busy"); label.textContent = "Toca o arrastra tus fotos aquí"; $("revealFiles").value = ""; }
  }

  async function deleteAll() {
    if (!photos.length) return;
    const n = photos.length;
    if (!(await OLC.helpers.confirmDanger(`¿Borrar las ${n} fotos?`, "Se quitarán todas las fotos de «Fotografías que se revelan»."))) return;
    const btn = $("deleteAllPhotos");
    btn.disabled = true; btn.textContent = "Borrando…";
    try { await OLC.helpers.deleteDocs(photos.map(p => col().doc(p.id))); toast(`${n} fotos eliminadas`); }
    catch (err) { console.error(err); toast(firebaseMessage(err)); }
    finally { btn.textContent = "🗑 Borrar todas las fotos"; btn.disabled = !photos.length; }
  }

  function setup() {
    $("deleteAllPhotos").addEventListener("click", deleteAll);
    $("revealFiles").addEventListener("change", e => upload(e.target.files));
    const dz = $("revealDrop");
    ["dragenter", "dragover"].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add("drag"); }));
    ["dragleave", "drop"].forEach(ev => dz.addEventListener(ev, () => dz.classList.remove("drag")));
    dz.addEventListener("drop", e => { e.preventDefault(); upload(e.dataTransfer.files); });
    if (unsub) unsub();
    unsub = col().orderBy("order").onSnapshot(snap => { photos = snap.docs.map(d => ({ id: d.id, ...d.data() })); render(); },
      err => { console.error(err); $("revealList").innerHTML = `<p class="form-message">${escapeHtml(firebaseMessage(err))}</p>`; });
  }

  OLC.adminPhotos = { setup };
})();

# Our Little Christmas — calendario de adviento

## Estructura
```
index.html            página para ella
admin.html            panel de administración
css/
  base.css            colores, tipografía, botones, formularios
  animations.css      nieve, luces, confeti, keyframes
  login.css           pantalla de clave / login admin
  home.css            barra superior, portada, secciones, pie
  calendar.css        barra de progreso y regalos
  modal.css           ventana de sorpresa
  admin.css           panel de administración
js/
  config/firebase.js  configuración, versión del SDK, ADMIN_UID, clave inicial
  utils/helpers.js    utilidades y mensajes de error
  utils/effects.js    nieve, confeti, sacudida
  app/                main.js, access.js (clave), calendar.js, content.js
  admin/              main.js (login, resumen), cards.js, settings.js (clave en BD)
firebase/             firestore.rules y storage.rules (ya con tu UID)
assets/images/        fotos de Snoopy (portada y fondos)
assets/stickers/      stickers circulares de Snoopy (regalos, tarjetas, modal)
```

## Pasos en Firebase Console (obligatorios)
1. Authentication → Sign-in method: habilita **Anónimo** y **Correo/contraseña**.
2. Firestore → Reglas: pega `firebase/firestore.rules` y pulsa **Publicar**.

## Ejecutar
Solo abre `index.html` o `admin.html` con doble clic. No necesitas servidor, PHP ni Live Server:
todo usa scripts normales y Firebase por internet (la conexión a internet sí es necesaria).
El orden de los `<script>` en los HTML importa: no lo cambies.

## La clave
- Funciona `0711` desde el principio.
- Al entrar al panel por primera vez, `0711` se guarda en la base de datos automáticamente.
- Cámbiala en Configuración → Clave de acceso. Se guarda en `settings/access` (solo admin)
  y en `accessKeys/{clave}`, que la página consulta sin poder listar las claves.

## Calendario
- En el panel: crea las tarjetas y pulsa **Activar calendario** para el año. Sin activar, la página no muestra nada.
- Los días se abren conforme llega cada fecha de diciembre. El número de días (24 por defecto) se cambia en Configuración.

## Fotos (sin Storage, gratis)
Las fotos se comprimen en el navegador (máx. 1000 px) y se guardan dentro de la tarjeta en Firestore.
No hace falta Firebase Storage ni el plan Blaze. Límite: unas 4 o 5 fotos por tarjeta.

## Novedades de esta versión
- **Diseño responsive**: la página y el panel ocupan todo el ancho; en móvil el panel usa barra inferior.
- **Tema Snoopy**: cada regalo, tarjeta y ventana lleva un sticker. En cada tarjeta puedes elegir el sticker.
- **Año fijo**: al crear o editar, el año es siempre el del reloj de la computadora (campo bloqueado).
  No se pueden crear tarjetas de años siguientes; el selector del panel solo muestra el año actual y los 2 anteriores (en lectura).
  Cada enero el panel pasa solo al nuevo año. Las reglas de Firestore también lo impiden en el servidor.
- **Una tarjeta por fecha**: los días ocupados salen bloqueados en el selector de fecha y hay un "Mapa de diciembre".
- **Filtros** en Tarjetas: búsqueda, tipo, estado, fotos y orden.
- **Configuración visible en la página**: nombre, firma, portada, foto de portada, días, mensaje final,
  canción, artista, enlace (con reproductor de Spotify/YouTube) y descripción.
- Las tarjetas de tipo **Carta** que abra aparecen en "Cartitas".

## Importante: vuelve a publicar las reglas
Pega de nuevo `firebase/firestore.rules` en Firestore → Reglas → **Publicar** (ahora bloquea años futuros).


## Cambios recientes
- **Años automáticos (panel)**: al entrar se desactivan solas las tarjetas y el calendario de años distintos al de la computadora.
  Excepción: si el calendario del año actual aún no está activo, se conserva el último año anterior activo con tarjetas activas.
  La página pública hace lo mismo al elegir qué año mostrar. Un año que ya pasó no se puede activar.
- **Contador** en "Sorpresas descubiertas": hora actual y tiempo restante para la siguiente tarjeta (siempre a las 00:00).
- **Reproductor con código**: en Configuración → Nuestra música y en cada tarjeta pega el código `<iframe>` de Spotify/YouTube
  (solo se aceptan dominios de Spotify y YouTube; el código se reconstruye, nunca se inserta tal cual).
  En la página el reproductor va centrado; en las tarjetas va en la misma fila que las fotos.
- **Tarjeta abierta**: nuevo campo `opened` (y `openedAt`) en cada tarjeta. Se marca solo cuando ella abre la sorpresa
  y en el panel puedes cambiarlo (solo si la tarjeta está activa). Las tarjetas antiguas sin el campo usan el progreso guardado.
- **Vuelve a publicar `firebase/firestore.rules`** (permiten marcar `opened` y desactivar años posteriores).

## Segunda ronda de cambios
- **Mostrar/ocultar contraseña** (👁️) en la clave de la página, la contraseña del login admin y la clave de Configuración (basta poner `data-pass-toggle` en un input).
- **Inactividad**: tras 5 minutos sin actividad sale un SweetAlert2 «Cerrando sesión» y se vuelve al inicio (`js/utils/idle.js`).
- **Música**: el disco giratorio y el reproductor van en la misma fila (en celular se apilan).
- **Año en el panel**: Select2 con buscador y lista con scroll (año actual y 10 anteriores).
- **Fechas de la página**: «Diciembre AAAA» y el pie siguen al calendario activo, no solo al reloj.
- Librerías por CDN: SweetAlert2, jQuery y Select2 (requieren internet).

## Tercera ronda de cambios
- **Tiempo real** (Firestore `onSnapshot`): la página pública y el panel se actualizan solos al cambiar tarjetas, configuración, cartas especiales, el calendario activo o cuando ella abre una sorpresa. En Configuración, si tienes cambios sin guardar, no se pisan.
- **Año en el panel**: Select2 solo con los años desde 2025 hasta el año de la computadora (en 2027, 2028… se agregan solos). Se corrigió que se abriera también la lista nativa.
- **Nuevas secciones** antes del mensaje final: «Tarjetas sorpresa» (rasca y descubre; los 3 textos se editan en Configuración → ✨ Rasca y descubre) y «Fotografías que se revelan» (usa `assets/nosotros/1 (1).jpeg`, `1 (2).jpeg`, `1 (3).jpeg`; tú debes copiar esas fotos a la carpeta).
- **Footer** en el panel, después de «Guardar configuración».

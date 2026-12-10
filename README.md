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

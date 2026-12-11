# tucarta: calculadora de cartas de sebabru.com/tucarta

## Contexto
Seba Bru es astrólogo y docente. Su sitio sebabru.com corre en Firebase (HTML/CSS/JS) y tiene login y compra de cursos, en un repo **privado** (`sebruz-lab/sebabru-sitio`). Esta webapp calcula cartas, inspirada en Solar Fire en precisión, pero pensada para consultantes y alumnxs, no para astrólogxs.

Objetivo:
- Calcular cartas y mostrar la rueda con interpretaciones gratuitas escritas por Seba.
- Invitar a consultar con Seba o con egresadxs de su escuela, que ofrecen consultas más económicas.

## Etapas
1. v1 (ahora): carta natal.
2. Tránsitos.
3. Revolución solar (la persona carga dónde pasa su cumpleaños).
4. Página de consultas y listado de egresadxs con perfiles.

No construir nada de las etapas 2 a 4 todavía, pero la arquitectura no tiene que impedirlas.

## Alcance de la v1
- Formulario: nombre (opcional), fecha, hora y lugar de nacimiento, con buscador de lugares.
- Cálculo con Swiss Ephemeris, zodíaco tropical.
- Puntos: Sol a Plutón, Nodo Norte verdadero, Lilith media, Quirón.
- Casas: Placidus por defecto; selector con Koch, Iguales, Enteras, Regiomontanus, Campanus y Porfirio.
- Aspectos mayores (conjunción, sextil, cuadratura, trígono, oposición). Orbes por defecto:
  - Sol y Luna: 9°.
  - Mercurio, Venus, Marte, Júpiter y Saturno: 7°.
  - Urano, Neptuno, Plutón, Quirón, Nodo y Lilith: 5°.
  - Entre dos puntos con orbes distintos se usa el **mayor**.
  - Aspectos a Ascendente y Medio Cielo: desactivados por defecto, activables, orbe 5°.
- El público ve un panel de ajustes con el sistema de casas, los orbes y los aspectos a los ángulos.
- Rueda en SVG, legible en celular. Glifos como paths SVG (no caracteres Unicode, que salen como emoji).
- Tabla de posiciones (signo, grado y minuto, casa, retrogradación) y tabla de aspectos.
- Interpretaciones: Sol, Luna y Ascendente en cada signo (36 textos). Los escribe Seba; si falta el texto se muestra "PROXIMAMENTE: Un texto".
- Llamado a consultar: botones "Consultar con Seba" y "Consultar con egresadxs", con links configurables.

## Decisiones de arquitectura
- **Licencia:** Swiss Ephemeris bajo AGPL-3.0, así que este repo es público. No importa nada del sitio privado (ni `style.css` ni scripts): la página es autocontenida.
- **Cálculo en el navegador:** Swiss Ephemeris compilado a WASM con Emscripten (fuente en `engine/swisseph/`), en un Web Worker. Planetas, Luna y Nodo con Moshier (sin archivos); Quirón con `seas_18.se1`.
  - Moshier da hasta ~47" de error en el Nodo verdadero (22" en `jujuy-1991`). Queda dentro de la tolerancia de 1', y Seba decidió no sumar `semo_18.se1` (1,3 MB) para que la app sea más liviana.
- **Integración:** el CI publica `dist/` como release con tag. El workflow de deploy del repo privado baja la release fijada y la copia en `public/tucarta/` antes de `firebase deploy`. Mismo origen: sebabru.com/tucarta.
- **Textos:** se editan en Firestore (base `cursos`), colección `tucarta_textos/{sol-aries|luna-tauro|asc-geminis…}` con `{titulo, texto, publicado}`, pero **la calculadora los lee del sitio**: `sebabru.com/textos/<id>.json`, un archivo por texto (ver `ui/interpretaciones.js`). Los genera `paginas-textos.js` de `herramientas-sebabru` junto con las 36 páginas de `/sol/`, `/lunas/` y `/ascendente/`; después de editar un texto hay que volver a correrlo y pushear el sitio. Es lo que evita que un clon de `/cartas` en otro dominio se lleve los textos: desde otro origen el fetch no pasa. Links de consulta sí siguen en `tucarta_config/general`. Nunca en este repo.
- **Husos horarios:** cada localidad trae su zona IANA (Argentina varía por provincia).
  - `time/zonas.json` se genera con `time/build/zonas.mjs` desde el fuente IANA (versión fija, hoy 2025b). Cubre Argentina, Uruguay, España y países vecinos, con huso base y horario de verano por separado (`Intl` no los distingue).
  - Las demás zonas usan `Intl` y solo muestran el offset total.
  - `tests/zonas.test.js` compara la tabla con `Intl` hora por hora desde 1900.
  - El público es mayormente de Argentina, España y Uruguay, nacido de 1970 en adelante. Esas zonas tienen la historia completa en la base IANA estándar.
  - El recorte de historia anterior a 1970 que la base movió al archivo `backzone` (Islandia, varias zonas de África y Europa) no las afecta. Si el público se amplía, se puede empaquetar tzdata con backzone. El caso testigo es `reykjavik-1965.json`.
  - Siempre se muestra el huso base y el horario de verano aplicados, por separado, y se pueden corregir a mano.
  - Antes de 1970 (en cualquier país) la base IANA es imprecisa: aviso de que el huso es tentativo.
  - Horas ambiguas o inexistentes por cambio de hora: se avisa y se deja elegir.
- **Lugares:** índice estático propio armado desde GeoNames (CC-BY): `AR.txt` completo más `cities1000` para el mundo, en fragmentos por prefijo.
  - **Respaldo en vivo desde el 10/12/2026:** cuando el índice no encuentra nada, el buscador le pregunta a GeoNames por la function `buscarLugar` del sitio (`conectarBuscador(..., { respaldo })`, con espera de 350 ms y caché en memoria). Es lo único que la calculadora manda a un servidor, y va sólo el texto del campo de lugar. Antes de esa fecha la calculadora no lo usaba y los formularios del sitio sí: si algún día hay que volver atrás, es sacar el cuarto argumento de las cinco llamadas.
  - El CORS de esa function sólo acepta `sebabru.com` y los dos dominios de Firebase, así que **en `npm run dev` y en `npm run preview` el respaldo no responde**: el buscador se queda con el índice, que es su modo degradado.
  - Último respaldo, siempre: cargar las coordenadas y la zona a mano.
- **Privacidad:** los datos de nacimiento nunca van al servidor. Solo la última carta en `localStorage`, con botón "borrar". La única excepción es el **nombre del lugar** cuando el índice no lo tiene y hay que preguntarle a GeoNames (ver Lugares): va el texto del campo, sin nombre, fecha ni hora. Está dicho en la nota del pie del formulario y en la (i) de "Cómo calculamos las cartas".
  - Van al **fragmento** de la URL (`#carta=`, `#hoja=`) sólo cuando alguien lo elige: la casilla "Incluir el enlace que abre
    esta carta ya calculada" de la ventana de compartir, el formulario de `/tu-identidad-en-el-cielo` y el PDF que sale por
    mail. El fragmento no viaja al servidor (no queda en ningún log de acceso), pero sí queda en el chat de quien lo recibe.
- **Medición (GA4, `gtag` del sitio):** `carta_calculada` (sistema de casas, si se cambiaron orbes) y `clic_consulta` (`destino: seba|egresadxs`). Nunca fecha, hora ni lugar.
- **Modelo de carta en JSON puro.** `engine/aspects.js` es genérico (puntos A × puntos B) y la rueda acepta varios anillos, para tránsitos y revolución solar.

## Interfaz
- Mobile first.
- Español rioplatense, con voseo y lenguaje inclusivo con x.
- Estética del sitio: fondo `#07070a`, tipografía Outfit fina, acentos `#3bc2bc` (turquesa), `#f7d239` (amarillo), `#bfaee0` (lila), `#f56d96` (rosa). Editorial, mucho aire.
- **En HTML, nunca comillas tipográficas** (U+201C/U+201D) en atributos: siempre comillas ASCII rectas.

## Validación
- Cartas de referencia de Solar Fire en `tests/fixtures/solarfire/`, con lat/lon y huso que usó Solar Fire.
- `engine.test.js`: con el UTC y las coordenadas de Solar Fire, posiciones y cúspides dentro de **1 minuto de arco**.
- `tz.test.js`: hora local + zona IANA da el mismo UTC que Solar Fire.
  - Incluye horario de verano argentino, provincias distintas y cartas anteriores a 1970 de Argentina y de otros países.
  - Antes de 1970 una diferencia de huso no falla el test: se registra como "tentativa" en un informe.

## Estructura
- `engine/`: motor sin DOM (Swiss Ephemeris en WASM, carta, aspectos). Corre igual en el navegador (worker) y en Node (tests).
- `time/`: hora local a UTC y husos (`zonas.json` generado).
- `places/`: buscador de lugares. El índice `ui/public/lugares/` se genera con `npm run lugares` y **no se versiona** (unos 20 MB).
- `ui/`: página (Vite, JS sin framework).
  - `app.js` orquesta; `worker.js` calcula; `wheel.js` dibuja la rueda; `glyphs.js` tiene los glifos SVG; `huso.js`, `tables.js`, `settings.js`, `interp.js` y `form.js` arman cada parte.
  - `firestore.js` lee los links y las cartas guardadas por la API REST, sin el SDK.
  - `interpretaciones.js` trae los textos del sitio (mismo origen, un JSON por texto).
- `ui/public/instructivo/`: el instructivo, `sebabru.com/cartas/instructivo/`.
  Es una página suelta (no entra en el bundle de Vite: `ui/public/` se copia tal
  cual) con catorce partes, una por tema, que se abren de a una.
  - **Los clips no son videos**: cada uno es una carpeta de capturas `.webp` más
    un `clip.json` con el guion, que reproduce `clip.js` dibujando el cursor
    encima. Los graba `grabar.js`, que vive **fuera de este repo**, en
    `C:/dev/herramientas-sebabru/instructivo/` con su LEEME. **Cuando la
    calculadora cambia se regraba la parte, no se edita la captura.**
  - Son 12 MB, así que **va afuera de la precarga del service worker**
    (`globIgnores` en `vite.config.js`). Y necesita `navigateFallbackDenylist`:
    sin eso el service worker contesta esa URL con la calculadora, porque toda
    navegación bajo `/cartas/` cae en la app.
  - Las capturas se graban **sin sesión y con cartas inventadas**. Con una
    sesión abierta, la parte de *Mis cartas* publicaría cartas de verdad.
  - Desde la app se llega por el menú de la marca y por la **(i)** que está al
    lado del desplegable de vistas: una sola para las veintiuna, con
    `AYUDA_DE_VISTA` en `app.js` diciendo qué texto de `INFOS` le toca a cada
    una, y `PARTE_DEL_INSTRUCTIVO` el enlace que la ventana agrega al pie.
- Las posiciones se muestran **truncadas** al minuto, como Solar Fire.

## Comandos
- `npm test`: tests (Vitest).
- `npm run dev`: servidor local.
- `npm run build`: genera `dist/`.

## Notas de trabajo

**Viven en `C:/dev/tucarta-notas`, fuera de este repo, y hay que leerlas antes
de tocar los husos de Argentina.** Este repo es **publico**, asi que las notas
se sacaron de aca el 10/12/2026: nombran a terceros y guardan correspondencia
en curso, y nada de eso necesita publicarse. `.gitignore` tiene `notas/` para
que recrear la carpeta no publique nada por descuido.

Que hay ahi:
- `husos-fuentes-primarias.md`: el relevamiento de decretos y leyes
  provinciales de 1988-1993, con el articulado transcripto. **Es la fuente de
  por que la calculadora corrige lo que corrige**, y la seccion 10 tiene el
  camino pendiente: partir Chubut a `America/Argentina/ComodRivadavia`, que ya
  existe como `Link`.
- `pendientes.md`: lo pedido y no hecho, y lo que salio en cada version.
- `mail-*.txt`: el intercambio con la lista `tz@iana.org` y con Astrodienst.
  Cada uno arranca con la regla de composicion, que **no es decorativa**: un
  mail a una lista publica se escribe de cero, nunca respondiendo a uno
  privado.

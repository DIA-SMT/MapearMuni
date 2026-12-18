# Mapear (mapear.tech): perfil de producto y funcionamiento del mapa 3D de interiores

Fecha de la investigación: 14 de diciembre de 2026. Método: lectura del sitio en el navegador integrado (landing y demos), descarga del HTML y de los bundles JS públicos, y lectura de las respuestas JSON públicas de la API del sitio (`/api/tenants/{slug}/...`). No hubo login ni envío de formularios. Las búsquedas web no encontraron prensa, LinkedIn ni videos sobre Mapear (ver Gaps).

## 1. ¿Qué es Mapear, quién lo hace, qué problema resuelve, para quién y con qué clientes?

### Takeaway
Mapear es un emprendimiento tucumano muy reciente (el sitio actual aparece en octubre de 2026). Hace mapas web de interiores en 3D, piso por piso, con buscador y rutas guiadas. Su único cliente real visible es la UTN Facultad Regional Tucumán, y el resto son demos ficticias (hospital, shopping, aeropuerto, estadio). Ofrece relevar el edificio, armar el mapa 3D y entregar carteles con QR listos para imprimir.

### Cited Findings
- Lema de la landing: "Entrás. Escaneás. Llegás." Subtítulo: "Mapas 3D interactivos que guían a cualquier persona, piso por piso, desde su celular." Debajo, los segmentos "Hospitales · Universidades · Shoppings · Aeropuertos". — [mapear.tech](https://mapear.tech/)
- Oferta comercial textual: "Hospitales, universidades, shoppings, aeropuertos. Relevamos el lugar, armamos el mapa 3D y te damos los carteles con QR listos para imprimir." Pregunta gancho: "¿Dónde se pierde tu gente?" — [mapear.tech](https://mapear.tech/)
- Caso mostrado en la landing ("LÁMINA 01 — CÓMO FUNCIONA"): "UTN FRT · Planta Baja · Entrada Rivadavia → Aula Magna", "Del portón al aula". Dice que es "el edificio real de la UTN FRT, dibujado por nuestro propio mapa 3D". Cifras: "4 pisos", "+150 lugares", "1 manzana". — [mapear.tech](https://mapear.tech/)
- Los contactos públicos son dos personas con teléfono de Tucumán (+54 9 381): Tomás Palacio (palacio.tomas@mapear.tech) y Bernabé Vera (vera.bernabe@mapear.tech), ambos con WhatsApp. Hay un formulario con los tipos de consulta "Quiero Mapear en mi edificio", "Alianzas o prensa", "Encontré un error en el mapa" y "Otra consulta". — [mapear.tech](https://mapear.tech/)
- Cliente o tenant real publicado: `utnfrt`, "UTN · Facultad Regional Tucumán", kind `facultad`, `published: true`, centroide -26.816997, -65.199016. Tiene 4 pisos: Segundo Piso (2P), Primer Piso (1P), Planta Baja (PB, el piso por defecto) y Subsuelo (SB). Las calles del entorno son Laprida, Rivadavia, España e Italia. — [API metadata utnfrt](https://mapear.tech/api/tenants/utnfrt/metadata)
- La escala del plano se calibró con una medición en sitio: "Medido en el edificio (2026-10-14): de la Entrada Rivadavia ... hasta la pared norte del edificio" = 109 m. — [API metadata utnfrt](https://mapear.tech/api/tenants/utnfrt/metadata)
- Tenants de demostración que el build trae precargados: `aeropuerto-demo` (pisos 1P y PB), `estadio-demo` (AZ, 2P, 1P, PB, SS), `hospital-demo` (AZ, 5P a 1P, PB), `shopping-demo` (AZ, 2P, 1P, PB) y `utnfrt-demo`. — [HTML de mapear.tech](https://mapear.tech/utnfrt) (script de arranque)
- El hospital es explícitamente ficticio: "Hospital Demo Jardín de la Salud (DEMO, ficticio)", kind `hospital`, `published: false`. Sus pisos son temáticos ("Planta Baja · Guardia y Diagnóstico", "Azotea · Helipuerto", etc.) y agrupa los servicios en "sectors". — [API metadata hospital-demo](https://mapear.tech/api/tenants/hospital-demo/metadata); [demo](https://mapear.tech/hospital-demo)
- El código solo admite cinco tipos de tenant: `facultad`, `shopping`, `hospital`, `aeropuerto` y `estadio`. No existe un tipo "gobierno" ni "municipio". — [bundle principal](https://mapear.tech/assets/index-BoiJBReJ.js)
- Hay slugs reservados que sugieren funciones previstas pero no publicadas: `admin`, `login`, `cuenta`, `precios`, `planes`, `blog`, `contacto`, `ayuda`, `docs`, `legal`, `privacidad`, `terminos`, `demo`, `mapa`, `qr`. — [bundle principal](https://mapear.tech/assets/index-BoiJBReJ.js)
- Historia del dominio: certificados TLS desde mayo de 2021. El Wayback Machine tiene una captura de 2021 y luego nada hasta el 9 de octubre de 2026, que coincide con el bundle actual. — [crt.sh](https://crt.sh/?q=mapear.tech); [Wayback CDX](https://web.archive.org/cdx/search/cdx?url=mapear.tech*)
- Los metadatos (title, OG y manifest PWA con `start_url: /utnfrt`) siguen diciendo "Mapa Interactivo de la Facultad". El producto nació como mapa de la UTN FRT y después se generalizó a multi-tenant. — [manifest.json](https://mapear.tech/manifest.json); [HTML](https://mapear.tech/)

### Inferences
- Es un equipo chico, probablemente estudiantes o egresados vinculados a la UTN FRT, con sede en San Miguel de Tucumán. El primer edificio es la facultad y los contactos tienen característica 381. Mapear no declara esto en ninguna parte.
- El producto se lanzó o relanzó en octubre de 2026 (captura de Wayback del 9/10/2026 y medición del 14/10/2026). En diciembre de 2026 es un piloto con un solo cliente real.
- El modelo de servicio es "hecho a medida": ellos relevan, modelan y entregan el mapa y los QR impresos. No es un SaaS de autoservicio.

### Gaps
- No se encontró información sobre la empresa (razón social, fundación, roles de Palacio y Vera, financiamiento). Las búsquedas de nombres y dominio no dieron resultados.
- No hay casos de estudio fuera de la UTN FRT ni clientes gubernamentales o municipales.
- No hay precios públicos. Existen slugs reservados `precios` y `planes`, pero no hay contenido.

## 2. ¿Qué ve exactamente el usuario final?

### Takeaway
Es una web app móvil (PWA, sin instalación) con un mapa 3D en WebGL que se puede pasar a 2D. Incluye selector de pisos vertical, buscador tolerante a abreviaturas y errores de tipeo (busca también por nombre de autoridades), filtros por categoría y una ficha por lugar con "Cómo llegar". Las rutas guiadas paso a paso traen tiempo y distancia, una opción sin escaleras (rampas y ascensores), un "Usted está aquí" que fija el QR y enlaces para compartir por WhatsApp.

### Cited Findings
**Vista general y estilo (observado en [mapear.tech/utnfrt](https://mapear.tech/utnfrt) y [hospital-demo](https://mapear.tech/hospital-demo))**
- El 3D es una vista axonométrica inclinada, con el edificio rotado unos 45°. Los muros son blancos y extruidos, sin techo, para ver dentro de los locales. Los pisos de los locales tienen colores pastel por categoría: aulas celeste/azul, oficinas turquesa, laboratorios lila, servicios/comida naranja durazno y exteriores verde. Los patios son verdes con árboles 3D low-poly, y hay escaleras con peldaños, molinetes, mobiliario (mesas de cafetería), canchas deportivas con demarcación y calles y estacionamientos alrededor con nombres de calles rotados. — observación directa en [utnfrt](https://mapear.tech/utnfrt)
- Las etiquetas muestran códigos cortos en el plano general (118, AM, CAF, LEME, POS, DCO) y nombres completos con ícono al acercarse (Cafetería, Tesorería, Legajo y Actas, Kiosco). Hay badges en los núcleos verticales ("⌃ P1", "⌄ SS") que indican a qué piso llevan, y marcadores "USTED ESTÁ AQUÍ" y "DESTINO". — observación directa; strings en [MapViewport3D chunk](https://mapear.tech/assets/MapViewport3D-BHgN2yW-.js)
- La interfaz es de tipo "glass": píldoras translúcidas con esquinas redondeadas. Tiene el selector de pisos vertical a la izquierda (P2/P1/PB/SS), el conmutador 2D/3D arriba a la derecha y una barra inferior con brújula/recentrar, búsqueda y filtros, más una píldora "DESDE: Entrada Rivadavia". El color de marca es verde oscuro #234937, la tipografía es Inter y la atribución "© OpenStreetMap contributors" va abajo a la derecha. — observación; [HTML (CSS boot)](https://mapear.tech/utnfrt)
- La landing es oscura (#050b08), con un pin de Mapear formado por partículas que brillan y un estilo de "lámina técnica" ("LÁMINA 01", "FIG. 1–4"). — [mapear.tech](https://mapear.tech/)
- La vista 2D es una planta plana del piso con los mismos colores de categoría. Se puede forzar con `?view=2d`, y la última elección se guarda en `localStorage` (`mapear:view-mode-choice`). — [HTML script de arranque](https://mapear.tech/utnfrt); observación

**Pisos**
- "Cada piso, en 3D. Cambiás de piso con un toque". Los pisos tienen id, código y etiqueta, por ejemplo `{"id":"SB","code":"SS","label":"Subsuelo","level":-1}`. El deep link es `?floor=1P`. — [landing](https://mapear.tech/); [metadata](https://mapear.tech/api/tenants/utnfrt/metadata)

**Búsqueda**
- "Escribís «a118». Aparece el Aula 118. Entiende abreviaturas, números sueltos y errores de tipeo." — [landing](https://mapear.tech/)
- El motor de búsqueda puntúa por varios criterios: frase o prefijo del nombre, alias y sinónimos, código corto, coincidencia difusa ("fuzzy", "fuzzyFar"), departamento, nombre de autoridades (`authorityWord`, `authorityPrefix`) y servicios cercanos. Quita títulos como "ing", "mg", "dr", "dra", "prof", "lic", "arq", "cpn" y "abog", y descarta stopwords de preguntas en lenguaje natural ("dónde", "queda", "cómo llego", "busco", "más cerca", "piso"...). — [bundle principal](https://mapear.tech/assets/index-BoiJBReJ.js)
- Cada local puede tener un campo `authorities`, por ejemplo `["Mg. Ing. Miguel Angel Prat"]` en una oficina de la planta baja de la UTN, para buscar al funcionario por su nombre. — [API floors/PB utnfrt](https://mapear.tech/api/tenants/utnfrt/floors/PB)

**Ficha de lugar**
- `?room=<id>` abre un panel con nombre, piso, categoría y botones "Cómo llegar" y compartir. Ejemplo: "Departamento Sistemas · Planta Baja (PB) · Oficinas · Cómo llegar". — observación en [utnfrt?room=departamento-sistemas](https://mapear.tech/utnfrt?room=departamento-sistemas)

**Filtros y categorías**
- El panel "Filtrar por tipo" de la UTN tiene interruptores para Aulas, Oficinas, Laboratorios, Servicios, Agrupaciones estudiantiles y Espacios exteriores. — observación en [utnfrt](https://mapear.tech/utnfrt)
- Lista completa de categorías del código: `classroom`, `office`, `lab`, `gate`, `emergency`, `clinic`, `diagnostic`, `inpatient`, `stand`, `fashion`, `food`, `tech`, `home`, `beauty`, `leisure`, `service`, `studentGroup`, `outdoor` y `circulation`. Algunos ids tienen íconos especiales: cafetería → café, kiosco, cajero automático, fotocopiadora y mesa de entrada → recepción. — [bundle principal](https://mapear.tech/assets/index-BoiJBReJ.js)

**Rutas y wayfinding**
- `?to=<id>` dibuja la ruta desde el origen, con una línea verde oscura y marcador DESTINO. La tarjeta inferior muestra "~2 min · 93 m · Desde Entrada Rivadavia", un botón de accesibilidad (silla de ruedas), "Iniciar", compartir y cerrar. — observación en [utnfrt?to=lab-155](https://mapear.tech/utnfrt?to=lab-155)
- Al tocar "Iniciar", la cámara se acerca y se ve un paso por vez con flechas anterior y siguiente. Ejemplo: "Salí desde Entrada Rivadavia y avanzá 1 m · Paso 1 de 7". — observación
- Las instrucciones son plantillas en español rioplatense, como "Tomá el ascensor ${piso}", "Tomá el ascensor y continuá…", "Tomá la rampa de la…" y "Tomá la rampa y continuá…". — [bundle principal](https://mapear.tech/assets/index-BoiJBReJ.js)
- Los orígenes posibles ("DESDE") son `originLandmarks` por piso. En la UTN, por ejemplo, `{"nodeId":"node-entry","label":"Entrada Rivadavia","hint":"Acceso principal"}`. El hospital tiene 6 en PB ("Acceso principal · Av. de la Salud", etc.). El parámetro `?from=` fija el origen. — [floors/PB utnfrt](https://mapear.tech/api/tenants/utnfrt/floors/PB); [bundle](https://mapear.tech/assets/index-BoiJBReJ.js)

**Accesibilidad**
- "La ruta esquiva las escaleras. Dos rutas reales al Laboratorio 155: una sube los escalones, la otra va por la rampa. Para una silla de ruedas, un cochecito o una valija." — [landing](https://mapear.tech/)
- Se activa con `?stepFree=1` o con el toggle, y queda guardado en `localStorage` (`mapear:accessible-only`). Hay avisos de contingencia como "…y los ascensores del edificio están actualmente fuera de servicio." y "${lugar} no dispone de rampa de acceso". — [bundle principal](https://mapear.tech/assets/index-BoiJBReJ.js)
- Algunos locales tienen `metadata.hasAccessibility` (por ejemplo, el restaurante del hospital demo). — [floors/PB hospital-demo](https://mapear.tech/api/tenants/hospital-demo/floors/PB)

**QR, carteles y tótems**
- El flujo es "01 Entrás… 02 Escaneás. El cartel del pasillo te ubica en el mapa. 03 Llegás." Lo que se entrega son "carteles con QR listos para imprimir". — [landing](https://mapear.tech/)
- No hay un modo kiosco o tótem de pantalla. Las palabras `kiosk` y `totem` del código son modelos 3D de mobiliario (puesto de kiosco, tótem de señalética, parada de colectivo, pérgola, fuente, gradas, jet bridge, cabina de peaje, cajas de shopping, butacas de cine, etc.). — [bundle principal](https://mapear.tech/assets/index-BoiJBReJ.js)

**Compartir, offline, instalación**
- "Lo mandás por WhatsApp. El otro llega igual. Un aula o una ruta entera, en un enlace." Ejemplo: `https://mapear.tech/utnfrt?to=aula-118`. Los metadatos OG están preparados para la vista previa en WhatsApp, Telegram, Instagram y X. — [landing](https://mapear.tech/); [HTML](https://mapear.tech/)
- "Sin señal abre igual, si ya lo abriste una vez. No hay que instalar nada." Es una PWA con manifest `display: standalone` y una tarjeta que invita a "Agregar a inicio" (`mapear:install-card-seen`). Hay un tour inicial (`mapear:guide-completed`). — [landing](https://mapear.tech/); [manifest](https://mapear.tech/manifest.json); [bundle](https://mapear.tech/assets/index-BoiJBReJ.js)
- Hay un "boot watchdog" con mensajes para conexiones lentas ("La conexión está lenta. Seguimos cargando el mapa…") y para navegadores sin soporte ("Probá con Chrome o Safari actualizados"). — [HTML](https://mapear.tech/utnfrt)

**Idiomas**
- Solo está en español (`lang="es"`, `og:locale es_AR`, textos con voseo). No se encontró ningún selector de idioma. — [HTML](https://mapear.tech/)

### Inferences
- Para un palacio municipal sirve casi todo: buscar por nombre de oficina, de dependencia o de funcionario (`authorities`), un QR por hall que fije el origen con `?from=`, rutas accesibles con ascensor y rampa, y enlaces compartibles para turnos y trámites (`?to=oficina-x`).
- El "Usted está aquí" no usa posicionamiento interior (ni beacons ni GPS). El origen sale de la URL del QR o de la elección manual del usuario.

### Gaps
- No se pudo confirmar que el service worker se registre: en la sesión de prueba `navigator.serviceWorker.getRegistrations()` devolvió vacío, aunque la landing promete uso offline y el código menciona al service worker.
- No se encontró soporte multilingüe ni lectura en voz.

## 3. Lado administrador: editor, analítica, ingesta de planos, plazos y precios

### Takeaway
No hay un panel de cliente visible. El contenido está en JSON por tenant (metadata, grafo de navegación y geometría por piso) y lo produce el propio equipo después de relevar el edificio. Hay un modo `?edit=1` interno y slugs reservados `admin` y `login` sin contenido público. La analítica visible es solo Vercel Web Analytics y Speed Insights. No se publican formatos de ingesta (DWG, PDF, IFC), plazos ni precios.

### Cited Findings
- El servicio declarado es "Relevamos el lugar, armamos el mapa 3D y te damos los carteles con QR". — [landing](https://mapear.tech/)
- Hay un parámetro `?edit=1` que desactiva la precarga del visor (`if (params.get('edit') !== '1')`), lo que indica un modo de edición dentro del mismo front. — [HTML script de arranque](https://mapear.tech/utnfrt)
- `/admin` devuelve la SPA genérica (HTTP 200 text/html) y `admin`, `login` y `cuenta` son slugs reservados. No se probó login. — [mapear.tech/admin](https://mapear.tech/admin); [bundle](https://mapear.tech/assets/index-BoiJBReJ.js)
- Sobre la API de datos, por tenant (`/api/tenants/{slug}/`):
  - `metadata`: nombre, tipo, pisos, centroide, ubicación del exterior, etiquetas de calles, veredas y accesos vehiculares, y escala en metros.
  - `graph`: un grafo de navegación. En la UTN son 402 nodos `{x, y, floor, neighbors[]}`, con nodos de pasillo `node-*` y nodos de puerta `door-*`.
  - `floors/{id}`: la geometría del piso.
  - `exterior`: un SVG del entorno basado en OpenStreetMap (por ejemplo `exterior.svg` de unos 100 KB).
  
  Los JSON se piden con `?v=<build>`. — [graph](https://mapear.tech/api/tenants/utnfrt/graph); [floors/PB](https://mapear.tech/api/tenants/utnfrt/floors/PB); [exterior](https://mapear.tech/api/tenants/utnfrt/exterior)
- Esquema de un piso: `viewBox`, `entryNodeId`, `originLandmarks` y `rooms[]`, donde cada room tiene `id`, `code`, `name`, `department`, `category`, `entryNodeId`, `extraEntryNodeIds`, `polygon`, `shapes` (rect o path SVG), `authorities`, `metadata`, `storefront`, `sport` y `paved`. Además hay un `envelope` con `outlines`, `courtyards`, `entrances` (calle y tipo de vidriado), `solids`, `stairwells` (sentido de giro, si sube o baja, estilo "steel", huecos de losa), `openAreas` (doble altura), `railings`, `fencedEdges`, `curtainWalls`, `ramps` (sube/baja, descansos), `elevators`, `gradeTransitions`, `terraces` y `pathRamps`. El hospital agrega `facade`, `facadeSigns`, `rooftop`, `monumentWalls`, `vehicles` y `surfaces`. — [floors/PB utnfrt](https://mapear.tech/api/tenants/utnfrt/floors/PB); [floors/PB hospital-demo](https://mapear.tech/api/tenants/hospital-demo/floors/PB)
- Cantidad de datos: el PB de la UTN tiene 62 locales y el PB del hospital demo, 73. — mismas fuentes
- El código valida estrictamente los datos, con mensajes como "metadata.scale needs two distinct points (from, to) and the metres between them", "an 'svg' exterior needs exteriorPlacement" y "a room's authorities must be a list of names". — [bundle principal](https://mapear.tech/assets/index-BoiJBReJ.js)
- Analítica: la página carga `/_vercel/insights/script.js` y `/_vercel/speed-insights/script.js` y hace POST a `/_vercel/insights/view`. — red observada en [utnfrt](https://mapear.tech/utnfrt)
- Opción de reporte ciudadano: el formulario incluye "Encontré un error en el mapa — Un aula mal ubicada, una ruta, un nombre". — [landing](https://mapear.tech/)

### Inferences
- Las coordenadas están en unidades de un `viewBox` SVG, sin georreferenciar, y se escalan a metros con un par de puntos medidos. Las plantas parecen dibujarse a mano o semiautomáticamente como polígonos SVG a partir de planos o del relevamiento. No hay evidencia de importación DWG, IFC o IMDF.
- La métrica "~2 min · 93 m" sale del grafo y de la escala. La velocidad de marcha implícita es de unos 0,8 m/s, una estimación conservadora (inferencia por cálculo).

### Gaps
- No se publican formatos aceptados de planos, plazos de entrega, SLA, precios ni el modelo de licencia.
- No se sabe si el cliente puede editar contenido por su cuenta ni si existe analítica de búsquedas o rutas para el cliente.

## 4. Tecnología y stack

### Takeaway
Es un desarrollo propio, no una marca blanca: una SPA con React 19 y Vite (Tailwind en las clases), 3D con three.js r186 sobre WebGL2 con geometría procedural generada desde el JSON, 2D en SVG, exterior como SVG derivado de OpenStreetMap (con soporte opcional de MapLibre), API JSON y hosting en Vercel (región São Paulo, `gru1`). No usa Mapbox, Mappedin, MapsPeople, Unity ni IMDF.

### Cited Findings
- El build se hace con Vite (chunks `assets/*-hash.js`, `__vite__mapDeps`, comentarios "vite.config.ts"). Usa React (`jsx-runtime`, cadena de versión `19.2.8` en el bundle) y TypeScript (comentarios con `src/lib/tenant/tenantSource.ts`, `opensIn3D.ts`, `main.tsx`). — [HTML](https://mapear.tech/utnfrt); [bundle](https://mapear.tech/assets/index-BoiJBReJ.js)
- three.js: hay un chunk `three-Dc4JFDhp.js`, `window.__THREE__ = "186"` en runtime y un único `<canvas>` con contexto `webgl2`. El visor 3D se carga solo si existe `WebGL2RenderingContext`, y si no, cae al visor 2D. — [chunk three](https://mapear.tech/assets/three-Dc4JFDhp.js); inspección en el navegador
- El renderer tiene perfiles de calidad: `standard` (antialias, `maxExteriorTextureSize` 4096, animación del flujo de ruta a 30 fps) y `low` (sin antialias, pixelRatio 1, `powerPreference: low-power`, textura exterior de 2048). Usa `shadowMap`. — [MapViewport3D chunk](https://mapear.tech/assets/MapViewport3D-BHgN2yW-.js)
- Los controles táctiles son propios: distinguen pinch, tilt (arrastre con dos dedos), rotación y zoom con rueda (`twoFingerMode`, `wheelTargetZoom`). Las etiquetas son HTML/React sobre el canvas, con clases Tailwind y textShadow. — [MapViewport3D chunk](https://mapear.tech/assets/MapViewport3D-BHgN2yW-.js)
- El exterior puede ser de tipo `svg` (calles de OpenStreetMap como imagen precargada, con `exteriorPlacement`) o `maplibre` (requiere centroide). La UTN usa `svg`. — [bundle](https://mapear.tech/assets/index-BoiJBReJ.js); [metadata](https://mapear.tech/api/tenants/utnfrt/metadata)
- Hay estilos de tenant `campus` o `venue`. El hospital usa `venue`. — [bundle](https://mapear.tech/assets/index-BoiJBReJ.js); [metadata hospital](https://mapear.tech/api/tenants/hospital-demo/metadata)
- La geometría 3D es procedural. Las escaleras se generan con peldaños y contrahuellas (`treads`, `risers`, `rails`), las rampas con descansos, los árboles con `seed` y hay un catálogo de mobiliario con medidas (`kiosk 46×31`, `totem 17.5×6.8`, `busStop 70×24`, `jetBridge 98×24`...). — [bundle](https://mapear.tech/assets/index-BoiJBReJ.js)
- Rendimiento: un script inline precarga en paralelo `graph`, `metadata`, cada piso y el exterior mientras baja el bundle, y muestra un "skeleton" SVG con la silueta del edificio y una barra de carga verde (#234937). — [HTML](https://mapear.tech/utnfrt)
- Infraestructura: cabeceras `Server: Vercel`, `X-Vercel-Id: gru1::…` y `Access-Control-Allow-Origin: *` en la API. — cabeceras HTTP de [mapear.tech](https://mapear.tech/)
- Demos públicas: [utnfrt](https://mapear.tech/utnfrt), [utnfrt-demo](https://mapear.tech/utnfrt-demo), [hospital-demo](https://mapear.tech/hospital-demo), [shopping-demo](https://mapear.tech/shopping-demo), [aeropuerto-demo](https://mapear.tech/aeropuerto-demo) y [estadio-demo](https://mapear.tech/estadio-demo). Parámetros de URL: `room`, `to`, `from`, `stepFree`, `floor`, `view` (2d/3d) y `edit`. — [bundle](https://mapear.tech/assets/index-BoiJBReJ.js)

### Inferences
- Para replicar el concepto en el Palacio Municipal hace falta un JSON por piso con polígonos de oficinas y la envolvente, un grafo de nodos con puertas y conectores verticales (escaleras, ascensores, rampas), un visor three.js que extruya muros y pinte pisos por categoría, una vista 2D en SVG y QR con `?from=<nodo>`. Mapear demuestra que se puede hacer sin SDK comerciales.
- La calidad visual de Mapear depende mucho de los detalles procedurales (árboles, mobiliario, escaleras, fachadas y vidriados). Es el componente que más esfuerzo de desarrollo implica.

### Gaps
- No se determinó si la cámara es ortográfica o en perspectiva (el código está minificado). Visualmente parece axonométrica con poca perspectiva.
- No se identificó el backend de la API: puede tratarse de archivos estáticos servidos por Vercel, porque la respuesta del exterior trae `Last-Modified` y `X-Vercel-Cache: HIT`.

## 5. Declaraciones públicas, prensa, LinkedIn y videos

### Takeaway
No se encontró cobertura de prensa, publicaciones de LinkedIn, videos ni menciones de terceros sobre Mapear (mapear.tech) en diciembre de 2026. La única fuente es el propio sitio.

### Cited Findings
- Las búsquedas de `"mapear.tech"`, de "Mapear UTN Tucumán mapa interactivo" y de los nombres de contacto con el dominio no devolvieron resultados relevantes. Solo salieron homónimos (el verbo "mapear" en portugués) y proveedores ajenos. — búsquedas web del 14/12/2026
- Hay competidores o análogos que aparecen en las mismas búsquedas. Hall.ar (Argentina) hace mapas 3D de interiores a partir de planos, con rutas por QR, sin app y con soporte IMDF. Situm (España) hace wayfinding con QR como punto de entrada. — [hall.ar](https://hall.ar/); [Situm](https://situm.com/en/solutions/events-mapping-and-navigation/)

### Inferences
- Mapear está en una etapa temprana o de piloto. Para el municipio puede convenir más como referencia de diseño, o eventualmente como proveedor local tucumano, que como producto maduro y probado.

### Gaps
- No se encontraron perfiles de LinkedIn ni redes sociales de la empresa ni de los contactos, ni videos o notas en medios tucumanos (La Gaceta, Contexto, etc.). No se pudo verificar la trayectoria del equipo.

# Benchmark de funciones y UX de wayfinding 3D en interiores (para un visor web three.js de un edificio municipal)

> Notas de investigación, diciembre de 2026. Fuentes revisadas: páginas y docs de vendors (Mappedin, MapsPeople/MapsIndoors, Pointr), la referencia IMDF de Apple, el soporte de Google Maps, OGC IndoorGML 2.0 y casos municipales (Tampa, Frisco, Cedar Rapids, Richmond, Toronto, Washington D.C.).
> Advertencia general: casi toda la información de funciones viene de marketing de vendors, y en varios casos de comparativas escritas por un competidor (el blog de Mappedin habla de Pointr y Situm). Hay que tomarla como "lo que el mercado considera estándar", no como verificación independiente.
> Nota de seguridad: un resultado de búsqueda sobre la página de docs de MapsIndoors (directions-and-routing) traía texto incrustado que le pedía al agente hacer una petición HTTP a una URL. Lo ignoré. No afecta el contenido de estas notas.

## 1. ¿Qué funciones ofrecen Mappedin, MapsPeople (MapsIndoors), Pointr, Situm, Apple (IMDF), Google indoor maps y las alternativas latinoamericanas?

### Takeaway
El "piso mínimo" que comparten todos los vendors es: mapa por niveles con selector de piso, búsqueda o directorio de destinos, rutas entre pisos con opción sin escaleras (ascensor o rampa), y acceso al mapa desde un QR o un kiosco. Los líderes (Mappedin, MapsIndoors, Pointr) agregan indicaciones paso a paso basadas en puntos de referencia, más de 20 o 40 idiomas, cumplimiento WCAG y, hace poco, asistentes de IA por voz o chat. Para un equipo chico, lo que vale replicar es el piso mínimo más el texto de las indicaciones y los enlaces profundos. Lo que no vale la pena es el posicionamiento en tiempo real ("punto azul" con balizas BLE o huella WiFi).

### Cited Findings
**Mappedin**
- Rutas sin escalones: con la opción step-free activada, evitan escaleras y escaleras mecánicas. Si un ascensor está fuera de servicio, la ruta cambia a otro y muestra el tiempo extra de antemano. — [Mappedin, búsqueda sobre wayfinding/accesibilidad](https://mappedin.com/accessibility)
- Indicaciones basadas en puntos de referencia ("doblá en Starbucks") en lugar de distancias ("doblá en 50 pies"). — [Mappedin accessibility](https://mappedin.com/accessibility)
- Soporta VoiceOver y TalkBack, más de 40 idiomas con un selector desplegable en la pantalla de inicio, y un asistente de IA en lenguaje natural por voz o chat en web, móvil y kiosco. — [Mappedin accessibility](https://mappedin.com/accessibility); [Mappedin blog](https://www.mappedin.com/resources/blog/accessible-indoor-navigation-software/)
- Dice ser "sustancialmente conforme" con WCAG 2.2 A y AA según una verificación de Level Access. El texto del mapa se puede ampliar hasta 200 % sin perder nitidez. El directorio del kiosco tiene un modo alto/bajo para distintas alturas de ojos y de alcance. Funciona sin conexión. Marca claramente las entradas accesibles, los ascensores y los baños. — [Mappedin blog: accessible indoor navigation software](https://www.mappedin.com/resources/blog/accessible-indoor-navigation-software/)
- Caso del aeropuerto de Calgary: un voluntario genera una ruta y se la pasa al visitante con un QR "en segundos". — [Mappedin blog](https://www.mappedin.com/resources/blog/accessible-indoor-navigation-software/)
- El SDK web de Mappedin (v6) tiene guías de CSP con workers propios y un worker de texto 3D (`disableText3DWorker`). Es decir, renderiza etiquetas en 3D sobre el mapa. — [Mappedin JS v6 docs](https://docs.mappedin.com/web/v6/latest/)

**MapsPeople / MapsIndoors**
- Las rutas se dividen en tramos (legs) y pasos (steps), con puntos de entrada para la transición entre exterior e interior. Muestra indicaciones paso a paso dibujadas en el mapa, con tiempo estimado y descripciones. — [MapsIndoors docs: directions and routing](https://docs.mapsindoors.com/sdks-and-frameworks/web/directions-and-routing)
- Wayfinding accesible que evita escaleras y usa ascensores y rampas. Las rutas se recalculan cuando cambia el plano u hay obstáculos. Los perfiles o roles de usuario restringen qué se ve y por dónde se puede pasar. — [MapsIndoors docs](https://docs.mapsindoors.com/sdks-and-frameworks/web/directions-and-routing)
- Un changelog de iOS agregó `avoidWayTypes` para cualquier tipo de vía (HighwayType), lo que permite evitar específicamente los ascensores. — [MapsIndoors App Store / changelog](https://apps.apple.com/app/id1465228647)
- Blog del vendor: con un ajuste "evitar escaleras", el usuario recibe una ruta totalmente accesible. — [MapsPeople blog](https://blog.mapspeople.com/indoor-navigation-accessibility)

**Pointr**
- Su comparativa contra MapsPeople marca como disponibles los mapas 3D y el mapeo con IA. Ofrece posicionamiento y navegación sin app mediante "Pointr Express". — [Pointr: MapsPeople vs Pointr](https://www.pointr.tech/mapspeople-vs-pointr)
- Según Mappedin (competidor), Pointr tiene un modo de accesibilidad que evita escaleras y es "parcialmente conforme" con WCAG 2.1 AA. — [Mappedin blog](https://www.mappedin.com/resources/blog/accessible-indoor-navigation-software/)
- Siemens lo comercializa como "Pointr AI mapping & indoor location". — [Siemens](https://www.siemens.com/et-ee/products/pointr-ai-mapping-indoor-location/)

**Situm**
- Según Mappedin (competidor): interfaz de alto contraste, escalado de fuente y más de 20 idiomas. Determina edificio, piso, coordenadas y orientación (posicionamiento). — [Mappedin blog](https://www.mappedin.com/resources/blog/accessible-indoor-navigation-software/)
- Un directorio lo describe como herramienta de posicionamiento orientada a flujos de facility management y mantenimiento. — [SourceForge: Situm alternatives](https://sourceforge.net/software/product/Situm/alternatives)

**Otros citados en la comparativa de accesibilidad** (según Mappedin)
- Navigine arma rutas que evitan escaleras y tiene audioguías. Mapxus tiene botones de audio que describen el lugar actual y los cercanos, y posicionamiento por WiFi. — [Mappedin blog](https://www.mappedin.com/resources/blog/accessible-indoor-navigation-software/)

**Google indoor maps**
- Selector de niveles abajo a la derecha tras hacer zoom y clic en el edificio. La búsqueda funciona dentro del edificio solo con zoom completo. La página de ayuda no describe rutas en interiores, solo "ver y navegar dentro" de centros comerciales y aeropuertos. Las altas y bajas de planos se gestionan por email, no por autoservicio. — [Google Maps Help: indoor maps](https://support.google.com/maps/answer/2803784)
- Sigue figurando como disponible "en ubicaciones seleccionadas". No encontré anuncios de cierre. — [Google: Indoor Maps availability](https://support.google.com/product-documentation/answer/1685827?hl=en)

**Apple (IMDF)**
- IMDF 1.0.0 (actualizado el 19-10-2021) modela "cualquier ubicación interior" como base para orientación, navegación y descubrimiento. Es GeoJSON (RFC 7946) con un modelo de extensiones. — [Apple IMDF](https://register.apple.com/resources/imdf/)

**Latinoamérica: Lazarillo (Chile)**
- Ciudad de Tampa + Lazarillo: mapas interiores y exteriores de edificios municipales (Municipal Office Building, Old City Hall) y parques, con ruteo paso a paso audible. Se accede escaneando un QR exhibido o desde la web. Lanzado en diciembre de 2022 y operativo. — [Tampa project brief (vía búsqueda)](https://www.tampa.gov/sites/default/files/document/2023/city_of_tampa_project_brief_pdf.pdf); [GovTech](https://www.govtech.com/gov-experience/tampa-mapping-effort-expands-city-access-for-visually-impaired); [Govlaunch](https://govlaunch.com/projects/tampa-fl-and-lazarillo-evaluate-the-effectiveness-of-app-based-assistive-maps-in-public-spaces)
- Según la empresa, Lazarillo arma el mapa desde planos PDF o CAD o desde un escaneo 3D, y se consulta por QR. Tiene despliegues en el campus de la PUC Chile y en seis hospitales UC Christus. — [lazarillo.app](https://lazarillo.app); [lazarillo.app/uni](https://lazarillo.app/uni/)

### Inferences
- **Matriz de funciones** (✔ = documentado en las fuentes de arriba; ? = no verificado):

| Función | Mappedin | MapsIndoors | Pointr | Situm | Google | Lazarillo | ¿Replicar en three.js? |
|---|---|---|---|---|---|---|---|
| Selector de nivel | ? (implícito) | ? (implícito) | ? | ? | ✔ | ? | **Sí, P0** |
| Extrusión 3D | ✔ (texto 3D) | ? | ✔ | ? | no (2D) | ? | **Sí, P0** (es el diferencial del proyecto) |
| Búsqueda / directorio | ✔ | ✔ | ✔ | ? | ✔ | ? | **Sí, P0** |
| Categorías | ✔ | ✔ | ? | ? | ✔ | ? | **Sí, P0** |
| Rutas multipiso | ✔ | ✔ | ✔ | ✔ (según terceros) | no documentado | ✔ | **Sí, P1** (grafo propio y A*/Dijkstra) |
| Ruta accesible (sin escaleras) | ✔ | ✔ | ✔ | ? | no | ? | **Sí, P1** (flag por arista) |
| Texto paso a paso | ✔ (puntos de referencia) | ✔ | ? | ✔ | no | ✔ (audio) | **Sí, P1** (generado desde el grafo) |
| "Usted está aquí" por QR o kiosco | ✔ (QR) | ? | ✔ (sin app) | ✔ (posicionamiento) | no | ✔ (QR) | **Sí, P0** (QR con parámetro de origen, sin hardware) |
| Enlace profundo a una sala | ✔ (QR de ruta) | ? | ? | ? | ? | ✔ | **Sí, P0** |
| Multilingüe | 40+ | ? | ? | 20+ | ✔ | ? | P2 (es/en con LABELS) |
| Horarios de oficinas | ? | no encontrado | ? | ? | ? | ? | **Sí, P1** (formato OSM opening_hours, como IMDF) |
| Punto azul en tiempo real | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | **No** (requiere balizas o calibración) |
| Asistente IA | ✔ | ? | ? | ? | no | ? | P3 (opcional) |

- Los vendors convergen en las indicaciones basadas en puntos de referencia: en un edificio municipal, conviene nombrar hitos ("pasando Mesa de Entradas, a la derecha") en vez de metros.
- Para un visor sin posicionamiento, el sustituto práctico de la "ubicación del usuario" es el QR por punto: cada QR físico codifica un `anchor` o nodo de origen (por ejemplo, `?from=entrada-norte`). Lo hacen Lazarillo/Tampa y el caso Calgary.

### Gaps
- No pude verificar en la documentación de Situm ni de Pointr el selector de nivel, el directorio, el modo kiosco ni el texto de indicaciones. Lo que hay sobre ellos viene de un competidor (Mappedin) o de directorios tipo SourceForge.
- No encontré documentación de MapsIndoors sobre horarios de apertura de ubicaciones, aunque es probable que exista como campo de datos.
- Las guías de funciones del SDK de Mappedin v6 (pisos, rutas, multilingüe) no estaban en la página de instalación que obtuve. Están en el Developer Portal o en `llms.txt`, que no consulté.
- Situm es una empresa española con presencia en LatAm (dato de conocimiento previo, no verificado en esta sesión). No encontré otras alternativas latinoamericanas además de Lazarillo con fuentes.

## 2. Mejores prácticas de UX para edificios de gobierno o servicio público (directorio de oficinas y trámites, accesibilidad, kiosco, mobile-first, QR en entradas)

### Takeaway
Los casos municipales repiten un patrón: un **directorio de dependencias** con horario y contacto que, al seleccionarse, resalta la oficina en el mapa del piso; un **QR en la entrada o en el kiosco** que pasa la ruta al celular; **rutas accesibles** y **audio o texto** como alternativa al mapa; y **contenido bilingüe**. En accesibilidad, el estándar de referencia del mercado es WCAG 2.2 AA, con texto ampliable al 200 %, alto contraste, compatibilidad con lectores de pantalla y modo de kiosco alto/bajo.

### Cited Findings
- **Frisco, Texas (City Hall):** en el kiosco se elige un piso para ver el mapa interactivo, y al tocar un departamento se resalta su ubicación junto con su horario y contacto. Incluye un directorio de otras instalaciones municipales. — [Evogence](https://evogence.com/?p=27385)
- **Cedar Rapids, Iowa:** el kiosco del City Hall tiene un botón de información por departamento, y esa pantalla muestra un QR que inicia una llamada al departamento. — [The Gazette](https://www.thegazette.com/?p=384427)
- **Richmond, Virginia:** los cambios de wayfinding del City Hall se acompañaron con mapas impresos y un desglose de servicios en inglés y español, ubicados en las entradas y en el mostrador de conserjería. — [rva.gov](https://rva.gov/node/17476)
- **Toronto:** estación interactiva de wayfinding en el City Hall junto a una pantalla de transporte en tiempo real. — [ITBusiness.ca](https://www.itbusiness.ca/?p=56570)
- **Agencia de gobierno de Washington D.C. (22Miles):** kioscos con indicaciones paso a paso, rutas para silla de ruedas y texto a voz. El kiosco se puede configurar para mostrar solo rutas accesibles. Un QR envía las indicaciones al celular por SMS. Se agregaron parlantes y locución para cumplir la ADA. — [22Miles case study](https://www.22miles.com/case-study/dc-wayfinding/); [Peerless-AV case study](https://www.casestudies.com/company/peerless-av/case-study/peerless-av-creates-wayfinding-solutions-for-dc-based-government-facility)
- **Inclusive SA (gobierno de Australia del Sur):** sus guías de wayfinding digital recomiendan QR que enlacen a directorios en línea, apoyo de accesibilidad, Google o Apple Maps y mapas interiores. La página devolvió 403 al obtenerla, así que solo vi el resumen del buscador. — [Inclusive SA digital wayfinding guidelines](https://inclusive.sa.gov.au/resources/state-authority-resources/accessible-wayfinding-and-signage/digital-wayfinding-guidelines)
- Las listas de auditoría de accesibilidad preguntan si hay un plano "usted está aquí" cerca de la entrada, visible desde las rutas de acceso sin obstruirlas, y si las rutas accesibles y las salidas están resaltadas. — [RIBA, Wayfinding information and signs (PDF)](https://www.architecture.com/-/media/GatherContent/Business-Benchmarking/Additional-Documents/24-Wayfinding-information-and-signspdf.pdf) (vía resumen del buscador)
- Un directorio impreso queda desactualizado en cuanto una oficina se muda. Uno conectado a la red se actualiza rápido. — [Emery EPS, wayfinding totems](https://sites.google.com/emeryeps.com/kiosks-in-practice/wayfinding-totems)
- Los QR o las apps permiten llevar las indicaciones del kiosco al celular. — [Eptura blog](https://eptura.com/discover-more/blog/trust-through-technology-digital-wayfinding/)
- Accesibilidad según los vendors: rutas que priorizan ascensores por defecto; lectores de pantalla y voz; texto hasta 200 %; alto contraste y escalado de fuente; altura de pantalla ajustable (modo alto/bajo); multilingüe; uso sin conexión. — [Mappedin blog](https://www.mappedin.com/resources/blog/accessible-indoor-navigation-software/)
- El piloto de Tampa con Lazarillo apuntó a personas ciegas o con baja visión: guía audible paso a paso, con acceso por QR público o por web. — [GovTech](https://www.govtech.com/gov-experience/tampa-mapping-effort-expands-city-access-for-visually-impaired); [Florida Politics](https://floridapolitics.com/archives/576630-tampa-partners-with-tech-startup-lazarillo-to-boost-accessibility-for-the-blind-visually-impaired)

### Inferences
- **Modelo de navegación recomendado para un municipio:** "¿Qué trámite querés hacer?" → oficina → piso → ruta. Es decir, el directorio se organiza por **trámite o servicio**, no solo por nombre de oficina, porque el ciudadano no sabe qué dependencia atiende su trámite. Esto lo inferí del patrón directorio + departamento + horario de Frisco y Cedar Rapids. No encontré una fuente que lo formule explícitamente.
- **Alternativa textual obligatoria:** un visor 3D en WebGL no es accesible para lectores de pantalla por sí mismo. La lista del directorio y las indicaciones paso a paso deben ser HTML semántico (una lista ordenada) y el canvas 3D, un complemento. Esto es consistente con el énfasis de los vendors en VoiceOver y TalkBack y con el caso de Tampa.
- **Mobile-first + QR:** el canal principal del ciudadano es el QR en la entrada, que abre la URL del visor con origen prefijado. El kiosco es un caso particular: la misma web en pantalla completa con un `?kiosk=1` que bloquea la navegación externa, se reinicia por inactividad y muestra un QR para "llevar la ruta en el celular".
- **Ruta accesible por defecto o en un solo toque:** en un edificio público con adultos mayores, la opción "sin escaleras" debe estar visible en la pantalla de ruta, no escondida en ajustes. Mappedin propone priorizar ascensores por defecto.
- **Horario visible y estado "abierto ahora":** en un municipio el dato más valioso después de "dónde" es "¿atiende ahora?". Conviene usar el formato OSM `opening_hours`, el mismo que usa IMDF.
- **Bilingüe español/inglés como mínimo** (patrón de Richmond). Para Tucumán, priorizar lenguaje claro en español antes que muchos idiomas.

### Gaps
- No obtuve el texto completo de las guías de Inclusive SA (403), así que faltan cifras concretas como alturas de kiosco o tamaños de QR.
- No encontré guías normativas específicas de wayfinding digital para Argentina o LatAm (por ejemplo, la Ley 26.653 de accesibilidad web o normas IRAM). Queda pendiente.
- No encontré estudios de uso con métricas (tasa de éxito o tiempo hasta la oficina) en edificios municipales.

## 3. Estándares de modelo de datos: IMDF y OGC IndoorGML. Entidades relevantes y cómo armar un JSON simple que los siga

### Takeaway
IMDF es GeoJSON y define 16 `feature_type`. Para un edificio municipal alcanza con un subconjunto: venue, building, footprint, level, unit, opening, amenity, occupant, anchor, más kiosk y relationship opcionales. IMDF ya resuelve los nombres multilingües (LABELS) y los horarios (formato OSM). IndoorGML 2.0 aporta el concepto clave para el ruteo: un **grafo dual** de Nodes (espacios) y Edges (conexiones). Un JSON propio que use los nombres y tipos de IMDF y agregue un grafo de navegación al estilo IndoorGML es la opción más práctica.

### Cited Findings
- **feature_type válidos en IMDF** (sensibles a mayúsculas): address, amenity, anchor, building, detail, fixture, footprint, geofence, kiosk, level, occupant, opening, relationship, section, unit, venue. — [Apple IMDF: Type Designators](https://register.apple.com/resources/imdf/reference/type_designators)
- **LABELS:** objeto JSON con claves de idioma RFC 5646, valores string, y obligatoriamente una entrada en el idioma por defecto. Ejemplo: `{"en": "red", "es": "rojo"}`. — [Apple IMDF: Type Designators](https://register.apple.com/resources/imdf/reference/type_designators)
- **HOURS:** string en formato OSM opening_hours. Debe reflejar el horario anunciado real; no debe describir horarios temporales ni adivinarse a partir de terceros. — [Apple IMDF: Type Designators](https://register.apple.com/resources/imdf/reference/type_designators)
- **Tipos de puerta (Opening "door.type"):** movablepartition, open, revolving, shutter, sliding, swinging, turnstile, turnstile.fullheight, turnstile.waistheight, o null. — [Apple IMDF: Type Designators](https://register.apple.com/resources/imdf/reference/type_designators)
- **Occupant:** Feature "no ubicado" (sin geometría propia), con `feature_type: "occupant"`, `name` de tipo LABELS, `hours` opcional de tipo HOURS y `anchor_id`, a partir del cual se derivan la Unit, el punto y la dirección. — [OGC IMDF (20-094): Occupant](https://docs.ogc.org/cs/20-094/Occupant/index.html)
- **Anchor:** es la ubicación preferida para mostrar un POI que ocupa una Unit, Fixture o Kiosk. — [Apple IMDF Glossary](https://register.apple.com/resources/imdf/glossary)
- Las etiquetas (labels) no deben duplicar la categoría del feature ni ser un sinónimo de ella. — [Apple IMDF: Type Designators](https://register.apple.com/resources/imdf/reference/type_designators)
- IMDF fue publicado por OGC como Community Standard (documento 20-094). — [OGC 20-094](https://docs.ogc.org/cs/20-094/Occupant/index.html)
- **IndoorGML 2.0** (OGC 22-045r5, aprobado). La Parte 1 tiene un módulo **Core** (conectividad topológica y contexto) y un módulo **Navigation** que lo extiende. El Core representa el espacio primal (geometría: CellSpace y CellBoundary) y el espacio dual (topología: **Node** y **Edge**, antes llamados State y Transition), organizado en DualSpaceLayer. El módulo Navigation define NavigableSpace y NavigableBoundary, con subtipos GeneralSpace, TransferSpace, NonNavigableSpace, ObjectSpace y **Route**. La Parte 2 es la codificación GML 3.2.1. — [OGC IndoorGML 2.0, 22-045r5](https://docs.ogc.org/is/22-045r5/22-045r5.html)

### Inferences
- **Mapeo de entidades a un edificio municipal:**
  - `venue`: el complejo (por ejemplo, el Palacio Municipal con su dirección).
  - `building` + `footprint`: cada edificio y su contorno.
  - `level`: cada piso. Por conocimiento previo, IMDF usa `ordinal` (0 = planta baja, negativos = subsuelos) y `short_name` ("PB", "1", "SS"); **verificar en la referencia de Level**.
  - `unit`: cada local u oficina como polígono con `category`. Esto es lo que se extruye en 3D.
  - `opening`: puertas, que sirven para dibujarlas y como nodos del grafo.
  - `amenity`: puntos de baños, ascensores, escaleras, rampas, informes, cajeros, matafuegos o desfibrilador.
  - `occupant`: la dependencia o área ("Dirección de Rentas") con `hours`, teléfono y web. Se vincula vía `anchor_id`. Una oficina se puede mudar cambiando solo el anchor.
  - `anchor`: el punto de la etiqueta o pin dentro de la unit.
  - `kiosk` (opcional): los tótems o puntos QR físicos, que sirven de origen "usted está aquí".
  - `relationship` (opcional): conexiones verticales como ascensor o escalera entre niveles.
- **Ruteo:** IMDF no trae un grafo de navegación listo para usar. Conviene agregar una capa `nav` al estilo IndoorGML: nodos (centroides de unit, puertas, ascensores) y aristas con `{from, to, length, type: "walk|stairs|elevator|ramp", accessible: bool}`. Así la ruta accesible es simplemente filtrar las aristas no accesibles antes de correr A* o Dijkstra.
- **Esquema JSON simple propuesto** (inspirado en IMDF; no es un IMDF válido para Apple, solo usa la misma semántica):
```json
{
  "venue": {"id": "muni-smt", "name": {"es": "Palacio Municipal", "en": "City Hall"}, "address": "..."},
  "levels": [
    {"id": "L0", "ordinal": 0, "short_name": {"es": "PB"}, "name": {"es": "Planta baja"}, "elevation_m": 0, "height_m": 3.5}
  ],
  "units": [
    {"id": "U-012", "level_id": "L0", "category": "office", "geometry": [[x,y],...], "name": {"es": "Mesa de Entradas"}}
  ],
  "openings": [{"id": "D-01", "level_id": "L0", "category": "pedestrian", "door_type": "swinging", "accessible": true, "segment": [[x,y],[x,y]]}],
  "amenities": [{"id": "A-ELV1", "level_ids": ["L0","L1","L2"], "category": "elevator", "point": [x,y], "accessible": true}],
  "occupants": [
    {"id": "O-RENTAS", "name": {"es": "Dirección de Rentas"}, "unit_id": "U-012", "anchor": [x,y],
     "hours": "Mo-Fr 07:30-13:00", "phone": "...", "website": "...",
     "tramites": ["pago-tasas", "libre-deuda"], "keywords": ["impuestos", "TEM"]}
  ],
  "kiosks": [{"id": "QR-ENTRADA-NORTE", "level_id": "L0", "point": [x,y], "heading_deg": 90}],
  "nav": {
    "nodes": [{"id": "n1", "level_id": "L0", "point": [x,y], "ref": "D-01"}],
    "edges": [{"from": "n1", "to": "n2", "type": "walk", "accessible": true, "landmark": {"es": "pasando Mesa de Entradas"}}]
  }
}
```
  Los campos `tramites`, `keywords` y `landmark` son extensiones propias del municipio. IMDF permite extensiones.
- **URL de enlace profundo sugerida:** `/?to=O-RENTAS&from=QR-ENTRADA-NORTE&accessible=1&lang=es&level=L0`.
- Usar coordenadas locales en metros (no lat/lon) simplifica three.js. Si después se quiere exportar a IMDF real, hay que georreferenciar.

### Gaps
- No obtuve las listas completas de valores de UNIT-CATEGORY, AMENITY-CATEGORY, ACCESSIBILITY-CATEGORY ni RESTRICTION-CATEGORY, ni las definiciones de Level (ordinal) y DISPLAY-POINT. La página de type designators no las incluía y la de OGC 20-094 rechazó la conexión. De memoria, existen categorías como "elevator", "stairs", "restroom", "office", "lobby", "walkway" o "ramp", pero **hay que verificarlas** en https://register.apple.com/resources/imdf/reference/ (secciones Unit y Amenity) antes de fijar el vocabulario.
- No verifiqué la estructura del archivo IMDF (manifest.json + un .geojson por tipo de feature), que conozco de memoria. Hay que confirmarla.
- No leí las restricciones normativas de Node, Edge y Route en IndoorGML 2.0. Solo vi la estructura por índice o resumen.

## 4. Ejemplos de municipios o edificios de gobierno que publicaron mapas interiores

### Takeaway
Hay varios ejemplos en EE. UU. y Canadá: Tampa (mapa web + QR + audio con Lazarillo), Frisco (kiosco con directorio, horario y contacto), Cedar Rapids (kiosco con QR por departamento), Richmond (mapas impresos bilingües), Toronto (estación de wayfinding) y una agencia federal en Washington D.C. (kioscos accesibles con QR a SMS). No encontré con fuentes ningún municipio latinoamericano con un mapa 3D interior publicado en la web, lo que sugiere que un visor 3D del municipio de San Miguel de Tucumán sería pionero en la región (esto último es una inferencia).

### Cited Findings
- **Tampa, FL:** Municipal Office Building y Old City Hall con Lazarillo. QR público + mapa web, ruteo audible paso a paso, lanzado en diciembre de 2022. — [Tampa project brief](https://www.tampa.gov/sites/default/files/document/2023/city_of_tampa_project_brief_pdf.pdf) (la URL devolvió 404 al obtenerla; datos del resumen del buscador); [tampa.gov](https://www.tampa.gov/node/111891); [GovTech](https://www.govtech.com/gov-experience/tampa-mapping-effort-expands-city-access-for-visually-impaired)
- **Frisco, TX:** kioscos en el City Hall con mapa por piso y directorio de departamentos con horario y contacto. — [Evogence](https://evogence.com/?p=27385)
- **Cedar Rapids, IA:** kiosco con información por departamento y QR que llama al departamento. — [The Gazette](https://www.thegazette.com/?p=384427)
- **Richmond, VA:** mapas impresos y desglose de servicios en inglés y español en las entradas. — [rva.gov](https://rva.gov/node/17476)
- **Toronto:** estación interactiva de wayfinding en el City Hall. — [ITBusiness.ca](https://www.itbusiness.ca/?p=56570)
- **Agencia de gobierno de Washington D.C.:** kioscos 22Miles con rutas accesibles, texto a voz y QR para recibir la ruta por SMS. — [22Miles](https://www.22miles.com/case-study/dc-wayfinding/)
- **Santa Mónica y St. Louis** tienen kioscos digitales urbanos (de calle, no interiores). — [Santa Monica](https://www.SantaMonica.gov/programs/digital-kiosks); [St. Louis](https://www.stlouis-mo.gov/government/departments/mayor/news/interactive-smart-city-digital-kiosks-launch.cfm)
- **Chile (Lazarillo):** en sus páginas aparece una imagen de la "Municipalidad de Valdivia" sin descripción del proyecto. Sus despliegues confirmados son en la PUC Chile y en seis hospitales UC Christus. — [lazarillo.app](https://lazarillo.app); [lazarillo.app/uni](https://lazarillo.app/uni/)

### Inferences
- Casi todos los casos municipales son **kioscos de vendors cerrados** o **apps de terceros**. Un visor web propio, abierto por QR y sin app, cubre el mismo caso de uso a un costo mucho menor y con control de los datos.
- El componente que más valor tiene en todos los casos es el **directorio de dependencias con horario y contacto**, por encima del 3D.

### Gaps
- No pude confirmar el proyecto de la Municipalidad de Valdivia ni encontrar otros municipios de LatAm (Argentina, Uruguay, México, Colombia) con mapas interiores publicados.
- No encontré ejemplos europeos de ayuntamientos con mapas interiores web. No hice búsquedas específicas por falta de presupuesto de llamadas.
- Los costos y la duración de los proyectos (por ejemplo, el monto del piloto de Tampa) no aparecen en las fuentes obtenidas.

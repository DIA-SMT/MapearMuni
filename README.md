# MapearMuni: mapas 3D de edificios a partir de planos DWG

Herramienta para armar un mapa interior en 3D de un edificio (plantas, buscador de oficinas, recorridos con opción sin escaleras, carteles QR de «usted está aquí») a partir de los planos de AutoCAD. Se pensó para el Palacio Municipal de San Miguel de Tucumán y sirve para cualquier otro edificio.

- **Mapa publicado del Palacio:** https://claude.ai/artifact/R1E7pth8Q7Mhxn8a5May2k
- **Investigación de referencia (mapear.tech y afines):** [reports/Mapear tech mapas 3D interiores.md](reports/Mapear%20tech%20mapas%203D%20interiores.md)

## Cómo está armado

| Carpeta | Qué hay |
|---|---|
| `tools/` | Pipeline en Node (sin AutoCAD ni Python): lectura de DWG, detección de plantas, alineación, armado del `building.json`, empaquetado y servidor local |
| `viewer/index.html` | Visor único (three.js) que lee un `building.json`. Es el mismo para todos los edificios |
| `projects/<edificio>/config.json` | Todo lo propio de cada edificio: capas, plantas, desplazamientos, nombres, ascensores, entradas y correcciones |
| `projects/<edificio>/site/` | Carpeta lista para publicar: `index.html` + `building.json` |
| `data/` | DWG originales (`data/dwg/`), JSON intermedios (`data/json/`) y vistas previas (`data/preview/`). En el repo solo están las vistas previas en PNG: los DWG y los JSON no se suben (ver `.gitignore`); para volver a correr el pipeline hay que copiar los DWG a `data/dwg/` |

El visor no depende del edificio: cualquier `building.json` generado con el pipeline se puede abrir con el botón **Cargar edificio** del mapa publicado, o publicarse como un artefacto nuevo.

## Paso a paso para un edificio nuevo

Requisitos: Node 20 o superior. Una sola vez:

```powershell
cd tools; npm install
```

1. **Leer el DWG.** Copiá los planos a `data/dwg/` y convertilos a JSON:
   ```powershell
   node tools/dwg2json.mjs "data/dwg/MiEdificio.dwg" data/json/MiEdificio.json
   ```
   Imprime las capas y cuántas entidades tiene cada una: sirve para completar `layers` del config.
2. **Encontrar las plantas.** Los planos suelen tener todas las plantas una al lado de la otra en el espacio modelo:
   ```powershell
   node tools/clusters.mjs data/json/MiEdificio.json 3 400
   ```
   Lista cada «isla» de dibujo con su recuadro y los títulos cercanos («PLANTA BAJA», «1° PISO»…). Para mirar una:
   ```powershell
   node tools/render.mjs data/json/MiEdificio.json data/preview/pb.png x0,y0,x1,y1
   ```
3. **Alinear las plantas entre sí.** Compara columnas de dos recortes y devuelve el desplazamiento (agregar `ROT180=1` si una lámina está girada):
   ```powershell
   node tools/register.mjs data/json/MiEdificio.json <recorte PB> data/json/MiEdificio.json <recorte P1>
   ```
   El `dx dy` va como `offset` de esa planta.
4. **Escribir el config.** Partí de `projects/_plantilla/config.json`. `outline` es el rectángulo del edificio en coordenadas de la planta de referencia: lo de afuera (veredas, calles) se descarta.
5. **Armar y revisar.**
   ```powershell
   $env:DEBUG=1; node tools/build.mjs projects/mi-edificio/config.json
   ```
   Deja `data/preview/build_<planta>.png` con cada local coloreado y su nombre. Si dos locales salen unidos, subí `doorClose`; si una capa mete ruido (vigas proyectadas, mobiliario), sacala de `walls`.
6. **Empaquetar y probar.**
   ```powershell
   node tools/package.mjs projects/mi-edificio
   node tools/serve.mjs projects/mi-edificio/site 5178
   ```
   Para que alguien que conoce el edificio nombre las oficinas: `node tools/name-sheet.mjs projects/mi-edificio/building.json pa data/preview/pa_nombrar.png` arma una lámina de la planta con cada local numerado y guarda al lado la tabla número → local (con el punto para `annotations`).

   Para probar recorridos sin navegador: `node tools/test-route.mjs projects/mi-edificio/building.json <id-local> [1]` (el `1` pide ruta sin escaleras).
7. **Publicar** la carpeta `site/` como artefacto, o cargar el `building.json` en el mapa ya publicado.

## Qué hace el pipeline en cada planta

1. Expande bloques y aplana líneas, polilíneas, arcos y sombreados de las capas configuradas.
2. Rasteriza muros (10 cm por celda), descarta giros y hojas de puerta, y rellena el interior de los muros dobles.
3. Cierra los vanos de puerta con una dilatación (`doorClose`) para separar locales, y los vuelve a crecer a su tamaño real.
4. Vectoriza: rectángulos de muro, polígonos de locales (con huecos), huella del edificio.
5. Asigna nombres con los textos de las capas indicadas en `labels`; los títulos grandes quedan como «dependencia» (por ejemplo, Dirección de Rentas).
6. Detecta escaleras y ascensores y los une entre plantas; las cruces de «vacío» se marcan como doble altura.
7. Genera una grilla caminable de 20 cm para el ruteo (A* multipiso en el visor).
8. Saca las puertas de los arcos de giro (bisagra, radio y hoja abierta). En el vano borra la carpintería y, si el muro sigue dibujado (jambas, relleno de muro doble), abre su espesor, para que se pueda pasar.
9. Toma las columnas de las capas `columns` (polígonos cerrados chicos y casi cuadrados).

## Buscar, vistas y recorridos

- **Panel de búsqueda:** buscador, filtros por categoría con la cantidad de lugares y un directorio que se ordena **por área** (dependencia) o **por planta**. Por planta, los locales sin nombre quedan plegados al final de cada piso.
- **Vistas:** un solo selector abajo con **3D** (una planta), **Plano** (vista desde arriba), **Pisos** (todas las plantas apiladas) y **Caminar**. El zoom está aparte, a la derecha, con un botón para volver a ver todo el edificio.
- **Recorridos:** nunca atraviesan muros, vidrios ni barandas, y van por el centro de pasillos y puertas. Si el plano no muestra la puerta de un local, la ruta llega hasta el punto más cercano (a 15 m como máximo) y lo avisa. Las indicaciones juntan los quiebres cortos en un solo giro.

## Vista 3D y modo caminata

- **Aspecto:** luz cálida con sombras, baldosa en oficinas y granítico en circulaciones, zócalos, columnas grises, puertas de madera, frentes vidriados con antepecho, barandas con tapa de mármol en los bordes de la doble altura y cabina en cada parada de ascensor, escaleras con peldaños. Todo se dibuja en el momento; no hay texturas ni modelos externos.
- **Encuadre:** al abrir, al cambiar de vista y con el botón de ver todo, el edificio entra completo en la parte libre de la pantalla (sin el panel ni las botoneras), también en el celular. Las escaleras sin nombre se marcan solo con el ícono para no tapar los nombres de las oficinas.
- **Zoom:** rueda o pellizco hacia el punto señalado, botones + y −, y doble clic para acercarse a un lugar.
- **Caminar:** una persona recorre el edificio. Se mueve con las flechas (↑ ↓ avanza y retrocede, ← → gira) o W A S D (Shift para apurarse); un toque corto avanza un paso, con el joystick en el celular o tocando el piso para ir hasta ahí. Arrastrar sirve para mirar, la rueda acerca y aleja la cámara, y `V` cambia a primera persona. Junto a una escalera o un ascensor aparece el botón para cambiar de planta.
- **Recorrer caminando:** desde una ruta, la persona hace el camino con las indicaciones paso a paso, cambia de planta sola y se puede pausar o acelerar (×1, ×2, ×4).
- **Al caminar**, los muros llegan al cielorraso, hay cielorrasos y artefactos de luz, y las plantas se muestran a su altura real. Así, desde el hall se ve la galería de arriba.
- **Cubierta opcional (`roof` en el config):** por ahora solo existe `vault`, una bóveda sobre un rectángulo (`rect`, en metros del plano), con ventanales altos (`clerestory`) y flecha (`rise`). Es decorativa y solo se ve al caminar.

## Correcciones sin tocar los planos

En el mapa, **Editar datos** permite nombrar locales, cambiar la categoría y cargar trámites, responsables, horario e interno. Los cambios quedan en el navegador; con **Exportar cambios** se copian como JSON. Pegalos en `annotations` del `config.json` y volvé a correr el build: cada cambio está atado a un punto dentro del local, así que sobrevive a una nueva conversión de los planos. Una anotación también puede cambiar la dependencia (`zone`, vacía para sacarla) y guardar nombres viejos en `alt` para que se sigan encontrando. Lo que va en `note` se muestra en la ficha; una nota interna va en `src`.

`rename` corrige nombres tal como vienen del plano (siglas, textos partidos); `connectors` agrega ascensores o escaleras que el plano no tiene en las capas detectadas (con `"replace": true` reemplaza al detectado que esté a menos de 6 m, para fijar dónde arranca y dónde llega); `entrances` define el punto de partida por defecto.

Correcciones de geometría, en metros del mapa:

- `edges`: líneas que se suman como muro antes de separar los locales. Sirven cuando el plano deja un borde abierto, por ejemplo una baranda punteada que hace que un pasillo se confunda con un vacío, o para dividir un local en oficinas nuevas. Con `"glass": true` la línea es un ventanal, y `"sill"` cambia la altura de su antepecho (0,9 m si no se indica).
- `voids`: un punto (`at`) dentro de un local que en esa planta es vacío (doble altura), cuando el plano no lo marca con una cruz.
- `passages`: tramos (`from`, `to`, `width`) donde se borra el muro (o el vidrio) para que se pueda pasar, por ejemplo una puerta que el plano tapa con una línea. Con `"early": true` el muro se borra antes de separar los locales, así dos locales quedan como uno solo (un tabique que ya no existe). Los `edges` se dibujan después de los pasos early: para cambiar un muro por un ventanal, se borra el muro con un paso early y se dibuja el ventanal con un `edges` de vidrio en la misma línea (las puertas van como pasos comunes).
- `stairs`: corrige una escalera detectada (`level`, `at`): `"flights": 2` para dos tramos con descanso, `"up": "+"` o `"-"` para fijar hacia dónde sube a lo largo de su eje, `name` para su etiqueta y `"style": "concrete"` para hormigón gris (si no, mármol claro) y, en las de dos tramos, `"first": "+"` para que el primer tramo salga de la otra mitad (la de coordenada mayor en el sentido transversal). Para una escalera de otra forma (en L, por ejemplo), `path` da su eje desde el primer escalón como lista de puntos y `width` su ancho: cada quiebre es un descanso sobre una columna. El visor arma la losa con los peldaños que dibuja el plano, con barandas de madera.
- `landmarks`: puntos con nombre que no son un local y se buscan como uno más. `"kind": "desk"` dibuja una isla de atención (recepción); `"kind": "readers"` dibuja lectores en la pared, a lo largo de `dir` y `len`; `"kind": "stage"` dibuja una tarima de frente curvo (`face`, `depth`, `width`, `tiers` con la altura de cada escalón). Con `"list": false` no aparece en el directorio.
- En `passages`, `"leaf": true` dibuja la hoja de la puerta, abierta hacia el lado de `to`.

Para saber qué capa dibuja algo en un punto (planta, x, y, radio):

```powershell
$env:PROBE="pa,40,46,0.5"; node tools/build.mjs projects/mi-edificio/config.json
```

## Estado del Palacio Municipal (v1)

- Plantas: subsuelo (−3,15 m), planta baja (±0,00) y planta alta (+3,80), tomadas de *Palacio Municipal Arquitectura.dwg*.
- Nombres de planta baja: capa `TITULOS` de *Palacio Municipal Planta.dwg* (distribución de Rentas y Catastro). Hay que validarlos con cada área, porque esa lámina parece una propuesta de redistribución.
- Planta alta y subsuelo no tienen nombres de oficinas en los planos: los locales salen como «Local PA-n» hasta que se carguen desde el editor.
- El edificio no tiene ascensor (lo confirmó el usuario). *Ascensor.dwg* es un proyecto de ascensor hidráulico que no está construido, así que no se carga. Sin ascensor, el visor no ofrece la opción «Sin escaleras» y avisa cuando un recorrido usa escalera.
- Algunas oficinas no muestran en el plano una puerta hacia la circulación: 11 locales (en planta alta sólo quedan las franjas del borde norte, PA-114 a 118, que parecen techo o terraza; Adm. gral. en planta baja; el cajero se resuelve por la vereda). En diciembre de 2026 se cargaron 24 puertas aproximadas en planta alta (passages con leaf, nota «Puerta aproximada…»): cada local sin entrada se abre sobre la pared más larga que comparte con una circulación o con un local al que ya se llega (data/preview/pa_puertas_aproximadas.png). El recorrido llega hasta el punto más cercano y avisa. Todos los locales tienen recorrido.
- La galería norte de planta alta se separó del vacío del hall con un `edges`, porque el plano dibuja esa baranda con línea punteada.
- Correcciones que marcó el usuario sobre el plano (diciembre de 2026):
  - las puertas de las oficinas del ala norte hacia la galería, las de la fila de arriba hacia las oficinas de abajo, una entre la escalera noreste y la última oficina de esa fila, y una del lateral oeste (`passages`);
  - la escalera del hall, que arranca en el hall de planta baja y llega a la punta este de la galería norte (conector con `replace`);
  - el vacío sobre el hall de entrada: en planta alta no hay piso ahí (`voids`, con su borde en `edges`).
- El ala este de planta alta (pasillo, oficinas y baños sobre el lado este del hall) quedaba afuera porque el recorte del edificio terminaba en el borde del hall. Ahora la planta alta tiene su propio `outline`, más ancho.
- Sigue sin saberse por dónde se entra al pasillo norte (el de arriba de todo) y a las oficinas del ala este: la ruta llega hasta el pasillo de al lado.
- Tercera ronda de marcas del usuario, en planta baja (diciembre de 2026):
  - Nombres nuevos: Mesa de entrada general (antes Compras y Dirección), CES (Dpto. tierras), Cultura (la Secretaría de abajo), SITEC (Dpto. edificación), DITEC (Subdirector informática y Técnicos, ahora una sola oficina), Soporte técnico (Auditoría), Subsec. de Gestión Estratégica de Datos (Programadores) y Comunicaciones (las dos Fiscalización). Los nombres viejos quedan en `alt` para la búsqueda.
  - Atención ciudadana es una oficina nueva con ventanal contra la pared este del hall; la puerta está en la punta sur del ventanal.
  - Recepción (isla) y Control de acceso (lectores de huella en la pared de Grandes contribuyentes) como `landmarks`.
  - La línea entre la Mesa de entradas y el hall no es una pared: se borró.
- Cuarta ronda, la caja de Adm. gral. (marcada sobre un plano limpio de la caja): al oeste un escenario (categoría `event`, «Salón y escenario»); en el medio la oficina de la jefa de personal, que va de punta a punta; al este, de norte a sur, Archivos (nombre provisorio), Dirección IA y Cultura. Archivos y el paso que lleva a Cultura y a Dirección IA tienen puerta al hall este.
- Fotos del usuario (diciembre de 2026): el escenario mira al Hall Central, así que la caja no tiene pared al oeste; se dibuja la tarima (dos escalones con frente curvo, piso negro y borde rojo) y no se camina a través de ella ni de la isla de recepción. La escalera del hall central (junto a la Mesa de entradas, lleva a la planta alta frente a Intendencia) es de hormigón gris con barandas de madera, de dos tramos con el descanso sobre una columna. El ventanal de Atención ciudadana tiene la puerta de madera en la punta sur. El espacio entre la recepción y el escenario se llama Hall Central.
- El antepecho del ventanal de Atención ciudadana es de 1,2 m (estimado de la foto del usuario).
- Planta alta: hay una lámina con los 103 locales numerados para que el usuario diga qué oficina es cada uno (`data/preview/pa_nombrar_oficinas.png`, con la tabla en el `.json` de al lado).
- CISI (diciembre de 2026): lo que el plano llama CISI es el «Pasillo de CISI», abierto hacia el Hall Central por su punta norte; lleva a Comunicaciones y a toda la parte de atrás. Donde estaba la pared de CISI hacia el hall va un ventanal, pegado a las columnas. Falta saber dónde está su puerta.
- SITEC está donde el plano dice Control bancario (el usuario lo corrigió); el local de Dpto. edificación volvió a su nombre del plano.
- Escalera del hall central: el primer tramo sale del lado del hall y el segundo vuelve del lado de CISI, con el descanso al este sobre la columna (fotos 1 y 2). Se borró una línea del plano que la cruzaba.
- Radio Municipal: a la izquierda de la entrada principal, debajo del segundo tramo de la escalera de la entrada (marcado por el usuario sobre el plano). Tiene paredes al norte y al sur, y hacia el pasillo de la fachada un ventanal con la puerta en su punta sur. El plano rotulaba esa zona como «Mesa de entradas generales». El cartel dice «Radio Ciudad FM 87.9» (se encuentra también con esos nombres).
- Escalera de la entrada: un solo tramo recto (corregido por el usuario: no hay vuelta sobre la Radio). Arranca del lado de la fachada y sube hacia el este, por donde la dibuja el plano (path 5;52,55 → 11,2;52,55), y desembarca en la galería de planta alta que da al vacío del hall (paso abierto en x 11,7). En planta alta el plano dibuja los peldaños como un bloque: se borran (passage early), el hueco queda como vacío (voids) separado de la galería por una línea (edges), y la llegada tiene su cartel (landmark escalera-entrada-pa). Los landmarks de categoría escalera se muestran con el cartel azul de escalera. Es maciza, de mármol, con parapetos blancos (`rail: "wall"`), como se ve en el video del recorrido. Se dibuja con `path` en `stairs` y se une a la planta alta con un conector.
- Bajada al estacionamiento: pasando la puerta de la punta noroeste, una escalera baja al subsuelo ancha (2 m) y maciza, pegada al borde sur de la rampa de autos, que ocupa el fondo del estacionamiento del lado de la fachada (confirmado por el usuario sobre el plano del subsuelo). La línea diagonal del plano junto a la rampa no existe y se borró. La rampa y la escalera no están dibujadas en el DWG: se cargan como `landmarks` con `kind: "ramp"` (from abajo, to arriba, width) y `kind: "flight"` (path de abajo hacia arriba, width), y suben hasta la planta de arriba.
- El espacio grande del lado norte quedó como «Pasillo norte» (circulación): al cerrar la Radio, el plano le pasaba el rótulo «Baño».
- Sin entrada conocida: el local bajo el escenario y lo que queda de Adm. gral. en la esquina sureste de la caja.
- Las escaleras se dibujan con peldaños a partir del plano. Las dos de dos tramos (junto a la Mesa de entradas y en el extremo sudoeste) se marcaron con `stairs`; en las de un tramo, hacia dónde suben sale del conector o de dónde hay piso arriba.
- La bóveda de madera del hall no figura en los planos: se modeló a partir de las fotos (diciembre de 2026) como una aproximación visual, igual que los ventanales altos.

## Licencias

La lectura de DWG usa `@mlightcad/libredwg-web` (LibreDWG, GPL) **solo en el armado**: el mapa publicado no lo incluye. El visor usa three.js (MIT) y qrcode-generator (MIT) desde CDN.


## Archivo, Grabadores y SITEC

Llegan hasta el ventanal del hall: no hay pasillo entre el ventanal y las oficinas (indicado por el usuario). Se sacó el frente viejo (passages early partidos para no borrar las paredes nuevas), se extendieron las paredes entre oficinas hasta el ventanal (edges) y las puertas de Archivo y SITEC se mudaron al ventanal. Grabadores, Dpto. edificación, CES y CISI tienen su puerta en el ventanal, al principio de cada frente (posición aproximada); Cultura ya tenía la suya. `noDoors` (`level`, `at` cerca de la bisagra) borra puertas del plano que ya no existen, y `noColumns` (`level`, `at` cerca del centro) borra pilares que no existen: así se sacaron los dos pilares sueltos del medio del hall central (queda el de al lado de la escalera, confirmado por el usuario). Ojo: un passage `early` se vuelve a aplicar después de los edges, así que no tiene que cruzar una pared que se agrega con edges.

## Exterior: veredas, calles y fachada (config «exterior»)

Tomado de fotos del frente sobre 9 de Julio. Todo se describe por lado de la fachada (`side`: west/east/south/north, `line` = coordenada de la fachada en el plano, posiciones `from`/`to` a lo largo, alturas `z0`/`z1` desde el piso de `level`):

- `streets`: vereda de baldosas, cordón, calle con línea de carril y árboles cada `trees` metros (`skip` deja libres tramos, por ejemplo frente a la puerta). La vereda y la calle se ven también en el mapa, con el nombre de la calle.
- `canopy`: marquesina blanca con franja azul (`blue`), «smt.gob.ar», el nombre de la ciudad en texto (no se redibuja el logo oficial), el lema y banderas (`flags`), con baranda arriba.
- `glazing`: frentes vidriados oscuros con perfiles (sólo se ven desde afuera, desde adentro se ve a través).
- `cladding`: chapa acanalada verde oscura; `louvers`: parasoles horizontales con ménsulas; `signs`: carteles chicos (el del cajero).

Lo de altura (marquesina, árboles, parasoles) aparece al caminar; en el mapa quedan las calles. El cajero de la foto es el local que el plano llama «Banco San Miguel» (confirmado): se renombró «Cajero automático» (se encuentra también por «Macro» o «Banco San Miguel»).

**Locales con puerta a la calle** (`annotations[].street`: recorrido por la vereda desde la entrada hasta su puerta): el recorrido llega a la entrada más cercana, sale a la vereda y sigue el tramo indicado; la indicación dice si doblar a la izquierda o a la derecha al salir.

## Interfaz (orden general)

**Vista «Pisos».** Las plantas se muestran separadas (GAP 34 m) y con la cámara más baja, para que no se encimen; cada una lleva un cartel con su nombre (tocarlo abre esa planta) y no se dibujan las veredas ni las calles, que taparían el subsuelo.

**Buscador.** El puntaje pesa más lo que coincide con el nombre o el tipo de local que lo que coincide con el área o las palabras clave; acepta plurales, raíces («estacionar») y un error de tipeo; a igual puntaje van primero los lugares de tu planta. Las entradas (`entrances`) y las escaleras con nombre también se buscan («salida», «escalera del hall») como puntos `nolabel` (su cartel ya lo dibuja el plano). Sin resultados, ofrece Recepción, Atención ciudadana y Mesa de entrada para orientarse. En vista de una sola planta el encuadre usa el contorno de esa planta (`L.bbox`).

**Recorridos entre plantas.** Un recorrido que cambia de planta abre solo la vista «Pisos» y muestra únicamente las plantas que recorre (`allLevels()`, bandera `autoAll`); al cerrar el recorrido o pedir uno de una sola planta vuelve a la vista 3D. La indicación del cambio de planta nombra la escalera («Subí por la escalera de la entrada hasta Planta alta»): usa el `name` del conector o el de la escalera dibujada en alguna de sus puntas.

**Arranque de la caminata.** Al entrar a «Caminar» sin recorrido, si detrás del punto de partida hay menos de 4 m libres (la entrada, el pie de una escalera), el muñeco arranca unos pasos hacia adentro para que la cámara de atrás tenga lugar (`enterWalk`). En celular el aviso de ayuda va debajo del minimapa, sin tapar los botones de vista.

**Minimapa al caminar.** En modo caminata (y en la navegación guiada) aparece un minimapa redondo con la planta vista desde arriba: flecha con tu posición y hacia dónde mirás, el recorrido en azul, el destino en amarillo y la «N» del norte real (según `geo`). Tocarlo alterna entre ver los alrededores (19 m) y toda la planta. La planta se dibuja una vez por nivel en un lienzo aparte (`miniBase`) y cada cuadro copia el recorte (`drawMini`).

**Panel plegable.** El panel arranca plegado: sólo se ve el buscador con el botón ☰ y el mapa ocupa toda la pantalla (el encuadre usa todo el ancho). Se abre con ☰, al tocar el buscador o cuando hay algo que mostrar (una ficha, un recorrido); se pliega con ☰, con Escape o al tocar el mapa estando en el inicio. En el celular es la hoja de abajo reducida al buscador.

- **Encabezado limpio**: «Editar datos» y «Cargar otro edificio» están en el menú «⋯» (son herramientas de administración). En modo edición aparece «Terminar edición» en amarillo.
- **Inicio**: «Partís desde …» con «Cambiar», **accesos rápidos** (Mesa de entradas, Atención al público, Baño más cercano, Estacionamiento; cada uno aparece sólo si existe en el edificio) y el directorio. «Baño más cercano» y «Mesa de entradas» eligen el más cercano por recorrido real, no en línea recta.
- **Categorías** en una sola fila deslizable (rueda del mouse o dedo), sólo en el inicio y en los resultados.
- **Nombres repetidos** (varios «Despacho», «Cultura»…): en la lista, la búsqueda, la ficha y el recorrido muestran «Junto a …», la vecina más cercana de nombre único (distinta para cada uno del grupo). Plano numerado para nombrarlos: `data/preview/pb_nombres_repetidos.png`.
- **Ficha**: una acción principal (Cómo llegar) y tres chicas (Compartir, Estoy acá, Cartel QR).
- **Recorrido**: destino como título, «Desde … · cambiar», resumen «~N min · M m», Iniciar + Ver animado, pasos, Invertir/Compartir.
- En la compu el panel mide lo que su contenido; al caminar se reduce al buscador («Mostrar el panel»). En el celular la hoja de abajo tiene una manija para achicarla.

## Navegación guiada (estilo GPS)

Desde la ficha de un local: «Cómo llegar» → **Iniciar**. El visor pasa a modo navegación:

- **Línea azul** sobre el piso (cinta con borde blanco y flechas que avanzan); lo ya caminado queda gris. Aro azul y cartel «Destino» en la llegada.
- **Cartel de arriba**: la próxima maniobra con flecha, distancia («12 m», «Ahora») y referencia («a la altura de Archivos»), más la siguiente («Luego»). Escaleras y ascensor también son maniobras.
- **Tarjeta de abajo**: minutos, metros que faltan y hora de llegada; «Desde … ›» para cambiar la partida; cámara desde arriba (por defecto, sin las plantas de encima y con muros cortados) o de persona; voz (speechSynthesis, es-AR, apagada por defecto); «Sin escaleras» si hay ascensor.
- **Cómo se mueve tu posición**: «Teclado / Me muevo» (flechas, W A S D, joystick o tocar el piso: el visor proyecta tu posición sobre el recorrido y **recalcula** si te alejás más de 3 m por 1,5 s), «Mis pasos» (solo celulares: el acelerómetro cuenta pasos y cada paso avanza ~70 cm sobre el recorrido; botones −3 m / +3 m para corregir) y «Simular».
- Al llegar al final de un tramo cambia de planta solo; al final, tarjeta «Llegaste» con «Terminar» y «Ver la ficha».
- **Punto de partida**: cartel QR (`#desde-<id>`), entradas, «Estoy en…» (buscar una oficina) o «Marcar en el mapa».

### GPS (ubicación real)

El plano está calzado sobre el mapa: `config.json → geo` = un punto del plano con su latitud/longitud y el giro del plano respecto del este. Para el Palacio salió del contorno del edificio en OpenStreetMap (way 158668794, esquina 9 de Julio y Lavalle): las cuatro esquinas del plano caen a menos de 0,5 m de las del contorno. El build lo copia a `building.json → geo`.

- **«Usar mi ubicación»** (en «¿Dónde estás?»): si estás afuera o el error es mayor a 35 m, parte desde la entrada más cercana; si estás adentro, desde el punto que da el GPS en el piso que estás mirando (el GPS no sabe el piso).
- **Modo «GPS» en la navegación**: cada lectura se proyecta sobre la línea azul y da una meta. Sin pasos, el muñeco camina hacia esa meta; con pasos (celular), los pasos mandan y el GPS corrige de a poco. Lecturas con error > 45 m se ignoran («señal débil»). Tres lecturas seguidas a más de 15 m de la línea con buena señal recalculan desde ahí. Círculo celeste = dónde dice el GPS que estás y con cuánto error.
- Adentro el GPS erra 10 a 40 m: alcanza para saber por qué lado del edificio vas, no la oficina exacta. Dentro de un iframe el navegador puede negar el permiso; el visor avisa y vuelve a «Manual».

Para otro edificio: buscar su contorno en OpenStreetMap y elegir una esquina del plano, su lat/lng y el giro del lado del plano que corresponde.

Pendiente: brújula para orientar el mapa y carteles QR en pasillos para corregir la posición.

Prueba local: `__dbg.sim(n)` avanza n cuadros (solo en localhost), útil con el panel del navegador oculto.

## Teclas al caminar

↑ ↓ o W S avanzan y retroceden; ← → o A D giran (el giro arranca suave y acelera si se mantiene la tecla); Q E se corren de costado; Shift apura el paso. Antes A y D se corrían de costado (pedido del usuario: girar con las teclas). W A S D Q E se leen por la posición de la tecla (`e.code`), así andan con Bloq Mayús; al entrar a caminar se suelta el foco del buscador para que las letras no escriban ahí.

Pasar por las puertas: los vanos son ~12 cm más anchos que en el plano (`doorWiden`, del lado del picaporte; las puertas de config también) y el vano se limpia de restos de muro o vidrio a menos de 45 cm de la hoja. Al caminar, el muñeco choca con un radio de 12 cm (antes pedía tres celdas libres de 20 cm y se trababa) y, si va contra una jamba, se corre solo hacia el hueco. La cámara de atrás se acerca enseguida cuando hay una pared atrás pero vuelve a alejarse despacio, sin saltos. Prueba: `scratchpad/door_sim.mjs building.json` camina con la misma lógica por cada puerta desde los dos lados (744 de 761 intentos pasan; antes 537 de 715).

Puertas aproximadas en la planta alta: las oficinas vidriadas que dan a la galería del hall (PA-47, 48, 55, 56, 57 al sur; PA-67, 70, 73, 74, 78 al este) no tenían entrada en el plano; llevan una puerta al principio del frente, como en PB.

## Borde del vacío en la planta alta y control de acceso

El plano dibuja el borde del vacío de PA con dos líneas a medio metro: la de adentro es la baranda de cemento y la de atrás no existe, así que se borra con passages (lados sur, este y norte), igual que un tramo de baranda que quedaba en el aire entre los dos vacíos del oeste. El control de acceso (frente de VIP Grandes contribuyentes) es sólo una pared con los lectores de huella: está en `glazeFronts.except` para que no se vuelva vidrio, y el visor ya no dibuja la franja azul ni el estante.

## Ver el hall desde la planta alta

Con una sola planta a la vista, si esa planta tiene vacío (doble altura) el visor muestra también la planta de abajo, a su altura real, así por el hueco se ve el hall central con la caja y el escenario en vez de un plano liso. Las etiquetas y los clics siguen siendo sólo de la planta elegida.

## Frentes vidriados y baranda del vacío

`glazeFronts` en el config (`levels`, `except` con puntos, `maxCells`): los tabiques de hasta `maxCells` celdas (0,1 m cada una) entre una oficina y un pasillo o hall se dibujan como frente vidriado, con antepecho y vidrio. `extra` (`level`, `rect`) sirve para un frente que en el plano es una pared gruesa o doble: se borra todo el espesor y queda una línea de vidrio al medio, respetando los vanos de las puertas. En el Palacio, todas las oficinas de planta baja y planta alta tienen frente vidriado salvo la Dirección de IA (indicado por el usuario). El borde de las galerías hacia el vacío del hall es una baranda de cemento, una media pared de 1 m.

## Recorridos habituales

`preferred` en el config: tramos (`level`, `path`, `width`, `factor`, por defecto 0,55) donde caminar cuesta menos. La ruta los prefiere cuando hay más de un camino, sin bloquear nada. En el Palacio, el recorrido a la caja de Adm. gral. va por el frente de la jefa de personal y sube por el lado este de la caja hasta la puerta de la Dirección de IA (indicado por el usuario).

## Ruteo por el medio

El ruteo cobra más caro caminar cerca de un muro, hasta 1 m (`WALLC` en el visor), y los tramos rectos no se arriman a menos de 0,8 m cuando el lugar lo permite. Así el recorrido a pie va por el medio de los pasillos y no pegado a las paredes.

## Video de referencia

El usuario grabó el recorrido a pie del estacionamiento a la Dirección de IA (diciembre de 2026). Pasa por la escalera de la rampa, el pasillo de la fachada, la escalera de la entrada, la Radio, el hall de entrada, el control de acceso, el hall con la bóveda y el escenario, el hall central y la caja de Adm. gral., donde se entra a la Dirección de IA por la puerta este de la caja, a la altura de la Dirección (confirmada por el usuario). Sirvió para el panel del control de acceso (franja azul y estante bajo los lectores), las barandas macizas de las escaleras y el ancho de la bajada. Para sacar cuadros de un video sin ffmpeg: servir la carpeta con `tools/serve.mjs` (admite rangos) y dibujar cuadros de un `<video>` en canvas desde el navegador.
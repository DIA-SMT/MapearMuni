# MapearMuni: mapas 3D de edificios a partir de planos DWG

Herramienta para armar un mapa interior en 3D de un edificio (plantas, buscador de oficinas, recorridos con opción sin escaleras) a partir de los planos de AutoCAD. Se pensó para el Palacio Municipal de San Miguel de Tucumán y sirve para cualquier otro edificio.

- **Mapa publicado del Palacio:** https://claude.ai/artifact/R1E7pth8Q7Mhxn8a5May2k
- **Investigación de referencia (mapear.tech y afines):** [reports/Mapear tech mapas 3D interiores.md](reports/Mapear%20tech%20mapas%203D%20interiores.md)

## Cómo está armado

| Carpeta | Qué hay |
|---|---|
| `tools/` | Pipeline en Node (sin AutoCAD ni Python): lectura de DWG, detección de plantas, alineación, armado del `building.json`, empaquetado y servidor local |
| `viewer/index.html` | Visor único (three.js) que lee un `building.json`. Es el mismo para todos los edificios |
| `projects/<edificio>/config.json` | Todo lo propio de cada edificio: capas, plantas, desplazamientos, nombres, ascensores, entradas y correcciones |
| `projects/<edificio>/site/` | Carpeta lista para publicar: `index.html` + `building.json` |
| `data/` | DWG originales (`data/dwg/`), JSON intermedios (`data/json/`) y vistas previas (`data/preview/`). En el repo están los DWG y las vistas previas en PNG; los JSON intermedios no se suben porque pesan demasiado (ver `.gitignore`) y se regeneran con `tools/dwg2json.mjs` |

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
- `voidWalls`: rectángulos (`rect`) donde la pared que da a un vacío es entera. Sin esto, lo que rodea un vacío se dibuja como baranda, a media altura.
- `landmarks` con `kind: "stall"`: puesto con una persona sentada. `table` y `cabinet` son rectángulos, `seat` la silla, `face` hacia dónde mira (radianes), `block` lo que no se puede pisar y `at` dónde se para el público. Con `person` se cambian los colores de la persona. Al caminar, sigue con la mirada a quien pasa, lo saluda y después acomoda unas cajitas (`items: false` las saca).
- `landmarks` con `kind: "host"`: persona de pie que recibe a quien llega. `at` y `face` (radianes) dicen dónde se para y hacia dónde mira, `zone` es el rectángulo desde donde ve a la visita (así no saluda a través de las paredes), `block` lo que no se puede pisar y `name` el cartelito que aparece arriba al acercarse. Con `person` se cambian ropa, pelo y colores. Se da vuelta hacia la visita, saluda, la invita a pasar y conversa con las manos.
- `landmarks` con `kind: "planter"` (maceta: `shape` `square` o `round`, `h`, `r`, `plant` `big` o `fine`) y `kind: "stones"` (cantero con piedras: `rect`, `h`). Con `block` se marca lo que no se puede pisar y con `list: false` no salen en el buscador.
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

La lectura de DWG usa `@mlightcad/libredwg-web` (LibreDWG, GPL) **solo en el armado**: el mapa publicado no lo incluye. El visor usa three.js (MIT) desde CDN.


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

**Celular vertical.** El encuadre usa todo el ancho de la pantalla y ubica el edificio debajo de las botoneras; los carteles cuyo punto está a la vista se corren para no cortarse en el borde.

**Compartir.** En celular abre la hoja de compartir del sistema (`navigator.share`); si no hay, copia el enlace; y si tampoco se puede copiar (permiso negado), deja el enlace a la vista y seleccionado en la ficha.

**Búsqueda por área.** Si lo buscado nombra una sola dependencia («rentas», «catastro»; `zoneMatch`), los resultados abren con una tarjeta del área (cuántos lugares y en qué planta), sus locales se pintan de celeste en el mapa (`hiZone`, `mats.zone`) y sus carteles tienen prioridad. A igual puntaje van primero los lugares de atención al público (`pubRank`).

**Encuadre del recorrido.** Un recorrido dentro de una sola planta se encuadra sobre el recorrido (con 7 m de aire y un mínimo de 26 m), no sobre toda la planta. Con el panel abierto en pantallas anchas, los carteles no quedan debajo del panel.

**Al salir de la navegación guiada.** «Terminar» vuelve a mostrar la planta entera y la «X» vuelve al recorrido completo (antes la cámara quedaba cerca, sobre el muñeco). Al caminar no se muestran los carteles a menos de 1,7 m del muñeco, para no taparlo.

**Árboles de la vereda.** Se ven también en las vistas 3D y Plano, al 55 % del tamaño (`TREE_K`) para no tapar el edificio; al caminar van a tamaño real y en «Pisos» se ocultan junto con veredas y calles.

**Marquesina y banderas.** La marquesina de la entrada (con su cartel) y las banderas se ven también en las vistas 3D y Plano, para ubicar la puerta de un vistazo (`L.both`); en «Pisos» y en la navegación vista desde arriba se ocultan.

**Cámara en la vereda.** La grilla transitable termina en la fachada, así que afuera la cámara no tenía dónde retroceder y quedaba pegada al muñeco, dentro de la marquesina. Ahora las veredas y calles de `exterior.streets` cuentan como aire libre para la cámara cuando el muñeco está afuera (`L.open`), y debajo de la marquesina la cámara no sube más que su losa.

**Cámara en lugares chicos.** Cuando no hay lugar para retroceder (un local chico, el cajero, junto a la puerta), la cámara sube y además inclina la mirada hacia abajo en proporción (`tight`), así el muñeco sigue en cuadro visto desde arriba.

**Campo de visión al caminar.** `walkFov()` abre el campo de visión en pantallas angostas (celular vertical: de 60° a hasta 78°, para ver puertas y pasillos a los costados) y suma hasta 14° en lugares chicos. En la navegación guiada en vista de persona, `resize()` corre el encuadre hacia arriba según lo que tapan la tarjeta de abajo y el cartel de arriba, así el muñeco no queda debajo de la tarjeta.

**Menú plegado (escritorio).** Con el panel plegado queda solo el buscador arriba a la izquierda, así que no hay columna que esquivar: `resize()` no corre el centro de la vista y la barra de vistas y los avisos (`#views`, `#hud`) van al centro de la pantalla (`body:has(#panel.min)`). Al desplegarlo vuelven a centrarse en la zona libre.

**Teclado y lector de pantalla.** Los carteles del mapa no entran en el orden de Tab (`tabIndex = -1`): lo mismo está en el buscador y el directorio, y así se llega al buscador en tres Tab en vez de pasar por decenas de carteles. Desde el buscador, ↓ y ↑ recorren los resultados y Enter abre. Al abrir una ficha o un recorrido con el teclado, el foco pasa a «Volver» en vez de perderse. El lienzo 3D se anuncia como imagen con una descripción.

**Encuadre en celular con el menú abierto.** En vertical, `frameView` prueba dos zonas libres (debajo de las botoneras a todo el ancho, y la de arriba a la izquierda de los pisos) y se queda con la que deja el mapa más cerca; así, con el menú abierto, el mapa queda centrado entre la barra de vistas y el panel en vez de pegado abajo.

**Detalles de encuadre.** La inclinación de la cámara al caminar empieza de a poco desde los 3 m de lugar atrás (antes 1,8 m), así el muñeco entra entero también con la cámara a media distancia. Un nombre de calle que quedaría cortado contra el borde no se dibuja. En escritorio, con el menú plegado, el aviso de cómo caminar va centrado debajo del buscador.

**Frentes de oficina según las fotos (`fronts`).** El frente común es antepecho blanco y vidrio hasta arriba. Cuando una oficina se ve distinto, se la declara en `fronts` del config con un punto adentro del local y un estilo: `{ "level": "pb", "at": [x, y], "style": "madera" }`. Los estilos están en `FRONTS` del visor: `madera` (marco oscuro, paños bajos de madera y banderola), `antepecho` (antepecho blanco de material y ventanas de marco oscuro), `caja` (caja blanca suelta en el hall, ventanas blancas y faja ciega arriba) y `muro` (pared alta con una franja de ventanas). Opcionales: `frost` (`"transom"` o `"all"`, vidrio esmerilado), `counter` (mostrador sobre el antepecho) y `sign` (un paño esmerilado con letras: `text`, `from`, `to`, `face`, `panels`; solo texto, sin logos). El visor reparte cada vidrio por tramos y le da a cada tramo el estilo del local con estilo que tiene pegado (a menos de 0,6 m). Un frente `extra` de `glazeFronts` ya no tapa las puertas de `passages` con `leaf`. Los ids de los locales (`pb-046`) se numeran en el orden en que el build los encuentra: si se agrega o se parte un local, los siguientes cambian de número; por eso el config ubica todo por punto y no por id.

**Escalones sueltos (`landmarks` con `kind: "steps"`).** Para un desnivel chico dentro de una planta: `at` (centro), `dir` (hacia dónde suben), `len`, `width` y `n` (cantidad). Se dibujan bajitos y la persona pasa por encima, porque el piso de atrás no se levanta. `noDoors` saca la hoja de una puerta del plano pero deja el vano: si la puerta no existe, hay que cerrarlo con un `edges`.

**Zonas que no se arman como local.** Un local necesita un lugar libre de unos 1,4 m de ancho; un pasillo más angosto o un baño lleno de tabiques quedan sin local (se ven en blanco y no tienen nombre). `PROBE_ROOM="pb,x,y" node tools/build.mjs …` dice en qué quedó un punto, y `PROBE="pb,x,y,radio"` lista las capas del DWG que hay cerca. Para un baño así se limpia el interior con un `passages` `early` ancho y se sacan las puertas de los boxes con `noDoors`. Una mesa redonda indicada por alguien del edificio va como `landmarks` con `kind: "table"` (`at`, `d` diámetro, `list: false`).

**Paños ciegos y ventanillas.** Un tabique fino entre una oficina y el hall se convierte solo en frente vidriado; si en la realidad es un paño ciego, el `edges` lleva `"solid": true`. El estilo de frente `ventanilla` (paños bajos blancos, marco oscuro, banderola de vidrio; con `counter` suma el mostrador) es el de la Mesa de entrada general, y su `sign` con `"even": true` escribe todas las líneas del mismo tamaño. Ojo con `noDoors`: saca toda puerta a menos de 0,6 m del punto.

**Una oficina en varios locales.** Si dos o más locales vecinos están anotados con el mismo nombre (y la misma área), el visor los trata como una sola oficina: un renglón en el buscador y el directorio, un cartel, se pintan juntos y la ficha suma los metros. **Puertas que no son de madera:** `doorStyles` con un punto en la bisagra y `style` `"blanca"` o `"vidrio"`. **Pasillos angostos:** `fill` con `at` (un punto del tramo sin local) e `into` (un punto del local vecino al que se suma).

**Bloques macizos y frentes acotados.** `solids` (`level`, `rect`) rellena un rectángulo como pared maciza; conviene que no pase de 1,2 m de ancho. En `fronts`, `only: [x0, y0, x1, y1]` limita qué vidrios toman ese estilo (sirve cuando un local toca frentes de otros), el estilo `aluminio` es vidrio casi de piso a techo con marco blanco, y `sign.size` fija el tamaño de letra. Un tabique entre dos locales no se vidria solo: se pide con `glazeFronts.extra`.

**Puertas y vanos.** Para cada puerta el build busca las dos jambas y guarda el vano en `frames`; el visor le pone marco, picaporte y, arriba, banderola de vidrio (en un frente vidriado) o dintel (en una pared, solo al caminar). En un `passages` con `leaf`, `from` y `to` son las dos puntas del vano a lo largo del muro: la hoja se acomoda sola, con la bisagra en una jamba y abriendo hacia el local más chico. En `doorStyles`, `at` es el centro del vano. El build tarda unos 5 segundos; si imprime «puerta sin vano», a esa puerta le falta una jamba.

**Puertas dobles y entrada principal.** El build reconoce una puerta doble cuando dos arcos del mismo radio se tocan en la punta: las dos hojas cierran una contra la otra y comparten el marco. Si el plano no dibuja una de las jambas, usa el largo de la hoja. La entrada usa `doorStyles` «templado» (hoja de vidrio sin marco, con barral) y `fronts` «vidriera» (paño de piso a techo sobre zócalo). La vidriera que se ve desde la calle va aparte, en `exterior.glazing`: si se mueve la entrada, hay que correr también esos tramos.

Los dos costados de la entrada son todo vidrio, sin pared detrás, y pasando el pilar norte siguen ventanas sobre una pared baja (`glazeFronts.extra`). En `exterior.glazing`, `clear: true` hace que desde la calle se vea el interior.

**Carteles de oficina.** El visor pone un cartel con el nombre arriba de cada puerta que lleva a una oficina con nombre, del lado del pasillo (`buildPlates`). Sale de los nombres cargados: si se corrige un nombre, el cartel cambia solo. Una oficina sin puerta en el plano se agrega en `plates`: `of` es un punto adentro, `at` el punto de la pared y `face` hacia dónde mira.

**Escaleras.** Se arman por tramos (`flightParts`, `landingParts`, `railParts`): peldaños con nariz, losa lisa por debajo, descanso donde el plano deja un hueco grande entre peldaños y baranda de madera. En `stairs`, `steps` fija cuántos peldaños lleva cada tramo y `words` las palabras pintadas en las contrahuellas, de abajo hacia arriba.

**Pilares y paredes pintadas.** `noColumns` saca un pilar del plano que no existe en el edificio (un punto cerca del centro). `paint` pinta la parte de los muros que cae en un rectángulo (`rect`, `color`) hasta la altura del frente; arriba sigue la faja blanca. En `glazeFronts.extra`, `"joins": true` estira los tabiques hasta la línea del frente para que no quede un hueco en el encuentro.

**Cámara y escaleras al caminar.** Al cruzar una puerta la cámara baja por debajo del dintel y después queda del mismo lado que la persona (`gate` y `camLow` en `walkCamera`). El botón de subir o bajar por una escalera sólo aparece si se llega caminando hasta ella, no a través de una pared (`stepsTo`). Los locales con otra planta encima tienen cielorraso propio, salvo los de doble altura o con escalera.

**Cambiar de planta caminando.** Los botones de planta no cortan la caminata: se sigue en el lugar transitable más cercano de la planta elegida (`walkToFloor`, `roomySpot`). Si había una guía en marcha, se corta y se avisa. `exterior.slabs` dibuja el borde de una losa que sobresale sobre la vereda.

**Animaciones.** Todo lo que se mueve pasa por `fxTick` y respeta «reducir movimiento» del sistema.
- *Persona* (`animAvatar`): cuerpo articulado; el pie que apoya queda clavado en el piso y la pierna se acomoda sola. La zancada sale de la velocidad.
- *Escaleras* (`takeStairs`, `climbTick`): se suben escalón por escalón; el recorrido (`L.ways`) sale de los mismos tramos con que se dibujan. Donde la losa de arriba no tiene hueco, esa parte se funde. `openLandings` corta la baranda y el piso donde llega una escalera que sale al vacío; en la grilla, 3 = aire.
- *Puertas* (`doorsTick`): abiertas en el plano y en 3D; al caminar están cerradas y se abren cuando el camino las cruza.
- *Vistas* (`lvStart`, `flyTo`): la planta elegida levanta sus muros, «Pisos» separa el edificio y al entrar a caminar la cámara baja planeando.
- *Recorrido* (`routeTick`): la línea se dibuja sola hasta el destino, que se marca con ondas y, al caminar, con una columna de luz.
- *Viento*: árboles y banderas; con el mapa quieto no se redibuja, para no gastar batería.

**Sala de reuniones y Planeamiento (28 de diciembre de 2026).** Marcado por el usuario: a la Sala de reuniones se entra desde el pasillo de atrás (puerta en su pared sur). Jefe CISI ya no existe; la pared del pasillo sigue derecho y ese espacio es parte de la Subdirección de Planeamiento y Presupuesto.

**Huecos de piso (config `openings`).** Por donde pasa una escalera o una rampa se corta la losa: `rect` es el hueco, `walk` la parte que no se pisa (si es menor), `keep` las orillas por donde se sale (n, s, e, o; ahí no va baranda), `parapet` pone parapeto en vez de baranda de madera. Con `under: true` no hay hueco: marca el pie de una escalera, que no se atraviesa. La construcción los resta de la grilla (valor 3 = aire). La escalera del sudeste es de ida y vuelta y la bajada al estacionamiento termina frente a la puerta doble, según las líneas del DWG.

**Celular.** Parado (hasta 760 px de ancho) el buscador va abajo; acostado (hasta 520 px de alto) va al costado y, al navegar, el cartel de indicaciones y la tarjeta quedan a la izquierda con el mapa libre a la derecha. Los nombres del mapa no se dibujan cuando quedarían tapados por el minimapa o una botonera.

**Losa.** Cada planta trae `slab`: los rectángulos de piso que no son local ni vacío (debajo de los muros y en recovecos). Con eso se cierra el cielorraso de la planta de abajo. Los conductos (un rectángulo chico con una diagonal) se arman macizos.

**Estacionamiento a triple altura.** Sobre el estacionamiento no hay piso de planta baja: se ve desde el subsuelo hasta el techo de la planta alta (indicado por el usuario, diciembre de 2026). Son tres `openings` en planta baja y un vacío en planta alta con `"walls": true`, que indica que lo rodean paredes enteras y no la baranda de una galería. En la vista 3D, por los huecos se ven todas las plantas de abajo (`peeksOf`). La entrada de autos sobre 9 de Julio va abierta: en el plano es un portón de dos hojas. La salida es por Lavalle, por la franja del lado este, con una rampa igual (indicado por el usuario; el largo se copió de la de entrada). Esa franja queda fuera del rectángulo de `outline` y se suma con `also` en el nivel: una lista de rectángulos `[x0, y0, x1, y1]` en metros del mapa.

**Lugares para autos.** Las capas del rol `bays` (en el Palacio, `COCHERAS`) se pintan como líneas amarillas en el piso y en el minimapa. No se dibujan los lugares que pisan una rampa: el plano trae 42 y se ven 37. El build avisa cuántos saltea.

**Rampas caminables.** En modo Caminar se baja y se sube por las rampas (`landmarks` de tipo `ramp`) con las teclas, el joystick o tocando la rampa o el piso del otro lado; en la mitad cambia la planta. Los recorridos no las usan: son para autos y muy empinadas (cerca del 20 %). `outdoor` acepta varias veredas; en el Palacio, 9 de Julio y Lavalle.

**En el celular.** El visor baja solo el detalle (puntos por píxel) si los cuadros vienen lentos, y lo recupera si el equipo da. Con la persona quieta en modo Caminar dibuja a unos 20 cuadros por segundo para gastar menos batería. Mientras guía un recorrido pide que la pantalla no se apague (Wake Lock), si el navegador lo permite.

**Indicaciones.** El listado de pasos y la guía salen de la misma lista (`routeMans` en `viewer/index.html`): giros, escaleras, oficinas por las que hay que pasar y de qué lado queda la puerta de destino, según hacia dónde mira la puerta. Las referencias («a la altura de…», «pasando…») son sólo lugares que se ven desde ahí, sin paredes en el medio, y no se repiten en giros seguidos. Salen de los nombres cargados: si se corrige uno, cambian solas.

**Oficinas ajenas.** Para el ruteo, cruzar una oficina con nombre que no es la de salida ni la de llegada cuesta 6 veces más (`CROSS` en `viewer/index.html`). Así se va por el pasillo cuando la oficina tiene puerta propia, aunque sea un poco más largo, y sólo se pasa por otra oficina si no hay otra entrada.

**Fila norte de oficinas.** De la Mesa de entrada general a Habilitación, las oficinas llegan hasta la línea de columnas (y 56,65) y no hasta y 50 como en el plano (indicado por el usuario, diciembre de 2026). El fondo es pared ciega, sin ventanas (confirmado por el usuario). El espacio que queda detrás de los dos baños se sumó a Planeamiento y a Habilitación; es un supuesto.

**Vereda y vacíos.** `outdoor` marca un rectángulo de vereda por el que se puede caminar; sirve para llegar a locales que sólo dan a la calle, como el cajero. Los `voids` de la planta más alta llevan techo a la altura de esa planta en el modo caminata (el hall no, porque tiene la bóveda). Un local que en realidad es macizo se rellena con `solids`.

**Buscador.** El puntaje pesa más lo que coincide con el nombre o el tipo de local que lo que coincide con el área o las palabras clave; acepta plurales, raíces («estacionar») y un error de tipeo; a igual puntaje van primero los lugares de tu planta. Las entradas (`entrances`) y las escaleras con nombre también se buscan («salida», «escalera del hall») como puntos `nolabel` (su cartel ya lo dibuja el plano). Sin resultados, ofrece Recepción, Atención ciudadana y Mesa de entrada para orientarse. En vista de una sola planta el encuadre usa el contorno de esa planta (`L.bbox`).

**Recorridos entre plantas.** Un recorrido que cambia de planta abre solo la vista «Pisos» y muestra únicamente las plantas que recorre (`allLevels()`, bandera `autoAll`); al cerrar el recorrido o pedir uno de una sola planta vuelve a la vista 3D. La indicación del cambio de planta nombra la escalera («Subí por la escalera de la entrada hasta Planta alta»): usa el `name` del conector o el de la escalera dibujada en alguna de sus puntas.

**Arranque de la caminata.** Al entrar a «Caminar» sin recorrido, si detrás del punto de partida hay menos de 4 m libres (la entrada, el pie de una escalera), el muñeco arranca unos pasos hacia adentro para que la cámara de atrás tenga lugar (`enterWalk`). En celular el aviso de ayuda va debajo del minimapa, sin tapar los botones de vista.

**Minimapa al caminar.** En modo caminata (y en la navegación guiada) aparece un minimapa redondo con la planta vista desde arriba: flecha con tu posición y hacia dónde mirás, el recorrido en azul, el destino en amarillo y la «N» del norte real (según `geo`). Tocarlo alterna entre ver los alrededores (19 m) y toda la planta. La planta se dibuja una vez por nivel en un lienzo aparte (`miniBase`) y cada cuadro copia el recorte (`drawMini`).

**Panel plegable.** El panel arranca plegado: sólo se ve el buscador con el botón ☰ y el mapa ocupa toda la pantalla (el encuadre usa todo el ancho). Se abre con ☰, al tocar el buscador o cuando hay algo que mostrar (una ficha, un recorrido); se pliega con ☰, con Escape o al tocar el mapa estando en el inicio. En el celular es la hoja de abajo reducida al buscador.

- **Encabezado limpio**: «Editar datos» y «Cargar otro edificio» están en el menú «⋯» (son herramientas de administración). En modo edición aparece «Terminar edición» en amarillo.
- **Inicio**: «Partís desde …» con «Cambiar», **accesos rápidos** (Mesa de entradas, Atención al público, Baño más cercano, Estacionamiento; cada uno aparece sólo si existe en el edificio) y el directorio. «Baño más cercano» y «Mesa de entradas» eligen el más cercano por recorrido real, no en línea recta.
- **Categorías** en una sola fila deslizable (rueda del mouse o dedo), sólo en el inicio y en los resultados.
- **Nombres repetidos** (varios «Despacho», «Cultura»…): en la lista, la búsqueda, la ficha y el recorrido muestran «Junto a …», la vecina más cercana de nombre único (distinta para cada uno del grupo). Plano numerado para nombrarlos: `data/preview/pb_nombres_repetidos.png`.
- **Ficha**: una acción principal (Cómo llegar) y dos chicas (Compartir, Estoy acá).
- **Recorrido**: destino como título, «Desde … · cambiar», resumen «~N min · M m», Iniciar + Ver animado, pasos, Invertir/Compartir.
- En la compu el panel mide lo que su contenido; al caminar se reduce al buscador («Mostrar el panel»). En el celular la hoja de abajo tiene una manija para achicarla.

## Navegación guiada (estilo GPS)

Desde la ficha de un local: «Cómo llegar» → **Iniciar**. El visor pasa a modo navegación:

- **Línea azul** sobre el piso (cinta con borde blanco y flechas que avanzan); lo ya caminado queda gris. Aro azul y cartel «Destino» en la llegada.
- **Cartel de arriba**: la próxima maniobra con flecha, distancia («12 m», «Ahora») y referencia («a la altura de Archivos»), más la siguiente («Luego»). Escaleras y ascensor también son maniobras.
- **Tarjeta de abajo**: minutos, metros que faltan y hora de llegada; «Desde … ›» para cambiar la partida; cámara desde arriba (por defecto, sin las plantas de encima y con muros cortados) o de persona; voz (speechSynthesis, es-AR, apagada por defecto); «Sin escaleras» si hay ascensor.
- **Cómo se mueve tu posición**: «Teclado / Me muevo» (flechas, W A S D, joystick o tocar el piso: el visor proyecta tu posición sobre el recorrido y **recalcula** si te alejás más de 3 m por 1,5 s), «Mis pasos» (solo celulares: el acelerómetro cuenta pasos y cada paso avanza ~70 cm sobre el recorrido; botones −3 m / +3 m para corregir) y «Simular».
- Al llegar al final de un tramo cambia de planta solo; al final, tarjeta «Llegaste» con «Terminar» y «Ver la ficha».
- **Punto de partida**: enlace `#desde-<id>`, entradas, «Estoy en…» (buscar una oficina) o «Marcar en el mapa».

### GPS (ubicación real)

El plano está calzado sobre el mapa: `config.json → geo` = un punto del plano con su latitud/longitud y el giro del plano respecto del este. Para el Palacio salió del contorno del edificio en OpenStreetMap (way 158668794, esquina 9 de Julio y Lavalle): las cuatro esquinas del plano caen a menos de 0,5 m de las del contorno. El build lo copia a `building.json → geo`.

- **«Usar mi ubicación»** (en «¿Dónde estás?»): si estás afuera o el error es mayor a 35 m, parte desde la entrada más cercana; si estás adentro, desde el punto que da el GPS en el piso que estás mirando (el GPS no sabe el piso).
- **Modo «GPS» en la navegación**: cada lectura se proyecta sobre la línea azul y da una meta. Sin pasos, el muñeco camina hacia esa meta; con pasos (celular), los pasos mandan y el GPS corrige de a poco. Lecturas con error > 45 m se ignoran («señal débil»). Tres lecturas seguidas a más de 15 m de la línea con buena señal recalculan desde ahí. Círculo celeste = dónde dice el GPS que estás y con cuánto error.
- Adentro el GPS erra 10 a 40 m: alcanza para saber por qué lado del edificio vas, no la oficina exacta. Dentro de un iframe el navegador puede negar el permiso; el visor avisa y vuelve a «Manual».

Para otro edificio: buscar su contorno en OpenStreetMap y elegir una esquina del plano, su lat/lng y el giro del lado del plano que corresponde.

Pendiente: brújula para orientar el mapa.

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

## Publicación en la VPS

El mapa publicado son sólo los dos archivos de `projects/palacio/site/`, servidos por nginx (sin puerto, base de datos ni procesos). En la VPS todo vive en `/srv/mapamuni`.

- **Actualizar:** subir los cambios a `main` y, como root en la VPS, correr `/srv/mapamuni/desplegar.sh`. Revisa los archivos antes de cambiar la versión y, si el sitio no responde bien, vuelve solo a la anterior. Guarda las 3 últimas.
- **Instalar de cero:** `despliegue/instalar.sh <dominio>`, una sola vez, con `desplegar.sh` en la misma carpeta.
- **Edición:** «Editar datos» y «Cargar otro edificio» no aparecen en la página pública; siguen en `localhost`, al abrir el archivo y en el artefacto privado (`CAN_EDIT` en `viewer/index.html`).

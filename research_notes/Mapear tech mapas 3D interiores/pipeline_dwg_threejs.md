# Pipeline DWG (AutoCAD) → interactive 3D indoor map in three.js (single HTML), Windows + Node.js 26, no Python, no AutoCAD

Research date: 2026-12-14. About 17 search/fetch calls. Sources are mostly READMEs, official docs and project pages. Where a claim comes from a search snippet rather than a fetched page, that is noted.

## 1. Reading/converting DWG without AutoCAD (LibreDWG CLI, libredwg WASM npm, ODA File Converter, DXF parsers, ezdxf) and version support (AC1027/AC1032)

### Takeaway
On a Windows + Node machine, the most practical fully open-source, offline route is **LibreDWG's prebuilt Windows binaries** (`dwg2dxf` or `dwgread -O JSON`), followed by a Node script that parses DXF/JSON. LibreDWG has read all DWG versions, including 2013/2018, since 0.13 (Feb 2024), and 0.14 is out (June 2026). A pure-Node option is **@mlightcad/libredwg-web** (LibreDWG compiled to WASM, runs in Node), but the license is GPL and its JSON export is off by default. **ODA File Converter** is a robust GUI/CLI fallback, but it is free only for non-commercial use by non-members. ezdxf needs Python, so it is out.

### Cited Findings
**LibreDWG (C library + CLI tools)**
- The LibreDWG reader "can read all DWG versions". Some advanced R2010+ objects whose plugins are missing fail and are skipped. — [LibreDWG GitHub](https://github.com/LibreDWG/libredwg)
- Release 0.13 (February 2024) supports reading all existing DWG versions. The stable release is 0.14, dated 27 June 2026. — [Wikipedia: LibreDWG](https://en.wikipedia.org/wiki/LibreDWG) (search snippet). A 2018 release note already reported that most R13–R2018 files could be read. — [librearts.org 2018](https://librearts.org/2018/08/libredwg-revived-starts-getting-regular-releases/) (snippet)
- `dwgread` can output JSON, minimal JSON, GeoJSON, DXF, binary DXF (DXFB) and SVG. — [GNU LibreDWG manual: Programs](https://www.gnu.org/software/libredwg/manual/html_node/Programs.html) (snippet); [GitHub README](https://github.com/LibreDWG/libredwg)
- `dwg2dxf` converts to ASCII or binary DXF with about 90% coverage. DXF precision defaults to 16 decimals, and `--with-dxf-precision=rfc` sets it to 6. — [LibreDWG GitHub](https://github.com/LibreDWG/libredwg)
- `dwg2SVG` handles only some entities and nothing 3D. `dwg2ps` is "very limited". — [LibreDWG GitHub](https://github.com/LibreDWG/libredwg)
- Dynamic block creation is blocked by a patent until 2027-04-10. — [LibreDWG GitHub](https://github.com/LibreDWG/libredwg)
- License: GPL-3.0-or-later. — [LibreDWG GitHub](https://github.com/LibreDWG/libredwg)
- Windows binaries: the 0.13 release shipped win32 and win64 zips. — [Savannah news, 0.13](https://savannah.nongnu.org/news/?id=10590) (snippet). Nightly Windows pre-releases are published on GitHub for each master commit (0.14.85xx builds dated August 2026); proper releases go to GNU FTP. — [GitHub releases](https://github.com/LibreDWG/libredwg/releases) (snippet); [GNU LibreDWG page](https://www.gnu.org/s/libredwg/)
- Release 0.13.3 was a minor bugfix release. — [GitHub release 0.13.3](https://www.github.com/LibreDWG/libredwg/releases/tag/0.13.3)

**@mlightcad/libredwg-web (LibreDWG → WebAssembly, npm)**
- It is a DWG/DXF parser built on LibreDWG and compiled to WASM. It runs in browsers and in Node.js without a backend. — [libredwg-web 0.9.0 README](https://cdn.jsdelivr.net/npm/@mlightcad/libredwg-web@0.9.0/README.md)
- Node usage per the README: `const libredwg = await LibreDwg.create('./node_modules/@mlightcad/libredwg-web/wasm/'); const dwg = libredwg.dwg_read_data(buf, Dwg_File_Type.DWG); const db = libredwg.convert(dwg); libredwg.dwg_free(dwg);`. `convert()` returns a typed `DwgDatabase` built from "Dwg*"-prefixed interfaces. — [README 0.9.0](https://cdn.jsdelivr.net/npm/@mlightcad/libredwg-web@0.9.0/README.md)
- The default build excludes JSON import/export to save size; removing `--disable-json` restores it. DXF reading works in the default build. The wasm file must be served next to the JS bundle. — [README 0.9.0](https://cdn.jsdelivr.net/npm/@mlightcad/libredwg-web@0.9.0/README.md)
- Sources disagree on the license: ecosyste.ms lists GPL-2.0-only, while the GitHub metadata says GPL-3.0. — [ecosyste.ms package](https://packages.ecosyste.ms/registries/npmjs.org/packages/@mlightcad%2Flibredwg-web); [awesome.ecosyste.ms](https://awesome.ecosyste.ms/projects/github.com%2Fmlightcad%2Flibredwg-web). Either way it is GPL. A related fork, `libredwg-web-ts`, also exists. — [libredwg-web-ts README](https://cdn.jsdelivr.net/npm/libredwg-web-ts@3.0.3/README.md)
- mlightcad's `cad-viewer` is a browser DXF/DWG viewer and editor. It parses DXF with an MIT parser in `@mlightcad/data-model` and parses DWG through the optional GPL-3.0 package `@mlightcad/libredwg-converter`. Its own comparison table rates the LibreDWG path as "Limited coverage". It can export "one self-contained .html file" that is viewable offline. — [mlightcad/cad-viewer](https://github.com/mlightcad/cad-viewer)
- xeokit's docs say that in Node, dynamic CDN imports of the module do not work without polyfills, so they suggest pre-initializing the module. — [xeokit DWG loader docs](https://xeokit.github.io/sdk/docs/api/modules/formats.dwg.html) (snippet)

**ODA File Converter (freeware, closed source)**
- Purpose: converting between versions of .dwg and .dxf. Ships as a Windows 10+ x64 MSI, plus Linux and macOS builds. CLI inputs: source dir, target dir, filter (default `*.dwg;*.dxf`), output version/type, recursive flag, audit flag. — [ODA DWG-DXF Converter page](https://www.opendesign.com/guestfiles/oda_file_converter.md)
- There is no charge to download it, but non-members may use it only for non-commercial applications. — [ODA guestfiles / third-party listings](https://www.opendesign.com/guestfiles/oda_file_converter.md) (search snippet, not on the fetched page). The ODA Community User Agreement (09-2025) covers free end-user tools: the license is "limited, non-exclusive, non-transferable, non-sublicensable, revocable", and redistribution as part of a commercial application is forbidden. — [ODA Community User Agreement 09-2025](https://www.opendesign.com/agreements/2025/en/ODA%20Community%20User%20Agreement%2009-2025.pdf) (snippet)
- Paid tiers: Commercial (limited commercial use, 100 seats) and Sustaining (unlimited, web/SaaS). — [ODA pricing](https://www.opendesign.com/pricing.md) (snippet)
- An uncited Wikiwand claim says ODA removed free converter downloads in September 2024. This conflicts with the current ODA page, which offers downloads, and with a third-party listing checked in October 2026 that shows version 27.1.0. — [Wikiwand Teigha](https://www.wikiwand.com/en/articles/Teigha); [Chocolatey package](https://community.chocolatey.org/packages/oda-file-converter); [wingetgui](https://wingetgui.com/apps/OpenDesignAlliance-ODAFileConverter)

**DXF parsers on npm (for after conversion to DXF)**
- `dxf-parser` 1.1.2 supports "most 2D entities", layers and the LType table. HATCH, MTEXT and INSERT are not named explicitly; one fork mentions only "text and some MTEXT". — [npm dxf-parser](https://www.npmjs.com/package/dxf-parser); [jsxcad fork](https://github.com/jsxcad/dxf-parser)
- `dxf-json` lists HATCH, INSERT and MTEXT among the entities it handles, but warns it is not stable and types may be renamed before 1.0. — [dxf-json README 0.14.1](https://cdn.jsdelivr.net/npm/dxf-json@0.14.1/Readme.md); [socket.dev](https://socket.dev/npm/package/dxf-json)
- The `dxf` package parses MTEXT and HATCH, and the `@linkiez/dxf-renew` fork expands INSERT blocks. `@dxfjs/parser` supports INSERT but not HATCH. — [npm dxf](https://npmjs.com/package/dxf); [dxf-renew README](https://cdn.jsdelivr.net/npm/@linkiez/dxf-renew@7.4.5/README.md); [@dxfjs/parser](https://www.npmjs.com/package/@dxfjs/parser)
- `dxf-viewer` (vagran, MPL-2.0) is a three.js DXF renderer. It uses a stream-parsing fork of dxf-parser and supports HATCH (no solid/gradient fill), MTEXT (height codes ignored), INSERT (instanced) and linear DIMENSIONs only. Non-UTF-8 encodings display incorrectly and `$DWGCODEPAGE` is ignored. It reads DXF only, not DWG. — [dxf-viewer README](https://cdn.jsdelivr.net/npm/dxf-viewer@1.0.49/README.md)

### Inferences
- **Recommended route (A): LibreDWG CLI + Node script.** Download the win64 zip of LibreDWG 0.14 (or a nightly) from GitHub releases or GNU FTP. Run `dwg2dxf -o plan.dxf plan.dwg` or `dwgread -O JSON -o plan.json plan.dwg`. Parse the result in Node 26 with `dxf-json` or `dxf-parser`, or read LibreDWG JSON directly. This keeps the GPL code at build time only. The generated HTML does not include LibreDWG, so the GPL does not attach to the delivered page.
- **Route B (pure npm, no external exe):** run `@mlightcad/libredwg-web` in Node to get a typed `DwgDatabase` directly. This is attractive because it is a single `npm i`, but it is younger than the CLI and has a license ambiguity (GPL-2 vs GPL-3). Do not ship the WASM inside the public HTML unless GPL distribution is acceptable.
- **Route C (fallback for files LibreDWG chokes on):** ODA File Converter, DWG→DXF R2013/R2018 ASCII. It is the most robust converter in practice. Using it in a municipality may count as "non-commercial", but that is a legal judgment; see Gaps.
- **Encoding risk:** Argentine drawings often use ANSI_1252 for accents (ñ, á). Any parser that assumes UTF-8 (for example dxf-viewer) will garble "AÑO", "BAÑO" and similar. Normalize to UTF-8 when converting; LibreDWG writes R2007+ DXF as UTF-8.
- Always test with the real municipal DWGs first. Version support "on paper" does not guarantee correct HATCH boundaries, MTEXT formatting codes (`\P`, `{\fArial|...;}`) or nested blocks.

### Gaps
- No ODA page I fetched states the exact list of supported output versions. In practice it goes up to the 2018 format, but this is unverified here.
- Whether a public municipality's internal use of ODA File Converter is "non-commercial" under ODA terms was not resolved; the full agreement PDF was not read.
- The exact entity coverage of libredwg-web's `DwgDatabase` (HATCH loops, MTEXT, INSERT attributes): the docs page returned 404.
- ezdxf was not researched further because it requires Python, which is unavailable. Its ODA-converter add-on would also depend on ODA.
- I found no published benchmark comparing LibreDWG and ODA conversion fidelity on AC1027/AC1032 files.

## 2. From 2D CAD entities to walls, rooms, labels and a floor stack; Argentine layer conventions; noise filtering

### Takeaway
No library does "architectural semantics from DXF" out of the box. The standard approach is: (1) whitelist layers by name pattern, (2) explode INSERTs, (3) turn wall lines/polylines into extruded geometry, (4) get rooms from closed polylines or HATCH boundaries when they exist, otherwise polygonize the noded wall linework with `@turf/polygonize` (a JS port of the GEOS Polygonizer), (5) assign TEXT/MTEXT to rooms by point-in-polygon. Layer names in Spanish-speaking practice are functional (MUROS, COTAS, ...), but there is no authoritative Argentine standard, so the layer mapping must be configurable.

### Cited Findings
- Turf `polygonize` is a port of the GEOS Polygonizer. It takes linework forming a planar graph and returns the enclosed polygons, but the input must be correctly noded: edges may meet only at their endpoints. — [@turf/polygonize README](https://app.unpkg.com/@turf/polygonize@7.2.0/files/README.md); [turfjs.org polygonize](https://turfjs.org/docs/api/polygonize)
- A separate npm package, `polygonize`, also implements the GEOS Polygonizer. — [npm polygonize](https://npmjs.com/package/polygonize)
- Spanish-language CAD guides recommend naming layers by function, for example MUROS, EJES and COTAS. — [ZWSOFT LatAm blog](https://www.zwsoft.com/latam/blog/layers-in-cad)
- A CAD standard document on UNCuyo's site (described as Peruvian in the snippet) uses discipline-coded names such as `AR-MURO-XXXX-XXXX`, with `AR-MURO-ALTO-XXXX` for walls cut in plan. — [UNCuyo "Ejemplo CAD STANDARD"](https://aulaabierta.ingenieria.uncuyo.edu.ar/pluginfile.php/109574/mod_page/content/18/Ejemplo%20CAD%20STANDARD.pdf) (snippet)
- Plans typically contain layers for projection, furniture, flooring, plumbing and electrical, plus texts, dimensions and auxiliary items. — [UAX journal article](https://revistas.uax.es/index.php/axa/article/download/1081/875) (snippet)
- Argentine sheet naming uses "Planta Baja" and "Planilla de Carpintería"; "p.baja" is a common abbreviation. — [CONICET drawing list](https://ciudad.conicet.gov.ar/wp-content/uploads/sites/24/2017/11/Listado_planos1.pdf); [designscad Buenos Aires example](https://designscad.com/downloads/plano-municipal-buenos-aires-building-dwg-block-autocad/) (snippets)
- `dxf-viewer` batches and hides or shows entities by layer, which shows that layer-based filtering is the normal control knob. — [dxf-viewer README](https://cdn.jsdelivr.net/npm/dxf-viewer@1.0.49/README.md)

### Inferences
- **Layer classification:** build a configurable regex table, case- and accent-insensitive, and print a layer inventory (name, entity count, entity types) as the first pipeline step so a human can confirm the mapping:
  - Walls: `MUR|MURO|MUROS|WALL|A-WALL|AR-MURO|MAMPOST|H°A°|HORMIG|COLUMN|ESTRUCT`
  - Partitions: `TABIQ|DIVIS|DURLOCK|PLACA` (lower height or thinner)
  - Openings: `CARP|ABERT|PUERTA|VENTANA|DOOR|WIN`. Use these to cut wall gaps, or draw them as thin geometry.
  - Room labels: `TEXT|TEXTO|LOCAL|NOMBRE|ROTUL|AMBIENT`
  - Ignore: `COTA|DIM|ACOT|MOBIL|EQUIP|SANIT|ARTEF|ELECT|INST|SOLADO|PISO|HATCH|RAYADO|EJE|AUX|DEFPOINTS|VIEWPORT|MARCO|ROTULO`
  - The 0 layer and blocks often hold real walls inside INSERTs, so explode INSERTs with their transform (scale, rotation, insertion point and block base point) before filtering by the entity's own layer, falling back to the INSERT's layer for entities on layer 0.
- **Entity handling:**
  - Tessellate ARC/CIRCLE and LWPOLYLINE bulges, 8–16 segments per 90°.
  - Drop DIMENSION, LEADER, MLEADER, POINT and all HATCH on non-room layers.
  - Treat solid HATCH on wall layers (poché) as wall footprints. Their boundary loops are the best wall polygons.
- **Walls:**
  - Option 1, simplest and robust: render wall lines as `LineSegments` at floor height plus vertical quads per segment, extruded to about 2.8–3.0 m.
  - Option 2: when walls are drawn as double lines or closed polylines or hatches, build `THREE.Shape` objects and use `ExtrudeGeometry` with `depth = wallHeight`.
  - Option 3: offset single centerlines by thickness. This needs a buffer operation (`@turf/buffer`) and is error-prone at junctions.
- **Rooms, in priority order:** (a) closed LWPOLYLINEs on an area or "LOCALES" layer; (b) HATCH boundary loops of floor finishes; (c) polygonization:
  - Snap endpoints to a tolerance grid (for example 1–5 mm).
  - Node all wall and opening lines at intersections.
  - Bridge door gaps with "virtual" segments across CARPINTERIA blocks or door-width gaps under about 1.2 m.
  - Run `@turf/polygonize`, then drop polygons that are too small (under about 1 m²) and the outer face.
- **Labels:** room name is the TEXT/MTEXT whose insertion point falls inside a room polygon. Strip MTEXT codes (`\P`, `\f...;`, `{}`, `%%c`, `%%d`) and pick the largest text height if there are several; an area text like "12,50 m²" can be kept as metadata.
- **Coordinates:** CAD units are usually meters or centimeters (`$INSUNITS`). Normalize to meters. Map CAD (x, y) to three.js (x, -z) with Y up, and translate to a local origin to avoid float precision jitter (Argentine drawings are sometimes georeferenced to Gauss-Krüger/POSGAR coordinates with large values).

### Gaps
- I found no authoritative Argentine layer naming standard (for example from a Colegio de Arquitectos or a municipal office). The names above are common practice, not a sourced standard; inspect the actual DWG layer table.
- I found no open-source tool that robustly detects walls from double lines (pairing parallel lines). This remains a custom heuristic.

## 3. Multiple floors side by side in one model space

### Takeaway
I found no off-the-shelf tool for this. The workable approach is to cluster entities spatially (bounding boxes of wall geometry separated by empty gaps), then name each cluster from nearby title texts matched by regex ("PLANTA BAJA", "1° PISO", "PRIMER PISO", "SUBSUELO", "PLANTA ALTA", "AZOTEA"), and finally align the clusters with a manual or automatic offset before stacking them.

### Cited Findings
- Argentine drawing sets name plan views "Planta Baja" and similar, and "p.baja" is a common abbreviation. — [CONICET drawing list](https://ciudad.conicet.gov.ar/wp-content/uploads/sites/24/2017/11/Listado_planos1.pdf); [designscad BA example](https://designscad.com/downloads/plano-municipal-buenos-aires-building-dwg-block-autocad/)
- `dxf-viewer` does not support paper space, layouts or viewports. Only model space is rendered, so floors must be separated within model space. — [dxf-viewer README](https://cdn.jsdelivr.net/npm/dxf-viewer@1.0.49/README.md)

### Inferences
- Suggested algorithm:
  1. Take wall-layer entities only.
  2. Compute per-entity bounding boxes.
  3. Union boxes that overlap or sit within a gap threshold (for example 2–5 m) using union-find, or rasterize to a coarse grid and find connected components.
  4. Keep the large clusters, which are floors; title blocks, details and sections are smaller or on other layers.
  5. For each cluster, find the nearest TEXT/MTEXT below or above it matching `/(PLANTA\s+BAJA|P\.?\s?B\.?|PB|(\d+)\s*[°º]?\s*(PISO|P\.)|PRIMER|SEGUNDO|TERCER|SUBSUELO|SS|ENTREPISO|PLANTA\s+ALTA|AZOTEA|TERRAZA)/i`.
  6. Sort the floors as subsuelo < PB < 1° < 2° < azotea.
- **Alignment:** floors are drawn at arbitrary offsets. Align them using a common reference: column grid axes (EJES layer), the stair or elevator core (blocks named ASCENSOR/ESCALERA), or the bounding-box min corner as a last resort. Keep a per-floor manual `dx, dy` override in a config JSON, because automatic alignment will sometimes be wrong.
- If the DWG has paper-space layouts with viewports per floor, the viewport clip boundaries can also define the floors. LibreDWG JSON exposes VIEWPORT entities, but this needs verification.
- Sections, elevations ("CORTE", "VISTA", "FACHADA") and details drawn in model space must be excluded, by title regex or by cluster size and aspect.

### Gaps
- I found no published algorithm or library for automatic floor clustering in DXF. The above is engineering inference.

## 4. three.js techniques: extrusion, wall lines, labels, controls, picking, exploded view, A* pathfinding across floors

### Takeaway
Everything needed is in three.js core plus addons: `ExtrudeGeometry` and `ShapeGeometry`, `LineSegments`, `CSS2DRenderer` (or sprites) for labels, `MapControls`/`OrbitControls`, `Raycaster` for picking, and `BufferGeometryUtils.mergeGeometries` for batching. Pathfinding is best done on a precomputed navigation graph (room centroids plus door nodes plus stair/elevator nodes linked across floors) with a small hand-written A*. three-pathfinding (navmesh) is an alternative but is built around Blender-made meshes and zones.

### Cited Findings
- `BufferGeometryUtils` must be imported from addons. `mergeGeometries(geometries, useGroups)` returns null on failure, and `useGroups = true` keeps material groups so one mesh can use a material array. — [three.js docs: BufferGeometryUtils](https://threejs.org/docs/pages/module-BufferGeometryUtils.html); [salivity tutorial](https://salivity.github.io/three.js/article/merge-multiple-geometries-in-three-js)
- `MapControls` now lives in its own module, `three/addons/controls/MapControls.js`. — [three.js Migration Guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide)
- three-pathfinding builds navigation meshes from Blender geometry and is organized in zones. Cross-floor links are left to the user. — [three-pathfinding](https://github.com/benjaminleonard/three-pathfinding) (snippet)
- RoadNetVisualizer uses a multi-layer graph (one layer per floor) with stairs and elevators as cross-floor edges, and an A* variant that blocks illegal layer transitions. — [DeepWiki RoadNetVisualizer core concepts](https://deepwiki.com/Duri686/RoadNetVisualizer/1.2-core-concepts) (snippet; license unverified)
- Academic work on choosing between elevators and stairs (wait-time costs) exists. — [MuNES, arXiv 2402.04535](https://arxiv.org/abs/2402.04535)
- A three.js forum thread discusses room-to-room routes in a multi-floor building. — [three.js forum: building an interactive building route](https://discourse.threejs.org/t/building-an-interactive-building-route/57459)

### Inferences (standard three.js API; see the official docs)
- **Floors:** one `THREE.Group` per floor with `position.y = floorIndex * floorHeight`. For an exploded view, tween `group.position.y = index * (floorHeight + explodeGap)`. For focus mode, show one floor at full opacity and fade the others (`material.opacity`, `transparent: true`, `depthWrite: false`) or hide them.
- **Rooms:** `THREE.Shape` from the polygon (holes via `shape.holes`). Use `ShapeGeometry` for flat colored floors, or a thin `ExtrudeGeometry` (depth about 0.05) for selectable slabs. Store `roomId` in `userData`, or keep a per-face `roomId` attribute when merged.
- **Walls:**
  - Merge all wall quads or extrusions of a floor into a single `BufferGeometry` with `mergeGeometries`, giving one draw call per floor.
  - Add `EdgesGeometry`/`LineSegments` outlines for a crisp "CAD" look.
  - Wall heights can be reduced (about 1.2 m, a "dollhouse cutaway") so interiors stay visible from above.
- **Labels:**
  - `CSS2DRenderer`/`CSS2DObject` (addons) give crisp HTML text, easy styling and accents. It is fine for up to a few hundred labels; toggle per floor and hide by zoom or distance.
  - `Sprite` with a `CanvasTexture`, or troika-three-text, scales better beyond that.
- **Controls:** `MapControls` (pan with left drag, top-down feel) suits an indoor map; `OrbitControls` suits free inspection. Clamp `maxPolarAngle` to avoid going below the floor.
- **Picking:** `Raycaster.setFromCamera` + `intersectObjects(roomMeshes)` on pointer up, ignoring drags. Highlight with an emissive or color change. If rooms are merged, map `faceIndex` to `roomId` through an index range table, or keep rooms as separate meshes (hundreds of meshes is fine).
- **Navigation graph:** precompute it in Node:
  - Nodes are room centroids (or pole-of-inaccessibility points via `polylabel`), door midpoints (from CARPINTERIA blocks or wall gaps), corridor waypoints, and stair/elevator nodes per floor.
  - Edges run room↔door and door↔door within a shared space, weighted by Euclidean length.
  - Vertical edges connect elevator nodes on consecutive floors (cost = fixed wait plus per-floor time) and stair nodes (cost = per-floor time). Add an accessibility flag to exclude stairs.
  - A* with a Euclidean 3D heuristic is about 40 lines of JS, so no dependency is needed.
  - Render the route as a `Line2`/`TubeGeometry` or an animated dashed line. A grid/flow-field alternative (rasterize each floor at 0.25–0.5 m and run A* on cells) is simpler to auto-generate but produces jagged paths and larger data.

### Gaps
- I did not fetch the official CSS2DRenderer, ExtrudeGeometry or Raycaster doc pages in this session. These are long-standing APIs, but confirm the import paths against the three.js version used (r17x/r18x in 2026).
- I found no ready-made open-source library for multi-floor indoor A* in three.js. RoadNetVisualizer is a reference implementation only, and its license is unverified.

## 5. Performance and size budget for a single self-contained HTML (inline JSON)

### Takeaway
Do the heavy work (parsing, polygonizing, simplifying) offline in Node and inline only compact, semantic, simplified JSON: walls as 2D segments and polygons, rooms as polygons, labels, and the nav graph. At runtime, extrude in the browser and merge geometry per floor. Inline three.js as an ES module; the minified core is a few hundred KB. A multi-floor municipal building should fit in a few MB of HTML.

### Cited Findings
- dxf-viewer's performance approach is to batch geometry to cut draw calls, instance repeated blocks, parse in a web worker and lazy-load fonts. — [dxf-viewer README](https://cdn.jsdelivr.net/npm/dxf-viewer@1.0.49/README.md)
- A DEV write-up on a DXF renderer found that naive one-line-per-entity rendering was too slow for large plans and moved to batching. — [dev.to: Rendering AutoCAD DXF files in the browser](https://dev.to/arbaev/rendering-autocad-dxf-files-in-the-browser-how-and-why-i-built-dxf-render-1h6i) (snippet)
- `mergeGeometries` with groups allows one mesh with multiple materials. — [three.js docs](https://threejs.org/docs/pages/module-BufferGeometryUtils.html)
- mlightcad cad-viewer shows that exporting a CAD drawing plus viewer runtime as "one self-contained .html file" that works offline is feasible. — [mlightcad/cad-viewer](https://github.com/mlightcad/cad-viewer)
- `dwg2dxf` writes 16-decimal coordinates by default; the `rfc` precision option gives 6. — [LibreDWG GitHub](https://github.com/LibreDWG/libredwg)

### Inferences
- **Data reduction steps:**
  1. Round coordinates to 1 cm (2 decimals in meters).
  2. Douglas-Peucker simplify curves at about 2 cm tolerance (`@turf/simplify` or simplify-js).
  3. Weld collinear wall segments.
  4. Drop furniture, dimensions and hatches entirely.
  5. Store polygons as flat integer arrays in cm, optionally delta-encoded.
- **Rough budget, an estimate rather than a sourced figure:**
  - A floor with about 2,000 wall segments × 4 ints is about 40–60 KB of JSON.
  - 5 floors plus rooms, labels and nav graph comes to about 0.3–1 MB.
  - three.js (core plus the needed addons) adds about 0.7 MB minified.
  - Total single HTML about 1–2 MB, which loads quickly from a file share or USB without a server.
- **Self-contained build:**
  - A Node build script reads `template.html`, inlines a bundled `app.js` (esbuild bundle with three) and `<script type="application/json" id="data">…</script>`, and writes `mapa.html`.
  - Inline everything rather than using CDN imports so it works offline and from `file://`. ES module imports from `file://` are blocked by CORS in Chromium, so bundle into one classic script or an inline module without external imports.
  - Avoid WASM at runtime; it would need base64 inlining and adds GPL concerns.
- **Runtime:**
  - About 1 draw call per floor for walls, 1 per floor for room fills (or N if rooms stay separate for picking), plus labels.
  - Use `renderer.setPixelRatio(Math.min(devicePixelRatio, 2))` and render on demand (on control change) rather than in a continuous loop, to save battery on municipal laptops and kiosks.
- If the raw DXF must be shown too (a background CAD layer for context), render it with `LineSegments` merged per layer. Inlining the raw DXF itself would blow the size budget (DXF files are often 5–50 MB).

### Gaps
- I found no published benchmark of JSON size per floor for indoor maps; the numbers above are estimates.

## 6. Existing open-source projects (DWG/DXF → three.js / indoor maps)

### Takeaway
I found no single maintained open-source project that does the full DWG → semantic indoor 3D map pipeline. The pieces exist:
- **Parsing:** LibreDWG / libredwg-web, dxf-parser / dxf-json.
- **CAD rendering in three.js:** dxf-viewer, three-dxf, mlightcad cad-viewer.
- **Indoor map display:** indoor3d (JSON-based).
- **2D→3D floor plan editors:** openPlan3D and others.
The extraction of walls, rooms and floors has to be written as custom glue code.

### Cited Findings
- `gdsestimating/three-dxf` renders dxf-parser output with three.js. — [three-dxf](https://github.com/gdsestimating/three-dxf)
- `prolincur/three-dxf-loader` is a loader that turns a DXF URL into three.js entities using dxf-parser. — [three-dxf-loader](https://github.com/prolincur/three-dxf-loader)
- `elschilling/three-dxf-viewer` is a DXF viewer built with dxf-parser and three.js. — [three-dxf-viewer](https://github.com/elschilling/three-dxf-viewer)
- `vagran/dxf-viewer` (MPL-2.0) is a high-performance 2D DXF viewer on three.js, with a live example. — [dxf-viewer](https://github.com/vagran/dxf-viewer); [example](https://vagran.github.io/dxf-viewer-example)
- `mlightcad/cad-viewer` (MIT core; GPL LibreDWG converter optional) is a browser DWG/DXF viewer and editor with offline single-HTML export. — [cad-viewer](https://github.com/mlightcad/cad-viewer)
- `wolfwind521/indoor3d` is a three.js library for 3D indoor maps that loads its own JSON format, not DXF. — [indoor3d on ecosyste.ms](https://awesome.ecosyste.ms/projects/github.com%2Fwolfwind521%2Findoor3d) (snippet)
- `laanlabs/openPlan3D` is an open-source 2D/3D floor plan editor (SvelteKit + three.js), not a DXF importer. — [openPlan3D](https://github.com/laanlabs/openPlan3D)
- The three.js forum has posted 2D→3D floor-plan projects: TrueDraft CAD (AGPL-3.0, multi-story, three.js 0.187), PlanCaliber and Tutelia. — [TrueDraft CAD thread](https://discourse.threejs.org/t/truedraft-cad-agpl-3-0-browser-2d-to-3d-floor-plan-cad-multi-story-cutaway-watertight-stl-export-three-js-0-187-svelte-5/98893); [PlanCaliber thread](https://discourse.threejs.org/t/plancaliber-browser-2d-to-3d-us-residential-floor-plan-cad-live-dollhouse-viewer-three-js-0-187/98695); [Tutelia thread](https://discourse.threejs.org/t/tutelia-from-a-2d-floor-plan-to-a-3d-house-you-can-walk-through-in-the-browser/95545.md) (snippets)
- KiMap is a React + three.js editable indoor map editor. Its write-up covers no implementation details, no DXF import and no repo or license. — [dev.to KiMap](https://dev.to/zyl19950114/building-an-editable-3d-indoor-map-in-the-browser-1md0)
- `awangdev/3d-modeling` builds three.js floor models from blueprint images rather than CAD. — [3d-modeling](https://github.com/awangdev/3d-modeling)

### Inferences
**Recommended concrete pipeline for this machine (Windows, Node 26, no Python, no AutoCAD):**
1. **Convert.** Run LibreDWG win64 0.14: `dwgread -O JSON` (or `dwg2dxf --as r2013`, or simply DXF output) on each DWG. Fallbacks: `@mlightcad/libredwg-web` in Node, or ODA File Converter for problem files, keeping its license in mind.
2. **Inventory.** A Node script lists layers, entity counts and block names, and dumps every TEXT/MTEXT with its coordinates. A human edits `config.json` with the layer→role mapping, floor titles, floor heights and alignment offsets.
3. **Extract.** Explode INSERTs, filter by role and tessellate arcs and bulges. Cluster floors and name them from titles. Build walls (polylines/hatch → polygons; lines → segments), rooms (closed polylines, then hatch boundaries, then turf polygonize after snapping and noding), and labels (point-in-polygon). Build the nav graph (doors, centroids, stairs and elevators from block names like ESCALERA/ASCENSOR).
4. **Simplify and encode.** Round to cm, simplify, and write `building.json`.
5. **Build HTML.** Use esbuild to bundle three + app and inline the bundle and the JSON into `mapa.html`.
6. **Viewer.** Per-floor groups, merged walls, pickable rooms, CSS2D labels, MapControls, floor selector plus exploded view, search box over room names, A* route with stair/elevator transitions.
7. **Iterate.** Expect manual corrections, such as room names or missing doors. Keep an `overrides.json` that the build applies so re-running conversion does not lose fixes.

Trade-offs:
- The LibreDWG CLI gives the best fidelity among open-source options but means an external exe on Windows.
- libredwg-web is all-npm, with possible gaps in entity coverage.
- ODA has the best fidelity but is closed source with license restrictions.
- Writing extraction against DXF lets you use the mature npm parsers. Writing against LibreDWG JSON avoids one lossy step (about 90% DXF coverage) but means learning its schema.

### Gaps
- I did not verify the maintenance status or last commit dates of three-dxf, indoor3d, or the forum projects.
- I found no open-source project that specifically detects floors in a shared model space or builds rooms from Argentine-style DWGs.

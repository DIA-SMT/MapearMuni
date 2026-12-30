// Pipeline DWG(JSON) -> building.json para el visor 3D.
// Uso: node build.mjs ../projects/<proyecto>/config.json
// Pasos por planta: rasteriza muros y carpinterías, rellena el interior de muros dobles,
// cierra vanos de puertas con una dilatación, separa locales (componentes conexas),
// asigna nombres desde textos del DWG y vectoriza todo (rectángulos de muro y polígonos de locales).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { flatten } from './geom.mjs';

const cfgPath = resolve(process.argv[2]);
const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
const root = resolve(dirname(cfgPath), '../..');
const R = cfg.resolution || 0.1;
const CLOSE = Math.round((cfg.doorClose || 0.6) / R);

const cache = new Map();
function source(name) {
  if (!cache.has(name)) {
    const db = JSON.parse(readFileSync(resolve(root, cfg.sources[name]), 'utf8'));
    cache.set(name, flatten(db, { includeHatch: true }));
  }
  return cache.get(name);
}
const role = {};
for (const [r, ls] of Object.entries(cfg.layers)) for (const l of ls) role[l] = r;

// Origen común: esquina inferior izquierda de la planta de referencia (ordinal 0) ya desplazada.
const ref = cfg.levels.find((l) => l.ordinal === 0) || cfg.levels[0];
const ORIGIN = [ref.bbox[0] + ref.offset[0], ref.bbox[1] + ref.offset[1]];
const r2 = (v) => Math.round(v * 100) / 100;

// Nombres de los planos en mayúsculas -> oración con tildes; respeta siglas.
const ACCENTS = { direccion: 'dirección', subdireccion: 'subdirección', informatica: 'informática', valuacion: 'valuación', habilitacion: 'habilitación', fiscalizacion: 'fiscalización', auditoria: 'auditoría', secretaria: 'secretaría', electromecanica: 'electromecánica', edificacion: 'edificación', atencion: 'atención', publico: 'público', asesoria: 'asesoría', tecnicos: 'técnicos', tecnico: 'técnico', maquinas: 'máquinas', administracion: 'administración', bano: 'baño', banos: 'baños', programacion: 'programación', informacion: 'información', recaudacion: 'recaudación', inspeccion: 'inspección', tec: 'téc', gral: 'gral', dpto: 'dpto' };
const ACRO = new Set(['cisi', 'vip', 'pasis', 'son', 'soc', 'smt', 'rrhh', 'ti']);
export function prettify(t) {
  if (t !== t.toUpperCase()) return t;
  const words = t.toLowerCase().split(/(\s+)/).map((w) => {
    const bare = w.replace(/[^a-záéíóúñü.]/g, '');
    if (/^([a-z]\.){2,}$/.test(bare) || ACRO.has(bare.replace(/\./g, ''))) return w.toUpperCase();
    const key = bare.replace(/\./g, '');
    return ACCENTS[key] ? w.replace(key, ACCENTS[key]) : w;
  });
  const out = words.join('');
  return out.charAt(0).toUpperCase() + out.slice(1);
}
const NOISE = /adecuaci|corrimiento|apertura|ejecuci|demolici|ordenanza|salida de emergencia|planta (baja|alta)|subsuelo|^ta\d+|^tm\d+|^\d+$|exist|^[cv]\d$/i;

const out = { id: cfg.id, name: cfg.name, subtitle: cfg.subtitle, address: cfg.address, units: 'm', resolution: R, levels: [] };

for (const L of cfg.levels) {
  const { polylines } = source(L.source);
  const [bx0, by0, bx1, by1] = L.bbox;
  const W = Math.ceil((bx1 - bx0) / R), H = Math.ceil((by1 - by0) / R);
  const N = W * H;
  const wall = new Uint8Array(N), open = new Uint8Array(N), stair = new Uint8Array(N), wc = new Uint8Array(N), lift = new Uint8Array(N);
  const liftLayers = new Set(cfg.layers.elevators || []);
  const inside = (p) => p.pts.some(([x, y]) => x > bx0 && x < bx1 && y > by0 && y < by1);
  const toG = ([x, y]) => [(x - bx0) / R, (y - by0) / R];

  // Extremos de arcos de carpintería (hojas de puerta) para descartar las hojas.
  const arcEnds = new Set();
  const hk = (x, y) => Math.round(x * 20) + ',' + Math.round(y * 20);
  // giro de puerta: arco de radio 0.45-1.4 m y ~90°, en carpinterías o dentro de un bloque
  const isSwing = (p) => p.kind === 'ARC' && p.arc && p.arc.r > 0.45 && p.arc.r < 1.4 && p.arc.sweep > 1.0 && p.arc.sweep < 1.75;
  const blockEnds = new Set();
  for (const p of polylines) {
    if (!inside(p) || p.kind !== 'ARC') continue;
    const r = role[p.layer];
    if (r === 'openings' || (r === 'walls' && p.block && isSwing(p))) {
      for (const q of [p.pts[0], p.pts[p.pts.length - 1]]) for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
        arcEnds.add(hk(q[0] + dx / 20, q[1] + dy / 20));
        if (p.block) blockEnds.add(p.block + '|' + hk(q[0] + dx / 20, q[1] + dy / 20));
      }
    }
  }
  // diagnóstico: PROBE="planta,x,y,radio" (metros del mapa) lista las capas de lo dibujado cerca de ese punto
  if (process.env.PROBE && process.env.PROBE.split(',')[0] === L.id) {
    const [, px, py, pr] = process.env.PROBE.split(',').map(Number);
    const sx = px - L.offset[0] + ORIGIN[0], sy = py - L.offset[1] + ORIGIN[1], seen = {};
    for (const p of polylines) for (let q = 0; q < p.pts.length; q++) {
      const a = p.pts[q], b = p.pts[Math.min(q + 1, p.pts.length - 1)], dx = b[0] - a[0], dy = b[1] - a[1];
      const t = dx || dy ? Math.max(0, Math.min(1, ((sx - a[0]) * dx + (sy - a[1]) * dy) / (dx * dx + dy * dy))) : 0;
      if (Math.hypot(a[0] + dx * t - sx, a[1] + dy * t - sy) < pr) { const k = `${p.layer}${p.block ? ' [bloque ' + p.block + ']' : ''} (${role[p.layer] || 'sin rol'})`; seen[k] = (seen[k] || 0) + 1; }
    }
    console.log('PROBE', L.id, px, py, seen);
  }
  // arcos de giro de puerta (para dibujar las hojas en 3D)
  const swings = [];
  for (const p of polylines) {
    if (!inside(p) || !isSwing(p)) continue;
    const r = role[p.layer];
    if (r === 'openings' || (r === 'walls' && p.block)) swings.push(p.pts);
  }
  // columnas: polígonos cerrados chicos y casi cuadrados en las capas de estructura
  const colLayers = new Set(cfg.layers.columns || []);
  const colRects = [];
  for (const p of polylines) {
    if (!colLayers.has(p.layer) || !p.closed || !inside(p)) continue;
    let a = Infinity, b = Infinity, c = -Infinity, e = -Infinity;
    for (const [x, y] of p.pts) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); e = Math.max(e, y); }
    const w = c - a, h = e - b;
    if (w < 0.15 || h < 0.15 || w > 0.8 || h > 0.8 || Math.max(w, h) / Math.min(w, h) > 2.2) continue;
    if (colRects.some((q) => Math.abs(q[0] - a) < 0.3 && Math.abs(q[1] - b) < 0.3)) continue;
    colRects.push([a, b, w, h]);
  }
  const voidLines = [];
  const plen =(pts) => pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);

  function seg(mask, a, b) {
    const [x0, y0] = toG(a), [x1, y1] = toG(b);
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) + 1;
    for (let k = 0; k <= n; k++) {
      const i = Math.floor(x0 + ((x1 - x0) * k) / n), j = Math.floor(y0 + ((y1 - y0) * k) / n);
      if (i >= 0 && j >= 0 && i < W && j < H) mask[j * W + i] = 1;
    }
  }
  function fillPoly(mask, pts) {
    const g = pts.map(toG);
    let jmin = Infinity, jmax = -Infinity;
    for (const [, y] of g) { jmin = Math.min(jmin, y); jmax = Math.max(jmax, y); }
    for (let j = Math.max(0, Math.floor(jmin)); j <= Math.min(H - 1, Math.ceil(jmax)); j++) {
      const yc = j + 0.5, xs = [];
      for (let k = 0; k < g.length; k++) {
        const [ax, ay] = g[k], [bx, by] = g[(k + 1) % g.length];
        if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + ((yc - ay) * (bx - ax)) / (by - ay));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2)
        for (let i = Math.max(0, Math.round(xs[k])); i < Math.min(W, Math.round(xs[k + 1])); i++) mask[j * W + i] = 1;
    }
  }

  // conductos y pases de aire: un rectángulo chico de muros con una diagonal adentro (así se dibujan en planta). Son macizos:
  // trazada tal cual, la diagonal salía como una pared escalonada
  const straight = new Map(); // tramos rectos, agrupados por su coordenada fija cada 5 cm (buscarlos uno por uno era muy lento)
  const sKey = (i, v) => i + ':' + Math.round(v * 20);
  for (const p of polylines) if (role[p.layer] === 'walls' && inside(p) && p.kind !== 'HATCH') for (let k = 1; k < p.pts.length + (p.closed ? 1 : 0); k++) { const a = p.pts[k - 1], b = p.pts[k % p.pts.length]; for (const i of [0, 1]) if (Math.abs(a[i] - b[i]) < 0.01) { const s = sKey(i, a[i]); if (!straight.has(s)) straight.set(s, []); straight.get(s).push([a, b]); } }
  function ductBox(a, b) {
    const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
    if (x1 - x0 < 0.3 || y1 - y0 < 0.3 || x1 - x0 > 1.6 || y1 - y0 > 1.6) return null;
    const side = (v, i, lo, hi) => [-0.05, 0, 0.05].some((e) => (straight.get(sKey(i, v + e)) || []).some(([p, q]) => Math.abs(p[i] - v) < 0.04 && Math.min(p[1 - i], q[1 - i]) < lo + 0.08 && Math.max(p[1 - i], q[1 - i]) > hi - 0.08));
    return side(x0, 0, y0, y1) + side(x1, 0, y0, y1) + side(y0, 1, x0, x1) + side(y1, 1, x0, x1) >= 3 ? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] : null;
  }
  let ducts = 0; const duct = new Uint8Array(N);
  for (const p of polylines) {
    const r = role[p.layer];
    if (liftLayers.has(p.layer) && inside(p) && p.kind !== 'HATCH') for (let k = 1; k < p.pts.length; k++) seg(lift, p.pts[k - 1], p.pts[k]);
    if (!r || !inside(p)) continue;
    if (r === 'walls') {
      if (p.block && isSwing(p)) continue; // giro de puerta dentro de un bloque en capa de muros
      if (p.block && plen(p.pts) < 1.4 && p.pts.some(([x, y]) => blockEnds.has(p.block + '|' + hk(x, y)))) continue; // hoja
      if (p.pts.length === 2) {
        // diagonales largas = cruz de "vacío" (doble altura), no son muros
        const [a, b] = p.pts, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const ang = Math.abs(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI) % 90;
        if (len > 12 && ang > 5 && ang < 85) { voidLines.push(p.pts); continue; }
        const box = ductBox(a, b); if (box) { fillPoly(wall, box); fillPoly(duct, box); ducts++; continue; }
      }
      if (p.kind === 'HATCH') {
        // solo rellenos de muro (finos o chicos); los rellenos grandes son pisos o sectores
        const A = Math.abs(p.pts.reduce((s, a, i) => { const b = p.pts[(i + 1) % p.pts.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2);
        const per = plen(p.pts.concat([p.pts[0]]));
        if (A < 1.5 || (2 * A) / per < 0.4) fillPoly(wall, p.pts);
        continue;
      }
      for (let k = 1; k < p.pts.length; k++) seg(wall, p.pts[k - 1], p.pts[k]);
      if (p.closed) seg(wall, p.pts[p.pts.length - 1], p.pts[0]);
    } else if (r === 'openings') {
      if (p.kind === 'ARC' || p.kind === 'HATCH') continue;
      if (plen(p.pts) < 1.4 && p.pts.some(([x, y]) => arcEnds.has(hk(x, y)))) continue; // hoja de puerta
      for (let k = 1; k < p.pts.length; k++) seg(open, p.pts[k - 1], p.pts[k]);
    } else if (r === 'stairs') {
      for (let k = 1; k < p.pts.length; k++) seg(stair, p.pts[k - 1], p.pts[k]);
    } else if (r === 'toilets') {
      for (let k = 1; k < p.pts.length; k++) seg(wc, p.pts[k - 1], p.pts[k]);
    }
  }

  // bordes que el plano deja abiertos (p. ej. una línea punteada de baranda): config "edges", en metros del mapa
  // con "glass": true la línea es un vidrio (ventanal), no un muro
  const srcOf = ([x, y]) => [x - L.offset[0] + ORIGIN[0], y - L.offset[1] + ORIGIN[1]];
  // pasos "early": se borran antes de separar los locales, así dos locales quedan como uno solo (p. ej. un tabique que ya no existe)
  for (const ps of cfg.passages || []) {
    if (ps.level !== L.id || !ps.early) continue;
    const a = srcOf(ps.from), b = srcOf(ps.to), len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, hw = (ps.width || 0.6) / 2;
    for (let t = 0; t <= len; t += R / 2) for (let s = -hw; s <= hw; s += R / 2) {
      const i = Math.floor((a[0] + ux * t - uy * s - bx0) / R), j = Math.floor((a[1] + uy * t + ux * s - by0) / R);
      if (i >= 0 && j >= 0 && i < W && j < H) { wall[j * W + i] = 0; open[j * W + i] = 0; }
    }
  }
  // después de los pasos early, así un borde (p. ej. un ventanal) puede reemplazar un muro que se borró
  const blind = new Uint8Array(wall.length);
  for (const ed of cfg.edges || []) {
    if (ed.level !== L.id) continue;
    seg(ed.glass ? open : wall, srcOf(ed.from), srcOf(ed.to));
    if (ed.solid) seg(blind, srcOf(ed.from), srcOf(ed.to)); // "solid": paño ciego, un frente vidriado no lo convierte en vidrio
  }
  // config "solids": un bloque macizo (pared ancha, relleno) dado por un rectángulo
  for (const so of cfg.solids || []) {
    if (so.level !== L.id) continue;
    const ci = (x) => Math.floor((x - L.offset[0] + ORIGIN[0] - bx0) / R), cj = (y) => Math.floor((y - L.offset[1] + ORIGIN[1] - by0) / R);
    for (let j = cj(so.rect[1]); j <= cj(so.rect[3]); j++) for (let i = ci(so.rect[0]); i <= ci(so.rect[2]); i++) if (i >= 0 && j >= 0 && i < W && j < H) { wall[j * W + i] = 1; open[j * W + i] = 0; blind[j * W + i] = 1; duct[j * W + i] = 1; }
  }


  // --- componentes conexas (4-vecindad) sobre celdas libres
  const solid = new Uint8Array(N), outside = new Uint8Array(N);
  if (L.outline) {
    const [ox0, oy0, ox1, oy1] = L.outline; // en coordenadas de la planta de referencia
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = bx0 + (i + 0.5) * R + L.offset[0], y = by0 + (j + 0.5) * R + L.offset[1];
      // "also": rectángulos que se suman al recorte (en metros del mapa), cuando el edificio no es un rectángulo
      if ((x < ox0 || x > ox1 || y < oy0 || y > oy1) && !(L.also || []).some((q) => x - ORIGIN[0] > q[0] && x - ORIGIN[0] < q[2] && y - ORIGIN[1] > q[1] && y - ORIGIN[1] < q[3])) outside[j * W + i] = 1;
    }
  }
  for (let k = 0; k < N; k++) solid[k] = wall[k] | open[k] | outside[k];
  function components(free) {
    const lab = new Int32Array(N).fill(-1), comps = [];
    const st = new Int32Array(N);
    for (let s = 0; s < N; s++) {
      if (!free[s] || lab[s] >= 0) continue;
      const id = comps.length, c = { id, cells: [], border: false };
      let sp = 0; st[sp++] = s; lab[s] = id;
      while (sp) {
        const k = st[--sp]; c.cells.push(k);
        const i = k % W, j = (k / W) | 0;
        if (i === 0 || j === 0 || i === W - 1 || j === H - 1) c.border = true;
        for (const n of [i > 0 ? k - 1 : -1, i < W - 1 ? k + 1 : -1, j > 0 ? k - W : -1, j < H - 1 ? k + W : -1])
          if (n >= 0 && free[n] && lab[n] < 0) { lab[n] = id; st[sp++] = n; }
      }
      comps.push(c);
    }
    return { lab, comps };
  }
  // Distancia chamfer a lo sólido
  function dist(solidMask) {
    const d = new Float32Array(N);
    for (let k = 0; k < N; k++) d[k] = solidMask[k] ? 0 : 1e9;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i; if (!d[k]) continue;
      if (i > 0) d[k] = Math.min(d[k], d[k - 1] + 1);
      if (j > 0) d[k] = Math.min(d[k], d[k - W] + 1);
      if (i > 0 && j > 0) d[k] = Math.min(d[k], d[k - W - 1] + 1.414);
      if (i < W - 1 && j > 0) d[k] = Math.min(d[k], d[k - W + 1] + 1.414);
    }
    for (let j = H - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) {
      const k = j * W + i; if (!d[k]) continue;
      if (i < W - 1) d[k] = Math.min(d[k], d[k + 1] + 1);
      if (j < H - 1) d[k] = Math.min(d[k], d[k + W] + 1);
      if (i < W - 1 && j < H - 1) d[k] = Math.min(d[k], d[k + W + 1] + 1.414);
      if (i > 0 && j < H - 1) d[k] = Math.min(d[k], d[k + W - 1] + 1.414);
    }
    return d;
  }

  // 1) rellenar el interior de muros dobles y huecos diminutos
  {
    // solo muros: los umbrales de puertas (carpintería) no deben generar bolsillos que se rellenen
    const ws = new Uint8Array(N); for (let k = 0; k < N; k++) ws[k] = wall[k] | outside[k];
    const free = new Uint8Array(N); for (let k = 0; k < N; k++) free[k] = !ws[k];
    const { comps } = components(free);
    const d = dist(ws);
    for (const c of comps) {
      if (c.border) continue;
      let mx = 0; for (const k of c.cells) mx = Math.max(mx, d[k]);
      if (mx <= 2.6 || c.cells.length * R * R < 0.25) { if (process.env.DEBUG && c.cells.length > 2000) console.log("  relleno grande", c.cells.length, mx); for (const k of c.cells) { wall[k] = 1; solid[k] = 1; } }
    }
  }
  // 2) cerrar vanos: celdas a menos de CLOSE de lo sólido quedan fuera de los núcleos de local
  const d = dist(solid);
  const core = new Uint8Array(N); for (let k = 0; k < N; k++) core[k] = d[k] > CLOSE;
  const { lab: coreLab, comps: cores } = components(core);
  // 3) crecer los núcleos hacia las celdas libres (BFS multi-fuente)
  const room = new Int32Array(N).fill(-1);
  let q = [];
  for (let k = 0; k < N; k++) if (coreLab[k] >= 0) { room[k] = coreLab[k]; q.push(k); }
  for (let step = 0; step < CLOSE + 3 && q.length; step++) {
    const nq = [];
    for (const k of q) {
      const i = k % W;
      for (const n of [i > 0 ? k - 1 : -1, i < W - 1 ? k + 1 : -1, k - W, k + W])
        if (n >= 0 && n < N && !solid[n] && room[n] < 0) { room[n] = room[k]; nq.push(n); }
    }
    q = nq;
  }
  // config "fill": un pasillo más angosto que un local (no forma núcleo) se suma al local que indica "into"
  for (const f of cfg.fill || []) {
    if (f.level !== L.id) continue;
    const ck = (p) => Math.floor((p[1] - L.offset[1] + ORIGIN[1] - by0) / R) * W + Math.floor((p[0] - L.offset[0] + ORIGIN[0] - bx0) / R);
    const k0 = ck(f.at), id = room[ck(f.into)];
    if (id < 0 || room[k0] >= 0 || solid[k0] || outside[k0]) { console.log('  fill sin efecto en', f.at.join(','), 'local', room[k0], 'destino', id); continue; }
    const st = [k0]; room[k0] = id; let n = 1;
    while (st.length) { const k = st.pop(), i = k % W; for (const m of [i > 0 ? k - 1 : -1, i < W - 1 ? k + 1 : -1, k - W, k + W]) if (m >= 0 && m < N && !solid[m] && !outside[m] && room[m] < 0) { room[m] = id; st.push(m); n++; } }
    console.log('  fill', f.at.join(','), '->', (n * R * R).toFixed(1), 'm²');
  }
  // exterior = núcleos que tocan el borde del recorte
  const exterior = new Set(cores.filter((c) => c.border).map((c) => c.id));
  // PROBE_ROOM="pb,x,y;pb,x,y" (metros del mapa): dice en qué quedó cada punto al separar los locales
  if (process.env.PROBE_ROOM) for (const s of process.env.PROBE_ROOM.split(';')) { const [lv, px, py] = s.split(','); if (lv !== L.id) continue; const k = Math.floor((+py - L.offset[1] + ORIGIN[1] - by0) / R) * W + Math.floor((+px - L.offset[0] + ORIGIN[0] - bx0) / R); console.log('  probe', s, 'local', room[k], 'exterior', exterior.has(room[k]), 'nucleo', core[k], 'dist', d[k], 'solido', solid[k], 'afuera', outside[k]); }
  // celdas libres sin asignar (vanos angostos) -> al vecino más común o quedan como circulación
  // --- vectorización de locales
  const cellsOf = new Map();
  for (let k = 0; k < N; k++) { const r = room[k]; if (r >= 0 && !exterior.has(r)) { if (!cellsOf.has(r)) cellsOf.set(r, []); cellsOf.get(r).push(k); } }

  function contours(test, cells) {
    // aristas dirigidas con el interior a la izquierda
    const next = new Map();
    const add = (ax, ay, bx, by) => { const key = ax + ',' + ay; if (!next.has(key)) next.set(key, []); next.get(key).push([bx, by]); };
    for (const k of cells) {
      const i = k % W, j = (k / W) | 0;
      if (j === 0 || !test(k - W)) add(i, j, i + 1, j);
      if (i === W - 1 || !test(k + 1)) add(i + 1, j, i + 1, j + 1);
      if (j === H - 1 || !test(k + W)) add(i + 1, j + 1, i, j + 1);
      if (i === 0 || !test(k - 1)) add(i, j + 1, i, j);
    }
    const loops = [];
    for (const [startKey, list] of next) {
      while (list.length) {
        const [sx, sy] = startKey.split(',').map(Number);
        let px = sx, py = sy, [cx, cy] = list.pop();
        const loop = [[sx, sy]];
        let guard = 0;
        while (!(cx === sx && cy === sy) && guard++ < 1e6) {
          loop.push([cx, cy]);
          const cand = next.get(cx + ',' + cy);
          if (!cand || !cand.length) break;
          // preferir giro a la derecha para separar celdas que se tocan en diagonal
          const dx = cx - px, dy = cy - py;
          let bi = 0, best = -9;
          cand.forEach(([nx, ny], idx) => {
            const ex = nx - cx, ey = ny - cy;
            const cross = dx * ey - dy * ex; // >0 izquierda
            const score = cross < 0 ? 2 : cross === 0 ? 1 : 0;
            if (score > best) { best = score; bi = idx; }
          });
          const [nx, ny] = cand.splice(bi, 1)[0];
          px = cx; py = cy; cx = nx; cy = ny;
        }
        if (loop.length >= 4) loops.push(loop);
      }
    }
    return loops;
  }
  function simplify(loop, tol) {
    // quitar colineales, luego Douglas-Peucker sobre el anillo
    const pts = loop.filter((p, i) => {
      const a = loop[(i - 1 + loop.length) % loop.length], b = loop[(i + 1) % loop.length];
      return (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]) !== 0;
    });
    if (pts.length < 4) return pts;
    const dp = (arr) => {
      if (arr.length < 3) return arr;
      const [a, b] = [arr[0], arr[arr.length - 1]];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9;
      let mi = 0, md = 0;
      for (let i = 1; i < arr.length - 1; i++) {
        const dd = Math.abs((b[0] - a[0]) * (a[1] - arr[i][1]) - (a[0] - arr[i][0]) * (b[1] - a[1])) / L;
        if (dd > md) { md = dd; mi = i; }
      }
      if (md <= tol) return [a, b];
      const l = dp(arr.slice(0, mi + 1)), r = dp(arr.slice(mi));
      return l.slice(0, -1).concat(r);
    };
    let far = 0, fd = 0;
    for (let i = 1; i < pts.length; i++) { const dd = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]); if (dd > fd) { fd = dd; far = i; } }
    const s1 = dp(pts.slice(0, far + 1)), s2 = dp(pts.slice(far).concat([pts[0]]));
    return s1.slice(0, -1).concat(s2.slice(0, -1));
  }
  const area2 = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
  const toWorld = ([i, j]) => [r2(bx0 + i * R + L.offset[0] - ORIGIN[0]), r2(by0 + j * R + L.offset[1] - ORIGIN[1])];

  // --- textos -> etiquetas en coordenadas de esta planta
  const labels = [];
  for (const lc of cfg.labels.filter((x) => x.level === L.id)) {
    const { texts } = source(lc.source);
    const [lx0, ly0, lx1, ly1] = lc.bbox;
    for (const t of texts) {
      if (!lc.layers.includes(t.layer) || t.x < lx0 || t.x > lx1 || t.y < ly0 || t.y > ly1) continue;
      if (NOISE.test(t.text) && !lc.prefix) continue;
      // coordenadas en el recorte de esta planta (sin offset de planta)
      const x = t.x + lc.offset[0] - L.offset[0] + (t.w ? t.w / 2 : 0), y = t.y + lc.offset[1] - L.offset[1] - t.h / 2;
      let text = prettify(t.text);
      if (cfg.rename && text in cfg.rename) text = cfg.rename[text];
      if (!text) continue;
      labels.push({ text: (lc.prefix || '') + text, h: t.h, x, y });
    }
  }
  function roomAt(x, y) {
    const i0 = Math.floor((x - bx0) / R), j0 = Math.floor((y - by0) / R);
    for (let rad = 0; rad <= 8; rad++)
      for (let dj = -rad; dj <= rad; dj++) for (let di = -rad; di <= rad; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== rad) continue;
        const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= W || j >= H) continue;
        const r = room[j * W + i]; if (r >= 0 && !exterior.has(r)) return r;
      }
    return -1;
  }
  const names = new Map(), zones = [];
  for (const lb of labels) {
    if (lb.h >= 0.45) { if (!/^acceso/i.test(lb.text)) zones.push(lb); continue; } // títulos de área (direcciones)
    const r = roomAt(lb.x, lb.y);
    if (r < 0) continue;
    if (!names.has(r)) names.set(r, []);
    if (!names.get(r).includes(lb.text)) names.get(r).push(lb.text);
  }

  // --- POIs: escaleras, ascensores y núcleos sanitarios agrupando trazos cercanos
  function clusters(mask, minArea, gap = 4) {
    const dd = dist(mask);
    const m = new Uint8Array(N); for (let k = 0; k < N; k++) m[k] = dd[k] <= gap && !outside[k];
    const { comps } = components(m);
    const res = [];
    for (const c of comps) {
      let a = Infinity, b = Infinity, e = -Infinity, f = -Infinity, cnt = 0;
      for (const k of c.cells) if (mask[k]) { const i = k % W, j = (k / W) | 0; a = Math.min(a, i); b = Math.min(b, j); e = Math.max(e, i); f = Math.max(f, j); cnt++; }
      if (!cnt) continue;
      const area = (e - a + 1) * (f - b + 1) * R * R;
      if (area < minArea) continue;
      const [x0, y0] = toWorld([a, b]), [x1, y1] = toWorld([e + 1, f + 1]);
      res.push({ at: [r2((x0 + x1) / 2), r2((y0 + y1) / 2)], size: [r2(x1 - x0), r2(y1 - y0)] });
    }
    return res;
  }
  // forma de cada escalera a partir de los peldaños dibujados: hacia dónde corre (axis), dónde están los peldaños
  // (rows, en metros del mapa a lo largo del eje) y su ancho (cross)
  function stairShape(p) {
    const [cx, cy] = p.at, [sx, sy] = p.size;
    const i0 = Math.floor((cx - sx / 2 - L.offset[0] + ORIGIN[0] - bx0) / R), j0 = Math.floor((cy - sy / 2 - L.offset[1] + ORIGIN[1] - by0) / R);
    const ni = Math.round(sx / R), nj = Math.round(sy / R);
    const at = (i, j) => (i >= 0 && j >= 0 && i < ni && j < nj ? stair[(j0 + j) * W + i0 + i] : 0);
    // líneas a lo ancho: filas (peldaños perpendiculares a y) y columnas (perpendiculares a x)
    const lines = (n, m, get) => { const out = []; for (let a = 0; a < n; a++) { let c = 0; for (let b = 0; b < m; b++) c += get(a, b); out.push(c / m); } return out; };
    const rowsY = lines(nj, ni, (j, i) => at(i, j)), colsX = lines(ni, nj, (i, j) => at(i, j));
    // un peldaño ocupa al menos un tercio del ancho; se cuentan los grupos de filas seguidas
    const peaks = (v) => { const r = []; for (let a = 0; a < v.length; a++) if (v[a] > 0.3 && !(a && v[a - 1] > 0.3)) r.push(a); return r; };
    const py = peaks(rowsY), px = peaks(colsX);
    const axis = py.length >= px.length ? 'y' : 'x';
    const rows = (axis === 'y' ? py.map((j) => cy - sy / 2 + (j + 0.5) * R) : px.map((i) => cx - sx / 2 + (i + 0.5) * R)).map(r2);
    // a lo ancho: dónde pasan los peldaños (t)
    const pk = axis === 'y' ? py : px, n = axis === 'y' ? ni : nj;
    const has = (c, a) => (axis === 'y' ? at(c, a) || at(c, a - 1) || at(c, a + 1) : at(a, c) || at(a - 1, c) || at(a + 1, c));
    const t = []; for (let c = 0; c < n; c++) t.push(pk.length ? pk.filter((a) => has(c, a)).length / pk.length : 0);
    let c0 = t.findIndex((v) => v > 0.3), c1 = n - 1 - [...t].reverse().findIndex((v) => v > 0.3);
    const crossAt = (c) => r2((axis === 'y' ? cx - sx / 2 : cy - sy / 2) + c * R);
    const cross = c0 >= 0 ? [crossAt(c0), crossAt(c1 + 1)] : null;
    if (process.env.DEBUG_STAIRS) {
      console.log(`escalera ${L.id} ${p.at} ${p.size} eje ${axis} peldaños ${rows.length} ancho ${cross}`);
      for (let j = nj - 1; j >= 0; j -= 2) { let s = ''; for (let i = 0; i < ni; i += 1) s += at(i, j) ? '#' : '.'; console.log('   ' + s); }
    }
    // config "stairs": corrige lo que el dibujo no deja ver (dos tramos con descanso, para qué lado sube)
    const fix = (cfg.stairs || []).find((o) => o.level === L.id && Math.hypot(o.at[0] - cx, o.at[1] - cy) < 1.5);
    const keep = {}; for (const k of ['flights', 'up', 'name', 'style', 'first', 'path', 'width', 'rail', 'steps', 'words', 'foot', 'top', 'land', 'cross']) if (fix?.[k]) keep[k] = fix[k];
    return { axis, rows, cross, ...keep };
  }
  const pois = [
    ...clusters(stair, 3).map((p) => ({ ...p, type: 'stairs', ...stairShape(p) })),
    ...clusters(lift, 1.5, 3).filter((p) => p.size[0] < 6 && p.size[1] < 6).map((p) => ({ ...p, type: 'elevator' })),
  ];
  const voidPts = [];
  for (let a = 0; a < voidLines.length; a++) for (let b = a + 1; b < voidLines.length; b++) {
    const [[x1, y1], [x2, y2]] = voidLines[a], [[x3, y3], [x4, y4]] = voidLines[b];
    const den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4); if (Math.abs(den) < 1e-9) continue;
    const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den, u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / den;
    if (t > 0 && t < 1 && u > 0 && u < 1) voidPts.push([x1 + t * (x2 - x1), y1 + t * (y2 - y1)]);
  }
  // vacíos que el plano no marca con una cruz: config "voids" (un punto dentro, en metros del mapa)
  for (const v of cfg.voids || []) if (v.level === L.id) voidPts.push([v.at[0] - L.offset[0] + ORIGIN[0], v.at[1] - L.offset[1] + ORIGIN[1]]);
  const voidRooms = new Set(voidPts.map(([x, y]) => roomAt(x, y)));
  const walledVoids = new Set((cfg.voids || []).filter((v) => v.level === L.id && v.walls).map((v) => roomAt(v.at[0] - L.offset[0] + ORIGIN[0], v.at[1] - L.offset[1] + ORIGIN[1]))); // "walls": lo que lo rodea son paredes enteras, no la baranda de una galería
  const rooms = [];
  let n = 0;
  const holesPl = (cfg.openings || []).filter((o) => o.level === L.id && !o.under).map((o) => o.rect);
  const inHole = (k) => { if (!holesPl.length) return false; const [x, y] = toWorld([(k % W) + 0.5, ((k / W) | 0) + 0.5]); return holesPl.some((r) => x > r[0] && x < r[2] && y > r[1] && y < r[3]); };
  const catOf = new Map(); // id de región -> { category, area }, para los frentes vidriados
  for (const [rid, cells] of cellsOf) {
    const a = cells.length * R * R;
    if (a < 1.2) continue;
    const set = new Set(cells);
    const loops = contours((k) => set.has(k), cells).map((l) => simplify(l, 1.2)).filter((l) => l.length >= 3);
    const outer = loops.filter((l) => area2(l) > 0).sort((x, y) => area2(y) - area2(x));
    if (!outer.length) continue;
    const holes = loops.filter((l) => area2(l) < 0 && Math.abs(area2(l)) * R * R > 0.6);
    // ancla: celda más alejada de los bordes (para etiqueta y ruteo)
    let best = cells[0], bd = -1;
    // no cae sobre el hueco de una rampa o escalera, salvo que el local sea todo hueco
    for (const k of cells) if (d[k] > bd && !inHole(k)) { bd = d[k]; best = k; }
    if (bd < 0) for (const k of cells) if (d[k] > bd) { bd = d[k]; best = k; }
    const anchor = toWorld([(best % W) + 0.5, ((best / W) | 0) + 0.5]);
    let stairs = 0, wcs = 0;
    for (const k of cells) { stairs += stair[k]; wcs += wc[k]; }
    const nm = names.get(rid) || [];
    let category = 'office';
    if (stairs * R * R > Math.max(1.5, a * 0.15)) category = 'stairs';
    else if (wcs * R * R > Math.max(0.4, a * 0.03) && a < 60) category = 'restroom';
    else if (!nm.length && (a > 120 || (a > 50 && bd * R <= 1.4))) category = 'circulation'; // grande o largo y angosto: pasillo
    const main = nm[0] || '';
    if (/^(ba[ñn]os?|sanitarios?)\b/i.test(main)) category = 'restroom';
    else if (/atenci[oó]n al p[uú]blico|mesa de entradas|ventanilla|caja|espera|banco/i.test(main)) category = 'public';
    else if (/m[aá]quinas|archivo|dep[oó]sito|grabadores|t[eé]cnicos|programadores/i.test(main)) category = 'service';
    if (/cochera/i.test(nm.join(' '))) category = 'parking';
    if (voidRooms.has(rid)) category = 'void';
    catOf.set(rid, { category, area: a });
    const id = `${L.id}-${String(++n).padStart(3, '0')}`;
    let zone;
    if (nm.length && zones.length) {
      let bz = Infinity;
      for (const z of zones) { const dz = Math.hypot(z.x - (bx0 + ((best % W) + 0.5) * R), z.y - (by0 + (((best / W) | 0) + 0.5) * R)); if (dz < bz) { bz = dz; zone = z.text; } }
      if (bz > 30) zone = undefined;
    }
    const fallback = { stairs: 'Escalera', restroom: 'Baños', circulation: 'Circulación', office: 'Local', parking: 'Cochera', void: 'Vacío doble altura' }[category];
    rooms.push({
      id, name: nm[0] || `${fallback} ${L.short}-${n}`, alt: nm.slice(1), named: nm.length > 0, category, zone,
      area: Math.round(a), anchor, walls: walledVoids.has(rid) || undefined,
      outer: outer[0].map(toWorld),
      holes: holes.map((h) => h.map(toWorld)),
    });
  }

  // --- muros a rectángulos (fusión de corridas)
  function rects(mask) {
    const outR = [], open = new Map();
    for (let j = 0; j < H; j++) {
      const runs = [];
      for (let i = 0; i < W; ) {
        if (!mask[j * W + i]) { i++; continue; }
        let e = i; while (e < W && mask[j * W + e]) e++;
        runs.push([i, e]); i = e;
      }
      const nextOpen = new Map();
      for (const [a, b] of runs) {
        const key = a + ',' + b;
        if (open.has(key)) { const r = open.get(key); r[3] = j + 1 - r[1]; nextOpen.set(key, r); open.delete(key); }
        else { const r = [a, j, b - a, 1]; outR.push(r); nextOpen.set(key, r); }
      }
      open.clear(); for (const [k, v] of nextOpen) open.set(k, v);
    }
    return outR.map(([i, j, w, h]) => { const [x, y] = toWorld([i, j]); return [x, y, r2(w * R), r2(h * R)]; });
  }
  // solo muros dentro o junto al edificio (excluye veredas, cordones, etc.)
  const near = new Uint8Array(N);
  for (let k = 0; k < N; k++) {
    const r = room[k];
    if (r >= 0 && !exterior.has(r)) near[k] = 1;
  }
  const nd = dist(near);
  const wallKeep = new Uint8Array(N), openKeep = new Uint8Array(N);
  for (let k = 0; k < N; k++) { if ((nd[k] <= 6 || (duct[k] && nd[k] <= 35)) && !outside[k]) { wallKeep[k] = wall[k]; openKeep[k] = open[k] && !wall[k]; } }

  // --- puertas: bisagra = centro del arco; la hoja abierta es el radio cuyo extremo no apoya en muro
  const DOOR_WIDEN = cfg.doorWiden ?? 0.12;
  const cellAt = (x, y) => { const i = Math.floor((x - bx0) / R), j = Math.floor((y - by0) / R); return i >= 0 && j >= 0 && i < W && j < H ? j * W + i : -1; };
  const toW = ([x, y]) => [r2(x + L.offset[0] - ORIGIN[0]), r2(y + L.offset[1] - ORIGIN[1])];
  function circ(a, b, c) {
    const dd = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
    if (Math.abs(dd) < 1e-9) return null;
    const A = a[0] ** 2 + a[1] ** 2, Bq = b[0] ** 2 + b[1] ** 2, C = c[0] ** 2 + c[1] ** 2;
    return [(A * (b[1] - c[1]) + Bq * (c[1] - a[1]) + C * (a[1] - b[1])) / dd, (A * (c[0] - b[0]) + Bq * (a[0] - c[0]) + C * (b[0] - a[0])) / dd];
  }
  const doors = [], hinges = [];
  // puerta doble: dos arcos de igual radio que se tocan en la punta, con las bisagras a dos radios de distancia; cerradas, cada hoja apunta a la otra
  const arcs = swings.map((p) => { const a = p[0], z = p[p.length - 1], C = circ(a, p[p.length >> 1], z); return C && { C, tips: [a, z], r: Math.hypot(a[0] - C[0], a[1] - C[1]) }; }).filter(Boolean);
  const mateTip = (C, r) => {
    for (const o of arcs) {
      if (Math.abs(o.r - r) > 0.08 || Math.abs(Math.hypot(o.C[0] - C[0], o.C[1] - C[1]) - 2 * r) > 0.15) continue;
      const m = [(C[0] + o.C[0]) / 2, (C[1] + o.C[1]) / 2]; if (o.tips.some((q) => Math.hypot(q[0] - m[0], q[1] - m[1]) < 0.15)) return m;
    }
    return null;
  };
  for (const pts of swings) {
    const a = pts[0], c = pts[pts.length - 1], C = circ(a, pts[pts.length >> 1], c);
    if (!C) continue;
    const k0 = cellAt(C[0], C[1]);
    if (k0 < 0 || outside[k0] || nd[k0] > 6) continue;
    if (hinges.some((h) => Math.hypot(h[0] - C[0], h[1] - C[1]) < 0.05)) continue;
    // config "noDoors": puertas del plano que ya no existen (se mudaron); un punto cerca de la bisagra
    if ((cfg.noDoors || []).some((d) => d.level === L.id && Math.hypot(d.at[0] - L.offset[0] + ORIGIN[0] - C[0], d.at[1] - L.offset[1] + ORIGIN[1] - C[1]) < 0.6)) continue;
    hinges.push(C);
    const r = Math.hypot(a[0] - C[0], a[1] - C[1]);
    const hits = (E) => { let n = 0; for (let f = 1.05; f <= 1.4; f += 0.05) { const k = cellAt(C[0] + (E[0] - C[0]) * f, C[1] + (E[1] - C[1]) * f); if (k >= 0 && wall[k]) n++; } return n; };
    let [openE, closedE] = hits(a) <= hits(c) ? [a, c] : [c, a];
    const mt = mateTip(C, r), dm = (E) => Math.hypot(E[0] - mt[0], E[1] - mt[1]), mate = !!mt && Math.min(dm(a), dm(c)) < 0.15;
    if (mate) [openE, closedE] = dm(a) < dm(c) ? [c, a] : [a, c];
    // sin vidrio en el vano: se borra la carpintería a lo largo de la hoja cerrada
    const ux = (closedE[0] - C[0]) / r, uy = (closedE[1] - C[1]) / r;
    for (let t = -0.05; t <= r + 0.05; t += R / 2) for (let s = -0.2; s <= 0.2; s += R / 2) {
      const k = cellAt(C[0] + ux * t - uy * s, C[1] + uy * t + ux * s);
      if (k >= 0) openKeep[k] = 0;
    }
    // vano: si el muro sigue dibujado donde va la hoja cerrada (jambas, relleno de muro doble), se abre el espesor del muro
    // el vano se agranda ~12 cm del lado del picaporte (DOOR_WIDEN): así se pasa cómodo al caminar
    for (let t = 0.08; t <= r + DOOR_WIDEN; t += R / 2) for (const sg of [1, -1]) {
      const cut = [];
      for (let s = 0; s <= 0.9; s += R / 2) {
        const k = cellAt(C[0] + ux * t - uy * s * sg, C[1] + uy * t + ux * s * sg);
        if (k < 0) break;
        if (wall[k]) cut.push(k); else if (s > 0.12) { for (const q of cut) { wall[q] = 0; wallKeep[q] = 0; } cut.length = 0; break; }
      }
    }
    // vano limpio: restos de muro doble o jambas cruzadas (o vidrio) a menos de 45 cm de la hoja se borran, así la puerta siempre se puede pasar
    for (let t = 0.04; t <= r + DOOR_WIDEN - 0.04; t += R / 2) for (let s = -0.45; s <= 0.45; s += R / 2) {
      const k = cellAt(C[0] + ux * t - uy * s, C[1] + uy * t + ux * s);
      if (k >= 0) { wall[k] = 0; wallKeep[k] = 0; open[k] = 0; openKeep[k] = 0; }
    }
    const [hx, hy] = toW(C);
    doors.push([hx, hy, r2(r), Math.round(Math.atan2(openE[1] - C[1], openE[0] - C[0]) * 1000) / 1000, Math.round(Math.atan2(closedE[1] - C[1], closedE[0] - C[0]) * 1000) / 1000]);
    if (mate) doors.at(-1).mate = true;
  }
  // pasos que el plano tapa con una línea suelta (borde de losa, proyección): config "passages", en metros del mapa
  const doorCut = new Uint8Array(N); // celdas de una puerta de config: un frente vidriado "extra" no las vuelve a tapar
  for (const ps of cfg.passages || []) {
    if (ps.level !== L.id) continue;
    const a = [ps.from[0] - L.offset[0] + ORIGIN[0], ps.from[1] - L.offset[1] + ORIGIN[1]];
    const b = [ps.to[0] - L.offset[0] + ORIGIN[0], ps.to[1] - L.offset[1] + ORIGIN[1]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, hw = (ps.width || 0.6) / 2;
    const ext = ps.leaf ? DOOR_WIDEN / 2 : 0; // puertas de config: también un poco más anchas
    for (let t = -ext; t <= len + ext; t += R / 2) for (let s = -hw; s <= hw; s += R / 2) {
      const k = cellAt(a[0] + ux * t - uy * s, a[1] + uy * t + ux * s);
      if (k >= 0) { wall[k] = 0; wallKeep[k] = 0; if (!ps.early) { open[k] = 0; openKeep[k] = 0; } if (ps.leaf) doorCut[k] = 1; } // también abre un vidrio (puerta en un frente vidriado); un paso early respeta el ventanal que se dibujó encima
    }
    // "leaf": true dibuja la hoja de la puerta. Si el paso cruza el muro (más ancho que largo) abre hacia "to";
    // si corre a lo largo del muro (from → to es el vano), la hoja se acomoda más abajo, cuando ya están los frentes
    if (ps.leaf) {
      const w = ps.width || 0.6, mx = (ps.from[0] + ps.to[0]) / 2, my = (ps.from[1] + ps.to[1]) / 2, wx = -uy, wy = ux;
      if (w > len && len < 0.8) doors.push([r2(mx - wx * w / 2), r2(my - wy * w / 2), r2(w), Math.round(Math.atan2(uy, ux) * 1000) / 1000, Math.round(Math.atan2(wy, wx) * 1000) / 1000]);
      else { const D = [r2(ps.from[0]), r2(ps.from[1]), r2(len), 0, Math.round(Math.atan2(uy, ux) * 1000) / 1000]; D.auto = true; doors.push(D); }
    }
  }
  // config "glazeFronts": los tabiques finos entre una oficina y un pasillo o hall pasan a ser frente vidriado (antepecho + vidrio)
  const gf = cfg.glazeFronts;
  if (gf && (gf.levels || []).includes(L.id)) {
    const skip = new Set((gf.except || []).filter((e) => e.level === L.id).map((e) => room[cellAt(e.at[0] - L.offset[0] + ORIGIN[0], e.at[1] - L.offset[1] + ORIGIN[1])]));
    const kind = (rid) => { const c = catOf.get(rid); if (!c || skip.has(rid)) return 0; if (c.category === 'circulation' || c.category === 'void' || (c.category === 'public' && c.area >= 100)) return 2; if (c.category === 'office' || c.category === 'service' || c.category === 'public') return 1; return 0; };
    const side = (k, di, dj) => { let i = k % W, j = (k / W) | 0, t = 0; while (t < 6) { i += di; j += dj; if (i < 0 || j < 0 || i >= W || j >= H) return [-1, t]; const q = j * W + i; if (!wallKeep[q]) return [outside[q] ? -1 : room[q], t]; t++; } return [-1, t]; };
    let changed = 0; const mark = [];
    for (let k = 0; k < N; k++) {
      if (!wallKeep[k] || blind[k]) continue;
      for (const [di, dj] of [[1, 0], [0, 1]]) {
        const [a, ta] = side(k, -di, -dj), [b, tb] = side(k, di, dj);
        if (a < 0 || b < 0 || a === b || ta + tb + 1 > (gf.maxCells || 3)) continue;
        const ka = kind(a), kb = kind(b);
        if (ka && kb && ka !== kb) { mark.push(k); break; }
      }
    }
    for (const k of mark) { wallKeep[k] = 0; openKeep[k] = 1; changed++; }
    // "extra": franjas donde el frente es una pared gruesa o doble en el plano: se borra todo el espesor
    // y queda una línea de vidrio al medio, solo donde había muro (los vanos de las puertas quedan abiertos)
    for (const e of (gf.extra || []).filter((q) => q.level === L.id)) {
      const [x0, y0, x1, y1] = [e.rect[0] - L.offset[0] + ORIGIN[0], e.rect[1] - L.offset[1] + ORIGIN[1], e.rect[2] - L.offset[0] + ORIGIN[0], e.rect[3] - L.offset[1] + ORIGIN[1]];
      const i0 = Math.floor((x0 - bx0) / R), i1 = Math.floor((x1 - bx0) / R), j0 = Math.floor((y0 - by0) / R), j1 = Math.floor((y1 - by0) / R);
      const horiz = i1 - i0 >= j1 - j0, mid = horiz ? Math.round((j0 + j1) / 2) : Math.round((i0 + i1) / 2);
      for (let u = horiz ? i0 : j0; u <= (horiz ? i1 : j1); u++) {
        let any = false, door = false;
        for (let v = horiz ? j0 : i0; v <= (horiz ? j1 : i1); v++) { const k = horiz ? v * W + u : u * W + v; if (k >= 0 && k < N && doorCut[k]) door = true; }
        for (let v = horiz ? j0 : i0; v <= (horiz ? j1 : i1); v++) { const k = horiz ? v * W + u : u * W + v; if (k >= 0 && k < N && (wallKeep[k] || openKeep[k])) { any = true; wallKeep[k] = 0; openKeep[k] = 0; changed++; } }
        if (any && !door) for (const v of [mid - 1, mid]) { const k = horiz ? v * W + u : u * W + v; if (k >= 0 && k < N) openKeep[k] = 1; }
      }
      // "joins": los tabiques (o vidrios) que llegan a la franja se estiran hasta la línea del frente, así no queda un hueco en el encuentro
      if (e.joins) for (let u = horiz ? i0 : j0; u <= (horiz ? i1 : j1); u++) for (const [v0, dir] of [[(horiz ? j0 : i0) - 1, 1], [(horiz ? j1 : i1) + 1, -1]]) {
        const at = (v) => horiz ? v * W + u : u * W + v;
        if (!wallKeep[at(v0)] && !openKeep[at(v0)]) continue;
        let back = 0; while (back < 3 && wallKeep[at(v0 - dir * back)]) back++;
        const pane = openKeep[at(v0 - dir * back)] === 1; // remate corto de un paño de vidrio: sigue siendo vidrio
        for (let v = v0 - dir * (pane ? back : 0); v !== (dir > 0 ? mid - 1 : mid); v += dir) { const k = at(v); if (doorCut[k]) continue; wallKeep[k] = pane ? 0 : 1; openKeep[k] = pane ? 1 : 0; wall[k] = 1; changed++; }
      }
    }
    console.log(`  ${L.id}: frentes vidriados ${changed} celdas`);
  }
  // muros que ya no se dibujan (los reemplazó un frente vidriado) tampoco frenan al caminar ni al calcular recorridos; el vidrio que quedó, sí
  const freed = new Map();
  for (let k = 0; k < N; k++) {
    if (outside[k] || nd[k] > 6) continue;
    if (openKeep[k]) wall[k] = 1;
    else if (wall[k] && !wallKeep[k]) { wall[k] = 0; const [wx, wy] = [bx0 + (k % W) * R + L.offset[0] - ORIGIN[0], by0 + ((k / W) | 0) * R + L.offset[1] - ORIGIN[1]], z = Math.round(wx / 5) * 5 + ',' + Math.round(wy / 5) * 5; freed.set(z, (freed.get(z) || 0) + 1); }
  }
  if (freed.size) console.log('  muros invisibles sacados (celdas por zona):', [...freed].map(([z, n]) => z + ' ' + n).join(' | '));
  const columns = [];
  for (const [a, b, w, h] of colRects) {
    const k = cellAt(a + w / 2, b + h / 2);
    if (k < 0 || outside[k] || nd[k] > 6) continue;
    const [x, y] = toW([a, b]);
    // config "noColumns": pilares del plano que no existen (un punto cerca del centro, en metros del mapa)
    if ((cfg.noColumns || []).some((c) => c.level === L.id && Math.hypot(c.at[0] - (x + w / 2), c.at[1] - (y + h / 2)) < 0.6)) continue;
    columns.push([x, y, r2(w), r2(h)]);
  }

  // vanos: para cada puerta, el hueco real entre jambas [x, y, ancho, fondo, 1 si está en un frente vidriado], para dibujarle marco y dintel
  const frames = [];
  {
    const sol = new Uint8Array(N); for (let k = 0; k < N; k++) sol[k] = wallKeep[k] || openKeep[k] ? 1 : 0;
    const toP = (x, y) => [x - L.offset[0] + ORIGIN[0], y - L.offset[1] + ORIGIN[1]];
    for (const [x, y, w, h] of columns) { const [px, py] = toP(x, y); for (let yy = py + R / 2; yy < py + h; yy += R / 2) for (let xx = px + R / 2; xx < px + w; xx += R / 2) { const k = cellAt(xx, yy); if (k >= 0) sol[k] = 1; } }
    const seen = new Set();
    const halls = new Set((cfg.annotations || []).filter((a) => a.level === L.id && a.category === 'circulation').map((a) => room[cellAt(...toP(a.at[0], a.at[1]))])); // pasillos según las anotaciones: las puertas no abren hacia ahí
    // en una función aparte y con contadores enteros: como bucle suelto en el nivel superior, Node 26 lo optimizaba mal y no terminaba nunca
    const steps = (a, z, st) => { const n = Math.max(0, Math.floor((z - a) / st + 1e-6)); return Array.from({ length: n + 1 }, (_, i) => a + i * st); };
    const openingOf = (D) => {
      const q = Math.round(D[4] / (Math.PI / 2)); if (Math.abs(D[4] - q * Math.PI / 2) > 0.2) return;
      const ux = Math.round(Math.cos(q * Math.PI / 2)), uy = Math.round(Math.sin(q * Math.PI / 2)), r = D[2], [hx, hy] = toP(D[0], D[1]);
      const at = (t, s) => cellAt(hx + ux * t - uy * s, hy + uy * t + ux * s);
      const hit = (t) => { for (const s of [-0.14, -0.05, 0, 0.05, 0.14]) { const k = at(t, s); if (k >= 0 && sol[k]) return true; } return false; };
      let t0 = null, t1 = null;
      for (const v of steps(0, r / 2 + 0.45, R / 4)) if (hit(r / 2 - v)) { t0 = r / 2 - v; break; }
      for (const t of D.mate ? steps(r * 1.5, 2 * r + 0.4, R / 4) : steps(r / 2, r + 1.1, R / 4)) if (hit(t)) { t1 = t; break; }
      // si el plano no dibuja una de las jambas, vale el largo de la hoja (o de las dos, en una puerta doble)
      if (D.mate) { t0 ??= -0.03; t1 ??= 2 * r + 0.03; } else if (t0 !== null || t1 !== null) { t0 ??= -0.05; t1 ??= r + 0.06; }
      if (t0 === null || t1 === null || t1 - t0 < 0.5 || t1 - t0 > (D.mate ? 3.2 : 2.3)) return;
      // espesor: el del lado más fino (del otro puede haber un muro perpendicular o una columna)
      const thick = (t) => { let a = null, z = null; for (const s of steps(-0.4, 0.4, R / 4)) { const k = at(t, s); if (k >= 0 && sol[k]) { if (a === null) a = s; z = s; } else if (a !== null && s > 0.14) break; else if (a !== null && z < -0.14) { a = z = null; } } return a === null ? [-0.05, 0.05] : [a, z]; };
      const A = thick(t0 - R / 2), Z = thick(t1 + R / 2); let s = A[1] - A[0] <= Z[1] - Z[0] ? A : Z;
      if (Math.abs(s[0] + s[1]) / 2 > 0.22) s = [-0.05, 0.05]; // un muro corrido de la línea de la hoja no es su jamba
      if (s[1] - s[0] > 0.32) s = [-0.08, 0.08];
      if (s[1] - s[0] < 0.1) { const m = (s[0] + s[1]) / 2; s = [m - 0.05, m + 0.05]; }
      const isG = (t) => { for (const v of [-0.14, -0.05, 0, 0.05, 0.14]) { const k = at(t, v); if (k >= 0 && openKeep[k]) return true; } return false; };
      const glassy = isG(t0 - R / 2) || isG(t1 + R / 2) || isG(t0 - 0.35) || isG(t1 + 0.35);
      const pt = (t, v) => [hx + ux * t - uy * v, hy + uy * t + ux * v];
      if (D.auto) {
        // hoja: bisagra en una jamba, abierta hacia adentro del local más chico y donde no choque con un muro
        const mid = (t0 + t1) / 2, sm = (s[0] + s[1]) / 2, len = Math.min(0.95, t1 - t0 - 0.1);
        const areaAt = (sg) => { for (const v of steps(0.35, 1.05, 0.1)) { const k = at(mid, sm + sg * v); if (k >= 0 && room[k] >= 0) { const o = catOf.get(room[k]); return !o ? 1e6 : o.category === 'circulation' || halls.has(room[k]) ? 1e5 + o.area : o.area; } } return 1e6; };
        let best = null;
        for (const sg of [1, -1]) for (const end of [0, 1]) {
          const th = end ? t1 - 0.05 : t0 + 0.05; let bad = 0;
          for (const v of steps(0.25, len, R / 2)) { const k = at(th, sm + sg * v); if (k < 0 || sol[k]) bad++; }
          const sc = areaAt(sg) + bad * 1e3 + end * 0.01; if (!best || sc < best.sc) best = { sc, sg, end, th };
        }
        const [px, py] = pt(best.th, sm), [wx, wy] = toW([px, py]), cx = best.end ? -ux : ux, cy = best.end ? -uy : uy, ang = (a, o) => Math.round(Math.atan2(o, a) * 1000) / 1000;
        D[0] = wx; D[1] = wy; D[2] = r2(len); D[3] = ang(-uy * best.sg, ux * best.sg); D[4] = ang(cx, cy);
      }
      const p = pt(t0, s[0]), z = pt(t1, s[1]), [x0, y0] = toW([Math.min(p[0], z[0]), Math.min(p[1], z[1])]), [x1, y1] = toW([Math.max(p[0], z[0]), Math.max(p[1], z[1])]);
      const key = Math.round((x0 + x1) * 4) + ',' + Math.round((y0 + y1) * 4); if (seen.has(key) || frames.some((f) => Math.hypot(f[0] - x0, f[1] - y0, f[2] - (x1 - x0), f[3] - (y1 - y0)) < 0.25)) return; seen.add(key);
      frames.push([x0, y0, r2(x1 - x0), r2(y1 - y0), glassy ? 1 : 0, uy ? 1 : 0]);
    };
    doors.forEach(openingOf);
    for (const D of doors) if (D.auto) { if (!D[3] && !frames.some((f) => D[0] > f[0] - 0.4 && D[0] < f[0] + f[2] + 0.4 && D[1] > f[1] - 0.4 && D[1] < f[1] + f[3] + 0.4)) { D[3] = Math.round((D[4] + Math.PI / 2) * 1000) / 1000; console.log('  puerta sin vano', D.join(',')); } delete D.auto; }
    console.log(`  ${L.id}: ${doors.length} puertas, ${frames.length} vanos con marco`);
  }

  // huella del edificio = locales + muros
  const foot = new Uint8Array(N);
  for (let k = 0; k < N; k++) foot[k] = near[k] || wallKeep[k] || openKeep[k];
  const footCells = []; for (let k = 0; k < N; k++) if (foot[k]) footCells.push(k);
  // losa que ningún local ni vacío cubre: el pie de los muros y los recovecos encerrados entre ellos
  const slab = new Uint8Array(N);
  {
    const off = new Uint8Array(N); for (let k = 0; k < N; k++) { off[k] = !foot[k]; slab[k] = foot[k] && !(room[k] >= 0 && catOf.has(room[k]) && !wallKeep[k] && !openKeep[k]) ? 1 : 0; }
    for (const c of components(off).comps) if (!c.border && c.cells.length * R * R < 40) for (const k of c.cells) if (!exterior.has(room[k]) && !outside[k]) slab[k] = 1;
    for (const o of cfg.openings || []) if (o.level === L.id && !o.under) for (let k = 0; k < N; k++) if (slab[k]) { const [x, y] = toWorld([(k % W) + 0.5, ((k / W) | 0) + 0.5]); if (x > o.rect[0] && x < o.rect[2] && y > o.rect[1] && y < o.rect[3]) slab[k] = 0; }
  }
  // una tira de losa con vacío de los dos lados (la línea que separaba dos dobles alturas) no es piso
  { const vd = (k) => k >= 0 && k < N && room[k] >= 0 && voidRooms.has(room[k]), hit = (k, s) => { for (let t = 1; t <= 6; t++) if (vd(k + s * t)) return true; return false; }, cut = [];
    for (let k = 0; k < N; k++) if (slab[k] && !wallKeep[k] && !openKeep[k] && ((hit(k, 1) && hit(k, -1)) || (hit(k, W) && hit(k, -W)))) cut.push(k);
    for (const k of cut) slab[k] = 0; }
  const footLoops = contours((k) => foot[k] === 1, footCells).map((l) => simplify(l, 1.5)).filter((l) => l.length >= 3 && area2(l) * R * R > 20);

  // --- caminable para ruteo (grilla 0.2 m, RLE por fila)
  const G = 2, GW = Math.ceil(W / G), GH = Math.ceil(H / G);
  const walk = new Uint8Array(GW * GH);
  for (let gj = 0; gj < GH; gj++) for (let gi = 0; gi < GW; gi++) {
    // 0 = bloqueado (afuera, vacío), 1 = caminable, 2 = muro (atravesable con costo alto si no hay otra salida)
    let v = 1;
    for (let dj = 0; dj < G && v; dj++) for (let di = 0; di < G && v; di++) {
      const i = gi * G + di, j = gj * G + dj;
      if (i >= W || j >= H) { v = 0; break; }
      const k = j * W + i;
      if (outside[k] || (room[k] >= 0 && (voidRooms.has(room[k]) || exterior.has(room[k])))) v = 0;
      else if (wall[k]) v = 2;
    }
    walk[gj * GW + gi] = v;
  }
  const rle = [];
  for (let gj = 0; gj < GH; gj++) {
    // corridas "valor cantidad" separadas por punto: 0x12.1x40.2x3
    const row = []; let cur = walk[gj * GW], cnt = 0;
    for (let gi = 0; gi < GW; gi++) { const v = walk[gj * GW + gi]; if (v === cur) cnt++; else { row.push(cur + 'x' + cnt); cur = v; cnt = 1; } }
    row.push(cur + 'x' + cnt); rle.push(row.join('.'));
  }
  const [ox, oy] = toWorld([0, 0]);

  // lugares para autos (rol "bays"): sus líneas, sin repetir. Se saltea un lugar que pisa una rampa y un contorno grande, que no es un lugar
  const ramps = (cfg.landmarks || []).filter((m) => m.level === L.id && m.kind === 'ramp').map((m) => { const w = (m.width || 5) / 2, dx = m.to[0] - m.from[0], dy = m.to[1] - m.from[1], h = Math.abs(dx) > Math.abs(dy); return [Math.min(m.from[0], m.to[0]) - (h ? 0 : w), Math.min(m.from[1], m.to[1]) - (h ? w : 0), Math.max(m.from[0], m.to[0]) + (h ? 0 : w), Math.max(m.from[1], m.to[1]) + (h ? w : 0)]; });
  const bays = new Map(); let onRamp = 0;
  for (const p of polylines) {
    if (role[p.layer] !== 'bays' || !inside(p)) continue;
    const q = p.pts.map(([x, y]) => [r2(x + L.offset[0] - ORIGIN[0]), r2(y + L.offset[1] - ORIGIN[1])]); if (p.closed) q.push(q[0]);
    if (q.length > 3) {
      if (Math.abs(area2(q)) > 20) continue; // el lugar más grande no llega a 15 m²
      const xs = q.map((a) => a[0]), ys = q.map((a) => a[1]);
      if (ramps.some((r) => Math.max(...xs) > r[0] + 0.05 && Math.min(...xs) < r[2] - 0.05 && Math.max(...ys) > r[1] + 0.05 && Math.min(...ys) < r[3] - 0.05)) { onRamp++; continue; }
    }
    for (let i = 1; i < q.length; i++) { const s = [q[i - 1], q[i]].sort((a, b) => a[0] - b[0] || a[1] - b[1]).flat(); if (Math.hypot(s[2] - s[0], s[3] - s[1]) > 0.1) bays.set(s.map((v) => Math.round(v * 10)).join(), s); }
  }
  if (onRamp) console.log(`  ${L.id}: ${onRamp} lugares para autos sin dibujar, pisan una rampa`);

  out.levels.push({
    id: L.id, name: L.name, short: L.short, ordinal: L.ordinal, elevation: L.elevation, height: L.height,
    footprint: footLoops.map((l) => l.map(toWorld)),
    walls: rects(wallKeep),
    glass: rects(openKeep),
    slab: rects(slab), // losa donde no hay local ni vacío (debajo de los muros y en recovecos): cierra el cielorraso de la planta de abajo
    doors,
    frames,
    columns,
    rooms,
    bays: bays.size ? [...bays.values()] : undefined,
    zones: zones.map((z) => ({ text: z.text, pos: toWorld([(z.x - bx0) / R, (z.y - by0) / R]) })),
    pois,
    grid: { origin: [ox, oy], cell: R * G, w: GW, h: GH, enc: 'vxn', rle },
  });
  console.log(`${L.id}: ${W}x${H} celdas, ${rooms.length} locales (${rooms.filter((r) => r.named).length} con nombre), muros ${out.levels.at(-1).walls.length} rect, vidrio ${out.levels.at(-1).glass.length}, puertas ${doors.length}, columnas ${columns.length}, conductos ${ducts}`);

  // debug PNG
  if (process.env.DEBUG) {
    const { Resvg } = await import('@resvg/resvg-js');
    const s = 12; const hue = (i) => `hsl(${Math.round((i * 137.5) % 360)},70%,75%)`;
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W / 10 * s}" height="${H / 10 * s}"><rect width="100%" height="100%" fill="#fff"/>`;
    const px = ([x, y]) => `${((x - ox) * s).toFixed(1)},${((H * R - (y - oy)) * s).toFixed(1)}`;
    rooms.forEach((r, i) => {
      const d = [r.outer, ...r.holes].map((l) => 'M' + l.map(px).join('L') + 'Z').join('');
      svg += `<path d="${d}" fill="${r.category === 'circulation' ? '#eee' : hue(i)}" fill-rule="evenodd" stroke="#555" stroke-width="0.5"/>`;
    });
    for (const [x, y, w, h] of out.levels.at(-1).walls) svg += `<rect x="${((x - ox) * s).toFixed(1)}" y="${((H * R - (y - oy) - h) * s).toFixed(1)}" width="${(w * s).toFixed(1)}" height="${(h * s).toFixed(1)}" fill="#222"/>`;
    for (const [x, y, w, h] of out.levels.at(-1).glass) svg += `<rect x="${((x - ox) * s).toFixed(1)}" y="${((H * R - (y - oy) - h) * s).toFixed(1)}" width="${(w * s).toFixed(1)}" height="${(h * s).toFixed(1)}" fill="#29f"/>`;
    for (const r of rooms) svg += `<text x="${px(r.anchor).split(',')[0]}" y="${px(r.anchor).split(',')[1]}" font-size="11" text-anchor="middle" font-family="Arial">${r.name.replace(/[<&>]/g, ' ').slice(0, 28)}</text>`;
    svg += '</svg>';
    mkdirSync(resolve(root, 'data/preview'), { recursive: true });
    writeFileSync(resolve(root, `data/preview/build_${L.id}.png`), new Resvg(svg, { font: { loadSystemFonts: true } }).render().asPng());
  }
}

// --- conectores verticales: mismos tipos alineados en plantas consecutivas
out.connectors = [];
const byOrd = [...out.levels].sort((a, b) => a.ordinal - b.ordinal);
for (let i = 0; i + 1 < byOrd.length; i++) {
  const A = byOrd[i], B = byOrd[i + 1];
  for (const p of A.pois) for (const q of B.pois) {
    if (p.type !== q.type) continue;
    if (Math.hypot(p.at[0] - q.at[0], p.at[1] - q.at[1]) > (p.type === 'elevator' ? 2.5 : 5)) continue;
    out.connectors.push({ type: p.type, a: { level: A.id, at: p.at }, b: { level: B.id, at: q.at }, auto: true });
  }
}
for (const c of cfg.connectors || []) {
  // "replace": true reemplaza al conector detectado del mismo tipo entre esas plantas que quede a menos de 6 m (p. ej. para fijar dónde arranca y dónde llega una escalera)
  if (c.replace) out.connectors = out.connectors.filter((o) => !(o.auto && o.type === c.type && o.a.level === c.a.level && o.b.level === c.b.level && Math.hypot(o.a.at[0] - c.a.at[0], o.a.at[1] - c.a.at[1]) < 6 && Math.hypot(o.b.at[0] - c.b.at[0], o.b.at[1] - c.b.at[1]) < 6));
  out.connectors.push(c);
}
out.annotations = cfg.annotations || [];
out.sills = (cfg.edges || []).filter((e) => e.glass && e.sill).map((e) => ({ level: e.level, from: e.from, to: e.to, h: e.sill })); // antepecho de un ventanal, si no es el de 0,9 m
out.preferred = cfg.preferred || []; // recorridos habituales: el ruteo los prefiere (no bloquea nada)
out.doorStyles = cfg.doorStyles || []; // puertas que no son de madera: "blanca" o "vidrio" (un punto en la bisagra)
out.voidWalls = cfg.voidWalls || []; // paredes enteras que dan a un vacío (si no, lo que rodea un vacío es baranda)
out.paint = cfg.paint || []; // paredes pintadas de otro color: un rectángulo y el color, hasta la altura del frente
// config "openings": hueco del piso donde pasa una escalera o una rampa. "keep" es la orilla por donde se sale caminando (n, s, e, o): ahí no va baranda. "under": no hay hueco, es el pie de una escalera que ocupa el piso y no se atraviesa
out.openings = cfg.openings || [];
for (const o of out.openings) {
  const g = out.levels.find((l) => l.id === o.level).grid, [x0, y0, x1, y1] = o.walk || o.rect;
  g.rle = g.rle.map((row, j) => {
    const y = g.origin[1] + (j + 0.5) * g.cell; if (y < y0 || y > y1) return row;
    const cells = row.split('.').flatMap((run) => { const [v, n] = run.split('x').map(Number); return Array(n).fill(v); }).map((v, i) => { const x = g.origin[0] + (i + 0.5) * g.cell; return v === 1 && x > x0 && x < x1 ? 3 : v; });
    const runs = []; for (const v of cells) runs.length && runs[runs.length - 1][0] === v ? runs[runs.length - 1][1]++ : runs.push([v, 1]);
    return runs.map((r) => r.join('x')).join('.');
  });
}
// config "outdoor": vereda por la que se puede caminar (un rectángulo), para llegar a los locales que sólo dan a la calle
for (const o of cfg.outdoor || []) {
  const lv = out.levels.find((l) => l.id === o.level), g = lv.grid, [x0, y0, x1, y1] = o.rect;
  // la pared del borde del edificio puede caer en una celda de afuera: ahí sigue siendo pared
  const wallAt = (x, y) => lv.walls.some((w) => Math.min(w[0] + w[2], x + g.cell / 2) - Math.max(w[0], x - g.cell / 2) > 0.02 && Math.min(w[1] + w[3], y + g.cell / 2) - Math.max(w[1], y - g.cell / 2) > 0.02);
  g.rle = g.rle.map((row, j) => {
    const y = g.origin[1] + (j + 0.5) * g.cell; if (y < y0 || y > y1) return row;
    const cells = row.split('.').flatMap((run) => { const [v, n] = run.split('x').map(Number); return Array(n).fill(v); }).map((v, i) => { const x = g.origin[0] + (i + 0.5) * g.cell; return v === 0 && x > x0 && x < x1 ? (wallAt(x, y) ? 2 : 1) : v; });
    const runs = []; for (const v of cells) runs.length && runs[runs.length - 1][0] === v ? runs[runs.length - 1][1]++ : runs.push([v, 1]);
    return runs.map((r) => r.join('x')).join('.');
  });
}
out.plates = cfg.plates || []; // carteles de oficinas sin puerta en el plano
out.fronts = cfg.fronts || []; // cómo se ve el frente de cada oficina (estilo por local, un punto adentro)
out.landmarks = cfg.landmarks || []; // puntos con nombre que no son un local: recepción, control de acceso
out.entrances = cfg.entrances || [];
// ubicación real: un punto del plano con su latitud/longitud y el giro del plano respecto del este (para el GPS)
if (cfg.geo) out.geo = cfg.geo;
// exterior (veredas, calles, marquesina, parasoles…) tomado de fotos: lo dibuja el visor
if (cfg.exterior) out.exterior = cfg.exterior;
if (cfg.roof) out.roof = cfg.roof; // cubierta decorativa para el modo caminata (p. ej. bóveda sobre el hall)
console.log('conectores', out.connectors.map((c) => c.type + ':' + c.a.level + '>' + c.b.level).join(' '));
const dest = resolve(dirname(cfgPath), 'building.json');
writeFileSync(dest, JSON.stringify(out));
console.log('->', dest, (JSON.stringify(out).length / 1024).toFixed(0), 'KB');

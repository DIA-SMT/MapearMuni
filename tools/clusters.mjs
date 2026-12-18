// Detecta "islas" de dibujo en el espacio modelo (cada planta suele ser una isla)
// y lista los títulos cercanos. Uso: node clusters.mjs <json> [celda=3] [minEntidades=500]
import { readFileSync, writeFileSync } from 'node:fs';
import { flatten } from './geom.mjs';

const [, , file, cellArg = '3', minArg = '500'] = process.argv;
const db = JSON.parse(readFileSync(file, 'utf8'));
const { polylines, texts } = flatten(db);
const cell = +cellArg;
const grid = new Map();
const key = (i, j) => i + ',' + j;
polylines.forEach((p, idx) => {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const [x, y] of p.pts) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
  if (c - a > 200 || d - b > 200) return; // marcos de lámina, xlines
  p.bb = [a, b, c, d];
  for (let i = Math.floor(a / cell); i <= Math.floor(c / cell); i++)
    for (let j = Math.floor(b / cell); j <= Math.floor(d / cell); j++) {
      const k = key(i, j);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(idx);
    }
});
const seen = new Set(), clusters = [];
for (const k of grid.keys()) {
  if (seen.has(k)) continue;
  const stack = [k]; seen.add(k);
  const cl = { cells: 0, ids: new Set(), bb: [Infinity, Infinity, -Infinity, -Infinity] };
  while (stack.length) {
    const cur = stack.pop(); cl.cells++;
    const [i, j] = cur.split(',').map(Number);
    for (const id of grid.get(cur)) cl.ids.add(id);
    cl.bb = [Math.min(cl.bb[0], i * cell), Math.min(cl.bb[1], j * cell), Math.max(cl.bb[2], (i + 1) * cell), Math.max(cl.bb[3], (j + 1) * cell)];
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const nk = key(i + di, j + dj);
      if (grid.has(nk) && !seen.has(nk)) { seen.add(nk); stack.push(nk); }
    }
  }
  if (cl.ids.size >= +minArg) clusters.push(cl);
}
clusters.sort((a, b) => a.bb[1] - b.bb[1] || a.bb[0] - b.bb[0]);
const out = [];
for (const [n, cl] of clusters.entries()) {
  const [x0, y0, x1, y1] = cl.bb;
  const layers = {};
  for (const id of cl.ids) layers[polylines[id].layer] = (layers[polylines[id].layer] || 0) + 1;
  const near = texts.filter((t) => t.x > x0 - 15 && t.x < x1 + 15 && t.y > y0 - 15 && t.y < y1 + 5 && /PLANTA|PISO|SUBSUELO|NIVEL|TERRAZA|ENTREPISO|AZOTEA|CORTE|VISTA|ESC/i.test(t.text));
  const ntext = texts.filter((t) => t.x > x0 && t.x < x1 && t.y > y0 && t.y < y1).length;
  console.log(`#${n} bb=${[x0, y0, x1, y1].map(Math.round)} size=${Math.round(x1 - x0)}x${Math.round(y1 - y0)} ents=${cl.ids.size} texts=${ntext}`);
  console.log('   top layers:', Object.entries(layers).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([l, c]) => `${l}:${c}`).join(' '));
  for (const t of near.slice(0, 8)) console.log('   title?', Math.round(t.x), Math.round(t.y), t.layer, '|', t.text.slice(0, 60));
  out.push({ n, bb: cl.bb, ents: cl.ids.size });
}
writeFileSync(file.replace(/\.json$/, '.clusters.json'), JSON.stringify(out));

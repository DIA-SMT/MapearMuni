// Busca el desplazamiento (y escala) que alinea dos recortes del dibujo usando columnas
// (polígonos cerrados pequeños, casi cuadrados). Uso:
// node register.mjs <jsonA> x0,y0,x1,y1 <jsonB> x0,y0,x1,y1
import { readFileSync } from 'node:fs';
import { flatten } from './geom.mjs';

const cache = new Map();
function cols(file, bb) {
  if (!cache.has(file)) cache.set(file, flatten(JSON.parse(readFileSync(file, 'utf8')), { includeHatch: true }));
  const { polylines } = cache.get(file);
  const [x0, y0, x1, y1] = bb.split(',').map(Number);
  const out = [];
  for (const p of polylines) {
    if (!p.closed) continue;
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const [x, y] of p.pts) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
    const w = c - a, h = d - b;
    if (w < 0.15 || h < 0.15 || w > 0.7 || h > 0.7 || Math.max(w, h) / Math.min(w, h) > 2.2) continue;
    const cx = (a + c) / 2, cy = (b + d) / 2;
    if (cx < x0 || cx > x1 || cy < y0 || cy > y1) continue;
    if (!out.some((q) => Math.hypot(q[0] - cx, q[1] - cy) < 0.3)) out.push([cx, cy]);
  }
  return out;
}
const [, , fa, ba, fb, bbB] = process.argv;
const A = cols(fa, ba), B = cols(fb, bbB).map(([x, y]) => (process.env.ROT180 ? [-x, -y] : [x, y]));
console.log('columns A', A.length, 'B', B.length);
// Prueba escalas y desplazamientos: cada par (a,b) propone un desplazamiento; votación.
let best = null;
for (const s of [1, 0.95, 1 / 0.95, 0.9, 1 / 0.9, 0.98, 1 / 0.98, 0.97, 1 / 0.97, 0.96, 1/0.96]) {
  const votes = new Map();
  for (const a of A) for (const b of B) {
    const dx = a[0] - b[0] * s, dy = a[1] - b[1] * s;
    const k = Math.round(dx * 5) + ',' + Math.round(dy * 5);
    votes.set(k, (votes.get(k) || 0) + 1);
  }
  for (const [k, v] of votes) if (!best || v > best.v) best = { s, k, v };
}
const [kx, ky] = best.k.split(',').map((n) => +n / 5);
// refinamiento: media de los residuos de los pares emparejados
let sx = 0, sy = 0, n = 0;
for (const b of B) {
  const px = b[0] * best.s + kx, py = b[1] * best.s + ky;
  let m = null, md = 0.5;
  for (const a of A) { const d = Math.hypot(a[0] - px, a[1] - py); if (d < md) { md = d; m = a; } }
  if (m) { sx += m[0] - px; sy += m[1] - py; n++; }
}
console.log('scale', best.s, 'dx', (kx + sx / n).toFixed(3), 'dy', (ky + sy / n).toFixed(3), 'votes', best.v, 'matched', n, '/', B.length);

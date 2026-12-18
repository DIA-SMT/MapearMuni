// Renderiza el espacio modelo (o un recorte) a PNG para inspección visual.
// Uso: node render.mjs <json> <out.png> [x0,y0,x1,y1] [capas|*] [ancho] [rotulos:capa1,capa2]
import { readFileSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import { flatten } from './geom.mjs';

const [, , file, out, bboxArg, layersArg = '*', widthArg = '2400', labelsArg = ''] = process.argv;
const db = JSON.parse(readFileSync(file, 'utf8'));
const layerSet = layersArg === '*' ? null : new Set(layersArg.split(','));
const { polylines, texts } = flatten(db, { layers: layerSet, includeHatch: process.env.HATCH === "1" });

let [x0, y0, x1, y1] = bboxArg && bboxArg !== 'auto' ? bboxArg.split(',').map(Number) : [Infinity, Infinity, -Infinity, -Infinity];
if (!bboxArg || bboxArg === 'auto') {
  const xs = [], ys = [];
  for (const p of polylines) for (const v of p.pts) { xs.push(v[0]); ys.push(v[1]); }
  xs.sort((a, b) => a - b); ys.sort((a, b) => a - b);
  const q = (a, f) => a[Math.floor(f * (a.length - 1))];
  [x0, y0, x1, y1] = [q(xs, 0.002), q(ys, 0.002), q(xs, 0.998), q(ys, 0.998)];
  console.log('auto bbox', [x0, y0, x1, y1].map(Math.round).join(','));
}
const W = +widthArg, s = W / (x1 - x0), H = Math.round((y1 - y0) * s);
const palette = ['#222', '#c0392b', '#2471a3', '#239b56', '#b9770e', '#7d3c98', '#17a589', '#a04000', '#5d6d7e', '#d4ac0d'];
const colorOf = {}; let ci = 0;
let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="100%" height="100%" fill="white"/>`;
for (const p of polylines) {
  const c = (colorOf[p.layer] ??= palette[ci++ % palette.length]);
  const d = p.pts.map((v, i) => `${i ? 'L' : 'M'}${((v[0] - x0) * s).toFixed(1)},${((y1 - v[1]) * s).toFixed(1)}`).join('');
  svg += `<path d="${d}${p.closed ? 'Z' : ''}" fill="none" stroke="${c}" stroke-width="0.6"/>`;
}
const labelLayers = labelsArg ? new Set(labelsArg.split(',')) : null;
for (const t of texts) {
  if (labelLayers && !labelLayers.has(t.layer)) continue;
  const x = (t.x - x0) * s, y = (y1 - t.y) * s;
  if (x < 0 || y < 0 || x > W || y > H) continue;
  const esc = t.text.replace(/[<&>]/g, ' ');
  svg += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${Math.max(9, t.h * s)}" fill="#0a5" font-family="Arial">${esc}</text>`;
}
svg += '</svg>';
writeFileSync(out.replace(/\.png$/, '.svg'), svg);
const png = new Resvg(svg, { font: { loadSystemFonts: true } }).render().asPng();
writeFileSync(out, png);
console.log('layers', Object.keys(colorOf).map((l) => `${l}=${colorOf[l]}`).join(' '));

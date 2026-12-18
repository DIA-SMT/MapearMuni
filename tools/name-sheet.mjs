// Lámina para nombrar locales: una planta con cada local sin nombre numerado, para que alguien que conoce
// el edificio escriba "12: Intendencia" y se cargue en annotations. Guarda también la tabla número → local.
// Uso: node tools/name-sheet.mjs <building.json> <planta> <salida.png> [m² mínimo, por defecto 4]
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { Resvg } = require('@resvg/resvg-js');
const [file, lvId, out, minArg] = process.argv.slice(2);
if (!file || !lvId || !out) { console.error('Uso: node tools/name-sheet.mjs <building.json> <planta> <salida.png> [m² mínimo]'); process.exit(1); }
const B = JSON.parse(readFileSync(file, 'utf8'));
const L = B.levels.find((l) => l.id === lvId);
if (!L) { console.error('No hay planta ' + lvId + '. Plantas: ' + B.levels.map((l) => l.id).join(', ')); process.exit(1); }
const minA = +minArg || 4;
const named = new Map((B.annotations || []).filter((a) => a.level === lvId && a.name).map((a) => [a.at.join(','), a.name]));
const pin = (lp, x, y) => { let c = false; for (let i = 0, j = lp.length - 1; i < lp.length; j = i++) { const [xi, yi] = lp[i], [xj, yj] = lp[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const nameOf = (r) => { for (const a of B.annotations || []) if (a.level === lvId && a.name && pin(r.outer, a.at[0], a.at[1])) return a.name; return r.named ? r.name : ''; };

// límites: la huella de la planta
const pts = L.footprint.flat();
const x0 = Math.floor(Math.min(...pts.map((p) => p[0]))) - 1, x1 = Math.ceil(Math.max(...pts.map((p) => p[0]))) + 1;
const y0 = Math.floor(Math.min(...pts.map((p) => p[1]))) - 1, y1 = Math.ceil(Math.max(...pts.map((p) => p[1]))) + 1;
const S = 18, M = 40, TOP = 70, W = (x1 - x0) * S + M * 2, H = (y1 - y0) * S + M + TOP + 30;
const px = (x, y) => [M + (x - x0) * S, TOP + (y1 - y) * S];
const path = (loops) => loops.map((l) => 'M' + l.map((p) => px(...p).map((v) => v.toFixed(1)).join(',')).join('L') + 'Z').join('');

// numeración: de arriba hacia abajo y de izquierda a derecha, en franjas de 6 m
const list = L.rooms.filter((r) => r.category !== 'void' && r.area >= minA);
list.sort((a, b) => Math.floor((y1 - a.anchor[1]) / 6) - Math.floor((y1 - b.anchor[1]) / 6) || a.anchor[0] - b.anchor[0]);
const table = list.map((r, i) => ({ n: i + 1, id: r.id, at: r.anchor.map((v) => +v.toFixed(2)), area: Math.round(r.area), name: nameOf(r) }));

let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="Arial"><rect width="100%" height="100%" fill="#fff"/>`;
svg += `<text x="${M}" y="32" font-size="22" font-weight="bold" fill="#0b377f">${L.name}: ¿qué oficina es cada número?</text>`;
svg += `<text x="${M}" y="54" font-size="13" fill="#4a5f80">Respondé por ejemplo «12: Intendencia». Los que ya tienen nombre aparecen en azul. Grilla cada 5 m.</text>`;
for (const r of L.rooms) if (r.category === 'void') svg += `<path d="${path([r.outer, ...(r.holes || [])])}" fill="#eef2f8" fill-rule="evenodd"/>`;
const byId = new Map(table.map((t) => [t.id, t]));
for (const r of L.rooms) {
  if (r.category === 'void') continue;
  const t = byId.get(r.id);
  svg += `<path d="${path([r.outer, ...(r.holes || [])])}" fill="${!t ? '#f4f6f9' : t.name ? '#dbe8ff' : '#fff7d1'}" fill-rule="evenodd"/>`;
}
for (const [x, y, w, h] of L.walls) { const [a, b] = px(x, y + h); svg += `<rect x="${a.toFixed(1)}" y="${b.toFixed(1)}" width="${(w * S).toFixed(1)}" height="${(h * S).toFixed(1)}" fill="#26334d"/>`; }
for (const [x, y, w, h] of L.glass) { const [a, b] = px(x, y + h); svg += `<rect x="${a.toFixed(1)}" y="${b.toFixed(1)}" width="${(w * S).toFixed(1)}" height="${(h * S).toFixed(1)}" fill="#2e9bff"/>`; }
for (const [hx, hy, r, , ac] of L.doors || []) { const [a, b] = px(hx, hy), [c, d] = px(hx + Math.cos(ac) * r, hy + Math.sin(ac) * r); svg += `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="#c0392b" stroke-width="3"/>`; }
for (let x = Math.ceil(x0 / 5) * 5; x <= x1; x += 5) { const [a] = px(x, 0); svg += `<line x1="${a}" y1="${TOP}" x2="${a}" y2="${H - 30}" stroke="#7a8aa6" stroke-width="0.5" stroke-dasharray="3 5"/><text x="${a}" y="${H - 12}" font-size="11" text-anchor="middle" fill="#4a5f80">${x}</text>`; }
for (let y = Math.ceil(y0 / 5) * 5; y <= y1; y += 5) { const [, b] = px(0, y); svg += `<line x1="${M}" y1="${b}" x2="${W - M}" y2="${b}" stroke="#7a8aa6" stroke-width="0.5" stroke-dasharray="3 5"/><text x="${M - 6}" y="${b + 4}" font-size="11" text-anchor="end" fill="#4a5f80">${y}</text>`; }
// escaleras, con su nombre si lo tiene
for (const c of B.connectors) for (const e of [c.a, c.b]) if (e.level === lvId) {
  const [a, b] = px(...e.at), nm = c.name || [c.a, c.b].map((q) => (B.levels.find((l) => l.id === q.level).pois || []).find((p) => Math.hypot(p.at[0] - q.at[0], p.at[1] - q.at[1]) < 3)?.name).find(Boolean) || 'Escalera';
  svg += `<rect x="${a - 9}" y="${b - 9}" width="18" height="18" rx="4" fill="#0b377f"/><path d="M${a - 5} ${b + 5}h3v-3h3v-3h3v-3" stroke="#fff" stroke-width="1.8" fill="none"/>`;
  svg += `<text x="${a + 13}" y="${b + 4}" font-size="11" font-weight="bold" fill="#0b377f" stroke="#fff" stroke-width="3" paint-order="stroke">${nm}</text>`;
}
for (const t of table) {
  const [a, b] = px(...t.at), r = t.n >= 100 ? 12 : 10.5;
  if (t.name) { svg += `<text x="${a}" y="${b + 4}" font-size="10.5" font-weight="bold" text-anchor="middle" fill="#0066ff" stroke="#fff" stroke-width="3" paint-order="stroke">${t.n} ${t.name}</text>`; continue; }
  svg += `<circle cx="${a}" cy="${b}" r="${r}" fill="#0b377f"/><text x="${a}" y="${b + 4}" font-size="11" font-weight="bold" text-anchor="middle" fill="#fff">${t.n}</text>`;
}
svg += '</svg>';
writeFileSync(out, new Resvg(svg, { font: { loadSystemFonts: true } }).render().asPng());
const tab = out.replace(/\.png$/i, '') + '.json';
writeFileSync(tab, JSON.stringify({ level: lvId, rooms: table }, null, 1));
console.log(`${out}: ${table.length} locales numerados (${table.filter((t) => !t.name).length} sin nombre); tabla en ${tab}`);

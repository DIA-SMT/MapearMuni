// Prueba del ruteo del visor fuera del navegador. Uso: node test-route.mjs <building.json> <idDestino> [sinEscaleras]
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../viewer/index.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const code = (cut('function stageLoop', '// escalera con peldaños') + cut('function decodeGrid', 'function pointIn') + html.slice(html.indexOf('function pointIn'), html.indexOf('\n}\n', html.indexOf('function pointIn')) + 3) + cut('class Heap', 'const len =')).replace('if (!found) return null;', 'if (!found) { console.log("guard", guard, heap.size, S, T); return null; }');
const B = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const levels = [...B.levels].sort((a, b) => b.ordinal - a.ordinal);
const fn = new Function('B', 'levels', code + '; return { decodeGrid, findRoute, snap };');
const api = fn(B, levels);
for (const L of levels) L.walk = api.decodeGrid(L.grid);
const e = B.entrances[0];
const target = levels.flatMap((L) => L.rooms.map((r) => ({ ...r, level: L.id }))).find((r) => r.id === process.argv[3]);
const L0 = levels.find((L) => L.id === e.level), L1 = levels.find((L) => L.id === target.level);
console.log('snap', api.snap(L0, ...e.at), api.snap(L1, ...target.anchor));
const t = Date.now();
const legs = api.findRoute({ level: e.level, at: e.at }, { level: target.level, at: target.anchor }, !!process.argv[4]);
console.log('ms', Date.now() - t, legs ? legs.map((l) => `${l.L.id}:${l.pts.length}pts ${l.conn?.type || ''}`).join(' | ') + (legs.partial ? ' (hasta el punto más cercano: sin puerta en el plano)' : '') : 'SIN RUTA');
// diagnóstico: BFS sobre celdas != 0
{
  const g = L0.grid, a = L0.walk, s = api.snap(L0, ...e.at), t = api.snap(L1, ...target.anchor);
  const seen = new Uint8Array(a.length); const st = [s]; seen[s] = 1; let c = 0;
  while (st.length) { const k = st.pop(); c++; const i = k % g.w; for (const n of [i > 0 ? k - 1 : -1, i < g.w - 1 ? k + 1 : -1, k - g.w, k + g.w]) if (n >= 0 && n < a.length && a[n] && !seen[n]) { seen[n] = 1; st.push(n); } }
  const cnt = [0, 0, 0]; for (const v of a) cnt[v]++;
  console.log('alcanzables', c, 'destino alcanzado', !!seen[t], 'conteo 0/1/2', cnt, 'origen', g.origin, g.w, g.h);
}

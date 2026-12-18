// Inspección rápida: textos de títulos y extensión de entidades por capa.
// Uso: node inspect.mjs <json> [capa1,capa2]
import { readFileSync } from 'node:fs';
const [, , file, layersArg] = process.argv;
const db = JSON.parse(readFileSync(file, 'utf8'));
const ents = db.entities;
console.log('sample keys', Object.keys(ents[0]));
const owners = {};
for (const e of ents) owners[e.ownerBlockRecordSoftId ?? e.ownerHandle ?? '?'] = (owners[e.ownerBlockRecordSoftId ?? e.ownerHandle ?? '?'] || 0) + 1;
console.log('owners', owners);
const txt = (e) => (e.text ?? e.contents ?? '').replace(/\\[A-Za-z][^;]*;|[{}]|\\P/g, ' ').trim();
const layers = (layersArg || 'TITULOS,TEXTO,NOMTAB,S-TEXTO,FINO,PRESENTACION - ROTULO').split(',');
for (const e of ents) {
  if (!layers.includes(e.layer)) continue;
  if (e.type !== 'MTEXT' && e.type !== 'TEXT') continue;
  const p = e.insertionPoint || e.startPoint || {};
  console.log(e.layer.padEnd(10), Math.round(p.x), Math.round(p.y), '|', txt(e).slice(0, 70));
}

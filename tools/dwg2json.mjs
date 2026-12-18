// Convierte un DWG a JSON (DwgDatabase de libredwg-web) para inspeccionarlo y procesarlo.
// Uso: node dwg2json.mjs <archivo.dwg> <salida.json>
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Dwg_File_Type, LibreDwg } from '@mlightcad/libredwg-web';

const [, , input, output] = process.argv;
const libredwg = await LibreDwg.create(fileURLToPath(new URL('./node_modules/@mlightcad/libredwg-web/wasm/', import.meta.url)));
const buf = readFileSync(input);
const dwg = libredwg.dwg_read_data(new Uint8Array(buf).buffer, Dwg_File_Type.DWG);
const db = libredwg.convert(dwg);
libredwg.dwg_free(dwg);

const replacer = (k, v) => (v instanceof Uint8Array ? undefined : typeof v === 'bigint' ? Number(v) : v);
writeFileSync(output, JSON.stringify(db, replacer));

// Resumen
const ents = db.entities || [];
const byLayer = {};
for (const e of ents) {
  const l = (byLayer[e.layer] ??= {});
  l[e.type] = (l[e.type] || 0) + 1;
}
console.log('entities:', ents.length, 'blocks:', (db.tables?.BLOCK_RECORD?.entries || []).length);
console.log(JSON.stringify(byLayer, null, 0).replace(/},/g, '},\n'));

// Arma la carpeta publicable de un proyecto: visor + building.json.
// Uso: node package.mjs ../projects/<proyecto>
import { copyFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
const dir = resolve(process.argv[2]);
const site = resolve(dir, 'site');
mkdirSync(site, { recursive: true });
copyFileSync(resolve(import.meta.dirname, '../viewer/index.html'), resolve(site, 'index.html'));
copyFileSync(resolve(dir, 'building.json'), resolve(site, 'building.json'));
console.log('listo:', site);

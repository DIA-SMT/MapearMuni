// Servidor estático mínimo para previsualizar. Uso: node serve.mjs <carpeta> [puerto]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, normalize } from 'node:path';
const root = resolve(process.argv[2] || '.'), port = +process.argv[3] || 5178;
const types = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.mp4': 'video/mp4', '.glb': 'model/gltf-binary' };
createServer(async (req, res) => {
  const p = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^([/\\])+/, '');
  const file = resolve(root, p || 'index.html');
  if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
  try {
    const b = await readFile(file);
    const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
    if (m) { // rangos, para poder adelantar videos
      const s = m[1] ? +m[1] : 0, e = m[2] ? Math.min(+m[2], b.length - 1) : b.length - 1;
      res.writeHead(206, { 'content-type': types[extname(file)] || 'application/octet-stream', 'content-range': `bytes ${s}-${e}/${b.length}`, 'accept-ranges': 'bytes', 'content-length': e - s + 1 });
      return res.end(b.subarray(s, e + 1));
    }
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream', 'content-length': b.length }); res.end(b); }
  catch { res.writeHead(404); res.end('no encontrado'); }
}).listen(port, () => console.log('http://localhost:' + port));

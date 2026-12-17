// Petit serveur local : visible uniquement depuis ce PC (127.0.0.1).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('./site', import.meta.url)), port = 4180;
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2' };

createServer(async (q, r) => {
  try {
    const path = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    const file = normalize(join(dir, path === '/' ? 'index.html' : path));
    if (!file.startsWith(dir + sep)) throw new Error('hors dossier');
    const body = await readFile(file);
    r.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  } catch { r.writeHead(404).end('Introuvable'); }
}).on('error', (e) => {
  if (e.code !== 'EADDRINUSE') throw e;
  console.log(`La demo tourne deja sur http://localhost:${port}`);
}).listen(port, '127.0.0.1', () => console.log(`Demo ouverte sur http://localhost:${port}\nLaisse cette fenetre ouverte. Ferme-la pour arreter.`));

// The dashboard's local server. It listens on 127.0.0.1 only, and it can only read: nothing on the page can change a file.
import http from 'node:http';
import net from 'node:net';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.woff2': 'font/woff2' };
const freePort = async from => { for (let p = from; p < from + 50; p++) if (await new Promise(ok => { const s = net.createServer().once('error', () => ok(false)).once('listening', () => s.close(() => ok(true))).listen(p, '127.0.0.1'); })) return p; throw new Error('no free port'); };

async function file(res, base, name) {
  let f; try { f = path.join(base, decodeURIComponent(name)); } catch { f = ''; }
  const data = f.startsWith(base + path.sep) ? await readFile(f).catch(() => null) : null;
  if (!data) return res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
  res.writeHead(200, { 'content-type': TYPES[path.extname(f).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' }).end(data);
}

export async function serve(p) {
  const port = await freePort(4400), sitePort = await freePort(port + 10), site = `http://localhost:${sitePort}`;
  const only = (o, answer) => http.createServer((req, res) => { if (![`localhost:${o}`, `127.0.0.1:${o}`].includes(req.headers.host) || req.method !== 'GET') return res.writeHead(403).end(); let u; try { u = new URL(req.url, 'http://x').pathname; } catch { return res.writeHead(400).end(); } answer(u, req, res); });
  const state = () => { const s = p.story(); return { site, changed: p.changed(), brief: { name: p.brief().name, text: p.brief().text, photos: p.photos() }, story: s && { brand: s.brand, fonts: s.fonts, colors: s.colors, shots: (s.shots ?? []).map(({ image, line, move, out }) => ({ image, line, move, out })) }, stages: p.stages() }; };
  const clients = new Set(); let last = '';
  setInterval(() => { if (!clients.size) return; let s; try { s = JSON.stringify(state()); } catch { return; } if (s !== last) { last = s; for (const c of clients) c.write(`data: ${s}\n\n`); } }, 500);

  // The site has an address of its own, so the page being built stays apart from the dashboard.
  only(sitePort, (u, req, res) => file(res, p.site, u.endsWith('/') ? u + 'index.html' : u)).listen(sitePort, '127.0.0.1');
  only(port, (u, req, res) => {
    if (u === '/events') { let s; try { s = state(); } catch (e) { return res.writeHead(500).end(e.message); } res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }); res.write(`data: ${JSON.stringify(s)}\n\n`); clients.add(res); req.on('close', () => clients.delete(res)); return; }
    if (u.startsWith('/photo/')) return file(res, p.images, u.slice(7));
    if (u.startsWith('/picture/')) return file(res, p.pictures, u.slice(9));
    file(res, pub, u === '/' ? 'index.html' : u);
  }).listen(port, '127.0.0.1', () => { const url = `http://localhost:${port}`; p.setAddress({ url, site }); console.log(`dashboard: ${url}`); });
}

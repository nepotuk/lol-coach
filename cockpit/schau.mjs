// Fotografiert Seiten der gebauten App in Handygröße, immer mit Testdaten und ohne Netz zu GitHub. Aufruf: node cockpit/schau.mjs start vorspiel
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { chromium } from 'playwright';
const arg = process.argv.slice(2), hol = (n, sonst) => { const i = arg.indexOf(`--${n}`); return i < 0 ? sonst : arg.splice(i, 2)[1]; };
const dist = resolve(hol('dist', 'dist')), ziel = resolve(process.env.SCHAU_ZIEL ?? hol('ziel', `${process.env.HOME}/.lol-cockpit/bilder/0`)), name = hol('name', 'blick'), seiten = arg.filter((x) => /^[a-z]+(\/[A-Za-z0-9]+){0,2}$/.test(x)).slice(0, 4);
if (!seiten.length || !existsSync(join(dist, 'index.html'))) { console.log('Nenne mindestens eine Seite, und bau die App vorher.'); process.exit(1); }
setTimeout(() => { console.log('Zu langsam, abgebrochen.'); process.exit(1); }, 50e3).unref();
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const s = createServer((q, r) => { const f = normalize(join(dist, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'))); if (!f.startsWith(dist + sep) || !existsSync(f) || !statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[extname(f)] ?? 'application/octet-stream' }); r.end(readFileSync(f)); });
await new Promise((f) => s.listen(0, '127.0.0.1', f)); mkdirSync(ziel, { recursive: true });
const b = await chromium.launch(), k = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1.5, colorScheme: 'dark', locale: 'de-DE', reducedMotion: 'reduce', serviceWorkers: 'block' });
await k.route(/api\.github\.com|api\.riotgames\.com/, (r) => r.abort());
await Promise.all(seiten.map(async (x, i) => {
  const p = await k.newPage(), fehler = []; p.on('pageerror', (e) => fehler.push(e.message));
  await p.goto(`http://127.0.0.1:${s.address().port}/#/${x}`); await p.waitForSelector('main .wechsel', { timeout: 15000 }); await p.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {}); await p.waitForTimeout(400);
  const h = await p.evaluate(() => ({ hoch: document.documentElement.scrollHeight, breit: document.documentElement.scrollWidth - innerWidth })), d = join(ziel, `${name}-${i + 1}.png`);
  await p.screenshot({ path: d, fullPage: true, clip: { x: 0, y: 0, width: 393, height: Math.min(1700, Math.max(852, h.hoch)) } });
  console.log(`${x}: ${d}${h.breit > 0 ? ` (Seite ist ${h.breit} Pixel zu breit)` : ''}${fehler.length ? ` Fehler: ${fehler.join('; ')}` : ''}`);
}));
await b.close(); s.close();

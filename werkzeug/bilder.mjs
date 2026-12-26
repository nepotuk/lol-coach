// Öffnet die gebaute App und macht Bilder: node werkzeug/bilder.mjs <ordner> <design> <iphone|pc> <hell|dunkel> seite1 seite2 …
import { chromium, webkit } from 'playwright'; import { mkdirSync } from 'node:fs';
const [ordner, design, geraet, schema, ...seiten] = process.argv.slice(2), iphone = geraet === 'iphone'; mkdirSync(ordner, { recursive: true });
const b = await (iphone ? webkit : chromium).launch(), k = await b.newContext({ viewport: iphone ? { width: 393, height: 852 } : { width: 1360, height: 860 }, deviceScaleFactor: iphone ? 2 : 1, isMobile: iphone, hasTouch: iphone, colorScheme: schema === 'dunkel' ? 'dark' : 'light', locale: 'de-DE', timezoneId: 'Europe/Berlin', serviceWorkers: 'block' });
const p = await k.newPage(), fehler = []; p.on('pageerror', (e) => fehler.push(String(e))); p.on('console', (m) => m.type() === 'error' && fehler.push(m.text()));
await p.goto(process.env.URL ?? 'http://localhost:4173/'); await p.waitForSelector('.kopf h1');
if (design !== 'arena') { await p.goto('about:blank'); await p.goto(`${process.env.URL ?? 'http://localhost:4173/'}#/mehr`); await p.click(`.designs button:nth-child(${['ios', 'glas', 'arena', 'karte'].indexOf(design) + 1})`); await p.waitForTimeout(200); }
for (const s of seiten) { const voll = s.endsWith('+'), pfad = s.replace('+', ''); if (pfad === 'spiel') { await p.evaluate(() => (location.hash = '#/spiele')); await p.waitForSelector('a.zeile[href*="spiele/"]'); await p.click('a.zeile[href*="spiele/"]'); } else await p.evaluate((x) => (location.hash = `#/${x}`), pfad);
  await p.waitForTimeout(500); await p.waitForLoadState('networkidle').catch(() => {}); const breit = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (breit > 0) fehler.push(`${s}: ${breit}px zu breit`);
  await p.screenshot({ path: `${ordner}/${design}-${geraet}-${schema}-${pfad.replace(/\//g, '_')}.png`, fullPage: voll }); }
console.log(design, geraet, schema, fehler.length ? [...new Set(fehler)] : 'ohne Fehler'); await b.close();

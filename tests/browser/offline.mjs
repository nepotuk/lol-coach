// Service Worker: Die App muss ohne Internet öffnen. Läuft unter 127.0.0.1, weil er unter localhost aus ist.
import { chromium } from 'playwright';
setTimeout(() => { console.log('ABBRUCH: zu langsam'); process.exit(1); }, 90e3).unref();
const b = await chromium.launch(), k = await b.newContext(), p = await k.newPage(), u = process.env.URL ?? 'http://127.0.0.1:4174/';
await p.goto(u); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(800); await p.reload(); await p.waitForTimeout(800); await k.setOffline(true); await p.reload(); await p.waitForSelector('.gruss b'); await p.evaluate(() => (location.hash = '#/meta')); await p.waitForSelector('main[data-seite=meta] .liste .zeile');
console.log('Offline geöffnet:', await p.textContent('h1'), '| Bilder geladen:', await p.evaluate(() => [...document.images].filter((i) => i.naturalWidth).length)); await b.close();

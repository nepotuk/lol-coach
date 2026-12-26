// Erzeugt die App-Symbole aus der SVG-Vorlage.
import { chromium } from 'playwright'; import { readFileSync } from 'node:fs';
const svg = readFileSync('public/bilder/symbol.svg', 'utf8'), b = await chromium.launch(), p = await b.newPage();
for (const [datei, g, voll] of [['symbol-180', 180, 1], ['symbol-192', 192, 0], ['symbol-512', 512, 0], ['symbol-voll-512', 512, 1]]) { await p.setViewportSize({ width: g, height: g }); await p.setContent(`<style>body{margin:0}svg{display:block;width:${g}px;height:${g}px}</style>${voll ? svg.replace('rx="114"', '') : svg}`); await p.screenshot({ path: `public/bilder/${datei}.png`, omitBackground: true }); }
await b.close();

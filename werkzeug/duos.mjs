// Zählt die Duos aus einem gespeicherten Zählstand nach. Aufruf: node werkzeug/duos.mjs <zustand.json.gz> <daten-repo>
import { build } from 'esbuild';
import { gunzipSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';
const [z, repo] = process.argv.slice(2), { outputFiles } = await build({ stdin: { contents: "export * from './src/kern/duo.ts'", resolveDir: '.' }, bundle: true, format: 'esm', write: false });
const { zaehleDuos, duoDatei } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
const s = JSON.parse(gunzipSync(readFileSync(z))), ch = JSON.parse(readFileSync(`${repo}/meta/champions.json`)).champions, h = JSON.parse(readFileSync(`${repo}/meta/BOTTOM.json`)).herkunft, nach = new Map(Object.values(ch).map((c) => [c.key, c.id]));
if (s.patch !== h.patch) throw new Error(`Zählstand ${s.patch}, Meta ${h.patch}`);
for (const d of zaehleDuos(Object.values(s.spiele), (k) => nach.get(k), h)) { const t = JSON.stringify(d), n = Object.values(d.paare).flat(); writeFileSync(`${repo}/meta/${duoDatei(...d.duo, d.gegen)}.json`, t); console.log(duoDatei(...d.duo, d.gegen), n.length, 'Duos', n.filter((x) => x[1] >= 50).length, 'ab 50 Spielen', Math.round(t.length / 1024), 'KB, größtes', Math.max(...n.map((x) => x[1]))); }

// Holt die Champion-Daten von Riots Data Dragon und legt sie als Startbestand in die App.
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
const { outputFiles } = await build({ entryPoints: ['src/kern/merkmale.ts'], bundle: true, format: 'esm', write: false });
const { championsAus, MERKMALE } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
const [version] = await (await fetch('https://ddragon.leagueoflegends.com/api/versions.json')).json();
const voll = await (await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/de_DE/championFull.json`)).json();
const daten = championsAus(voll);
mkdirSync('public/daten', { recursive: true });
writeFileSync('public/daten/champions.json', JSON.stringify({ ...daten, version }));
const en = championsAus(await (await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/en_US/championFull.json`)).json()).champions;
writeFileSync('public/daten/champions-en.json', JSON.stringify(Object.fromEntries(Object.entries(en).map(([id, { name, titel, ressource, faehigkeiten, tippsGegen, tippsMit }]) => [id, { name, titel, ressource, faehigkeiten, tippsGegen, tippsMit }]))));
const ids = Object.keys(daten.champions);
console.log(ids.length, 'Champions,', version, '| ohne Merkmale:', ids.filter((i) => !(i in MERKMALE)).join(', ') || 'keiner', '| Tabelle ohne Champion:', Object.keys(MERKMALE).filter((i) => !ids.includes(i)).join(', ') || 'keiner');

import { lauf } from './meta-sammeln.ts';
import { vergleiche } from './metabot.ts';
const s = await lauf(process.cwd(), process.argv[2] ?? '../sammler', process.env, Number(process.env.MINUTEN) || 60, undefined, undefined, undefined, Number(process.env.MODI_MINUTEN ?? 10));
console.log(`Patch ${s.patch}: ${s.gesammelt} Spiele, Fehler: ${s.fehler ?? 'keiner'}, Probleme: ${s.probleme.length}`);
console.log('Gegenprobe:', JSON.stringify(s.pruefung?.ergebnis?.map((x: any) => `${x.champion} ${x.gleich}/${x.geprueft}`)));
const v = await vergleiche(process.cwd());
console.log(`Zweite Quelle: ${v.da} von ${v.gefragt} Duellen`);

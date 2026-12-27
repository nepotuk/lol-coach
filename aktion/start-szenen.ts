import { Ablage } from './dateien.ts';
import { Riot } from './riot.ts';
import { sammleSzenen } from './szenen.ts';
const ab = new Ablage(process.cwd()), e = await sammleSzenen(ab, new Riot(process.env.RIOT_API_KEY), Number(process.env.MINUTEN) || 12, ab.lies<{ patch?: string }>('status/meta.json')?.patch ?? '');
console.log(`${e.spiele} Spiele gelesen, ${e.szenen} Szenen gespeichert`);

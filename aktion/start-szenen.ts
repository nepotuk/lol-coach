import { Ablage } from './dateien.ts';
import { Riot } from './riot.ts';
import { sammleSzenen } from './szenen.ts';
const e = await sammleSzenen(new Ablage(process.cwd()), new Riot(process.env.RIOT_API_KEY), Number(process.env.MINUTEN) || 20);
console.log(`${e.spiele} Spiele gelesen, ${e.szenen} Szenen gespeichert`);

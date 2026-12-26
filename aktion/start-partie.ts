import { Ablage } from './dateien.ts';
import { wartePartie } from './partie.ts';
import { Riot } from './riot.ts';
const ab = new Ablage(process.cwd()), s = await wartePartie(ab, new Riot(process.env.RIOT_API_KEY, 60));
if (s) ab.schreib('status/partie.json', s);
console.log('Partie:', s?.zustand ?? 'gestoppt', s?.fehler ?? '');

// Läuft zwischen dem eigenen Archiv und dem gemeinsamen der Freunde. Aufruf: node freunde.mjs <Ordner des gemeinsamen Archivs> <Platz>
import { Ablage } from './dateien.ts';
import { freundesstand, gewollt, meinStand, type Eintragung, type Freundesliste } from '../src/kern/freunde.ts';
import { startEintrag, type Eintrag, type Quizbuch } from '../src/kern/belohnung.ts';
const [ordner, platz] = process.argv.slice(2); if (!ordner || !/^[\w-]+$/.test(platz ?? '')) throw new Error('Ordner oder Platz fehlt');
const hier = new Ablage(process.cwd()), dort = new Ablage(ordner), liste = hier.lies<Freundesliste>('lernen/freunde.json'), konto = hier.lies<{ konto: { name: string; tag: string } }>('einstellungen/konto.json')?.konto, jetzt = Date.now(), datei = `spieler/${platz}.json`;
if (!liste?.dabei || !konto) { dort.weg(datei); hier.schreib('status/freunde.json', { zeit: jetzt, freunde: [], anfragen: [] }); console.log('Nicht dabei'); }
else {
  const l = hier.liste('lernen'), buch: Eintrag[] = l.filter((f) => /^quiz-\d/.test(f)).flatMap((f) => hier.lies<Quizbuch>(`lernen/${f}`)?.buch ?? []);
  // Wie in der App: Vor der ersten Runde mit Belohnung zählt, was früher schon geübt wurde.
  if (!buch.some((e) => e.k === 'start')) buch.unshift({ t: 0, g: '', ...startEintrag(l.filter((f) => f.startsWith('schule-')).flatMap((f) => hier.lies<{ versuche: { t: number; r: boolean }[] }>(`lernen/${f}`)?.versuche ?? [])) });
  const ich: Eintragung = { ...meinStand(`${konto.name}#${konto.tag}`, buch, hier.lies('lernen/quiz-wahl.json') ?? undefined, jetzt), will: gewollt(liste) };
  dort.schreib(datei, ich); const s = freundesstand(ich, liste, dort.liste('spieler').filter((f) => f !== `${platz}.json`).flatMap((f) => dort.lies<Eintragung>(`spieler/${f}`) ?? []), jetzt);
  hier.schreib('status/freunde.json', s); console.log('Freunde:', s.freunde.length, 'Anfragen:', s.anfragen.length);
}

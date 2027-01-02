// Läuft zwischen dem eigenen Archiv und dem gemeinsamen der Freunde. Aufruf: node freunde.mjs <Ordner des gemeinsamen Archivs> <Platz>
import { Ablage } from './dateien.ts';
import { DUELL_ALT, freundesstand, gewollt, meineDuelle, meineRunden, meinStand, mitLauf, wocheVon, type Eintragung, type Freundesliste } from '../src/kern/freunde.ts';
import { quizTag, startEintrag, type Eintrag, type Quizbuch } from '../src/kern/belohnung.ts';
const [ordner, platz] = process.argv.slice(2); if (!ordner || !/^[\w-]+$/.test(platz ?? '')) throw new Error('Ordner oder Platz fehlt');
const hier = new Ablage(process.cwd()), dort = new Ablage(ordner), liste = mitLauf(hier.lies<Freundesliste>('lernen/freunde.json'), hier.lies('lernen/duell-lauf.json')), konto = hier.lies<{ konto: { name: string; tag: string } }>('einstellungen/konto.json')?.konto, jetzt = Date.now(), datei = `spieler/${platz}.json`;
const andere = () => dort.liste('spieler').filter((f) => f !== `${platz}.json`).flatMap((f) => dort.lies<unknown>(`spieler/${f}`) ?? []), leer = { zeit: jetzt, freunde: [], anfragen: [] };
if (!liste?.dabei || !konto) {
  // Wer noch nie gefragt wurde, soll eine Anfrage trotzdem sehen. Vom eigenen Stand geht dabei nichts hinaus.
  dort.weg(datei); const s = liste?.dabei === false || !konto ? leer : freundesstand({ ...meinStand(`${konto.name}#${konto.tag}`, [], undefined, jetzt), will: [] }, liste ?? ({} as Freundesliste), andere(), jetzt);
  // Ohne neue Anfrage bleibt die Datei, wie sie ist. Sonst gäbe es jede Stunde einen Commit für nichts.
  if (JSON.stringify(s.anfragen) !== JSON.stringify(hier.lies<typeof s>('status/freunde.json')?.anfragen ?? []) || hier.lies<typeof s>('status/freunde.json')?.freunde.length) hier.schreib('status/freunde.json', s);
  console.log('Nicht dabei, Anfragen:', s.anfragen.length);
}
else {
  const l = hier.liste('lernen'), buch: Eintrag[] = l.filter((f) => /^quiz-\d/.test(f)).flatMap((f) => hier.lies<Quizbuch>(`lernen/${f}`)?.buch ?? []);
  // Wie in der App: Vor der ersten Runde mit Belohnung zählt, was früher schon geübt wurde.
  if (!buch.some((e) => e.k === 'start')) buch.unshift({ t: 0, g: '', ...startEintrag(l.filter((f) => f.startsWith('schule-')).flatMap((f) => hier.lies<{ versuche: { t: number; r: boolean }[] }>(`lernen/${f}`)?.versuche ?? [])) });
  const ich: Eintragung = { ...meinStand(`${konto.name}#${konto.tag}`, buch, hier.lies('lernen/quiz-wahl.json') ?? undefined, jetzt), will: gewollt(liste),
    // Duelle und Baron-Runden älter als zwei Wochen bleiben daheim.
    ...(liste.duellfaehig && { duell: true }), duelle: meineDuelle(liste).filter((d) => d.beginn > jetzt - DUELL_ALT), baron: meineRunden(liste).filter((r) => r.woche >= wocheVon(quizTag(jetzt)) - 1) };
  dort.schreib(datei, ich); const s = freundesstand(ich, liste, andere(), jetzt);
  hier.schreib('status/freunde.json', s); console.log('Freunde:', s.freunde.length, 'Anfragen:', s.anfragen.length);
}

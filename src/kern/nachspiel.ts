// Nach dem Spiel: warum man gestorben ist und wer einen am häufigsten besiegt. Alles steht so in Riots Daten, nichts ist geschätzt.
import type { ObjektArt, Rolle, Schadensquelle, Spiel, Tod } from './typen.ts';
import type { RegelId } from './regeln.ts';
import type { ModusSpiel } from './modus.ts';
import { ARAM_REGEL, aramAuswertung, aramGleich, type AramRegelId } from './aram.ts';
import { REGEL } from './regeln.ts';
import type { Auswerter } from './muster.ts';
import { gleichWieder, todeMitGold, todeVorObjekt } from './kennzahlen.ts';
import { mehrzahl, prozent, zahl } from './format.ts';

export type GrundArt = 'gleich' | 'gold' | 'objekt' | 'mehrere' | 'tief' | 'turm' | 'frueh' | 'gleichAram' | 'ohne' | 'dafuer' | 'viele';
export interface Grund { art: GrundArt; text: string; regel?: RegelId | AramRegelId }
/** Ein Spiel mit einzelnen Toden: Kluft und Swiftplay als `Spiel`, ARAM als `ModusSpiel` */
export type TodSpiel = Spiel | ModusSpiel;
const HOLT: Partial<Record<ObjektArt, string>> = { drache: 'den Drachen', baron: 'den Baron' };
/** Was bei diesem Tod auffällt, das Wichtigste zuerst. */
export function gruende(s: TodSpiel, tod: Tod): Grund[] {
  if ('modus' in s) return aramGruende(s, tod);
  const g: Grund[] = [], bald = gleichWieder(s)?.find((x) => x.tod === tod), objekt = todeVorObjekt(s)?.find((x) => x.tod === tod)?.objekt, n = tod.von?.length ?? 0;
  if (bald) g.push({ art: 'gleich', regel: 'todeSerie', text: bald.nach < 1 ? 'Direkt nach dem Wiederbeleben' : `Nur ${mehrzahl(Math.round(bald.nach), 'Sekunde', 'Sekunden')} nach dem Wiederbeleben` });
  if (todeMitGold(s)?.includes(tod)) g.push({ art: 'gold', regel: 'goldTod', text: `Rund ${zahl(Math.round(tod.goldVorher! / 100) * 100)} Gold nicht ausgegeben` });
  if (objekt) g.push({ art: 'objekt', regel: 'todeObjekt', text: `${mehrzahl(objekt.sek - tod.sek, 'Sekunde', 'Sekunden')} später holte der Gegner ${objekt.drache === 'ahnen' ? 'den Ahnendrachen' : HOLT[objekt.art]}` });
  if (n > 1) g.push({ art: 'mehrere', text: `${n} Gegner haben dich getroffen` });
  if (tod.gegnerHaelfte) g.push({ art: 'tief', regel: 'todeTief', text: 'In der gegnerischen Hälfte' });
  if (tod.sonst?.turm) g.push({ art: 'turm', text: 'Ein Turm hat mitgeschossen' });
  if (tod.sek < 600) g.push({ art: 'frueh', regel: 'todeFrueh', text: 'In den ersten 10 Minuten' });
  return g;
}
/** Auf der Brücke zählen nur Dinge, die in den gezählten Spielen Sieger und Verlierer unterscheiden. Der Rest ist reine Auskunft. */
function aramGruende(s: ModusSpiel, tod: Tod): Grund[] {
  const g: Grund[] = [], bald = aramGleich(s.tode ?? []).find((x) => x.tod === tod), n = tod.von?.length ?? 0;
  if (bald) g.push({ art: 'gleichAram', regel: 'aGleich', text: bald.nach < 1 ? 'Direkt nach dem Wiederbeleben' : `Nur ${mehrzahl(Math.round(bald.nach), 'Sekunde', 'Sekunden')} nach dem Wiederbeleben` });
  if (tod.dafuer === 0) g.push({ art: 'ohne', regel: 'aOhne', text: 'Dein Team bekam dafür keinen Kill' });
  if (tod.dafuer) g.push({ art: 'dafuer', text: `Dein Team bekam dafür ${mehrzahl(tod.dafuer, 'Kill', 'Kills')}` });
  if (n > 1) g.push({ art: 'viele', text: `${n} Gegner haben dich getroffen` });
  return g;
}
const RAT: Partial<Record<GrundArt, string>> = {
  gleichAram: 'Warte kurz auf dein Team. Geht dann zusammen nach vorn.',
  ohne: 'Greif erst an, wenn dein Team neben dir steht.',
  gleich: 'Hol nach dem Wiederbeleben zuerst eine sichere Welle. Kämpf erst danach wieder.',
  gold: 'Geh einkaufen, bevor du wieder kämpfst.',
  objekt: 'Bleib am Leben, wenn gleich Drache oder Baron ansteht.',
  mehrere: 'Schau vor dem Kampf auf die Minikarte. Wer dort fehlt, kann auf dem Weg zu dir sein.',
  tief: 'Geh nur mit deinem Team so weit vor.',
  turm: 'Kämpf nicht in der Reichweite eines Turms.',
  frueh: 'Geh früher zurück in die Basis, wenn du wenig Leben hast.',
};
/** Ein Satz fürs nächste Mal. Ohne auffälligen Grund zählt, womit der meiste Schaden kam. `name` liefert den Namen einer Fähigkeit. */
export function rat(g: Grund[], tod: Tod, champ: (id: string) => string, name: (q: Schadensquelle) => string | null): string | null {
  const grund = g.find((x) => RAT[x.art]); if (grund) return RAT[grund.art]!;
  const q = tod.von?.[0]; if (!q) return null;
  if (q.womit === 'A') return `Halt mehr Abstand zu ${champ(q.champ)}. Am meisten Schaden kam von normalen Angriffen.`;
  const f = name(q); return f ? `Achte bei ${champ(q.champ)} auf ${f}. Davon kam am meisten Schaden.` : null;
}
/** Ein Tod mit dem, was man daraus lernt. `weitere`: Tode, bei denen dasselbe schiefging. */
export interface Lehre { nr: number; weitere: number[]; gruende: Grund[]; rat: string | null }
export const lehreZu = (s: TodSpiel, nr: number, champ: (id: string) => string, name: (q: Schadensquelle) => string | null): Lehre => { const g = gruende(s, s.tode![nr]); return { nr, weitere: [], gruende: g, rat: rat(g, s.tode![nr], champ, name) }; };
const RANG: GrundArt[] = ['gleichAram', 'ohne', 'gleich', 'gold', 'objekt', 'turm', 'tief', 'mehrere', 'frueh'];
/** Höchstens `max` Tode, jeder mit einem anderen Rat. Zuerst der zum wichtigsten Fehler des Spiels, dann nach Gewicht des Grundes und wie oft es vorkam. */
export function lehren(s: TodSpiel, wichtig: RegelId | AramRegelId | undefined, champ: (id: string) => string, name: (q: Schadensquelle) => string | null, max = 3): Lehre[] {
  const l = new Map<string, Lehre>(); (s.tode ?? []).forEach((_, i) => { const x = lehreZu(s, i, champ, name), da = l.get(x.rat ?? ''); if (da) da.weitere.push(i); else l.set(x.rat ?? '', x); });
  const alle = [...l.values()], mitRat = alle.filter((x) => x.rat), rang = (x: Lehre) => { const g = x.gruende.find((y) => RAT[y.art]); return !g ? RANG.length : wichtig && g.regel === wichtig ? -1 : RANG.indexOf(g.art); };
  return (mitRat.length ? mitRat : alle).sort((a, b) => rang(a) - rang(b) || b.weitere.length - a.weitere.length || a.nr - b.nr).slice(0, max);
}
/** Anteil jedes Gegners am Schaden, den Champions vor diesem Tod gemacht haben */
export function anteile(tod: Tod): (Schadensquelle & { anteil: number })[] { const v = tod.von ?? [], ges = v.reduce((n, q) => n + q.n, 0); return v.map((q) => ({ ...q, anteil: ges ? q.n / ges : 0 })); }

export interface KillerBild { tode: number; spiele: number; rollen: { rolle: Rolle; n: number }[]; champs: { champ: string; n: number; womit: Schadensquelle['womit'] }[] }
/** Wer vor den eigenen Toden den meisten Schaden gemacht hat. Zählt nur Tode, zu denen Riot eine Schadensliste liefert. */
export function killerBild(spiele: Spiel[]): KillerBild | null {
  const l = spiele.flatMap((s) => { const t = (s.tode ?? []).filter((x) => x.von?.length); return t.length ? [t] : []; }), alle = l.flat(); if (!alle.length) return null;
  const rollen = new Map<Rolle, number>(), champs = new Map<string, { n: number; womit: Map<Schadensquelle['womit'], number> }>();
  for (const t of alle) { const q = t.von![0], c = champs.get(q.champ) ?? { n: 0, womit: new Map() }; rollen.set(q.rolle as Rolle, (rollen.get(q.rolle as Rolle) ?? 0) + 1); c.n++; c.womit.set(q.womit, (c.womit.get(q.womit) ?? 0) + q.womitN); champs.set(q.champ, c); }
  return { tode: alle.length, spiele: l.length, rollen: [...rollen].map(([rolle, n]) => ({ rolle, n })).sort((a, b) => b.n - a.n),
    champs: [...champs].map(([champ, c]) => ({ champ, n: c.n, womit: [...c.womit].sort((a, b) => b[1] - a[1])[0][0] })).sort((a, b) => b.n - a.n) };
}

/** Für Modi ohne Einzelheiten zu Toden. Verglichen wird mit den eigenen Spielen im selben Modus, gemessen an der üblichen Schwankung. */
const WERTE: { name: string; tief?: boolean; f: (s: ModusSpiel) => number | null; zeige: (n: number) => string }[] = [
  { name: 'Tode', tief: true, f: (s) => s.d, zeige: (n) => zahl(n, n % 1 ? 1 : 0) },
  { name: 'An Kills beteiligt', f: (s) => s.killBeteiligung, zeige: (n) => prozent(n) },
  { name: 'Schaden pro Minute', f: (s) => (s.schaden == null ? null : s.schaden / (s.dauer / 60)), zeige: (n) => zahl(n) },
  { name: 'Gold pro Minute', f: (s) => (s.gold == null ? null : s.gold / (s.dauer / 60)), zeige: (n) => zahl(n) },
];
export interface ModusVergleich { name: string; wert: string; schnitt: string; besser: number }
export function modusVergleich(s: ModusSpiel, alle: ModusSpiel[]): ModusVergleich[] {
  const andere = alle.filter((x) => x.modus === s.modus && x.id !== s.id);
  return WERTE.flatMap((w) => {
    const x = w.f(s), l = andere.map(w.f).filter((n): n is number => n != null); if (x == null || l.length < 3) return [];
    const m = l.reduce((a, b) => a + b, 0) / l.length, streuung = Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / l.length); if (!streuung) return [];
    return [{ name: w.name, wert: w.zeige(x), schnitt: w.zeige(m), besser: ((x - m) / streuung) * (w.tief ? -1 : 1) }];
  }).sort((a, b) => b.besser - a.besser);
}

export interface ModusFehler { id: string; titel: string; warum: string; naechstes: string; anzahl: number; von: number }
/** Fehler, die in den letzten zehn ausgewerteten Spielen eines Modus mindestens dreimal vorkamen, der häufigste zuerst. `swift` wertet Swiftplay aus. */
export function modusFehler(l: ModusSpiel[], swift: Auswerter): ModusFehler[] {
  const da = l.filter((s) => s.voll || s.tode).sort((a, b) => b.start - a.start).slice(0, 10), m = new Map<string, ModusFehler>();
  for (const s of da) for (const b of s.voll ? swift(s.voll).befunde : aramAuswertung(s, l).befunde) {
    const r = s.voll ? REGEL[b.regel as RegelId] : ARAM_REGEL[b.regel as AramRegelId], e = m.get(b.regel) ?? { id: b.regel, titel: r.titel, warum: r.warum, naechstes: r.naechstes, anzahl: 0, von: da.length }; e.anzahl++; m.set(b.regel, e);
  }
  return [...m.values()].filter((x) => x.anzahl >= 3).sort((a, b) => b.anzahl - a.anzahl);
}

// Aus Befunden werden Muster, aus Mustern Ziele.
import { ROLLEN, type Rolle, type Spiel } from './typen.ts';
import type { WerteDatei } from './werte.ts';
import { minute } from './format.ts';
import { KENNZAHLEN, wertVon, type KennzahlId } from './kennzahlen.ts';
import { FARM_GEHALTEN, REGEL, REGELN, werteAus, type Auswertung, type MatchupFinder, type RegelId } from './regeln.ts';

export const FENSTER = 10, AB_MUSTER = 3;
export const nachZeit = <S extends { start: number }>(spiele: S[]): S[] => [...spiele].sort((a, b) => b.start - a.start);
export interface Muster { regel: RegelId; anzahl: number; von: number; istMuster: boolean; spiele: string[]; gewicht: number }
export interface RollenBild { rolle: Rolle; spiele: number; muster: Muster[]; abgestellt: { regel: RegelId; vorher: number; vorherVon: number; jetzt: number }[]; zuWenig: boolean }

export type Auswerter = (s: Spiel) => Auswertung;
export function macheAuswerter(alle: Spiel[], finde?: MatchupFinder, werte?: WerteDatei | null): Auswerter {
  const m = new Map<string, Auswertung>();
  return (s) => { let a = m.get(s.id); if (!a) m.set(s.id, (a = werteAus(s, alle, finde, werte))); return a; };
}

export function rollenBild(rolle: Rolle, alle: Spiel[], auswerter: Auswerter): RollenBild {
  const r = nachZeit(alle.filter((s) => s.rolle === rolle)), jetzt = r.slice(0, FENSTER), davor = r.slice(FENSTER, FENSTER * 2);
  const zaehle = (spiele: Spiel[], id: RegelId) => spiele.filter((s) => auswerter(s).befunde.some((b) => b.regel === id));
  const muster = REGELN.map((x): Muster => {
    const t = zaehle(jetzt, x.id);
    const gewicht = t.reduce((s, y) => s + auswerter(y).befunde.find((b) => b.regel === x.id)!.schwere, 0);
    return { regel: x.id, anzahl: t.length, von: jetzt.length, istMuster: t.length >= AB_MUSTER, spiele: t.map((s) => s.id), gewicht };
  }).filter((m) => m.anzahl > 0).sort((a, b) => b.anzahl - a.anzahl || b.gewicht - a.gewicht);
  const abgestellt = jetzt.length === FENSTER && davor.length >= 5
    ? REGELN.map((x) => ({ regel: x.id, vorher: zaehle(davor, x.id).length, vorherVon: davor.length, jetzt: zaehle(jetzt, x.id).length })).filter((x) => x.vorher >= AB_MUSTER && x.jetzt <= 1)
    : [];
  return { rolle, spiele: r.length, muster, abgestellt, zuWenig: jetzt.length < GENUG };
}

export interface Ziel { schema: 1; id: string; regel: RegelId; rolle: Rolle; kennzahl: KennzahlId; schwelle: number; anzahl: number; noetig: number; ab: number; beendet?: number }
/** Wie grob ein Zielwert gerundet wird, damit er sich merken lässt */
const STUFE: Partial<Record<KennzahlId, number>> = { csMin: 0.1, csHalten: 0.05, gold15: 50, xp15: 50, killBeteiligung: 0.01, schadensanteil: 0.01, objekte: 0.05, visionMin: 0.05, erstesItem: 15, wardPause: 15 };

/** Ein messbares Ziel aus den eigenen Zahlen: der beste Wert, den du in mindestens der Hälfte deiner letzten Spiele schon geschafft hast. null, wenn dafür die Daten fehlen. */
export function zielFuer(regel: RegelId, rolle: Rolle, alle: Spiel[], ab = Date.now()): Ziel | null {
  const r = REGEL[regel], k = KENNZAHLEN[r.kennzahl];
  if (k.ohne?.includes(rolle)) return null;
  const tief = k.besser === 'tief', w = nachZeit(alle.filter((s) => s.rolle === rolle)).slice(0, FENSTER).map((s) => wertVon(r.kennzahl, s)).filter((n): n is number => n != null).sort((a, b) => (tief ? a - b : b - a));
  if (w.length < 3) return null;
  const mitte = w[Math.ceil(w.length / 2) - 1], stufe = STUFE[r.kennzahl] ?? 1;
  // Gerundet wird immer zur leichteren Seite, sonst wäre das Ziel schwerer als berechnet. Der kleine Zuschlag gleicht Rechenfehler bei Kommazahlen aus.
  let schwelle = Math.round((tief ? Math.ceil(mitte / stufe - 1e-6) : Math.floor(mitte / stufe + 1e-6)) * stufe * 100) / 100;
  if (r.kennzahl === 'gold15' || r.kennzahl === 'xp15') schwelle = Math.min(0, schwelle);
  // Strenger als die Regel selbst muss ein Ziel nie sein: Ab diesem Anteil gilt das Farm-Tempo als gehalten.
  if (r.kennzahl === 'csHalten') schwelle = Math.min(FARM_GEHALTEN, schwelle);
  // „Mindestens 0“ wäre kein Ziel. Dann gilt der kleinste Wert, den du überhaupt schon erreicht hast.
  if (schwelle === 0 && r.kennzahl === 'controlWards') schwelle = 1;
  else if (r.kennzahl === 'objekte' && schwelle === 0) { const kleinster = w.filter((n) => n > 0).at(-1); if (kleinster == null) return null; schwelle = Math.floor(kleinster * 100 + 1e-6) / 100; }
  // Math.round kann -0 liefern
  return { schema: 1, id: `${ab}-${regel}`, regel, rolle, kennzahl: r.kennzahl, schwelle: schwelle + 0, anzahl: 5, noetig: 3, ab };
}

const hoechstens = (n: number) => (n <= 0 ? 'Kein Tod' : n === 1 ? 'Höchstens ein Tod' : `Höchstens ${n} Tode`);
export function zielText(z: Pick<Ziel, 'regel' | 'kennzahl' | 'schwelle'>): string {
  const n = KENNZAHLEN[z.kennzahl].zeige(z.schwelle);
  switch (z.kennzahl) {
    case 'cs10': return `Mindestens ${n} CS bei Minute 10`;
    case 'cs15': return `Mindestens ${n} CS bei Minute 15`;
    case 'csMin': return `Mindestens ${n} CS pro Minute`;
    case 'csHalten': return `Nach Minute 15 mindestens ${n} deines Farm-Tempos halten`;
    case 'gold15': return z.schwelle >= 0 ? 'Bei Minute 15 kein Gold-Rückstand auf deinen Gegner' : `Bei Minute 15 höchstens ${n.slice(1)} Gold Rückstand`;
    case 'xp15': return z.schwelle >= 0 ? 'Bei Minute 15 kein XP-Rückstand auf deinen Gegner' : `Bei Minute 15 höchstens ${n.slice(1)} XP Rückstand`;
    case 'todeFrueh': return `${hoechstens(z.schwelle)} vor Minute 10`;
    case 'todeSerie': return z.schwelle ? `${hoechstens(z.schwelle)} gleich nach dem Wiederbeleben` : 'Nach dem Wiederbeleben nicht gleich wieder sterben';
    case 'todeObjekt': return z.schwelle <= 0 ? 'Nie tot sein, wenn der Gegner Drache oder Baron holt' : `Höchstens ${z.schwelle}-mal tot sein, wenn der Gegner Drache oder Baron holt`;
    case 'todeTief': return `${hoechstens(z.schwelle)} in der gegnerischen Hälfte`;
    case 'goldTod': return `${hoechstens(z.schwelle)} mit mehr als 1.300 ungenutztem Gold`;
    case 'wardPause': return `Nie länger als ${minute(z.schwelle)} Minuten ohne neuen Ward`;
    case 'controlWards': return z.schwelle === 1 ? 'Mindestens einen Control Ward kaufen' : `Mindestens ${n} Control Wards kaufen`;
    case 'killBeteiligung': return `An mindestens ${n} der Kills beteiligt sein`;
    case 'schadensanteil': return `Mindestens ${n} des Team-Schadens machen`;
    case 'objekte': return `Bei mindestens ${n} der Drachen und Barone dabei sein`;
    case 'visionMin': return `Vision Score von mindestens ${n} pro Minute`;
    case 'erstesItem': return `Erstes großes Item vor ${n}`;
    default: return KENNZAHLEN[z.kennzahl].name;
  }
}

export interface ZielStand { spiele: { id: string; wert: number | null; geschafft: boolean | null }[]; treffer: number; gewertet: number; status: 'laeuft' | 'geschafft' | 'weiter üben' | 'beendet' }
/** Misst neue Spiele automatisch. Spiele ohne den nötigen Wert (zum Beispiel ein Foto) zählen nicht mit. */
export function zielStand(z: Ziel, alle: Spiel[]): ZielStand {
  const tief = KENNZAHLEN[z.kennzahl].besser === 'tief';
  const spiele = alle.filter((s) => s.rolle === z.rolle && s.start >= z.ab && (!z.beendet || s.start < z.beendet)).sort((a, b) => a.start - b.start).map((s) => {
    const wert = wertVon(z.kennzahl, s);
    return { id: s.id, wert, geschafft: wert == null ? null : tief ? wert <= z.schwelle : wert >= z.schwelle };
  });
  const gewertet = spiele.filter((s) => s.geschafft != null).slice(0, z.anzahl), treffer = gewertet.filter((s) => s.geschafft).length;
  const status = treffer >= z.noetig ? 'geschafft' : gewertet.length >= z.anzahl ? 'weiter üben' : z.beendet ? 'beendet' : 'laeuft';
  return { spiele, treffer, gewertet: gewertet.length, status };
}
/** Das laufende Ziel, mit `rolle` nur das für diese Lane. Je Lane kann eins laufen. */
export const aktuellesZiel = (ziele: Ziel[], rolle?: Rolle | null) => [...ziele].filter((z) => !z.beendet && (!rolle || z.rolle === rolle)).sort((a, b) => b.ab - a.ab)[0] ?? null;

export interface Vorschlag { ziel: Ziel; anzahl: number; von: number; istMuster: boolean }
/** Vorschläge nach Häufigkeit. Der erste ist die Empfehlung. */
export function vorschlaege(bild: RollenBild, alle: Spiel[], ab = Date.now()): Vorschlag[] {
  return bild.muster.flatMap((m) => { const ziel = zielFuer(m.regel, bild.rolle, alle, ab); return ziel ? [{ ziel, anzahl: m.anzahl, von: m.von, istMuster: m.istMuster }] : []; });
}

/** Spieltag: Er endet erst um 5 Uhr morgens, damit eine lange Nacht ein Tag bleibt. */
const spieltag = (ms: number) => new Date(ms - 5 * 36e5).toDateString();
export function brauchtPause(alle: { start: number; sieg: boolean }[], jetzt = Date.now()): boolean {
  const drei = [...alle].sort((a, b) => b.start - a.start).slice(0, 3);
  return drei.length === 3 && drei.every((s) => !s.sieg && spieltag(s.start) === spieltag(jetzt));
}
/** Rolle, die ich zuletzt am meisten spiele */
export function hauptrolle(alle: Spiel[]): Rolle | null {
  const z = new Map<Rolle, number>();
  nachZeit(alle).slice(0, 15).forEach((s) => z.set(s.rolle, (z.get(s.rolle) ?? 0) + 1));
  return [...z].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
/** So viele Spiele braucht es, bis sich zu einer Lane etwas sagen lässt */
export const GENUG = 5;
/** Alle fünf Rollen mit der Zahl der eigenen Spiele, die meistgespielte zuerst. Bei Gleichstand von oben nach unten auf der Karte. */
export const rollenNachSpielen = (alle: Spiel[]): { rolle: Rolle; spiele: number }[] => ROLLEN.map((rolle) => ({ rolle, spiele: alle.filter((s) => s.rolle === rolle).length })).sort((a, b) => b.spiele - a.spiele);
/** Welche Rolle der Coach zeigt: die gewählte, auch ohne Spiele darin. Sonst die des Ziels, sonst die zuletzt meistgespielte. */
export const coachRolle = (wahl: Rolle | null, zielRolle: Rolle | null, alle: Spiel[]): Rolle | null => (alle.length && wahl) || zielRolle || hauptrolle(alle);

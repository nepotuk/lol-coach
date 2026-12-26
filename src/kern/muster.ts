// Aus Befunden werden Muster, aus Mustern Ziele.
import type { Rolle, Spiel } from './typen.ts';
import { KENNZAHLEN, schnitt, WARD_PAUSE, wertVon, type KennzahlId } from './kennzahlen.ts';
import { REGEL, REGELN, werteAus, type Auswertung, type MatchupFinder, type RegelId } from './regeln.ts';

export const FENSTER = 10, AB_MUSTER = 3;
export const nachZeit = <S extends { start: number }>(spiele: S[]): S[] => [...spiele].sort((a, b) => b.start - a.start);
export interface Muster { regel: RegelId; anzahl: number; von: number; istMuster: boolean; spiele: string[]; gewicht: number }
export interface RollenBild { rolle: Rolle; spiele: number; muster: Muster[]; abgestellt: { regel: RegelId; vorher: number; vorherVon: number; jetzt: number }[]; zuWenig: boolean }

export type Auswerter = (s: Spiel) => Auswertung;
export function macheAuswerter(alle: Spiel[], finde?: MatchupFinder): Auswerter {
  const m = new Map<string, Auswertung>();
  return (s) => { let a = m.get(s.id); if (!a) m.set(s.id, (a = werteAus(s, alle, finde))); return a; };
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
  return { rolle, spiele: r.length, muster, abgestellt, zuWenig: jetzt.length < 5 };
}

export interface Ziel { schema: 1; id: string; regel: RegelId; rolle: Rolle; kennzahl: KennzahlId; schwelle: number; anzahl: number; noetig: number; ab: number; beendet?: number }
/** Kennzahlen, bei denen das Ziel eine Obergrenze ist */
const GRENZE: Partial<Record<RegelId, number>> = { todeFrueh: 1, todeSerie: 0, todeObjekt: 0, todeTief: 2, goldTod: 0, wardPause: WARD_PAUSE };

/** Ein messbares Ziel aus den eigenen Zahlen. null, wenn dafür die Daten fehlen. */
export function zielFuer(regel: RegelId, rolle: Rolle, alle: Spiel[], ab = Date.now()): Ziel | null {
  const r = REGEL[regel], k = KENNZAHLEN[r.kennzahl];
  if (k.ohne?.includes(rolle)) return null;
  let schwelle: number;
  if (regel in GRENZE) schwelle = GRENZE[regel]!;
  else if (regel === 'controlWards') schwelle = rolle === 'UTILITY' ? 3 : 1;
  else {
    const avg = schnitt(r.kennzahl, nachZeit(alle.filter((s) => s.rolle === rolle)).slice(0, FENSTER));
    if (!avg) return null;
    const w = avg.wert;
    schwelle = ({
      cs10: Math.round(w * 1.05), cs15: Math.round(w * 1.05), csMin: Math.round(w * 10.5) / 10, csHalten: Math.min(0.85, Math.round((w + 0.1) * 20) / 20),
      gold15: Math.round(Math.min(0, w + 300) / 50) * 50, xp15: Math.round(Math.min(0, w + 300) / 50) * 50,
      killBeteiligung: Math.min(0.75, Math.round((w + 0.04) * 100) / 100), schadensanteil: Math.round((w + 0.02) * 100) / 100,
      objekte: Math.min(0.8, Math.round((w + 0.1) * 20) / 20), visionMin: Math.round((w + 0.1) * 20) / 20, erstesItem: Math.round((w - 45) / 15) * 15,
    } as Partial<Record<KennzahlId, number>>)[r.kennzahl]!;
  }
  // Math.round kann -0 liefern
  return { schema: 1, id: `${ab}-${regel}`, regel, rolle, kennzahl: r.kennzahl, schwelle: schwelle + 0, anzahl: 5, noetig: 4, ab };
}

export function zielText(z: Pick<Ziel, 'regel' | 'kennzahl' | 'schwelle'>): string {
  const n = KENNZAHLEN[z.kennzahl].zeige(z.schwelle);
  switch (z.kennzahl) {
    case 'cs10': return `Mindestens ${n} CS bei Minute 10`;
    case 'cs15': return `Mindestens ${n} CS bei Minute 15`;
    case 'csMin': return `Mindestens ${n} CS pro Minute`;
    case 'csHalten': return `Nach Minute 15 mindestens ${n} deines Farm-Tempos halten`;
    case 'gold15': return z.schwelle >= 0 ? 'Bei Minute 15 kein Gold-Rückstand auf deinen Gegner' : `Bei Minute 15 höchstens ${n.slice(1)} Gold Rückstand`;
    case 'xp15': return z.schwelle >= 0 ? 'Bei Minute 15 kein XP-Rückstand auf deinen Gegner' : `Bei Minute 15 höchstens ${n.slice(1)} XP Rückstand`;
    case 'todeFrueh': return 'Höchstens ein Tod vor Minute 10';
    case 'todeSerie': return 'Nie zweimal in drei Minuten sterben';
    case 'todeObjekt': return 'Kein Tod in der Minute vor einem gegnerischen Drachen oder Baron';
    case 'todeTief': return 'Höchstens zwei Tode in der gegnerischen Hälfte';
    case 'goldTod': return 'Kein Tod mit mehr als 1.300 ungenutztem Gold';
    case 'wardPause': return 'Nie länger als 7 Minuten ohne neuen Ward';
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
export const aktuellesZiel = (ziele: Ziel[]) => [...ziele].filter((z) => !z.beendet).sort((a, b) => b.ab - a.ab)[0] ?? null;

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

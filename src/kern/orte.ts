import type { Gebiet, Spiel, Tod } from './typen.ts';
import type { RegelId } from './regeln.ts';
import { gleichWieder, todeMitGold, todeVorObjekt } from './kennzahlen.ts';

/** Fehler, zu denen einzelne Tode gehören. Nur sie lassen sich auf der Karte zeigen. */
export const TOD_REGELN: [RegelId, string][] = [['todeFrueh', 'Vor Minute 10'], ['todeSerie', 'Gleich wieder gestorben'], ['goldTod', 'Mit viel Gold'], ['todeObjekt', 'Vor Drache oder Baron'], ['todeTief', 'Beim Gegner']];
/** Welche Tode dieses Spiels gehören zu diesem Fehler? Liefert die Plätze in s.tode. */
export function todeZu(regel: RegelId, s: Spiel): number[] {
  const alle = s.tode ?? [];
  const treffer: Tod[] = regel === 'todeFrueh' ? alle.filter((t) => t.sek < 600) : regel === 'todeTief' ? alle.filter((t) => t.gegnerHaelfte) : regel === 'todeSerie' ? (gleichWieder(s) ?? []).map((x) => x.tod) : regel === 'todeObjekt' ? (todeVorObjekt(s) ?? []).map((x) => x.tod) : regel === 'goldTod' ? todeMitGold(s) ?? [] : [];
  return alle.flatMap((t, i) => (treffer.includes(t) ? [i] : []));
}
export interface TodImSpiel { spiel: Spiel; tod: Tod; nr: number }
export const sammleTode = (spiele: Spiel[], regel: RegelId | 'alle' = 'alle'): TodImSpiel[] => spiele.flatMap((spiel) => (regel === 'alle' ? (spiel.tode ?? []).map((_, i) => i) : todeZu(regel, spiel)).map((i) => ({ spiel, tod: spiel.tode![i], nr: i + 1 })));
/** Das eindeutig häufigste Gebiet. null, wenn es zu wenige Tode sind oder zwei Gebiete gleichauf liegen. */
export function haeufigstesGebiet(tode: Tod[], mindestens = 5): { gebiet: Gebiet; anzahl: number; von: number } | null {
  if (tode.length < mindestens) return null;
  const z = new Map<Gebiet, number>(); tode.forEach((t) => z.set(t.gebiet, (z.get(t.gebiet) ?? 0) + 1));
  const [a, b] = [...z].sort((x, y) => y[1] - x[1]);
  return a[1] < 2 || (b && b[1] === a[1]) ? null : { gebiet: a[0], anzahl: a[1], von: tode.length };
}

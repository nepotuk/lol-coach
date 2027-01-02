// Wie viel jemand schon kann. Danach richten sich die Tipps im Coach und die Schwierigkeit im Quiz.
import { meinRang, STUFE, type RangStand } from './rang.ts';
import type { Versuch } from './abgleich.ts';

/** 1 Grundlagen, 2 fortgeschritten (ab Gold), 3 sehr gut (ab Smaragd), 4 Spitze (ab Meister) */
export type Koennen = 1 | 2 | 3 | 4;
/** Wie schwer eine Quizfrage ist: 1 Grundwissen bis 5 sehr schwer */
export type Schwere = 1 | 2 | 3 | 4 | 5;
const STUFEN = Object.keys(STUFE), AB_MITTE = STUFEN.indexOf('GOLD'), AB_HOCH = STUFEN.indexOf('EMERALD'), AB_SPITZE = STUFEN.indexOf('MASTER');
export const koennenVon = (stufe: string | null): Koennen => { const i = stufe ? STUFEN.indexOf(stufe) : -1; return i >= AB_SPITZE ? 4 : i >= AB_HOCH ? 3 : i >= AB_MITTE ? 2 : 1; };
/** Der höchste Rang, den die App je gesehen hat. Zum Saisonstart stehen alle wieder ganz unten, das Können ist aber noch da. */
export const hoechsterRang = (staende: ({ stand: RangStand[] } | null)[]): string | null => staende.reduce<string | null>((h, s) => { const r = meinRang(s?.stand); return r && STUFEN.indexOf(r) > (h ? STUFEN.indexOf(h) : -1) ? r : h; }, null);

/** So viele richtige Antworten am Stück, und die Fragen werden schwerer */
export const HOCH_AB = 5;
/** So viele falsche unter den letzten acht, und sie werden leichter */
export const RUNTER_AB = 4;
/** So schwer beginnen die Fragen im Training je Können */
const BEGINN: Record<Koennen, Schwere> = { 1: 1, 2: 3, 3: 4, 4: 5 };
/** Im Training beginnt das Quiz beim Können laut Rang und geht dann nach den eigenen Antworten, höchstens eine Stufe unter den Anfang. Wird bei jedem Wechsel neu gezählt. */
export function quizSchwere(versuche: Versuch[], start: Koennen): Schwere {
  const ab = BEGINN[start], tief = Math.max(1, ab - 1); let n: number = ab, l: boolean[] = [];
  for (const v of [...versuche].sort((a, b) => a.t - b.t)) {
    l.push(v.r); if (l.length > 8) l.shift();
    if (n < 5 && l.length >= HOCH_AB && l.slice(-HOCH_AB).every(Boolean)) { n++; l = []; } else if (l.filter((r) => !r).length >= RUNTER_AB) { n = Math.max(tief, n - 1); l = []; }
  }
  return n as Schwere;
}

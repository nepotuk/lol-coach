// Vor dem Spiel: Aus beiden Teams werden Item-Vorschläge nach festen Regeln. Keine Siegquoten, keine Daten aus dem laufenden Spiel.
// Riot verlangt mehrere Vorschläge statt einer Vorgabe. Darum gibt es immer einen Grund dazu und nie „das eine“ Item.
import { ROLLEN, type Champion, type Rolle } from './typen.ts';
import type { Bau } from './bau.ts';

export type Team = Partial<Record<Rolle, string>>;
/** `seite` ist die eigene Farbe. Wie im Ladebildschirm steht Blau immer oben und Rot unten. */
export interface Teams { ich: Rolle; wir: Team; sie: Team; seite?: 'blau' | 'rot' }
export type Art = 'schuetze' | 'magier' | 'kaempfer' | 'assassine' | 'tank' | 'verzauberer' | 'treffer';
export type Bedarf = 'ruestung' | 'magie' | 'heilung' | 'tanks' | 'schilde' | 'burst' | 'kontrolle';

export function artVon(c: Champion): Art {
  const k = c.klassen[0];
  if (k === 'Marksman') return 'schuetze'; if (k === 'Tank') return 'tank'; if (k === 'Support') return 'verzauberer';
  if (k === 'Mage' || c.schaden === 'magisch') return 'magier';
  return k === 'Assassin' ? 'assassine' : 'kaempfer';
}
/** Der gewählte Build entscheidet, welche Items passen, nicht die Klasse des Champions. */
export const ART_BAU: Record<Bau, Art> = { A: 'magier', K: 'schuetze', H: 'treffer', L: 'assassine', F: 'kaempfer', T: 'tank', S: 'verzauberer' };
/** Derselbe Champion mit dem Schaden seines Builds, für den Blick auf das ganze Team */
export const mitBau = (c: Champion, b: Bau | null): Champion => (!b ? c : b === 'A' ? { ...c, schaden: 'magisch' } : 'KLF'.includes(b) ? { ...c, schaden: 'physisch' } : b === 'T' ? { ...c, klassen: ['Tank'] } : c);
/** Welche Items welchen Bedarf decken, je nach Art des Champions. Ein Test prüft jeden Eintrag gegen Riots Beschreibung. */
export const TABELLE: Record<Bedarf, Partial<Record<Art, number[]>>> = {
  ruestung: { schuetze: [3047, 3026], magier: [3157, 3047], kaempfer: [6333, 3047, 3026], assassine: [3026, 3047], tank: [3143, 3110, 3068], verzauberer: [3109, 3047], treffer: [3047, 3026] },
  magie: { schuetze: [3156, 3091, 3111], magier: [3102, 3111], kaempfer: [3156, 3091, 3111], assassine: [3156, 3111], tank: [2504, 4401, 3065], verzauberer: [3190, 3111], treffer: [3091, 3156, 3111] },
  heilung: { schuetze: [3033], treffer: [3033], magier: [3165], kaempfer: [6609], assassine: [6609], tank: [3075], verzauberer: [3165] },
  tanks: { schuetze: [3036, 3153], magier: [3135, 6653], kaempfer: [3071, 3153], assassine: [6694], treffer: [3153, 3302] },
  schilde: { schuetze: [6695], kaempfer: [6695], assassine: [6695] },
  burst: { schuetze: [6673, 3026], magier: [3157], kaempfer: [3053, 3026], assassine: [3026], tank: [6665], verzauberer: [3190], treffer: [6673, 3026] },
  kontrolle: { schuetze: [3111, 3139], magier: [3111], kaempfer: [3111, 3053], assassine: [3111], tank: [3111], verzauberer: [3222, 3111], treffer: [3111, 3091] },
};
export interface Grund { bedarf: Bedarf; text: string; wer: string[] }
export interface Vorschlag { id: number; gruende: Grund[] }

export function gruendeVon(gegner: Champion[], lane: Champion | undefined): Grund[] {
  const n = gegner.length, g: Grund[] = [], mit = (f: (c: Champion) => boolean) => gegner.filter(f).map((c) => c.id), dazu = (bedarf: Bedarf, text: string, wer: string[]) => g.push({ bedarf, text, wer });
  const viele = Math.max(2, Math.ceil(n * 0.6)), phys = mit((c) => c.schaden === 'physisch'), mag = mit((c) => c.schaden === 'magisch');
  if (phys.length >= viele) dazu('ruestung', 'Viel physischer Schaden', phys);
  if (mag.length >= viele) dazu('magie', 'Viel magischer Schaden', mag);
  const heil = mit((c) => !!c.merkmale.heilung); if (heil.length >= 2 || (lane && heil.includes(lane.id))) dazu('heilung', 'Heilt sich oder andere stark', heil);
  const tanks = mit((c) => c.klassen[0] === 'Tank'); if (tanks.length >= 2) dazu('tanks', 'Halten viel aus', tanks);
  const schild = mit((c) => !!c.merkmale.schild); if (schild.length >= 2) dazu('schilde', 'Nutzen Schilde', schild);
  const burst = mit((c) => c.klassen[0] === 'Assassin'); if (burst.length >= 2 || (lane && burst.includes(lane.id))) dazu('burst', 'Können dich sehr schnell töten', burst);
  const cc = mit((c) => !!c.merkmale.kontrolle); if (cc.length >= 4) dazu('kontrolle', 'Viele Betäubungen und Stopps', cc);
  return g;
}
/** Höchstens fünf Vorschläge. Items, die zu mehreren Gründen passen, stehen oben. */
export function vorschlaegeFuer(ich: Champion, gegner: Champion[], lane?: Champion, bau?: Bau | null): Vorschlag[] {
  const art = bau ? ART_BAU[bau] : artVon(ich), l = new Map<number, Vorschlag & { rang: number }>();
  gruendeVon(gegner, lane).forEach((g, i) => (TABELLE[g.bedarf][art] ?? []).forEach((id, j) => { const v = l.get(id) ?? { id, gruende: [], rang: i + j * 10 }; v.gruende.push(g); l.set(id, v); }));
  return [...l.values()].sort((a, b) => b.gruende.length - a.gruende.length || a.rang - b.rang).slice(0, 5).map(({ id, gruende }) => ({ id, gruende }));
}
/** Hinweis zum eigenen Team, erst ab vier bekannten Champions. */
export function teamHinweis(wir: Champion[]): string | null {
  if (wir.length < 4) return null;
  if (!wir.some((c) => c.schaden !== 'physisch')) return 'Dein Team macht fast nur physischen Schaden. Die Gegner können sich mit Rüstung leicht schützen.';
  if (!wir.some((c) => c.schaden !== 'magisch')) return 'Dein Team macht fast nur magischen Schaden. Die Gegner können sich mit Magieresistenz leicht schützen.';
  if (!wir.some((c) => c.klassen[0] === 'Tank' || c.klassen[0] === 'Fighter')) return 'In deinem Team hält niemand viel aus. Geh nicht als Erstes in den Kampf.';
  return null;
}
/** Reihenfolge beim Eintragen: erst das eigene Team von Top bis Support, dann die Gegner. */
export function naechsterPlatz(t: Teams): ['wir' | 'sie', Rolle] | null {
  for (const s of ['wir', 'sie'] as const) for (const r of ROLLEN) if (!t[s][r]) return [s, r];
  return null;
}

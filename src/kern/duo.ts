// Gemessene Duos: Wie oft gewinnen zwei Champions, die zusammen (oder auf der Botlane gegeneinander) spielen? Aus denselben gezählten Ranked-Spielen wie Meta und Konter.
import { bereich, type Gegner, MIN_SICHER, MIN_ZEIGEN } from './konter.ts';
import type { Eintrag } from './sammeln.ts';
import { ROLLEN, type Herkunft, type Rolle } from './typen.ts';

/** `gegen`: Der zweite Champion steht im anderen Team. Paare als [Champion, Spiele, Siege aus Sicht des ersten]. */
export interface DuoDatei { schema: 1; duo: [Rolle, Rolle]; gegen: boolean; herkunft: Herkunft; paare: Record<string, [string, number, number][]> }
export const DUOS: [Rolle, Rolle, boolean][] = [['BOTTOM', 'UTILITY', false], ['BOTTOM', 'UTILITY', true], ['JUNGLE', 'TOP', false], ['JUNGLE', 'MIDDLE', false], ['JUNGLE', 'BOTTOM', false], ['JUNGLE', 'UTILITY', false]];
export const duoDatei = (a: Rolle, b: Rolle, gegen: boolean) => `duo-${a}-${b}${gegen ? '-gegen' : ''}`;

export function zaehleDuos(eintraege: Eintrag[], id: (key: number) => string | undefined, herkunft: Omit<Herkunft, 'spiele'>): DuoDatei[] {
  return DUOS.map(([a, b, gegen]): DuoDatei => {
    const x = ROLLEN.indexOf(a), y = ROLLEN.indexOf(b), m = new Map<string, Map<string, [number, number]>>();
    for (const [c, , blau] of eintraege) for (const [t, sieg] of [[0, blau], [5, 1 - blau]]) {
      const p = id(c[x + t]), q = id(c[y + (gegen ? 5 - t : t)]); if (!p || !q) continue;
      const n = m.get(p) ?? m.set(p, new Map()).get(p)!, e = n.get(q); if (e) { e[0]++; e[1] += sieg; } else n.set(q, [1, sieg]);
    }
    return { schema: 1, duo: [a, b], gegen, herkunft: { ...herkunft, spiele: eintraege.length }, paare: Object.fromEntries([...m].map(([p, n]) => [p, [...n].filter(([, [z]]) => z >= MIN_ZEIGEN).map(([q, [z, s]]): [string, number, number] => [q, z, s]).sort((u, v) => v[1] - u[1])] as const).filter(([, l]) => l.length)) };
  });
}
const wert = (id: string, spiele: number, siege: number): Gegner => { const [u, o] = bereich(siege, spiele); return { id, spiele, quote: siege / spiele, sicher: spiele >= MIN_SICHER && (u > 0.5 || o < 0.5) }; };
export type DuoDaten = Record<string, DuoDatei>;
/** Messwert für zwei Champions, aus Sicht des ersten. Die Reihenfolge der Rollen ist egal. */
export function duoWert(d: DuoDaten, r1: Rolle, c1: string, r2: Rolle, c2: string, gegen = false): Gegner | null {
  const vor = d[duoDatei(r1, r2, gegen)]?.paare[c1]?.find(([id]) => id === c2); if (vor) return wert(c2, vor[1], vor[2]);
  const zur = d[duoDatei(r2, r1, gegen)]?.paare[c2]?.find(([id]) => id === c1); return zur ? wert(c2, zur[1], gegen ? zur[1] - zur[2] : zur[2]) : null;
}
/** Die besten Partner in der anderen Rolle, vorsichtig gerechnet. Nur Duos über 50 %. */
export function besteDuos(d: DuoDaten, r: Rolle, champ: string, partner: Rolle, max = 3): Gegner[] {
  const vor = d[duoDatei(r, partner, false)], zur = d[duoDatei(partner, r, false)];
  const l: [string, number, number][] = vor ? vor.paare[champ] ?? [] : Object.entries(zur?.paare ?? {}).flatMap(([id, p]) => p.filter(([x]) => x === champ).map(([, n, s]): [string, number, number] => [id, n, s]));
  return l.filter(([, n, s]) => s / n > 0.5).sort((a, b) => bereich(b[2], b[1])[0] - bereich(a[2], a[1])[0]).slice(0, max).map(([id, n, s]) => wert(id, n, s));
}

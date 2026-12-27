// Was über einen Tod in Riots Verlauf steht: wie lange man weg war, wer den Schaden gemacht hat und womit. Nur Champions, keine Spielernamen.
import type { Rolle, Schadensquelle, Tod } from './typen.ts';

/** Sekunden bis zum Wiederbeleben je Level, dazu der Zuschlag ab Minute 15. Nachgerechnet am 27.12.2026 (Patch 26.24): In 324 Spielverläufen lag die Summe je Spieler höchstens rund eine Sekunde neben „totalTimeSpentDead“ von Riot. */
const JE_LEVEL = [10, 10, 12, 12, 14, 16, 20, 25, 28, 32.5, 35, 37.5, 40, 42.5, 45, 47.5, 50, 52.5];
/** Swiftplay und ARAM haben eigene, kürzere Wartezeiten. Tabellen aus dem League-Wiki, am 27.12.2026 gegen „totalTimeSpentDead“ aus 26 Swiftplay- und 62 ARAM-Spielen geprüft: im Mittel (Median) keine Abweichung. */
export type TodArt = 'kluft' | 'swift' | 'aram';
const kurzTot = (level: number, sek: number, art: 'swift' | 'aram') => {
  const l = Math.max(3, Math.min(18, level));
  if (art === 'aram') return l < 9 ? 11 + 2 * (l - 3) : 22 + 2 * (l - 9);
  const mehr = sek < 1500 ? 0 : Math.min(50, 5 * Math.ceil((sek - 1500) / 15)); return Math.round((l < 5 ? 12 : 12 + 2 * (l - 4)) * (1 + mehr / 100));
};
export function totFuer(level: number, sek: number, art: TodArt = 'kluft'): number {
  if (art !== 'kluft') return kurzTot(level, sek, art);
  const m = sek / 60, auf = (ab: number) => Math.ceil(2 * (m - ab));
  const mehr = m < 15 ? 0 : m < 30 ? auf(15) * 0.425 : m < 45 ? 12.75 + auf(30) * 0.3 : Math.min(50, 21.75 + auf(45) * 1.45);
  return Math.round(JE_LEVEL[Math.max(1, Math.min(18, level)) - 1] * (1 + mehr / 100));
}

/** Riots Platznummern für Fähigkeiten: 0 bis 3 sind Q, W, E, R, 63 ist das Passiv. Alles andere (Items, Zauber) bleibt ohne Namen. */
const TASTEN = ['Q', 'W', 'E', 'R'] as const;
export function womit(d: { basic?: boolean; spellSlot?: number; spellName?: string }): NonNullable<Schadensquelle['womit']> | null {
  if (d.spellName === 'summonerdot') return 'Z'; if (d.basic) return 'A';
  return TASTEN[d.spellSlot ?? -1] ?? (d.spellSlot === 63 ? 'P' : null);
}
export interface Wer { champ: string; rolle: Rolle | string }
export type Todesdetails = Pick<Tod, 'tot' | 'von' | 'sonst' | 'letzter'>;
/** Einzelheiten zu einem Todes-Ereignis. `wer` liefert zu Riots Nummer den Champion. */
export function todesDetails(e: any, level: number | null, wer: (nr: number) => Wer | null, art: TodArt = 'kluft'): Todesdetails {
  const je = new Map<number, { n: number; q: Map<NonNullable<Schadensquelle['womit']> | null, number> }>(), sonst = { turm: 0, monster: 0, vasallen: 0 };
  for (const d of e.victimDamageReceived ?? []) {
    const n = (d.magicDamage ?? 0) + (d.physicalDamage ?? 0) + (d.trueDamage ?? 0); if (!n) continue;
    if (d.type === 'TOWER') sonst.turm += n; else if (d.type === 'MONSTER') sonst.monster += n; else if (d.type === 'MINION') sonst.vasallen += n;
    else if (d.participantId > 0) { const x = je.get(d.participantId) ?? { n: 0, q: new Map() }, w = womit(d); x.n += n; x.q.set(w, (x.q.get(w) ?? 0) + n); je.set(d.participantId, x); }
  }
  const von = [...je].flatMap(([nr, x]): Schadensquelle[] => { const p = wer(nr); if (!p) return []; const [w, wn] = [...x.q].sort((a, b) => b[1] - a[1])[0]; return [{ ...p, n: x.n, womit: w, womitN: wn }]; }).sort((a, b) => b.n - a.n);
  return { tot: level == null ? null : totFuer(level, e.timestamp / 1000, art), von, sonst, letzter: e.killerId ? wer(e.killerId)?.champ ?? null : null };
}
/** Alle Todes-Ereignisse eines Spielers samt seinem Level in diesem Moment */
export function todeVon(frames: any[], id: number): { e: any; frame: number; level: number | null }[] {
  const aus: { e: any; frame: number; level: number | null }[] = []; let level: number | null = null;
  frames.forEach((f, i) => {
    for (const e of f.events ?? []) {
      if (e.type === 'LEVEL_UP' && e.participantId === id) level = Math.max(level ?? 1, e.level);
      if (e.type === 'CHAMPION_KILL' && e.victimId === id && e.position) aus.push({ e, frame: i, level: level ?? 1 });
    }
    const l = f.participantFrames?.[id]?.level; if (l) level = Math.max(level ?? 1, l);
  });
  return aus;
}

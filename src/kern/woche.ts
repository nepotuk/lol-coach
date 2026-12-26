// Wochenrückblick: die letzten sieben Tage gegen die sieben davor, nur für die Lane mit den meisten Spielen.
import type { Rolle, Spiel } from './typen.ts';
import { KENNZAHLEN, schnitt, type KennzahlId } from './kennzahlen.ts';

export interface Wechsel { id: KennzahlId; jetzt: number; vorher: number; anteil: number }
export interface Woche { rolle: Rolle | null; spiele: Spiel[]; siege: number; davor: number; davorSiege: number; besser: Wechsel | null; schlechter: Wechsel | null; zuWenig: boolean }
const TAG = 864e5;
/** Abstände liegen oft nahe null. Darum zählt bei ihnen der Unterschied gegen ungefähr das, was man bis dahin insgesamt hat. */
const MASS: Partial<Record<KennzahlId, number>> = { gold10: 3300, gold15: 5200, xp10: 4300, xp15: 7000 };
/** Alle Werte einer Rolle im Vergleich, die größte Verbesserung zuerst */
// Die längste Ward-Lücke hängt an der Spieldauer und taugt deshalb nicht als Trend.
const wechsel = (rolle: Rolle, a: Spiel[], b: Spiel[]): Wechsel[] => Object.values(KENNZAHLEN).filter((k) => k.id !== 'wardPause' && !k.ohne?.includes(rolle)).flatMap((k): Wechsel[] => {
  const x = schnitt(k.id, a), y = schnitt(k.id, b); if (!x || !y) return [];
  return [{ id: k.id, jetzt: x.wert, vorher: y.wert, anteil: ((x.wert - y.wert) * (k.besser === 'hoch' ? 1 : -1)) / (MASS[k.id] ?? Math.max(Math.abs(y.wert), Math.abs(x.wert), 1e-9)) }];
}).sort((x, y) => y.anteil - x.anteil);
/** Ein Vergleich braucht je drei Spiele in beiden Wochen. Unter 5 % Unterschied gilt als gleich. */
export function woche(alle: Spiel[], jetzt = Date.now()): Woche {
  const neu = alle.filter((s) => s.start > jetzt - 7 * TAG && s.start <= jetzt), alt = alle.filter((s) => s.start > jetzt - 14 * TAG && s.start <= jetzt - 7 * TAG);
  const z = new Map<Rolle, number>(); neu.forEach((s) => z.set(s.rolle, (z.get(s.rolle) ?? 0) + 1));
  const rolle = [...z].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null, a = neu.filter((s) => s.rolle === rolle), b = alt.filter((s) => s.rolle === rolle);
  const w = rolle ? wechsel(rolle, a, b) : [];
  const sieg = (l: Spiel[]) => l.filter((s) => s.sieg).length, erst = w[0], letzt = w.at(-1);
  return { rolle, spiele: neu, siege: sieg(neu), davor: alt.length, davorSiege: sieg(alt), besser: erst && erst.anteil >= 0.05 ? erst : null, schlechter: letzt && letzt.anteil <= -0.05 ? letzt : null, zuWenig: a.length < 3 || b.length < 3 };
}
/** Der Wert, der sich in den letzten fünf Spielen am deutlichsten verbessert hat (mindestens 15 %, bei fünf Spielen schwankt vieles von selbst), verglichen mit den zehn davor. Erwartet Spiele einer Rolle, das neueste zuerst. */
export function trend(l: Spiel[]): Wechsel | null {
  const a = l.slice(0, 5), b = l.slice(5, 15), rolle = a[0]?.rolle; if (a.length < 5 || b.length < 5) return null;
  const w = wechsel(rolle, a, b)[0]; return w && w.anteil >= 0.15 ? w : null;
}

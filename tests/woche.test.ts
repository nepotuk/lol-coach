import { describe, expect, it } from 'vitest';
import { trend, woche } from '../src/kern/woche.ts';
import { kaeufeVon } from '../src/kern/spiel.ts';
const T = 864e5, J = 100 * T, s = (tage: number, cs10: number, sieg = true, rolle = 'MIDDLE') => ({ id: `${tage}${cs10}`, start: J - tage * T, dauer: 1800, rolle, sieg, ich: { champ: 'Ahri', k: 1, d: 1, a: 1, cs: 100, cs10 }, gegner: null }) as any;
describe('Wochenrückblick', () => {
  it('trennt die Wochen und nennt, was besser wurde', () => { const w = woche([s(1, 80), s(2, 80), s(3, 80, false), s(8, 50), s(9, 50), s(10, 50), s(20, 10)], J); expect([w.spiele.length, w.siege, w.davor, w.zuWenig]).toEqual([3, 2, 3, false]); expect(w.besser).toMatchObject({ id: 'cs10', jetzt: 80, vorher: 50 }); expect(w.schlechter).toBeNull(); });
  it('vergleicht nicht bei zu wenigen Spielen oder auf verschiedenen Lanes', () => { const w = woche([s(1, 80), s(2, 80), s(3, 80), s(8, 50, true, 'BOTTOM'), s(9, 50, true, 'BOTTOM'), s(10, 50, true, 'BOTTOM')], J); expect(w.zuWenig).toBe(true); expect(w.besser).toBeNull(); });
  it('ein winziger Unterschied beim XP-Abstand ist kein Fortschritt', () => { const x = (t: number, n: number) => { const g = s(t, 60); g.ich.xp10 = 4000 + n; g.gegner = { champ: 'Zed', xp10: 4000 }; return g; }; expect(woche([x(1, 59), x(2, 59), x(3, 59), x(8, 2), x(9, 2), x(10, 2)], J).besser).toBeNull(); });
  it('kommt mit null Spielen klar', () => expect(woche([], J)).toMatchObject({ rolle: null, siege: 0, besser: null }));
});
describe('Trend für Mein Coach', () => {
  const l = (neu: number, alt: number) => [...Array(5)].map((_, i) => s(i, neu)).concat([...Array(10)].map((_, i) => s(i + 5, alt)));
  it('nennt nur eine deutliche Verbesserung', () => { expect(trend(l(80, 50))).toMatchObject({ id: 'cs10', jetzt: 80, vorher: 50 }); expect(trend(l(51, 50))).toBeNull(); expect(trend(l(40, 50))).toBeNull(); });
  it('sagt nichts bei zu wenigen Spielen', () => { expect(trend(l(80, 50).slice(0, 8))).toBeNull(); expect(trend([])).toBeNull(); });
});
describe('Käufe', () => {
  const k = (timestamp: number, itemId: number, participantId = 1) => ({ type: 'ITEM_PURCHASED', timestamp, itemId, participantId });
  it('zählt nur eigene und keine rückgängig gemachten', () => expect(kaeufeVon([{ events: [k(1000, 1055), k(2000, 2003, 2), k(3000, 1001), { type: 'ITEM_UNDO', participantId: 1, beforeId: 1001, afterId: 0, timestamp: 3500 }] }, { events: [k(60000, 1036)] }], 1)).toEqual([{ sek: 1, id: 1055 }, { sek: 60, id: 1036 }]));
});

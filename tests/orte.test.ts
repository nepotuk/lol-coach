import { describe, expect, it } from 'vitest';
import { haeufigstesGebiet, sammleTode, todeZu } from '../src/kern/orte.ts';
import { testSpiel, testSpiele, type TestWunsch } from '../src/kern/testdaten.ts';

const mitte: [number, number] = [7000, 7000], tief: [number, number] = [9200, 9400], oben: [number, number] = [1500, 9000];
const S = (w: Partial<TestWunsch>) => testSpiel({ nr: 8, start: 1, rolle: 'MIDDLE', champ: 'Ahri', gegner: 'Zed', sieg: true, ...w });
describe('Karte der Tode', () => {
  const s = S({ tode: [[4, ...mitte], [8, ...tief], [9.5, ...mitte], [18, ...mitte]], drachenGegner: [18.3], goldTasche: 100 });
  it('ordnet jeden Tod dem passenden Fehler zu', () => {
    expect(todeZu('todeFrueh', s)).toEqual([0, 1, 2]); expect(todeZu('todeTief', s)).toEqual([1]);
    expect(todeZu('todeSerie', s)).toEqual([]); expect(todeZu('todeSerie', S({ tode: [[4, ...mitte], [4.7, ...mitte], [12, ...mitte]] }))).toEqual([1]); expect(todeZu('todeObjekt', s)).toEqual([3]); expect(todeZu('goldTod', s)).toEqual([]);
    expect(todeZu('farm10', s)).toEqual([]);
  });
  it('ohne Verlauf gibt es keine Punkte', () => { expect(todeZu('todeFrueh', { ...s, tode: null })).toEqual([]); expect(sammleTode([{ ...s, tode: null }])).toEqual([]); });
  it('sammelt über mehrere Spiele und merkt sich Spiel und Nummer', () => {
    const l = sammleTode([s, { ...s, id: 'b' }]); expect(l).toHaveLength(8); expect(l[5]).toMatchObject({ nr: 2, spiel: { id: 'b' } });
    expect(sammleTode([s], 'todeObjekt').map((x) => x.nr)).toEqual([4]);
  });
  it('nennt ein Gebiet nur, wenn es eindeutig ist', () => {
    const g = (...o: [number, number][]) => haeufigstesGebiet(S({ tode: o.map((x, i) => [5 + i * 3, ...x]) }).tode!);
    expect(g(mitte, mitte, mitte, oben)).toBeNull(); expect(g(mitte, mitte, mitte, oben, oben)).toEqual({ gebiet: 'mid', anzahl: 3, von: 5 });
    expect(g(mitte, mitte, mitte, oben, oben, oben)).toBeNull();
  });
  it('Testspiele liegen nicht alle auf demselben Punkt', () => { const l = sammleTode(testSpiele(1e12)); expect(new Set(l.map((x) => `${x.tod.x},${x.tod.y}`)).size).toBe(l.length); });
});

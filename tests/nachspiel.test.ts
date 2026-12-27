import { describe, expect, it } from 'vitest';
import { anteile, gruende, killerBild, lehren, modusVergleich, rat } from '../src/kern/nachspiel.ts';
import { werteAus } from '../src/kern/regeln.ts';
import { testModi, testSpiele } from '../src/kern/testdaten.ts';
import type { Schadensquelle, Spiel, Tod } from '../src/kern/typen.ts';

const q = (champ: string, rolle: string, n: number, womit: Schadensquelle['womit'] = 'Q'): Schadensquelle => ({ champ, rolle, n, womit, womitN: n });
const tod = (sek: number, x: Partial<Tod> = {}): Tod => ({ sek, x: 7000, y: 7000, gebiet: 'mid', gegnerHaelfte: false, goldVorher: null, goldStandSek: null, beteiligte: 1, tot: 30, von: [q('Zed', 'MIDDLE', 900)], sonst: { turm: 0, monster: 0, vasallen: 0 }, letzter: 'Zed', ...x });
const spiel = (tode: Tod[], x: Partial<Spiel> = {}): Spiel => ({ ...testSpiele()[0], tode, objekte: [], ...x });

describe('Nach dem Spiel', () => {
  it('nennt die Gründe eines Todes, das Wichtigste zuerst', () => {
    const a = tod(700), b = tod(748, { goldVorher: 1640, gegnerHaelfte: true, von: [q('Zed', 'MIDDLE', 600), q('Vi', 'JUNGLE', 200)], sonst: { turm: 150, monster: 0, vasallen: 0 } }), s = spiel([a, b], { objekte: [{ sek: 790, art: 'drache', unser: false, ichDabei: false }] });
    expect(gruende(s, a)).toEqual([]);
    expect(gruende(s, b).map((g) => g.text)).toEqual(['Nur 18 Sekunden nach dem Wiederbeleben', 'Rund 1.600 Gold nicht ausgegeben', '42 Sekunden später holte der Gegner den Drachen', '2 Gegner haben dich getroffen', 'In der gegnerischen Hälfte', 'Ein Turm hat mitgeschossen']);
  });
  it('ohne Schadensliste (ältere Spiele) wird nichts behauptet', () => {
    const t = tod(900, { von: undefined, sonst: undefined, tot: undefined, letzter: undefined }), s = spiel([t]);
    expect(gruende(s, t)).toEqual([]); expect(rat([], t, (c) => c, () => null)).toBeNull(); expect(anteile(t)).toEqual([]); expect(killerBild([s])).toBeNull();
  });
  it('rät ohne auffälligen Grund zu der Fähigkeit mit dem meisten Schaden', () => {
    const f = (x: Schadensquelle) => (x.womit ? `„Klinge“ (${x.womit})` : null);
    expect(rat([], tod(900), (c) => c, f)).toBe('Achte bei Zed auf „Klinge“ (Q). Davon kam am meisten Schaden.');
    expect(rat([], tod(900, { von: [q('Jinx', 'BOTTOM', 5, 'A')] }), (c) => c, f)).toMatch(/^Halt mehr Abstand zu Jinx/);
    expect(rat([], tod(900, { von: [q('Jinx', 'BOTTOM', 5, null)] }), (c) => c, f)).toBeNull();
  });
  it('bündelt Tode mit demselben Rat und zeigt höchstens drei, den zum wichtigsten Fehler zuerst', () => {
    const f = (x: Schadensquelle) => x.womit, c = (x: string) => x, zwei = [q('Zed', 'MIDDLE', 9), q('Vi', 'JUNGLE', 5)];
    const s = spiel([tod(700, { von: zwei }), tod(900, { von: zwei }), tod(948, { von: zwei }), tod(1200, { goldVorher: 1500 }), tod(1500, { gegnerHaelfte: true }), tod(1700, { von: zwei })]);
    const l = lehren(s, 'todeTief', c, f); expect(l.map((x) => x.nr)).toEqual([4, 2, 3]); expect(new Set(l.map((x) => x.rat)).size).toBe(3);
    const ohne = lehren(s, undefined, c, f, 9); expect(ohne.map((x) => [x.nr, x.weitere])).toEqual([[2, []], [3, []], [4, []], [0, [1, 5]]]);
    expect(lehren(spiel([]), undefined, c, f)).toEqual([]); expect(lehren(spiel([tod(700, { von: undefined }), tod(900, { von: undefined })]), undefined, c, f)).toMatchObject([{ nr: 0, weitere: [1], rat: null }]);
  });
  it('zählt je Tod nur den Gegner mit dem meisten Schaden', () => {
    const b = killerBild([spiel([tod(100), tod(900, { von: [q('Vi', 'JUNGLE', 700, 'R'), q('Zed', 'MIDDLE', 100)] })]), spiel([tod(500), tod(800, { von: [] })])])!;
    expect(b).toMatchObject({ tode: 3, spiele: 2, rollen: [{ rolle: 'MIDDLE', n: 2 }, { rolle: 'JUNGLE', n: 1 }] }); expect(b.champs[0]).toEqual({ champ: 'Zed', n: 2, womit: 'Q' });
  });
  it('Anteile ergeben zusammen eins', () => { expect(anteile(tod(1, { von: [q('A', 'TOP', 30), q('B', 'MIDDLE', 10)] })).map((x) => x.anteil)).toEqual([0.75, 0.25]); });
  it('andere Modi: Vergleich mit den eigenen Spielen, weniger Tode sind besser', () => {
    const [v] = testModi(), l = [2, 4, 6].map((d, i) => ({ ...v, id: `x${i}`, d }));
    expect(modusVergleich({ ...v, id: 'neu', d: 1 }, l).find((x) => x.name === 'Tode')!.besser).toBeGreaterThan(0); expect(modusVergleich({ ...v, id: 'neu', d: 9 }, l).find((x) => x.name === 'Tode')!.besser).toBeLessThan(0);
    expect(modusVergleich({ ...v, id: 'neu' }, l.slice(0, 2))).toEqual([]);
  });
  it('nennt ein bis drei gute Dinge, das erste ist das bisherige Lob', () => { const alle = testSpiele(); for (const s of alle) { const a = werteAus(s, alle); expect(a.gutes.length).toBeGreaterThan(0); expect(a.gutes.length).toBeLessThan(4); expect(a.gutes[0]).toBe(a.gut); } });
});

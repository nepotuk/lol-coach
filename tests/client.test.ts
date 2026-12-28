import { describe, expect, it } from 'vitest';
import { ausClient, mitClient, type ClientSpiel } from '../src/kern/client.ts';
import { aramAuswertung } from '../src/kern/aram.ts';
import type { ModusSpiel } from '../src/kern/modus.ts';

const name = (k: number) => `C${k}`;
const spiel = (o: Partial<ClientSpiel> = {}): ClientSpiel => ({ schema: 1, id: 'EUW1_1', queue: 2400, art: 'KIWI', start: 1e12, dauer: 1100, version: '16.24.1', ich: 4,
  spieler: Array.from({ length: 10 }, (_, i) => ({ nr: i + 1, team: i < 5 ? 100 : 200, champ: i + 1, sieg: i < 5, k: i, d: 3, a: 7, cs: 40, gold: 12000, schaden: 20000 + i, items: [3031, 0, 3036, 0, 0, 0, 0], augments: i === 3 ? [1373, 2132, 0, 0, 0, 0] : [] })),
  tode: [{ t: 61500, wer: 4, von: 6, mit: [7], x: 6000, y: 6100, level: 3 }, { t: 90000, wer: 4, von: 6, mit: [], x: 6000, y: 6100, level: 6 }, { t: 92000, wer: 6, von: 1, mit: [], x: 7000, y: 7000, level: 6 }], ...o });

describe('Spiele aus dem League-Client', () => {
  it('macht daraus einen ganzen Mayhem-Rückblick', () => {
    const m = ausClient(spiel(), name)!;
    expect(m).toMatchObject({ id: 'EUW1_1', modus: 'chaos', sieg: true, champ: 'C4', k: 3, d: 3, a: 7, gold: 12000, cs: 40, items: [3031, 3036], augments: [1373, 2132], patch: '16.24' }); expect(m.quelle).toBeUndefined();
    expect(m.killBeteiligung).toBeCloseTo(1); expect(m.team.length).toBe(10); expect(m.team.filter((x) => x.wir).length).toBe(5);
    expect(m.tode!.map((t) => [t.sek, t.beteiligte, t.dafuer, t.letzter])).toEqual([[62, 2, 0, 'C6'], [90, 1, 1, 'C6']]); expect(m.tode![0].tot).toBe(11); expect(m.tode![0]).not.toHaveProperty('von');
    // 62 Sekunden, 11 Sekunden weg, wieder tot bei 90: 17 Sekunden nach dem Wiederbeleben
    expect(aramAuswertung(m, [m]).befunde[0]).toMatchObject({ regel: 'aGleich', tode: [1] });
  });
  it('kommt ohne Verlauf aus und lässt Unbrauchbares weg', () => {
    expect(ausClient(spiel({ tode: null }), name)!.tode).toBeUndefined(); expect(ausClient(spiel({ dauer: 100 }), name)).toBeNull(); expect(ausClient(spiel({ queue: 450, art: 'ARAM' }), name)).toBeNull(); expect(ausClient(spiel({ ich: 11 }), name)).toBeNull(); expect(ausClient({} as any, name)).toBeNull();
    expect(ausClient(spiel({ queue: 2499 }), name)!.modus).toBe('chaos');
  });
  it('ersetzt das von Hand eingetragene Spiel und lässt andere stehen', () => {
    const hand = (id: string, champ: string, start: number) => ({ id, champ, start, modus: 'chaos', quelle: 'hand' }) as ModusSpiel, aram = { id: 'EUW1_9', champ: 'C4', start: 1e12, modus: 'aram' } as ModusSpiel;
    expect(mitClient([hand('hand-1', 'C4', 1e12 + 12e5), hand('hand-2', 'C5', 1e12), hand('hand-3', 'C4', 1e12 + 9e6), aram], [spiel()], name).map((s) => s.id)).toEqual(['hand-2', 'hand-3', 'EUW1_9', 'EUW1_1']);
    const l = [aram]; expect(mitClient(l, [], name)).toBe(l);
  });
});

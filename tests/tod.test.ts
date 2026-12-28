import { describe, expect, it } from 'vitest';
import { totFuer, todesDetails, womit } from '../src/kern/tod.ts';
import { coachRolle, rollenNachSpielen, zielFuer } from '../src/kern/muster.ts';
import { testSpiel } from '../src/kern/testdaten.ts';

describe('Einzelheiten zu einem Tod', () => {
  it('rechnet die Wartezeit nach Level und Spielzeit', () => {
    expect(totFuer(1, 120)).toBe(10); expect(totFuer(11, 14 * 60)).toBe(35);
    expect(totFuer(18, 50 * 60)).toBeGreaterThan(totFuer(18, 20 * 60)); expect(totFuer(18, 90 * 60)).toBe(79);
  });
  it('erkennt Taste, Passiv, Angriff und Entzünden, rät aber nichts', () => {
    expect([{ spellSlot: 0 }, { spellSlot: 3 }, { spellSlot: 63 }, { basic: true, spellSlot: 64 }, { spellSlot: 4, spellName: 'summonerdot' }, { spellSlot: -1 }].map(womit)).toEqual(['Q', 'R', 'P', 'A', 'Z', null]);
  });
  it('sortiert nach Schaden, trennt Turm und Vasallen und nennt nur Champions', () => {
    const e = { timestamp: 60000, killerId: 7, victimDamageReceived: [{ participantId: 6, name: 'Zed', spellSlot: 0, magicDamage: 100, type: 'OTHER' }, { participantId: 7, spellSlot: 3, physicalDamage: 300, type: 'OTHER' }, { participantId: 0, type: 'TOWER', physicalDamage: 50 }] };
    const d = todesDetails(e, 3, (n) => ({ champ: n === 6 ? 'Zed' : 'LeeSin', rolle: n === 6 ? 'MIDDLE' : 'JUNGLE' }));
    expect(d.von!.map((x) => [x.champ, x.n, x.womit])).toEqual([['LeeSin', 300, 'R'], ['Zed', 100, 'Q']]); expect(d.sonst).toEqual({ turm: 50, monster: 0, vasallen: 0 }); expect(d.letzter).toBe('LeeSin');
  });
});
describe('Ziele aus eigenen Spielen', () => {
  const T0 = new Date(2026, 11, 20, 18).getTime(), S = (i: number, tode: number) => testSpiel({ nr: i + 1, start: T0 - i * 36e5, rolle: 'MIDDLE', champ: 'Ahri', gegner: 'Zed', sieg: true, tode: [...Array(tode)].map((_, k) => [3 + k * 2, 6500, 6500]) });
  it('ist ein Wert, den du in mindestens der Hälfte der Spiele schon geschafft hast', () => {
    const alle = [0, 1, 2, 3, 3, 1].map((n, i) => S(i, n)), z = zielFuer('todeFrueh', 'MIDDLE', alle, T0)!;
    expect(z.schwelle).toBe(1); expect(alle.filter((s) => s.tode!.length <= z.schwelle).length).toBeGreaterThanOrEqual(3);
  });
  it('gibt ohne genug Spiele kein Ziel', () => { expect(zielFuer('todeFrueh', 'MIDDLE', [S(0, 1), S(1, 1)], T0)).toBeNull(); });
});
describe('Rolle für den Coach', () => {
  const S = (nr: number, rolle: 'BOTTOM' | 'MIDDLE' | 'UTILITY') => testSpiel({ nr, start: 1e12 + nr * 36e5, rolle, champ: 'Ahri', gegner: 'Zed', sieg: true }), alle = [S(1, 'MIDDLE'), S(2, 'BOTTOM'), S(3, 'BOTTOM'), S(4, 'UTILITY'), S(5, 'BOTTOM'), S(6, 'UTILITY')];
  it('listet immer alle fünf Rollen, die meistgespielte oben', () => {
    expect(rollenNachSpielen(alle).map((x) => [x.rolle, x.spiele])).toEqual([['BOTTOM', 3], ['UTILITY', 2], ['MIDDLE', 1], ['TOP', 0], ['JUNGLE', 0]]);
  });
  it('nimmt die gewählte Rolle auch ohne Spiele darin, sonst die des Ziels, sonst die meistgespielte', () => {
    expect(coachRolle('TOP', 'MIDDLE', alle)).toBe('TOP'); expect(coachRolle(null, 'MIDDLE', alle)).toBe('MIDDLE'); expect(coachRolle(null, null, alle)).toBe('BOTTOM'); expect(coachRolle('TOP', null, [])).toBeNull();
  });
});

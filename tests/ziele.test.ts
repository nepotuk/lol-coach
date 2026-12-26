import { describe, expect, it } from 'vitest';
import { testSpiel, testSpiele, type TestWunsch } from '../src/kern/testdaten.ts';
import { aktuellesZiel, brauchtPause, macheAuswerter, rollenBild, vorschlaege, zielFuer, zielStand, zielText } from '../src/kern/muster.ts';
import { REGELN } from '../src/kern/regeln.ts';
import { ROLLEN } from '../src/kern/typen.ts';

const H = 36e5, T0 = new Date(2026, 11, 20, 18).getTime();
let nr = 1;
const S = (start: number, w: Partial<TestWunsch> = {}) => testSpiel({ nr: nr++, start, rolle: 'MIDDLE', champ: 'Ahri', gegner: 'Zed', sieg: true, ...w });
const FRUEH: TestWunsch['tode'] = [[4, 6500, 6500], [8, 6500, 6500]];

describe('Muster', () => {
  const bild = (treffer: number, von = 10) => { const alle = [...Array(von)].map((_, i) => S(T0 - i * H, i < treffer ? { tode: FRUEH } : {})); return rollenBild('MIDDLE', alle, macheAuswerter(alle)); };
  it('erst ab 3 der letzten 10 Spiele', () => { const m = (n: number) => bild(n).muster.find((x) => x.regel === 'todeFrueh'); expect(m(2)?.istMuster).toBe(false); expect(m(3)?.istMuster).toBe(true); expect(m(3)?.anzahl).toBe(3); });
  it('ältere als die letzten 10 zählen nicht', () => { const alle = [...Array(14)].map((_, i) => S(T0 - i * H, i >= 10 ? { tode: FRUEH } : {})); const b = rollenBild('MIDDLE', alle, macheAuswerter(alle)); expect(b.muster.find((x) => x.regel === 'todeFrueh')).toBeUndefined(); });
  it('sagt offen, wenn es zu wenige Spiele sind', () => { expect(bild(1, 4).zuWenig).toBe(true); expect(bild(1, 5).zuWenig).toBe(false); });
  it('trennt Rollen', () => { const alle = [...Array(6)].map((_, i) => S(T0 - i * H, { rolle: i % 2 ? 'BOTTOM' : 'MIDDLE', tode: FRUEH })); expect(rollenBild('MIDDLE', alle, macheAuswerter(alle)).muster.find((m) => m.regel === 'todeFrueh')?.anzahl).toBe(3); });
  it('erkennt abgestellte Fehler', () => { const alle = [...Array(20)].map((_, i) => S(T0 - i * H, i >= 10 && i < 15 ? { tode: FRUEH } : {})); expect(rollenBild('MIDDLE', alle, macheAuswerter(alle)).abgestellt.map((a) => a.regel)).toContain('todeFrueh'); });
});

describe('Ziele', () => {
  it('schlägt den häufigsten Fehler vor, mit messbarem Text', () => {
    const alle = testSpiele(T0), v = vorschlaege(rollenBild('MIDDLE', alle, macheAuswerter(alle)), alle, T0);
    expect(v[0].anzahl).toBeGreaterThanOrEqual(v[1].anzahl); expect(v[0].istMuster).toBe(true);
    for (const x of v) expect(zielText(x.ziel)).not.toMatch(/NaN|undefined/);
  });
  it('gibt für jede Regel und Rolle ein sinnvolles Ziel oder keins', () => {
    const alle = ROLLEN.flatMap((rolle) => [...Array(5)].map((_, i) => S(T0 - i * H, { rolle })));
    for (const r of REGELN) for (const rolle of ROLLEN) { const z = zielFuer(r.id, rolle, alle, T0); if (z) { expect(Number.isFinite(z.schwelle), r.id).toBe(true); expect(zielText(z)).not.toMatch(/NaN|undefined/); } }
    expect(zielFuer('farm10', 'UTILITY', alle)).toBeNull(); expect(zielFuer('farm10', 'MIDDLE', [])).toBeNull();
  });
  const z = { schema: 1 as const, id: 'z', regel: 'todeFrueh' as const, rolle: 'MIDDLE' as const, kennzahl: 'todeFrueh' as const, schwelle: 1, anzahl: 5, noetig: 4, ab: T0 };
  const lauf = (muster: string) => [...muster].map((c, i) => S(T0 + (i + 1) * H, c === 'x' ? { tode: FRUEH } : {}));
  it('misst nur neue Spiele derselben Rolle', () => { expect(zielStand(z, [S(T0 - H), S(T0 + H, { rolle: 'BOTTOM' }), S(T0 + 2 * H)]).gewertet).toBe(1); });
  it('geschafft bei 4 von 5, sonst weiter üben, vorher läuft es', () => {
    expect(zielStand(z, lauf('oooo')).status).toBe('geschafft'); expect(zielStand(z, lauf('oxooo')).status).toBe('geschafft'); expect(zielStand(z, lauf('oxxoo')).status).toBe('weiter üben');
    expect(zielStand(z, lauf('xx')).status).toBe('laeuft'); expect(zielStand(z, lauf('oxxoooo')).status).toBe('weiter üben'); expect(zielStand(z, []).status).toBe('laeuft');
  });
  it('Spiele ohne Messwert zählen nicht mit', () => { const s = S(T0 + H); s.tode = null; expect(zielStand(z, [s])).toMatchObject({ gewertet: 0, status: 'laeuft' }); });
  it('nur das neueste offene Ziel ist aktuell', () => { expect(aktuellesZiel([z, { ...z, id: 'neu', ab: T0 + 1 }, { ...z, id: 'alt', ab: T0 + 5, beendet: T0 + 6 }])?.id).toBe('neu'); });
});

describe('Pause', () => {
  const n = (start: number, sieg = false) => S(start, { sieg });
  it('nach drei Niederlagen in Folge am selben Tag', () => {
    expect(brauchtPause([n(T0), n(T0 + H), n(T0 + 2 * H)], T0 + 3 * H)).toBe(true); expect(brauchtPause([n(T0), n(T0 + H, true), n(T0 + 2 * H)], T0 + 3 * H)).toBe(false);
    expect(brauchtPause([n(T0), n(T0 + H)], T0 + 3 * H)).toBe(false); expect(brauchtPause([n(T0), n(T0 + H), n(T0 + 2 * H)], T0 + 20 * H)).toBe(false);
    expect(brauchtPause([n(T0 - 24 * H), n(T0 + H), n(T0 + 2 * H)], T0 + 3 * H)).toBe(false);
  });
  it('eine Nacht über Mitternacht bleibt ein Spieltag', () => { const abend = new Date(2026, 11, 20, 23).getTime(); expect(brauchtPause([n(abend), n(abend + H), n(abend + 2 * H)], abend + 3 * H)).toBe(true); });
});

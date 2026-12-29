import { describe, expect, it } from 'vitest';
import { lageVon, urteilZu, type Paar } from '../src/kern/balken.ts';
import { GANZ, klemme, NAH, rahmenUm, zoomeUm } from '../src/kern/sicht.ts';
import { rangGenau, rangPunkte } from '../src/kern/rang.ts';

describe('Balken', () => {
  it('beginnen immer bei null, sonst übertreibt die Länge', () => { expect(lageVon(50, [50, 100])).toEqual({ von: 0, breit: 0.5 }); expect(lageVon(98, [98, 100]).breit).toBeCloseTo(0.98); });
  it('gehen bei Rückstand nach links', () => { expect(lageVon(-100, [-100, 300])).toEqual({ von: 0, breit: 0.25 }); expect(lageVon(300, [-100, 300])).toEqual({ von: 0.25, breit: 0.75 }); expect(lageVon(-50, [-50, -100])).toEqual({ von: 0.5, breit: 0.5 }); });
  it('teilen nie durch null', () => expect(lageVon(0, [0, 0])).toEqual({ von: 0, breit: 0 }));
  const paar = (ich: number | null, andere: number | null, besser?: Paar['besser']): Paar => ({ name: 'x', ich, andere, zeige: (n) => n.toFixed(1), besser });
  it('urteilen nach der Richtung des Werts', () => { expect(urteilZu(paar(5, 3, 'hoch'))).toBe('gut'); expect(urteilZu(paar(5, 3, 'tief'))).toBe('schlecht'); expect(urteilZu(paar(3, 5, 'tief'))).toBe('gut'); });
  it('nennen gleich, was gleich dasteht, und schweigen ohne Vergleich', () => { expect(urteilZu(paar(5.01, 5.02, 'hoch'))).toBe('gleich'); expect(urteilZu(paar(5, null, 'hoch'))).toBe(null); expect(urteilZu(paar(5, 3))).toBe(null); });
});
describe('Karte', () => {
  it('hält beim Zoomen die Stelle unter dem Finger fest', () => { const s = zoomeUm(GANZ, 2, 0.3, 0.6), stelle = (px: number, a: number) => a + px / s.z; expect(stelle(0.3, s.x)).toBeCloseTo(0.3); expect(stelle(0.6, s.y)).toBeCloseTo(0.6); });
  it('zeigt nie etwas außerhalb der Karte', () => { expect(klemme({ z: 2, x: 0.9, y: -1 })).toEqual({ z: 2, x: 0.5, y: 0 }); expect(klemme({ z: 0.2, x: 0.4, y: 0.4 })).toEqual(GANZ); expect(zoomeUm(GANZ, 100).z).toBe(NAH); });
  it('holt alle gesuchten Tode ins Bild', () => { const l = [{ x: 0.7, y: 0.2 }, { x: 0.95, y: 0.35 }], s = rahmenUm(l); expect(s.z).toBeGreaterThan(1.5); for (const p of l) { expect((p.x - s.x) * s.z).toBeGreaterThanOrEqual(0); expect((p.x - s.x) * s.z).toBeLessThanOrEqual(1); expect((p.y - s.y) * s.z).toBeGreaterThanOrEqual(0); expect((p.y - s.y) * s.z).toBeLessThanOrEqual(1); } expect(rahmenUm([])).toEqual(GANZ); });
});
describe('Rangkurve', () => {
  it('steigt mit Division und LP', () => { const p = (stufe: string, division: string, lp: number) => rangPunkte({ stufe, division, lp })!; expect(p('IRON', 'II', 24)).toBe(224); expect(p('BRONZE', 'IV', 0)).toBeGreaterThan(p('IRON', 'I', 99)); expect(p('CHALLENGER', 'I', 900)).toBeGreaterThan(p('DIAMOND', 'I', 99)); expect(rangPunkte({ stufe: 'NEU', division: 'I', lp: 1 })).toBe(null); });
  it('liest sich wieder als Rang', () => { expect(rangGenau(224)).toBe('Eisen II, 24 LP'); expect(rangGenau(3000)).toBe('Meister, 200 LP'); });
});

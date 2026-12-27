import { describe, expect, it } from 'vitest';
import { ELEMENTE, GRUBEN_INFO, grubenAus, obenUm, uebungsDrache } from '../src/kern/gruben.ts';
import { passt, type EchteSzene } from '../src/kern/szenen.ts';
import { grubenIn } from '../src/kern/schule.ts';
import { FRAGEN, ORTE } from '../src/kern/schulfragen.ts';

const tot = (sek: number, monsterType: string, monsterSubType?: string, killerTeamId = 100) => ({ type: 'ELITE_MONSTER_KILL', timestamp: sek * 1000, monsterType, monsterSubType, killerTeamId });
describe('Drache und Baron-Grube', () => {
  it('zeigt die Art des Drachen, der gerade lebt, und lässt die Grube nach einem Kill fünf Minuten leer', () => {
    const e = [tot(400, 'DRAGON', 'FIRE_DRAGON'), tot(760, 'DRAGON', 'WATER_DRAGON')];
    expect([200, 350, 500, 710, 800, 1100].map((t) => grubenAus(e, t)[0])).toEqual([null, 'feuer', null, 'ozean', null, 'drache']);
  });
  it('nach vier Drachen eines Teams kommt sechs Minuten später der Ahnendrache', () => {
    const e = [300, 600, 900, 1200].map((t) => tot(t, 'DRAGON', 'AIR_DRAGON'));
    expect(grubenAus(e, 1550)[0]).toBeNull(); expect(grubenAus(e, 1560)[0]).toBe('ahnen');
    expect(grubenAus([...e.slice(0, 3), tot(1200, 'DRAGON', 'AIR_DRAGON', 200)], 1510)[0]).toBe('drache');
  });
  it('oben: Larven bis zur dritten, dann Herold, dann Baron mit sechs Minuten Pause', () => {
    const e = [tot(500, 'HORDE'), tot(510, 'HORDE'), tot(520, 'HORDE'), tot(1000, 'RIFTHERALD'), tot(1300, 'BARON_NASHOR')];
    expect([450, 515, 530, 950, 1010, 1190, 1250, 1400, 1660].map((t) => grubenAus(e, t)[1])).toEqual([null, 'larven', null, 'herold', null, null, 'baron', null, 'baron']);
    expect([479, 480, 885, 900, 1185, 1200].map(obenUm)).toEqual([null, 'larven', null, 'herold', null, 'baron']);
  });
  it('Übungsfragen zeigen das Ziel mit fester Art, echte Spiele nur Belegtes', () => {
    const f = FRAGEN.find((x) => x.id === 'z-naechster')!; expect(ELEMENTE).toContain(grubenIn(f)[0]); expect(grubenIn(f)).toEqual(grubenIn(f));
    expect(grubenIn({ ...f, echt: true })).toEqual(['drache']); expect(grubenIn({ ...f, echt: true, szene: { ...f.szene, gruben: ['berg', null] } })).toEqual(['berg']);
    expect(new Set(FRAGEN.map((x) => uebungsDrache(x.id))).size).toBe(6);
  });
  it('verrät keine Antwort, bei der man die Grube antippen soll', () => {
    for (const x of FRAGEN) if (!x.szene.ziel) for (const a of x.antworten) if (a.ort) for (const g of grubenIn(x)) { const o = ['larven', 'herold', 'baron'].includes(g) ? ORTE.baron : ORTE.drache; expect(Math.hypot(a.ort[0] - o[0], a.ort[1] - o[1])).toBeGreaterThanOrEqual(9); }
  });
  it('hat zu allem eine kurze Erklärung', () => { for (const i of Object.values(GRUBEN_INFO)) { expect(i.bringt.length).toBeLessThan(120); expect(i.wann).toBeTruthy(); } });
  it('nimmt nur Szenen, bei denen die Lösung auf der Karte zu sehen ist', () => {
    const s = (x: object) => ({ id: 'x', uhr: 9, sek: 600, vorher: [], nachher: [], falsch: [], ...x }) as unknown as EchteSzene;
    expect(passt(s({ art: 'holt', beute: 'drache', gruben: [null, 'larven'] }))).toBe(false);
    expect(passt(s({ art: 'holt', beute: 'drache', gruben: ['berg', null] }))).toBe(true);
    expect(passt(s({ art: 'holt', beute: 'herold', gruben: ['berg', 'larven'] }))).toBe(false);
    expect(passt(s({ art: 'holt', beute: 'turm', gruben: [null, null] }))).toBe(true);
    expect(passt(s({ art: 'holt', beute: 'turm' }))).toBe(false);
    expect(passt(s({ art: 'tausch', ziel: 'baron', beute: 'turm', gruben: ['berg', null] }))).toBe(false);
    expect(passt(s({ art: 'hilft', ziel: 'herold', rolle: 'TOP', gruben: [null, 'herold'] }))).toBe(true);
    expect(passt(s({ art: 'gold' }))).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { darfMerken, planAus, planZu, vergleiche, type Plan } from '../src/kern/plan.ts';
import { stempel, type Teams } from '../src/kern/vorspiel.ts';
const T = 1e12, t: Teams = { ich: 'MIDDLE', wir: { MIDDLE: 'Ahri' }, sie: { MIDDLE: 'Zed' }, nr: T, zeit: T };
const items = [{ id: 3157, gruende: [{ bedarf: 'burst' as const, text: 'Können dich sehr schnell töten', wer: ['Zed'] }] }, { id: 3047, gruende: [] }];
const plan = planAus(t, items, { quote: 0.47, spiele: 80 })!;
const spiel = (o: any = {}) => ({ start: T + 6e5, rolle: 'MIDDLE', ich: { champ: 'Ahri', gold15: 5000 }, gegner: { champ: 'Zed', gold15: 5300 }, kaeufe: [{ sek: 900, id: 3157 }], ...o }) as any;
describe('Plan vor dem Spiel', () => {
  it('entsteht erst mit Champion und Gegner', () => { expect(plan).toMatchObject({ id: String(T), champ: 'Ahri', gegner: 'Zed' }); expect(planAus({ ...t, wir: {} }, [], null)).toBeNull(); expect(planAus({ ...t, sie: {} }, [], null)).toBeNull(); expect(planAus({ ...t, nr: undefined }, [], null)).toBeNull(); });
  it('ändert sich nach dem Spiel nicht mehr', () => {
    const neu = { ...plan, items: [] }; expect(darfMerken(plan, undefined, T + 6e4)).toBe(true); expect(darfMerken(plan, plan, T + 6e4)).toBe(false); expect(darfMerken(neu, plan, T + 6e4)).toBe(true);
    expect(darfMerken(neu, plan, T + 11 * 6e4)).toBe(false); expect(darfMerken(plan, undefined, T + 864e5)).toBe(false);
  });
  it('gehört nur zum passenden Spiel', () => {
    const p2: Plan = { ...plan, id: 'b', zeit: T + 3e5 }; expect(planZu(spiel(), [plan, p2])?.id).toBe('b');
    expect(planZu(spiel({ start: T + 50 * 6e4 }), [plan])).toBeNull(); expect(planZu(spiel({ start: T - 6 * 6e4 }), [plan])).toBeNull(); expect(planZu(spiel({ rolle: 'TOP' }), [plan])).toBeNull(); expect(planZu(spiel({ ich: { champ: 'Lux' } }), [plan])).toBeNull();
  });
  it('stellt Plan und Spiel gegenüber', () => {
    expect(vergleiche(plan, spiel())).toEqual({ gegnerAnders: null, gold15: -300, gekauft: [{ id: 3157, gruende: ['Können dich sehr schnell töten'], sek: 900 }], offen: [{ id: 3047, gruende: [] }] });
    expect(vergleiche(plan, spiel({ gegner: { champ: 'Lux', gold15: null }, kaeufe: undefined }))).toEqual({ gegnerAnders: 'Lux', gold15: null, gekauft: [], offen: null });
  });
  it('erkennt, wann eine neue Aufstellung beginnt', () => {
    const leer: Teams = { ich: 'MIDDLE', wir: {}, sie: {} }, a = stempel({ ...leer, wir: { MIDDLE: 'Ahri' } }, leer, T), b = stempel({ ...a, sie: { MIDDLE: 'Zed' } }, a, T + 6e4);
    expect(a.nr).toBe(T); expect(b).toMatchObject({ nr: T, zeit: T + 6e4 }); expect(stempel({ ...b, seite: 'rot' }, b, T + 9e4)).toMatchObject({ nr: T, zeit: T + 6e4 });
    expect(stempel({ ...b, sie: { MIDDLE: 'Lux' } }, b, T + 2 * 36e5).nr).toBe(T + 2 * 36e5); expect(stempel(leer, b, T).nr).toBeUndefined();
  });
});

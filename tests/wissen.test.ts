import { describe, expect, it } from 'vitest';
import WISSEN from '../src/kern/knowhow.json';
import DE from '../public/daten/champions.json';
import { ROLLEN } from '../src/kern/typen.ts';
import { LANE_TIPPS, PARTNER_WAHL } from '../src/kern/team.ts';
import { mitVergleich, passend } from '../src/kern/konter.ts';
import { anleitung, ART, artMit, duellMit, schwer } from '../src/kern/wissen.ts';
import { meinRang, zaehlung } from '../src/kern/rang.ts';

const W = WISSEN as Record<string, any>, ch = (DE as any).champions;
describe('Champion-Wissen', () => {
  it('kennt jeden Champion, mit Combos aus echten Tasten', () => {
    expect(Object.keys(W).sort()).toEqual(Object.keys(ch).sort());
    for (const [id, w] of Object.entries(W)) { for (const f of [w.kurz, w.voll]) for (const k of f.split(' ')) expect(k, id).toMatch(id === 'Hwei' ? /^(A|R|[QWE]{2})$/ : /^(A|[QWER]2?)$/); for (const s of [w, ...Object.values(w.rolle ?? {})] as any[]) { expect(s.de.length, id).toBeGreaterThan(20); expect(s.en.length, id).toBeGreaterThan(20); expect(s.de, id).not.toMatch(/—/); } }
  });
  it('sagt zu jeder Taste kurz und klar, was sie kann', () => {
    for (const [id, w] of Object.entries(W)) { expect(Object.keys(w.kann).sort(), id).toEqual(['E', 'P', 'Q', 'R', 'W']); expect(Object.keys(w.kann).every((t) => ch[id].faehigkeiten.some((f: any) => f.taste === t)), id).toBe(true);
      for (const [t, x] of Object.entries(w.kann) as [string, string][]) { expect(x.length, `${id} ${t}`).toBeGreaterThan(12); expect(x.length, `${id} ${t}`).toBeLessThan(100); expect(x, `${id} ${t}`).toMatch(/[.]$/); expect(x, `${id} ${t}`).not.toMatch(/—|%|undefined/); }
      expect(Object.keys(ART), id).toContain(w.typ); expect('fms', id).toContain(w.phase); expect([1, 2, 3], id).toContain(w.schwer); }
  });
  it('erklärt für jede Rolle, wie man den Champion spielt', () => {
    for (const id of Object.keys(W)) for (const r of ROLLEN) for (const x of Object.values(anleitung(id, r, null, ch[id])!)) expect(x, `${id} ${r}`).toBeTruthy();
    const a = (id: string, r: any, b: any = null) => artMit(id, r, b, ch[id]); expect([a('Lux', 'UTILITY'), a('Malphite', 'UTILITY'), a('Lulu', 'MIDDLE'), a('Jinx', 'BOTTOM')]).toEqual(['SP', 'FA', 'MK', 'SC']);
    expect([a('Twitch', 'BOTTOM', 'K'), a('Twitch', 'BOTTOM', 'A'), a('Malphite', 'TOP', 'A'), a('Varus', 'BOTTOM', 'L'), a('Nasus', 'TOP', 'T'), a('Volibear', 'TOP', 'A'), a('Locke', 'MIDDLE')]).toEqual(['SC', 'AX', 'MN', 'LX', 'TA', 'KA', 'AS']);
    expect(duellMit(ch.Twitch, 'A', ch.Jinx, 'BOTTOM')!.kampf).not.toBe(duellMit(ch.Twitch, 'K', ch.Jinx, 'BOTTOM')!.kampf);
  });
  it('hat für jede Rolle Tipps und Partner', () => { for (const r of ROLLEN) { expect(LANE_TIPPS[r]).toHaveLength(3); expect(PARTNER_WAHL[r].length).toBeGreaterThan(0); expect(PARTNER_WAHL[r]).not.toContain(r); } });
});
describe('Eigener Rang', () => {
  const h = (rang: string) => ({ quelle: 'x', abgerufen: '', patch: '16.25', rang, regionen: [], spiele: 2000 }) as any;
  it('nimmt Solo vor Flex', () => { expect(meinRang([{ queue: 'flex', stufe: 'GOLD' }, { queue: 'solo', stufe: 'IRON' }] as any)).toBe('IRON'); expect(meinRang([] as any)).toBeNull(); expect(zaehlung('IRON')).toBe('Eisen'); expect(zaehlung('DIAMOND')).toBe('Smaragd und höher'); });
  it('schlägt in Eisen den leichteren von zwei gleich guten Champions vor', () => {
    const m = { rolle: 'MIDDLE', herkunft: h('Eisen'), champions: [{ id: 'Azir', spiele: 400, siege: 212 }, { id: 'Annie', spiele: 400, siege: 212 }, { id: 'Veigar', spiele: 400, siege: 230 }, { id: 'Lux', spiele: 10, siege: 10 }] } as any;
    const l = passend(m, ch, schwer, 'IRON', ['Veigar']); expect(l[0].id).toBe('Annie'); expect(l.map((x) => x.id)).not.toContain('Veigar'); expect(l.map((x) => x.id)).not.toContain('Lux');
  });
  it('zieht eigene Duelle aus dem Rang fremden Zahlen vor', () => {
    const eigen = (rang: string, spiele = 40) => ({ schema: 1, rolle: 'MIDDLE', herkunft: h(rang), paare: { Annie: [{ id: 'Zed', spiele, siege: spiele / 4 }] } }) as any;
    const fremd = { schema: 1, rolle: 'MIDDLE', quelle: 'MetaBot.GG', abgerufen: '', patch: '16.25', paare: { Annie: [{ id: 'Zed', spiele: 5000, quote: 0.52, url: 'https://metabot.gg/x' }] } } as any;
    const zed = (k: any) => mitVergleich(k, fremd)!.paare.Annie[0];
    expect(zed(eigen('Eisen'))).toEqual({ id: 'Zed', spiele: 40, siege: 10 });
    expect(zed(eigen('Eisen', 12)).spiele).toBe(5000); expect(zed(eigen('Smaragd und höher')).spiele).toBe(5000);
  });
});

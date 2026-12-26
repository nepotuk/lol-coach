import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import daten from '../public/daten/champions.json';
import type { ChampionDaten, KonterRolle, Spiel, Vergleich } from '../src/kern/typen.ts';
import { konterBild, mitVergleich, pruefeDaten } from '../src/kern/konter.ts';
import { testMeta, testSpiele } from '../src/kern/testdaten.ts';
import { Ablage } from '../aktion/dateien.ts';
import { liesDuell, plan, vergleiche, Voll } from '../aktion/metabot.ts';

const ch = (daten as unknown as ChampionDaten).champions, { meta, konter } = testMeta(ch, 1.8e12);
const antwort = (x: object = {}) => `event: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: 1, result: { structuredContent: { kind: 'comparison', game: 'league', patch: '26.24', stats: [{ label: 'Smolder win rate', value: '48.2%' }, { label: 'Jinx win rate', value: '51.8%' }, { label: 'Matches', value: '1,388' }], cta: { url: 'https://metabot.gg/en/league/champion/Smolder/matchups/Jinx' }, ...x } } })}\n`;
describe('Zweite Quelle', () => {
  it('liest eine echte Antwort', () => expect(liesDuell(antwort(), 'Smolder', 'Jinx')).toEqual({ patch: '16.24', spiele: 1388, quote: 0.482, url: 'https://metabot.gg/en/league/champion/Smolder/matchups/Jinx' }));
  it('verwirft alles, was nicht genau passt', () => {
    expect(liesDuell(antwort(), 'Smolder', 'Zed')).toBeNull(); expect(liesDuell('<html>', 'Smolder', 'Jinx')).toBeNull(); expect(liesDuell(antwort({ kind: 'meta' }), 'Smolder', 'Jinx')).toBeNull();
    expect(liesDuell(antwort({ cta: { url: 'https://boese.example/league/champion/Smolder/matchups/Jinx' } }), 'Smolder', 'Jinx')).toBeNull(); expect(liesDuell(antwort({ stats: [{ value: '48%' }, { value: '60%' }, { label: 'Matches', value: '9' }] }), 'Smolder', 'Jinx')).toBeNull();
  });
  const v: Vergleich = { schema: 1, rolle: 'MIDDLE', quelle: 'MetaBot.GG', abgerufen: '2026-12-26', patch: '16.24', paare: { Ahri: [{ id: 'Zed', spiele: 351, quote: 0.47, url: 'https://metabot.gg/a' }, { id: 'Annie', spiele: 30, quote: 0.6, url: 'https://metabot.gg/b' }] } };
  const k: KonterRolle = { ...konter.find((x) => x.rolle === 'MIDDLE')!, paare: { Ahri: [{ id: 'Zed', spiele: 40, siege: 30 }, { id: 'Annie', spiele: 90, siege: 40 }], Zed: [{ id: 'Ahri', spiele: 40, siege: 10 }], Annie: [{ id: 'Ahri', spiele: 90, siege: 50 }] } };
  it('nimmt je Duell die Quelle mit mehr Spielen und zählt nie zusammen', () => {
    const m = mitVergleich(k, v)!; expect(m.paare.Ahri[0]).toMatchObject({ spiele: 351, url: 'https://metabot.gg/a' }); expect(m.paare.Ahri[1]).toEqual({ id: 'Annie', spiele: 90, siege: 40 });
    expect(konterBild(m, 'Ahri').schwach.map((g) => g.id)).toContain('Zed'); expect(konterBild(m, 'Zed').stark[0].quote).toBeCloseTo(0.53); expect(k.paare.Ahri[0].spiele).toBe(40);
    expect(pruefeDaten(ch, [], [m])).toEqual([]);
  });
  it('geht auch ohne eigene Zählung und ohne zweite Quelle', () => { expect(mitVergleich(undefined, v)!.paare.Zed[0].spiele).toBe(351); expect(mitVergleich(k, undefined)).toBe(k); expect(mitVergleich(undefined, undefined)).toBeUndefined(); });
  const spiele: Spiel[] = testSpiele();
  it('fragt begrenzt und nur nach eigenen Champions', () => { const p = plan(spiele, meta); expect(p.length).toBeLessThanOrEqual(5); for (const [r, ich, g] of p) { expect(spiele.some((s) => s.rolle === r && s.ich.champ === ich)).toBe(true); expect(g.length).toBeLessThanOrEqual(40); expect(g).not.toContain(ich); expect(new Set(g).size).toBe(g.length); } });
  it('hört auf, wenn die Seite bremst, und behält das Bisherige', async () => {
    const w = mkdtempSync(join(tmpdir(), 'mb-')), ab = new Ablage(w); ab.schreib('meta/champions.json', daten); meta.forEach((m) => ab.schreib(`meta/${m.rolle}.json`, m)); spiele.forEach((s) => ab.schreib(`spiele/${s.id}.json`, s));
    let n = 0; const e = await vergleiche(w, async (a, b) => { if (++n > 5) throw new Voll(600); return { patch: '16.24', spiele: 100, quote: 0.5, url: `https://metabot.gg/${a.id}/${b.id}` }; }, 0); expect(e).toEqual({ gefragt: 6, da: 5 });
    const rolle = plan(spiele, meta)[0][0], eins = ab.lies<Vergleich>(`vergleich/${rolle}.json`)!; expect(Object.values(eins.paare).flat().length).toBe(5);
    n = 4; await vergleiche(w, async (a, b) => { if (++n > 5) throw new Voll(600); return { patch: '16.24', spiele: 200, quote: 0.5, url: `https://metabot.gg/${a.id}/${b.id}` }; }, 0); const zwei = Object.values(ab.lies<Vergleich>(`vergleich/${rolle}.json`)!.paare).flat(); expect(zwei.length).toBe(5); expect(zwei.filter((x) => x.spiele === 200).length).toBe(1);
  });
});

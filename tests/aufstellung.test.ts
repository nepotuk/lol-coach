import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bannTipps, KURZ, macheSuche, tausche, verteile } from '../src/kern/aufstellung.ts';
import { teamsAus, type Partie } from '../src/kern/partie.ts';
import { wartePartie } from '../aktion/partie.ts';
import type { Champion, KonterRolle, MetaRolle, Rolle } from '../src/kern/typen.ts';

const ch: Record<string, Champion> = JSON.parse(readFileSync(new URL('../public/daten/champions.json', import.meta.url), 'utf8')).champions, suche = macheSuche(ch);
const h = { quelle: '', abgerufen: '', patch: '16.24', rang: null, regionen: [], spiele: 1000 }, m = (rolle: Rolle, l: [string, number, number][]): MetaRolle => ({ schema: 1, rolle, herkunft: h, champions: l.map(([id, spiele, siege]) => ({ id, spiele, siege, bans: 0 })) }) as unknown as MetaRolle;
const meta = { TOP: m('TOP', [['Garen', 300, 150], ['Sylas', 20, 10]]), JUNGLE: m('JUNGLE', [['LeeSin', 300, 150], ['Sylas', 90, 45]]), MIDDLE: m('MIDDLE', [['Ahri', 300, 150], ['Sylas', 200, 100], ['Lux', 90, 45]]), BOTTOM: m('BOTTOM', [['Vayne', 200, 100], ['Jhin', 400, 204], ['Zeri', 20, 10], ['Ashe', 300, 171], ['Jinx', 300, 162]]), UTILITY: m('UTILITY', [['Lulu', 300, 150], ['Lux', 200, 100]]) };

describe('Namen erkennen', () => {
  it('findet jeden Champion unter seinem Namen und jedes Kürzel zeigt auf einen echten', () => { for (const c of Object.values(ch)) expect(suche(c.name).wir, c.name).toEqual([c.id]); for (const [k, id] of Object.entries(KURZ)) expect(ch[id], k).toBeTruthy(); });
  it('versteht Kürzel, Diktat und „gegen“', () => { expect(suche('Wayne, Lulu, lee sin und Ari Garen gegen mf naut yi')).toEqual({ wir: ['Vayne', 'Lulu', 'LeeSin', 'Ahri', 'Garen'], sie: ['MissFortune', 'Nautilus', 'MasterYi'], unklar: [] }); });
  it('ab dem sechsten Namen zählt es zum Gegner, nichts doppelt, Unbekanntes wird gemeldet', () => { const e = suche('garen vi ahri jinx lulu lulu darius qqqqqq'); expect(e.sie).toEqual(['Darius']); expect(e.unklar).toEqual(['qqqqqq']); expect(suche('')).toEqual({ wir: [], sie: [], unklar: [] }); });
});
describe('Auf die Lanes verteilen', () => {
  it('nimmt die übliche Lane, auch bei Champions mit mehreren', () => { expect(verteile(['Lux', 'Garen', 'Ahri', 'LeeSin', 'Vayne'], meta)).toEqual({ TOP: 'Garen', JUNGLE: 'LeeSin', MIDDLE: 'Ahri', BOTTOM: 'Vayne', UTILITY: 'Lux' }); });
  it('Zerschmettern geht vor, die eigene Lane hilft im Zweifel', () => { expect(verteile(['Sylas', 'LeeSin'], meta, { smite: ['Sylas'] }).JUNGLE).toBe('Sylas'); expect(verteile(['Lux'], meta, { eigene: { id: 'Lux', rolle: 'MIDDLE' } })).toEqual({ MIDDLE: 'Lux' }); });
  it('tauscht zwei Plätze, auch mit einem leeren', () => { const t = { ich: 'TOP' as const, wir: { TOP: 'Garen', MIDDLE: 'Ahri' }, sie: {} }; expect(tausche(t, 'wir', 'TOP', 'MIDDLE').wir).toEqual({ TOP: 'Ahri', MIDDLE: 'Garen' }); expect(tausche(t, 'wir', 'TOP', 'UTILITY').wir).toEqual({ MIDDLE: 'Ahri', UTILITY: 'Garen' }); });
});
describe('Bann-Tipp', () => {
  const konter = { BOTTOM: { schema: 1, rolle: 'BOTTOM', herkunft: h, paare: { Vayne: [{ id: 'Jhin', spiele: 200, siege: 84 }, { id: 'Zeri', spiele: 200, siege: 84 }, { id: 'Jinx', spiele: 100, siege: 60 }, { id: 'Ashe', spiele: 5, siege: 0 }] } } as unknown as KonterRolle };
  it('stellt häufige Gegner nach vorn und füllt ehrlich auf', () => { const l = bannTipps('Vayne', 'BOTTOM', konter, meta, {}); expect(l.map((b) => [b.id, b.art])).toEqual([['Jhin', 'duell'], ['Zeri', 'duell'], ['Ashe', 'stark']]); expect(l[0].quote).toBeCloseTo(0.42); });
  it('schlägt nie sich selbst oder einen Champion vor, gegen den man gewinnt', () => { const l = bannTipps('Vayne', 'BOTTOM', konter, meta, {}, 9).map((b) => b.id); expect(l).not.toContain('Vayne'); expect(l).not.toContain('Jinx'); expect(bannTipps('Vayne', 'BOTTOM', {}, {}, {})).toEqual([]); });
});
describe('Partie von selbst', () => {
  const spieler = (teamId: number, l: string[], smite: string) => l.map((id) => ({ puuid: id === 'Vayne' ? 'ich' : id, riotId: `Fremd#${id}`, teamId, championId: ch[id].key, spell1Id: 4, spell2Id: id === smite ? 11 : 7 }));
  const spiel = (vor: number) => ({ gameId: 7, mapId: 11, gameQueueConfigId: 420, gameStartTime: vor < 0 ? 0 : 1e6 - vor * 1000, participants: [...spieler(100, ['Ahri', 'Jhin', 'Lulu', 'Garen', 'LeeSin'], 'LeeSin'), ...spieler(200, ['Lux', 'Vayne', 'Garen', 'Ahri', 'Sylas'], 'Sylas')] });
  const lauf = async (antworten: any[], dateien: Record<string, any> = {}) => { let jetzt = 1e6, n = 0; const d: Record<string, any> = { 'wache/auftrag.json': { id: 'a1' }, 'einstellungen/konto.json': { konto: { name: 'X', tag: 'EUW', region: 'EUW' } }, 'meta/champions.json': { champions: ch }, ...dateien }; const s = await wartePartie({ lies: (p: string) => d[p] ?? null } as any, { get: async (_: string, p: string) => (p.includes('/account/') ? { puuid: 'ich' } : antworten[Math.min(n++, antworten.length - 1)]) } as any, () => jetzt, async (ms) => { jetzt += antworten.length > 1 ? 0 : ms; }); return { s, n }; };
  it('wartet, bis das Spiel lädt, und merkt sich nur Champions', async () => { const { s, n } = await lauf([null, null, spiel(20)]); expect(n).toBe(3); expect(s).toMatchObject({ auftrag: 'a1', zustand: 'da', partie: { seite: 'rot', ich: 'Vayne' } }); expect(JSON.stringify(s)).not.toMatch(/Fremd|puuid/); expect(teamsAus(s!.partie as Partie, meta, 'BOTTOM')).toEqual({ ich: 'BOTTOM', seite: 'rot', wir: { UTILITY: 'Lux', BOTTOM: 'Vayne', TOP: 'Garen', MIDDLE: 'Ahri', JUNGLE: 'Sylas' }, sie: { MIDDLE: 'Ahri', BOTTOM: 'Jhin', UTILITY: 'Lulu', TOP: 'Garen', JUNGLE: 'LeeSin' } }); });
  it('erkennt den Start auch ohne Uhrzeit, hilft aber nicht im laufenden Spiel', async () => { expect((await lauf([spiel(-1)])).s?.zustand).toBe('da'); const { s } = await lauf([spiel(600)]); expect(s?.zustand).toBe('laeuft-schon'); expect(s?.partie).toBeUndefined(); });
  it('hört von selbst auf, bei Stopp sofort, und meldet eine fehlende Riot-ID', async () => { expect((await lauf([null])).s?.zustand).toBe('nichts'); expect((await lauf([null], { 'wache/auftrag.json': { id: 'a1', stopp: true } })).s).toBeNull(); expect((await lauf([null], { 'einstellungen/konto.json': null })).s).toMatchObject({ zustand: 'fehler', fehler: 'konto-fehlt' }); });
});

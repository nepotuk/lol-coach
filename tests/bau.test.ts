import { describe, expect, it } from 'vitest';
import DE from '../public/daten/champions.json';
import { bauAus, zaehleBauten, type ItemKlasse } from '../src/kern/bau.ts';
import { eintragAus } from '../src/kern/sammeln.ts';
const K: Record<number, ItemKlasse> = { 3115: 'A', 3100: 'A', 3089: 'A', 3031: 'K', 3036: 'K', 6672: 'H', 3153: 'H', 6697: 'L', 3071: 'F', 3068: 'T', 3075: 'T', 3190: 'T', 6617: 'S', 3107: 'S', 3026: 'N', 3047: 'B', 3020: 'B' }, k = (i: number) => K[i];
describe('Builds', () => {
  it('erkennt den Build an den Items', () => {
    const f = (...i: number[]) => bauAus(i, k);
    expect([f(3115), f(3115, 3100, 3020), f(6672, 3031, 3036), f(6672, 3153, 3047), f(6697, 3026), f(3071, 3068), f(3071, 3068, 3075), f(3068), f(6617, 3190), f(3190, 3068, 6617)]).toEqual(['A', 'A', 'K', 'H', 'L', 'F', 'T', 'T', 'S', 'T']);
    // Die Klinge des gestürzten Königs neben einem anderen Item macht noch keinen On-Hit-Build. Durchdringung mit Tank-Item ist ein Kämpfer.
    expect([f(3153, 3071), f(3153, 3031), f(6697, 3068)]).toEqual(['F', 'K', 'F']);
    expect([f(), f(3047), f(3026), f(1055, 2003)]).toEqual([null, null, null, null]);
  });
  it('zählt Siege und Items je Rolle und Build, alte Einträge ohne Items zählen nicht mit', () => {
    const c = [1, 2, 3, 29, 5, 6, 7, 8, 222, 10], leer = c.map(() => [] as number[]), items = c.map((x) => (x === 29 ? [3115, 3100, 3020] : x === 222 ? [3031, 6672, 3036] : [])), l = [...Array(6)].map((_, i): any => [c, [], i < 4 ? 1 : 0, items]);
    const d = zaehleBauten([...l, [c, [], 1], [c, [], 1, leer], [c, [], 1, c.map((x) => (x === 29 ? [3115, 3020] : []))]], (n) => ({ 29: 'Twitch', 222: 'Jinx' })[n], k, { quelle: 'x', abgerufen: 'x', patch: '1', rang: 'Eisen', regionen: [] }), b = d.find((x) => x.bauRolle === 'BOTTOM')!;
    expect(b.herkunft.spiele).toBe(8); expect(b.champions.Twitch).toEqual([{ b: 'A', spiele: 6, siege: 4, items: [[3115, 6], [3100, 6]], schuhe: [[3020, 6]] }]); expect(b.champions.Jinx[0]).toMatchObject({ b: 'K', spiele: 6, siege: 2 }); expect(d.find((x) => x.bauRolle === 'TOP')!.champions).toEqual({});
  });
  it('liest die Items in derselben Reihenfolge wie die Champions', () => {
    const R = ['UTILITY', 'BOTTOM', 'MIDDLE', 'JUNGLE', 'TOP'], p = [200, 100].flatMap((teamId) => R.map((teamPosition, i) => ({ teamId, teamPosition, championId: teamId + i, item0: teamId * 10 + i, item1: 0, item2: 7, item6: 3340, gameEndedInEarlySurrender: false })));
    const e = eintragAus({ info: { queueId: 420, mapId: 11, gameDuration: 1800, gameVersion: '16.24.1', participants: p, teams: [{ teamId: 100, win: true, bans: [] }, { teamId: 200, win: false, bans: [] }] } })!.eintrag;
    e[0].forEach((c, i) => expect(e[3]![i]).toEqual([(c - (c % 100)) * 10 + (c % 100), 7]));
  });
});
describe('Schadensart', () => {
  it('stimmt mit Riots Fähigkeitstexten und den gebauten Items überein', () => {
    const c = (DE as any).champions, a = (...l: string[]) => l.map((x) => c[x].schaden);
    expect(a('Ekko', 'Diana', 'Azir', 'Hwei', 'Teemo', 'Locke', 'Leona', 'Fizz', 'Malphite')).toEqual(Array(9).fill('magisch')); expect(a('Qiyana', 'Belveth', 'Irelia', 'Senna', 'Akshan', 'Zed', 'Jinx')).toEqual(Array(7).fill('physisch')); expect(a('Kaisa', 'Volibear', 'KogMaw', 'Jax')).toEqual(Array(4).fill('gemischt'));
  });
});

import { describe, expect, it } from 'vitest';
import { deute, ernte, fokusBild, istDauer, region } from '../cockpit/sammlerregeln.ts';
import type { Zustand } from '../src/kern/sammeln.ts';
const an = { da: true, laeuft: true, zaehlt: false, stoppt: false }, aus = { ...an, laeuft: false }, start = '== 28.12.2026 09:04 Start\n';
describe('Sammler im Cockpit: was er gerade tut', () => {
  it('erkennt jede Phase', () => {
    expect(deute('', { ...aus, da: false }).phase).toBe('fehlt'); expect(deute(start, an).phase).toBe('startet');
    expect(deute(`${start}GitHub sammelt gerade noch, ich warte.\n`, an).phase).toBe('wartet');
    const s = `${start}GitHub sammelt gerade noch, ich warte.\n@sammeln 1798445000 120\n`;
    expect(deute(s, { ...an, zaehlt: true })).toMatchObject({ phase: 'sammelt', seit: 1798445000000, minuten: 120 }); expect(deute(s, { ...an, stoppt: true }).phase).toBe('stoppt');
    expect(deute(`${s}@auswerten 1798445900\n`, an).phase).toBe('wertet'); expect(deute(`${s}@sichern 1798446000\n`, { ...an, stoppt: true }).phase).toBe('sichert');
    // Der erste Lauf kam noch ohne Zeilen mit @ aus.
    expect(deute(`${start}GitHub sammelt gerade noch, ich warte.\n`, { ...an, zaehlt: true }).phase).toBe('sammelt');
  });
  it('nimmt nur den letzten Lauf und nennt Fehler erst danach', () => {
    const alt = `${start}@sammeln 1 60\nFehler: riot-stoerung x\n@sichern 2\n== 28.12.2026 10:30 Ende\n`;
    expect(deute(alt, aus)).toMatchObject({ phase: 'bereit', ende: +new Date(2026, 11, 28, 10, 30) }); expect(deute(alt, aus).fehler).toContain('gesichert');
    expect(deute(`${alt}== 29.12.2026 05:10 Start\n`, an)).toMatchObject({ phase: 'startet', seit: null, fehler: null });
    expect(deute(`${start}Patch 16.24: 5 Spiele, Fehler: keiner, Probleme: 0\n== 28.12.2026 10:30 Ende\n`, aus).fehler).toBeNull();
  });
  it('lässt nur die angebotenen Zeiten zu', () => { expect(istDauer(60)).toBe(true); for (const x of [0, 61, '60', null, 1e9]) expect(istDauer(x)).toBe(false); });
});
describe('Sammler im Cockpit: was dazukam', () => {
  const champions: any = { champions: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`C${i + 1}`, { id: `C${i + 1}`, key: i + 1, name: `C${i + 1}` }])) };
  const e = (a = 0): any => [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10 + a], [], 1, Array.from({ length: 10 }, () => [])], u = { champions, klasse: () => null, vergleich: [], meine: { C1: 3 }, rang: 'IRON', rangName: 'Eisen' };
  const z = (n: number, patch = '16.24'): Zustand => ({ schema: 1, patch, grenze: 0, spiele: { EUW1_1: e() }, stufen: { IRON: Object.fromEntries(Array.from({ length: n }, (_, i) => [`${i % 2 ? 'KR' : 'EUW1'}_${i}`, e(i === n - 1 ? 1 : 0)])) }, modi: { aram: { EUW1_9: [[1], 1] as any } } });
  it('zählt neue Spiele je Champion und Region', () => {
    const x = ernte(z(30), z(25), u), c = (id: string) => x.champions.find((y) => y.id === id)!;
    expect(x).toMatchObject({ gezaehlt: 30, neu: 5, hoch: 1, hochNeu: 0, aram: 1, aramNeu: 0 }); expect(c('C1')).toMatchObject({ neu: 5, meine: 3, spiele: 30 }); expect(c('C11').neu).toBe(1); expect(c('C12').neu).toBe(0);
    expect(Object.fromEntries(x.regionen)).toEqual({ Korea: 3, Europa: 2 }); expect(x.zuletzt).toHaveLength(4); expect(x.zuletzt[0]).toMatchObject({ blau: ['C1', 'C2', 'C3', 'C4', 'C5'], blauSiegt: true });
  });
  it('erfindet ohne Vergleichsstand nichts Neues, und ein neuer Patch zählt ganz', () => { expect(ernte(z(30), null, u)).toMatchObject({ neu: 0, hochNeu: 0, aramNeu: 0, zuletzt: [] }); expect(ernte(z(4, '16.25'), z(30), u).neu).toBe(4); });
  it('ordnet Server den Regionen zu', () => expect(['EUW1_1', 'NA1_1', 'KR_1', 'VN2_1'].map(region)).toEqual(['Europa', 'Amerika', 'Korea', 'Ozeanien und Südostasien']));
  it('zeigt je Person, wie weit ihre Champions sind', () => {
    const f: any = { schema: 1, zeit: 0, patch: '16.24', ziel: 1000, personen: [{ platz: '', ich: true, rangName: 'Eisen', grund: null, ziele: [{ champ: 'C1', rolle: 'TOP', gespielt: 9, spiele: 1000, vorher: 900 }, { champ: 'C2', rolle: 'TOP', gespielt: 3, spiele: 10, vorher: 10 }] }, { platz: 'p2', ich: false, rangName: '', grund: 'konto-fehlt', ziele: [] }] };
    const b = fokusBild(f, [{ repo: 'p2', name: 'Anna' }], '16.24', (id) => `N${id}`)!; expect(b.offen).toBe(1); expect(b.personen[0].ziele[0]).toEqual({ champ: 'C1', name: 'NC1', rolle: 'TOP', spiele: 1000, neu: 100, fertig: true }); expect(b.personen[0].ziel).toBe(1000); const h = fokusBild({ ...f, personen: [{ ...f.personen[0], ziel: 3000 }] }, [], '16.24', String)!; expect([h.offen, h.personen[0].ziel, h.personen[0].ziele[0].fertig]).toEqual([2, 3000, false]); expect(b.personen[1]).toMatchObject({ name: 'Anna', ziele: [] }); expect(b.personen[1].hinweis).toContain('Riot-ID'); expect(fokusBild(f, [], '16.25', String)).toBeNull(); expect(fokusBild(null, [], '16.24', String)).toBeNull();
  });
});

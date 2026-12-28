// Rang wählen unter „Statistiken“: Dateien je Rang, Laden auf Wunsch, ehrlicher Ersatz.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Ablage } from '../aktion/dateien.ts';
import { mitFehlenden, schreibeRaenge } from '../aktion/raenge.ts';
import { Abgleich, LADEN } from '../src/abgleich/abgleich.ts';
import { naechsterRang, rangDatei, rangIdAus, rangIdVon, rangNameVon, WAHL_RAENGE, type RangDatei, type RangListe } from '../src/kern/rang.ts';
import type { Zustand } from '../src/kern/sammeln.ts';

it('jede Stufe von Riot gehört zu genau einer Zählung', () => {
  expect(WAHL_RAENGE.map(rangNameVon)).toEqual(['Eisen', 'Bronze', 'Silber', 'Gold', 'Platin', 'Smaragd und höher']); expect(['IRON', 'EMERALD', 'CHALLENGER', null].map(rangIdVon)).toEqual(['IRON', 'OBEN', 'OBEN', null]);
  for (const id of WAHL_RAENGE) expect(rangIdAus(rangNameVon(id))).toBe(id); expect(rangIdAus('Beispiel')).toBeNull();
});
it('ohne Zahlen gilt der nächste Rang, bei gleichem Abstand der niedrigere', () => {
  expect(naechsterRang('SILVER', ['IRON', 'BRONZE', 'OBEN'])).toBe('BRONZE'); expect(naechsterRang('PLATINUM', ['BRONZE', 'OBEN'])).toBe('OBEN'); expect(naechsterRang('SILVER', ['GOLD', 'BRONZE'])).toBe('BRONZE'); expect(naechsterRang('GOLD', ['GOLD', 'IRON'])).toBe('GOLD'); expect(naechsterRang('GOLD', [])).toBeNull();
});

const CH = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`C${i}`, { id: `C${i}`, key: i + 1, name: `C${i}` }])) as any, name = (k: number) => (k <= 10 ? `C${k - 1}` : undefined);
const spiele = (n: number, p: string) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${p}_${i}`, [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10], [], (i % 2) as 0 | 1]])) as any;
describe('Dateien je Rang', () => {
  it('schreibt nur Ränge mit genug Spielen und lässt alte Zahlen stehen', () => {
    const ab = new Ablage(mkdtempSync(join(tmpdir(), 'rang-'))), z: Zustand = { schema: 1, patch: '16.24', grenze: 0, spiele: spiele(40, 'EUW1'), stufen: { IRON: spiele(60, 'EUW1'), SILVER: spiele(5, 'EUW1') } };
    const neu = schreibeRaenge(ab, z, CH, name, undefined, ['EUW'], 30); expect(neu).toEqual(['IRON', 'OBEN']); expect(ab.gibt(rangDatei('SILVER'))).toBe(false);
    const d = ab.lies<RangDatei>(rangDatei('IRON'))!; expect(d.rangId).toBe('IRON'); expect(d.meta[0].herkunft).toMatchObject({ rang: 'Eisen', spiele: 60, patch: '16.24' }); expect(d.konter.length).toBe(5);
    expect(schreibeRaenge(ab, { ...z, patch: '17.1', spiele: {}, stufen: { IRON: spiele(35, 'EUW1') } }, CH, name, undefined, ['EUW'], 30)).toEqual(['IRON']);
    expect(ab.lies<RangListe>('meta/raenge.json')!.raenge).toEqual({ IRON: { spiele: 35, patch: '17.1' }, OBEN: { spiele: 40, patch: '16.24' } }); expect(Object.keys(z.stufen!)).toEqual(['IRON', 'SILVER']);
  });
  it('gezielt gesuchte Spiele zählen nie in der Beliebtheit', () => {
    const ab = new Ablage(mkdtempSync(join(tmpdir(), 'rang-'))), z: Zustand = { schema: 1, patch: '16.24', grenze: 0, spiele: {}, stufen: { IRON: spiele(40, 'EUW1') }, fokus: { IRON: spiele(20, 'KR') } };
    schreibeRaenge(ab, z, CH, name, undefined, ['EUW'], 30); const d = ab.lies<RangDatei>(rangDatei('IRON'))!; expect(d.meta.flatMap((m) => m.champions.map((c) => c.spiele)).every((n) => n === 40)).toBe(true); expect(Math.max(...Object.values(d.konter[0].paare).flat().map((x) => x.spiele))).toBe(60);
  });
  it('fehlende Ränge kommen beim Sammeln öfter dran, die eigenen bleiben dabei', () => {
    const z: Zustand = { schema: 1, patch: '16.24', grenze: 0, spiele: spiele(40, 'EUW1'), stufen: { IRON: spiele(60, 'EUW1') } }, l = mitFehlenden(['IRON'], z, 30);
    expect(l.filter((x) => x === 'IRON').length).toBe(1); expect(l.filter((x) => x === 'GOLD').length).toBe(2); expect(l).not.toContain(null); expect(Object.keys(z.stufen!)).toEqual(['IRON']); expect(mitFehlenden(['IRON', null], { ...z, stufen: Object.fromEntries(WAHL_RAENGE.slice(0, 5).map((r) => [r, spiele(40, r)])) }, 30)).toEqual(['IRON', null]);
  });
});
it('die Datei eines Rangs kommt nur auf Wunsch, und auch dann, wenn sich sonst nichts geändert hat', async () => {
  const pfad = rangDatei('BRONZE'), dateien = [{ pfad: 'meta/raenge.json', sha: 'a', groesse: 9 }, { pfad, sha: 'b', groesse: 9 }], geholt: string[] = [], sp = { alle: async () => [], kv: async () => undefined, setze: async () => {}, setzeKv: async () => {}, weg: async () => {} } as any;
  const fern = { baum: async (e?: string) => (e === 'e1' ? null : { etag: 'e1', dateien }), texte: async (l: any[]) => new Map(l.map((d) => (geholt.push(d.pfad), [d.sha, '{"rangId":"BRONZE"}']))) } as any;
  expect(LADEN.test(pfad)).toBe(false); const a = new Abgleich(sp, fern); await a.start(); await a.los(); expect(geholt).toEqual(['meta/raenge.json']); expect(a.lies(pfad)).toBeNull();
  a.brauche(pfad); await a.los(); expect(geholt).toEqual(['meta/raenge.json', pfad]); expect(a.lies<any>(pfad).rangId).toBe('BRONZE'); await a.los(); expect(geholt.length).toBe(2);
});

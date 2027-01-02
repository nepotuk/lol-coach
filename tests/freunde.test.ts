import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import { describe, expect, it } from 'vitest';
import { vereine } from '../src/kern/abgleich.ts';
import { quizTag, type Eintrag } from '../src/kern/belohnung.ts';
import { abstand, freundesstand, freundSeit, gewollt, kennung, meinStand, rangliste, restTage, spieltageVon, verbindet, wochenSieger, wocheVon, xpIn, zusammenSerie, type Eintragung, type Freundesliste } from '../src/kern/freunde.ts';

const tag = (j: number, m: number, d: number, h = 12) => quizTag(new Date(j, m - 1, d, h).getTime()), jetzt = new Date(2026, 11, 30, 12).getTime();
const runde = (t: number, xp: number): Eintrag => ({ t, g: 'a', a: 'runde', xp }), liste = (x: Record<string, string>, geaendert = {}) => ({ schema: 1, id: 'freunde', versuche: [], dabei: true, geaendert, ...x }) as unknown as Freundesliste;
const wer = (id: string, will: string[], xp = 0): Eintragung => ({ ...meinStand(id, xp ? [runde(jetzt, xp)] : [], undefined, jetzt), will });

describe('Rift Friends', () => {
  it('zählt die Woche von Montag bis Sonntag', () => { expect(wocheVon(tag(2026, 12, 28))).toBe(wocheVon(tag(2027, 1, 3))); expect(wocheVon(tag(2026, 12, 27))).toBe(wocheVon(tag(2026, 12, 28)) - 1); expect(restTage(tag(2026, 12, 28))).toBe(7); expect(restTage(tag(2027, 1, 3))).toBe(1); expect(wocheVon(tag(2026, 12, 28, 2))).toBe(wocheVon(tag(2026, 12, 27))); });
  it('teilt nur diese und die letzte Woche', () => { const s = meinStand('A#1', [runde(jetzt, 70), runde(jetzt - 864e5, 30), runde(jetzt - 7 * 864e5, 50), runde(jetzt - 30 * 864e5, 999)], undefined, jetzt), w = wocheVon(quizTag(jetzt)); expect(xpIn(s.tage, w)).toBe(100); expect(xpIn(s.tage, w - 1)).toBe(50); expect(Object.keys(s.tage)).toHaveLength(3); expect(Object.keys(s).sort()).toEqual(['id', 'level', 'serie', 'spieltage', 'sterne', 'tage', 'zeit']); });
  it('zeigt den Stand nur, wenn beide es wollen', () => {
    const ich = wer('Ich#EUW', ['Beide#EUW', 'nur ich#EUW']), alle = [wer('Beide#EUW', ['ich#euw']), wer('Nur Ich#EUW', []), wer('Fragt#EUW', ['ICH#EUW']), wer('Fremd#EUW', ['Beide#EUW']), wer('Weg#EUW', ['Ich#EUW'])];
    const s = freundesstand(ich, liste({ 'f:beide#euw': 'Beide#EUW', 'f:nurich#euw': 'nur ich#EUW', 'f:weg#euw': '' }), alle, jetzt); expect(s.freunde.map((x) => x.id)).toEqual(['Beide#EUW']); expect(s.anfragen).toEqual(['Fragt#EUW']); expect(JSON.stringify(s)).not.toMatch(/Fremd|Nur Ich|will/);
  });
  it('sortiert nach XP, gleiche XP teilen den Platz', () => { const l = rangliste(wer('Ich#1', [], 50), [wer('A#1', [], 90), wer('B#1', [], 50), wer('C#1', [])], wocheVon(quizTag(jetzt))); expect(l.map((p) => [p.stand.id, p.platz])).toEqual([['A#1', 1], ['Ich#1', 2], ['B#1', 2], ['C#1', 4]]); });
  it('führt zwei Geräte zusammen', () => { const a = liste({ 'f:a#1': 'A#1' }, { 'f:a#1': 5 }), b = liste({ 'f:b#1': 'B#1' }, { 'f:b#1': 6 }); expect(gewollt(vereine(null, a as any, b as any) as any).sort()).toEqual(['A#1', 'B#1']); expect(gewollt(vereine(null, liste({ 'f:a#1': '' }, { 'f:a#1': 9 }) as any, a as any) as any)).toEqual([]); expect(kennung('Mein Name#EUW')).toBe('meinname#euw'); });
  it('tauscht über das gemeinsame Archiv und räumt beim Aussteigen auf', async () => {
    const w = mkdtempSync(join(tmpdir(), 'freunde-')), skript = join(w, 'freunde.mjs'), dort = join(w, 'dort'); mkdirSync(dort); await build({ entryPoints: ['aktion/start-freunde.ts'], outfile: skript, bundle: true, platform: 'node', format: 'esm' });
    const lege = (p: string, id: string, freund: string, dabei = true) => { const o = join(w, p); for (const x of ['lernen', 'einstellungen']) mkdirSync(join(o, x), { recursive: true }); const [name, t] = id.split('#'); writeFileSync(join(o, 'einstellungen/konto.json'), JSON.stringify({ konto: { name, tag: t, region: 'EUW' } })); writeFileSync(join(o, 'lernen/quiz-2026-12.json'), JSON.stringify({ buch: [runde(Date.now(), 70)] })); writeFileSync(join(o, 'lernen/freunde.json'), JSON.stringify({ ...liste({ [`f:${kennung(freund)}`]: freund }), dabei })); return () => { execFileSync('node', [skript, dort, p], { cwd: o, env: { ...process.env, TZ: 'Europe/Berlin' } }); return JSON.parse(readFileSync(join(o, 'status/freunde.json'), 'utf8')); }; };
    const a = lege('a', 'Anna#EUW', 'Ben#EUW'), neu = lege('b', 'Ben#EUW', 'Anna#EUW'); expect(a().freunde).toEqual([]);
    // Ben hat die Freunde noch nie geöffnet: Die Anfrage kommt an, von Ben geht nichts hinaus.
    rmSync(join(w, 'b/lernen/freunde.json')); expect(neu()).toMatchObject({ freunde: [], anfragen: ['Anna#EUW'] }); expect(existsSync(join(dort, 'spieler/b.json'))).toBe(false);
    const b = lege('b', 'Ben#EUW', 'Anna#EUW'); expect(b().freunde[0]).toMatchObject({ id: 'Anna#EUW' }); expect(a().freunde[0]).toMatchObject({ id: 'Ben#EUW', serie: 1 }); expect(Object.values(a().freunde[0].tage)).toEqual([70]); expect(a().freunde[0].spieltage).toEqual([quizTag(Date.now())]);
    lege('b', 'Ben#EUW', 'Anna#EUW', false)(); expect(existsSync(join(dort, 'spieler/b.json'))).toBe(false); expect(a().freunde).toEqual([]);
  });
});

describe('Serie zusammen, Krone und Abstand', () => {
  const heute = quizTag(jetzt), tage = (...l: number[]) => l.map((d) => heute - d);
  it('zählt nur Tage am Stück, an denen beide gespielt haben', () => {
    expect(zusammenSerie(tage(0, 1, 2, 3), tage(0, 1, 2, 3), heute - 30, heute)).toEqual({ tage: 4, ichFehle: false, erFehlt: false });
    // Lücke bei einem von beiden
    expect(zusammenSerie(tage(0, 1, 2, 3), tage(0, 1, 3), heute - 30, heute).tage).toBe(2);
    expect(zusammenSerie(tage(0, 2, 3), tage(0, 2, 3), heute - 30, heute).tage).toBe(1);
  });
  it('lässt heute noch offen und sagt, wer fehlt', () => {
    expect(zusammenSerie(tage(0, 1, 2), tage(1, 2), heute - 30, heute)).toEqual({ tage: 2, ichFehle: false, erFehlt: true });
    expect(zusammenSerie(tage(1, 2), tage(0, 1, 2), heute - 30, heute)).toEqual({ tage: 2, ichFehle: true, erFehlt: false });
    expect(zusammenSerie(tage(1), tage(1), heute - 30, heute)).toEqual({ tage: 1, ichFehle: true, erFehlt: true });
    expect(zusammenSerie(tage(2, 3), tage(2, 3), heute - 30, heute).tage).toBe(0);
  });
  it('beginnt frühestens am Tag der Freundschaft', () => {
    expect(zusammenSerie(tage(0, 1, 2, 3, 4), tage(0, 1, 2, 3, 4), heute - 2, heute).tage).toBe(3);
    const l = liste({ 'f:a#1': 'A#1' }, { 'f:a#1': jetzt - 2 * 864e5 }); expect(freundSeit(l, 'A#1')).toBe(heute - 2); expect(freundSeit(liste({ 'f:a#1': 'A#1' }), 'A#1')).toBeNull();
  });
  it('überlebt die Zeitumstellung', () => {
    for (const [j, m, d] of [[2026, 10, 24], [2027, 3, 27]]) {
      const t = [0, 1, 2].map((i) => new Date(j, m - 1, d + i, 12).getTime()), s = meinStand('A#1', t.map((x) => runde(x, 10)), undefined, t[2]);
      expect(s.spieltage).toHaveLength(3); expect(zusammenSerie(s.spieltage!, s.spieltage!, s.spieltage![0], quizTag(t[2])).tage).toBe(3);
      // Nachts um drei zählt noch zum Vortag
      expect(quizTag(new Date(j, m - 1, d + 2, 3).getTime())).toBe(quizTag(t[1]));
    }
  });
  it('teilt höchstens 60 Spieltage, prüft sie beim Lesen und rechnet sie sonst aus der Woche', () => {
    const viele = meinStand('A#1', Array.from({ length: 90 }, (_, i) => runde(jetzt - i * 864e5, 10)), undefined, jetzt); expect(viele.spieltage).toHaveLength(60); expect(viele.spieltage!.at(-1)).toBe(heute);
    const ich = wer('Ich#1', ['B#1']), lesen = (x: object) => freundesstand(ich, liste({ 'f:b#1': 'B#1' }), [{ ...wer('B#1', ['Ich#1']), ...x }], jetzt).freunde[0];
    expect(lesen({ spieltage: [1, 'x', 2.5, null, 3] }).spieltage).toEqual([1, 3]); expect(lesen({ spieltage: Array.from({ length: 500 }, (_, i) => i) }).spieltage).toHaveLength(60);
    for (const kaputt of ['alle', 5, {}, []]) expect(lesen({ spieltage: kaputt }).spieltage).toBeUndefined();
    expect(spieltageVon(lesen({ tage: { [heute]: 20, [heute - 1]: 0, [heute - 2]: 30 } })).sort()).toEqual([heute - 2, heute]);
    // Ein altes Skript reicht Rohes durch.
    expect(spieltageVon({ ...wer('B#1', []), spieltage: 'x' as any, tage: {} })).toEqual([]);
  });
  it('gibt die Krone nur für eine allein gewonnene Woche mit XP', () => {
    const w = wocheVon(heute), a = wer('A#1', [], 90), b = wer('B#1', [], 50);
    expect(wochenSieger(wer('Ich#1', [], 10), [a, b], w)).toBe('A#1'); expect(wochenSieger(wer('Ich#1', [], 99), [a, b], w)).toBe('Ich#1');
    expect(wochenSieger(wer('Ich#1', [], 90), [a], w)).toBeNull(); expect(wochenSieger(wer('Ich#1', []), [wer('C#1', [])], w)).toBeNull(); expect(wochenSieger(a, [], w)).toBeNull(); expect(wochenSieger(a, [b], w - 1)).toBeNull();
  });
  it('sagt, was bis Platz 1 fehlt, auch bei Gleichstand', () => {
    const w = wocheVon(heute), mit = (x: number, ...y: number[]) => abstand(rangliste(wer('Ich#1', [], x), y.map((v, i) => wer(`F${i}#1`, [], v)), w));
    expect(mit(0, 140)).toEqual({ art: 'zurueck', xp: 141 }); expect(mit(60, 40, 20)).toEqual({ art: 'vorn', xp: 20 }); expect(mit(50, 50, 20)).toEqual({ art: 'gleich', xp: 50 }); expect(mit(0, 0)).toEqual({ art: 'gleich', xp: 0 }); expect(mit(10, 50, 50)).toEqual({ art: 'zurueck', xp: 41 });
  });
  it('merkt sich, wen ich angenommen habe, bis sein Stand da ist', () => {
    const s = { zeit: jetzt, freunde: [], anfragen: ['Pix#EUW', 'Neu#EUW'] };
    expect(verbindet(liste({}), s)).toEqual([]);
    const l = liste({ 'f:pix#euw': 'Pix#EUW' }); expect(verbindet(l, s)).toEqual(['Pix#EUW']);
    // Nach dem Neuladen kommt dasselbe aus den gespeicherten Dateien.
    expect(verbindet(JSON.parse(JSON.stringify(l)), JSON.parse(JSON.stringify(s)))).toEqual(['Pix#EUW']);
    expect(verbindet(l, { ...s, freunde: [wer('Pix#EUW', [])] })).toEqual([]); expect(verbindet(liste({ 'f:pix#euw': '' }), s)).toEqual([]);
  });
});

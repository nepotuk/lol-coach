import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import { describe, expect, it } from 'vitest';
import { vereine } from '../src/kern/abgleich.ts';
import { quizTag, type Eintrag } from '../src/kern/belohnung.ts';
import { freundesstand, gewollt, kennung, meinStand, rangliste, restTage, wocheVon, xpIn, type Eintragung, type Freundesliste } from '../src/kern/freunde.ts';

const tag = (j: number, m: number, d: number, h = 12) => quizTag(new Date(j, m - 1, d, h).getTime()), jetzt = new Date(2026, 11, 30, 12).getTime();
const runde = (t: number, xp: number): Eintrag => ({ t, g: 'a', a: 'runde', xp }), liste = (x: Record<string, string>, geaendert = {}) => ({ schema: 1, id: 'freunde', versuche: [], dabei: true, geaendert, ...x }) as unknown as Freundesliste;
const wer = (id: string, will: string[], xp = 0): Eintragung => ({ ...meinStand(id, xp ? [runde(jetzt, xp)] : [], undefined, jetzt), will });

describe('Rift Friends', () => {
  it('zählt die Woche von Montag bis Sonntag', () => { expect(wocheVon(tag(2026, 12, 28))).toBe(wocheVon(tag(2027, 1, 3))); expect(wocheVon(tag(2026, 12, 27))).toBe(wocheVon(tag(2026, 12, 28)) - 1); expect(restTage(tag(2026, 12, 28))).toBe(7); expect(restTage(tag(2027, 1, 3))).toBe(1); expect(wocheVon(tag(2026, 12, 28, 2))).toBe(wocheVon(tag(2026, 12, 27))); });
  it('teilt nur diese und die letzte Woche', () => { const s = meinStand('A#1', [runde(jetzt, 70), runde(jetzt - 864e5, 30), runde(jetzt - 7 * 864e5, 50), runde(jetzt - 30 * 864e5, 999)], undefined, jetzt), w = wocheVon(quizTag(jetzt)); expect(xpIn(s.tage, w)).toBe(100); expect(xpIn(s.tage, w - 1)).toBe(50); expect(Object.keys(s.tage)).toHaveLength(3); expect(Object.keys(s).sort()).toEqual(['id', 'level', 'serie', 'sterne', 'tage', 'zeit']); });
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
    const b = lege('b', 'Ben#EUW', 'Anna#EUW'); expect(b().freunde[0]).toMatchObject({ id: 'Anna#EUW' }); expect(a().freunde[0]).toMatchObject({ id: 'Ben#EUW', serie: 1 }); expect(Object.values(a().freunde[0].tage)).toEqual([70]);
    lege('b', 'Ben#EUW', 'Anna#EUW', false)(); expect(existsSync(join(dort, 'spieler/b.json'))).toBe(false); expect(a().freunde).toEqual([]);
  });
});

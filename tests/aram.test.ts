import { describe, expect, it } from 'vitest';
import { aramAuswertung, aramGleich, brueckeVon, ARAM_REGEL } from '../src/kern/aram.ts';
import { baueModusSpiel, brauchtVerlauf, type ModusSpiel } from '../src/kern/modus.ts';
import { gruende, lehren, modusFehler } from '../src/kern/nachspiel.ts';
import { macheAuswerter } from '../src/kern/muster.ts';
import { totFuer } from '../src/kern/tod.ts';
import { rohSpiel, testModi } from '../src/kern/testdaten.ts';
import type { Tod } from '../src/kern/typen.ts';

const T = (sek: number, x: Partial<Tod> = {}): Tod => ({ sek, x: 6000, y: 6000, gebiet: 'mitte', gegnerHaelfte: false, goldVorher: null, goldStandSek: null, beteiligte: 1, tot: 20, von: [{ champ: 'Lux', rolle: '', n: 500, womit: 'Q', womitN: 500 }], dafuer: 1, ...x });
const vorlage = testModi().find((s) => s.modus === 'aram')!;
const S = (tode: Tod[], x: Partial<ModusSpiel> = {}): ModusSpiel => ({ ...vorlage, id: 'a', tode, d: tode.length, killBeteiligung: 0.65, ...x });
const regeln = (s: ModusSpiel, alle: ModusSpiel[] = []) => aramAuswertung(s, alle).befunde.map((b) => b.regel);

describe('ARAM', () => {
  it('kennt die kürzeren Wartezeiten von ARAM und Swiftplay', () => {
    expect([3, 4, 8, 9, 18].map((l) => totFuer(l, 300, 'aram'))).toEqual([11, 13, 21, 22, 40]);
    expect([3, 4, 5, 18].map((l) => totFuer(l, 300, 'swift'))).toEqual([12, 12, 14, 40]);
    expect(totFuer(18, 1499, 'swift')).toBe(40); expect(totFuer(18, 1500 + 150, 'swift')).toBe(60); expect(totFuer(18, 9999, 'swift')).toBe(60);
  });
  it('ordnet Orte auf der Brücke aus Sicht des eigenen Teams', () => {
    expect([[2000, 2000], [4800, 4800], [6400, 6400], [8000, 8000], [10500, 10500]].map(([x, y]) => brueckeVon(x, y, true))).toEqual(['basis', 'eigen', 'mitte', 'gegen', 'basis']);
    expect(brueckeVon(4800, 4800, false)).toBe('gegen');
  });
  it('findet Tode gleich nach dem Wiederbeleben und solche ohne Gegen-Kill', () => {
    const t = [T(100), T(135), T(400, { dafuer: 0 }), T(500, { dafuer: 0 }), T(600, { dafuer: 0 })];
    expect(aramGleich(t).map((x) => [x.tod.sek, x.nach])).toEqual([[135, 15]]); const a = aramAuswertung(S(t), []);
    expect(a.befunde.map((b) => [b.regel, b.tode])).toEqual([['aGleich', [1]], ['aOhne', [2, 3, 4]]]);
    expect(regeln(S([T(100), T(400), T(700)]))).toEqual([]);
  });
  it('ein Tod weit vorn oder am Turm ist hier kein Fehler', () => {
    const t = T(300, { gegnerHaelfte: true, gebiet: 'gegen', sonst: { turm: 400, monster: 0, vasallen: 0 } }); expect(gruende(S([t]), t).every((g) => !g.regel)).toBe(true); expect(regeln(S([t]))).toEqual([]);
  });
  it('vergleicht die Zahl der Tode erst ab drei anderen Spielen', () => {
    const viel = S([...Array(16)].map((_, i) => T(60 + i * 70)), { dauer: 1200 }), andere = [1, 2, 3].map((n) => S([], { id: `b${n}`, d: 6, dauer: 1200 }));
    expect(regeln(viel, andere.slice(0, 2))).toEqual([]); expect(regeln(viel, andere)).toContain('aTode');
  });
  it('gibt jedem Tod höchstens einen Rat und bündelt gleiche', () => {
    const s = S([T(100), T(135), T(400, { dafuer: 0 }), T(500, { dafuer: 0 })]), l = lehren(s, 'aGleich', (x) => x, () => '„Lichtbindung“ (Q)');
    expect(l.length).toBeLessThanOrEqual(3); expect(new Set(l.map((x) => x.rat)).size).toBe(l.length); expect(l[0].rat).toContain('Warte'); expect(l.find((x) => x.rat?.includes('neben dir'))!.weitere.length).toBe(1);
  });
  it('lobt nur, was im Spiel wirklich so war', () => {
    const team = [['Lux', 30000, 3], ['Ashe', 20000, 8], ['Leona', 9000, 9]].map(([champ, schaden, d]) => ({ champ: champ as string, wir: true, k: 5, d: d as number, a: 9, schaden: schaden as number, platz: null }));
    const g = aramAuswertung(S([T(100), T(400), T(800)], { champ: 'Lux', team }), []).gutes; expect(g[0]).toContain('am meisten Schaden'); expect(g[1]).toContain('am seltensten'); expect(g.length).toBeLessThanOrEqual(3);
    expect(aramAuswertung(S([], { champ: 'Ashe', team, tode: undefined, killBeteiligung: null }), []).gutes).toEqual([]);
  });
  it('kommt mit eingetragenen Mayhem-Spielen klar, die nur wenig enthalten', () => {
    const s = S([], { modus: 'chaos', quelle: 'hand', tode: undefined, d: 7, killBeteiligung: null, team: [], dabei: { wir: ['Lux'], sie: ['Ashe'] } });
    expect(aramAuswertung(s, [])).toEqual({ befunde: [], gutes: [] }); expect(brauchtVerlauf(s)).toBe(false);
  });
  it('macht aus Riots Verlauf die Tode samt Gegenwert und speichert keine Namen', () => {
    const r = rohSpiel({ nr: 9, start: 5, rolle: 'MIDDLE', champ: 'Ahri', gegner: 'Zed', sieg: true, queue: 450, tode: [[3, 6000, 6000], [9, 8200, 8200]] }), m: any = r.match, um = { champName: (_: number, n: string) => n };
    const f = r.timeline.info.frames as any[]; f[4].events.push({ type: 'CHAMPION_KILL', timestamp: 3 * 6e4 + 6000, killerId: 1, victimId: 6, position: { x: 1, y: 1 } });
    const s = baueModusSpiel(m, r.puuid, um, r.timeline); expect(s.tode!.map((t) => [t.sek, t.gebiet, t.dafuer])).toEqual([[180, 'mitte', 1], [540, 'gegen', 0]]); expect(s.voll).toBeUndefined(); expect(brauchtVerlauf(s)).toBe(false); expect(JSON.stringify(s)).not.toMatch(/puuid|test-ich/);
    expect(brauchtVerlauf(baueModusSpiel(m, r.puuid, um))).toBe(true);
  });
  it('nennt Fehler eines Modus erst ab drei Spielen, für Swiftplay und ARAM', () => {
    const alle = testModi(), swift = macheAuswerter(alle.flatMap((s) => s.voll ?? [])), f = (m: string) => modusFehler(alle.filter((s) => s.modus === m), swift);
    for (const m of ['swift', 'aram']) { const l = f(m); expect(l.length).toBeGreaterThan(0); expect(l.every((x) => x.anzahl >= 3 && x.anzahl <= x.von && x.titel && x.naechstes)).toBe(true); } expect(f('arena')).toEqual([]);
    expect(Object.keys(ARAM_REGEL).length).toBe(4);
  });
});

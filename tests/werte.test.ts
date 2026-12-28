import { describe, expect, it } from 'vitest';
import { zaehleNach } from '../aktion/meta-sammeln.ts';
import { werteAus } from '../src/kern/regeln.ts';
import { rohSpiel, testSpiele } from '../src/kern/testdaten.ts';
import { ROLLEN, type MetaRolle } from '../src/kern/typen.ts';
import { gewichtAus, metaZeilen, vorsichtig } from '../src/kern/konter.ts';
import { bauten, type BauDatei } from '../src/kern/bau.ts';
import { leereWerte, macheGrenzen, rueckstand, SCHRITT, zaehleWerte } from '../src/kern/werte.ts';

const roh = () => rohSpiel({ id: 'EUW1_1', start: 1.7e12, champ: 'Ahri', gegner: 'Zed', sieg: true, rolle: 'MIDDLE' } as any) as any;
describe('Gezählte Vergleichswerte', () => {
  it('zählt Abstände, Spieldauer und Gold beim Tod eines Spiels', () => {
    const { match, timeline } = roh(), z = leereWerte(); expect(zaehleWerte(z, match, timeline)).toBe(true); expect(z.spiele).toBe(1);
    const p = match.info.participants, mitte = [100, 200].map((t) => p.find((q: any) => q.teamId === t && q.teamPosition === 'MIDDLE')), f = timeline.info.frames[10].participantFrames, d = f[mitte[0].participantId].totalGold - f[mitte[1].participantId].totalGold;
    expect(Object.entries(z.abstand[2].gold10!)).toEqual([[String(Math.round(d / SCHRITT.gold10) + 0), [1, mitte[0].win ? 1 : 0]]]);
    for (let r = 0; r < 5; r++) { const l = Object.values(z.dauer[r]).flat(); expect(l.reduce((s, e) => s + e[0], 0)).toBe(2); expect(l.reduce((s, e) => s + e[1], 0)).toBe(1); }
    expect(JSON.stringify(z)).not.toMatch(/puuid|riotId/);
  });
  it('lässt unvollständige Spiele aus', () => { const { match, timeline } = roh(); for (const [m, t] of [[null, timeline], [match, null], [{ info: { ...match.info, participants: match.info.participants.slice(1) } }, timeline], [{ info: { ...match.info, gameDuration: 200 } }, timeline]]) { const z = leereWerte(); expect(zaehleWerte(z, m, t)).toBe(false); expect(z).toEqual(leereWerte()); } });
});

describe('Berechnet statt festgelegt', () => {
  // Feste Zufallszahlen, damit der Test immer gleich läuft
  const meta = (streuung: number, n: number): MetaRolle[] => { let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), normal = () => Math.sqrt(-2 * Math.log(r())) * Math.cos(2 * Math.PI * r()); return ROLLEN.map((rolle) => ({ schema: 1, rolle, herkunft: { spiele: n * 40 } as any, champions: [...Array(40)].map((_, i) => { const p = 0.5 + streuung * normal(); return { id: `C${i}`, spiele: n, siege: Math.round(n * p + Math.sqrt(n * 0.25) * normal()), bans: 0 }; }) })); };
  it('Gewicht folgt der wahren Streuung der Champions', () => { const weit = gewichtAus(meta(0.03, 500))!, eng = gewichtAus(meta(0.012, 500))!; expect(weit).toBeGreaterThan(200); expect(weit).toBeLessThan(400); expect(eng).toBeGreaterThan(weit * 2); expect(gewichtAus(meta(0, 500))!).toBeGreaterThan(2000); expect(gewichtAus(meta(0.03, 40))).toBeNull(); });
  it('Einstufung nimmt das berechnete Gewicht, sonst das alte', () => { const m = { ...meta(0, 500)[0], champions: [{ id: 'A', spiele: 1000, siege: 540, bans: 0 }] }; expect(metaZeilen(m)[0].stufe).toBe('S'); expect(metaZeilen({ ...m, gewicht: 5000 })[0].stufe).toBe('A'); expect(vorsichtig(540, 1000)).toBeCloseTo(790 / 1500); });
  it('zeigt nur gespielte Builds, sobald genug gezählt ist', () => {
    const d = (n: number) => ({ champions: { Yone: [{ b: 'K', spiele: n, siege: 1, items: [], schuhe: [] }, { b: 'F', spiele: 2, siege: 1, items: [], schuhe: [] }] } }) as unknown as BauDatei;
    expect(bauten(d(1000), 'Yone', ['K', 'F']).map((x) => x.b)).toEqual(['K']); expect(bauten(d(20), 'Yone', ['K', 'F']).map((x) => x.b)).toEqual(['K', 'F']); expect(bauten(d(1000), 'Yone', ['K', 'F'], 'F').map((x) => x.b)).toEqual(['K', 'F']); expect(bauten(undefined, 'Yone', ['K', 'F']).map((x) => x.b)).toEqual(['K', 'F']);
  });
});

describe('Grenzen aus echten Spielen', () => {
  const fuelle = (n: number) => { const z = leereWerte(); z.spiele = n; for (let r = 0; r < 5; r++) { z.abstand[r].gold10 = Object.fromEntries([...Array(21)].map((_, i) => [String(i - 10), [n / 20, 1] as [number, number]])); z.gold[r] = Object.fromEntries([...Array(20)].map((_, i) => [String(i), 100])); } return z; };
  const h = { quelle: 'Test', abgerufen: '', patch: '16.24' } as any;
  it('nimmt den Rückstand, den nur jeder vierte übertrifft, und das Gold bei jedem zehnten Tod', () => {
    expect(rueckstand({ 1: [500, 0], 5: [500, 0] }, 100)).toBe(500); expect(rueckstand({ 1: [100, 0] }, 100)).toBeNull(); expect(macheGrenzen(fuelle(599), h)).toBeNull(); expect(macheGrenzen(undefined, h)).toBeNull();
    const g = macheGrenzen(fuelle(600), h)!; expect(g.rollen.TOP).toEqual({ gold: 1800, abstand: { gold10: 500 } }); expect(g.herkunft.spiele).toBe(600);
  });
  it('Hinweis zum Gold-Rückstand richtet sich nach dem eigenen Rang, ohne Zahlen nach dem festen Wert', () => {
    const s = { ...testSpiele()[0], rolle: 'MIDDLE', queue: 420 } as any; s.gegner = { ...s.gegner, gold10: 3000, gold15: 5000 }; s.ich = { ...s.ich, gold10: 2650, gold15: 4990 }; const hat = (w?: any) => werteAus(s, [s], undefined, w).befunde.some((b) => b.regel === 'laneGold'), w = (n: number) => ({ rollen: { MIDDLE: { gold: null, abstand: { gold10: n } } } });
    expect(hat()).toBe(false); expect(hat(w(300))).toBe(true); expect(hat(w(400))).toBe(false); s.queue = 480; expect(hat(w(300))).toBe(false);
  });
  it('zählt schon bekannte Spiele einmal nach, nur aus der eigenen Region und keins doppelt', async () => {
    const { match, timeline } = roh(), z: any = { spiele: {}, stufen: { IRON: Object.fromEntries([...Array(30)].map((_, i) => [`${i < 20 ? 'EUW1' : 'KR'}_${i}`, 1])) } }, geholt: string[] = [];
    const frag = async (_: string, p: string): Promise<any> => { const id = p.split('/')[5]; if (p.endsWith('timeline')) return timeline; geholt.push(id); return { ...match, metadata: { matchId: id } }; };
    await zaehleNach(frag, z, 'europe', [null, 'IRON', 'IRON'], Date.now() + 1e4, 10, 12); expect(z.werte.IRON.spiele).toBe(12); expect(new Set(z.werte.IRON.ids).size).toBe(12); expect(geholt.every((x) => x.startsWith('EUW1'))).toBe(true); expect(z.werte['']).toBeUndefined();
    await zaehleNach(frag, z, 'europe', ['IRON'], Date.now() + 1e4, 10, 12); expect(geholt.length).toBe(12); await zaehleNach(frag, z, 'europe', ['IRON'], Date.now() + 1e4, 10, 99); expect(z.werte.IRON.spiele).toBe(20); await zaehleNach(frag, z, 'asia', ['IRON'], Date.now() + 1e4, 31, 99); expect(z.werte.IRON.spiele).toBe(20);
  });
});

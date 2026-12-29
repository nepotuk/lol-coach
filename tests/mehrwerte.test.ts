import { describe, expect, it } from 'vitest';
import { holeMehr } from '../aktion/spiele-laden.ts';
import { MEHR, mehrNachtragen, mehrVon, mehrWert } from '../src/kern/mehrwerte.ts';
import { baueModusSpiel } from '../src/kern/modus.ts';
import { ROH } from '../src/kern/wertung.ts';
import { rohSpiel, testSpiel, type TestWunsch } from '../src/kern/testdaten.ts';

const W: TestWunsch = { nr: 3, start: 1, rolle: 'MIDDLE', champ: 'Ahri', gegner: 'Zed', sieg: true, tode: [[5, 7000, 7000]] }, UM = { champName: (_: number, n: string) => n };

describe('Werte aller Spieler', () => {
  it('gehören zum richtigen Spieler und passen zu Riots Zahlen', () => {
    const { match } = rohSpiel(W), s = testSpiel(W); expect(s.mehr).toHaveLength(10);
    s.team.forEach((t, i) => { const p: any = match.info.participants.find((q) => q.championName === t.champ && (q.teamId === 100) === t.wir)!; expect(mehrWert(s.mehr, i, 'magisch')).toBe(p.magicDamageDealtToChampions); expect(mehrWert(s.mehr, i, 'eingesteckt')).toBe(p.totalDamageTaken); expect(mehrWert(s.mehr, i, 'cs')).toBe(p.totalMinionsKilled + p.neutralMinionsKilled); });
    for (const i of s.team.keys()) { expect(mehrWert(s.mehr, i, 'magisch')! + mehrWert(s.mehr, i, 'koerperlich')! + mehrWert(s.mehr, i, 'absolut')!).toBe(mehrWert(s.mehr, i, 'schaden')); expect(mehrWert(s.mehr, i, 'schaden')).toBe(s.roh![i][ROH.indexOf('schaden')]); }
  });
  it('schätzen nichts: Was Riot nicht liefert, bleibt leer', () => { const [m] = mehrVon([{ goldEarned: 5 }]); expect(m).toHaveLength(MEHR.length); expect(m.filter((x) => x != null)).toEqual([5]); expect(mehrWert(null, 0, 'gold')).toBeNull(); expect(mehrWert(undefined, 3, 'gold')).toBeNull(); });
  it('stehen auch in Arena beim richtigen Spieler', () => {
    const { match, puuid } = rohSpiel(W), p: any[] = match.info.participants; p.forEach((q, i) => { q.playerSubteamId = Math.floor(((i + 3) % 10) / 2); q.subteamPlacement = 5 - q.playerSubteamId; }); (match.info as any).queueId = 1700; (match.info as any).gameMode = 'CHERRY';
    const s = baueModusSpiel(match, puuid, UM); expect(s.modus).toBe('arena'); s.team.forEach((t, i) => expect(mehrWert(s.mehr, i, 'schaden')).toBe(t.schaden)); expect(mehrNachtragen(s.team, match, puuid, true)).toEqual(s.mehr);
  });
  it('lassen sich nachtragen, aber nur, wenn alles übereinstimmt', () => { const { match, puuid } = rohSpiel(W), s = testSpiel(W); expect(mehrNachtragen(s.team, match, puuid)).toEqual(s.mehr); expect(mehrNachtragen(s.team.map((t, i) => (i === 7 ? { ...t, k: t.k + 1 } : t)), match, puuid)).toBeNull(); expect(mehrNachtragen(s.team, match, 'fremd')).toBeNull(); expect(mehrNachtragen(s.team, null, puuid)).toBeNull(); });
  it('kommen mit einer Anfrage je Spiel nach, und eine Störung verändert nichts', async () => {
    const { match, puuid } = rohSpiel(W), { mehr: _, ...s } = testSpiel(W), { mehr: __, ...m } = baueModusSpiel({ ...match, info: { ...match.info, queueId: 480 } }, puuid, UM);
    const d = new Map<string, any>([['spiele/a.json', { ...s, id: 'a', quelle: 'riot' }], ['spiele/h.json', { ...s, id: 'h', quelle: 'hand' }], ['modi/b.json', { ...m, id: 'b', voll: s }]]), ab: any = { lies: (p: string) => d.get(p) ?? null, schreib: (p: string, x: any) => d.set(p, x) }; let n = 0;
    const los = (h: (p: string) => Promise<any>) => holeMehr(ab, (p) => (n++, h(p)), [...d.keys()].filter((p) => !p.startsWith('status')), puuid);
    await los(async () => { throw new Error('503'); }); expect(n).toBe(2); expect(d.get('spiele/a.json').mehr).toBeUndefined();
    n = 0; await los(async (p) => (p.endsWith('/a') ? null : match)); expect(n).toBe(2); expect(d.get('modi/b.json').mehr).toHaveLength(10); expect(d.get('modi/b.json').voll.mehr).toEqual(d.get('modi/b.json').mehr); expect(d.get('spiele/a.json').mehr).toBeUndefined();
    await los(async () => match); expect(d.get('spiele/a.json').mehr).toHaveLength(10); expect(d.get('spiele/a.json').team).toEqual(s.team); expect(d.get('spiele/h.json').mehr).toBeUndefined(); expect(d.get('status/mehr.json')).toEqual({});
    n = 0; await los(async () => match); expect(n).toBe(0);
  });
});

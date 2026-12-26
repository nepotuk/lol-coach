import { describe, expect, it } from 'vitest';
import { NUR_VON_HAND, ZAEHL_MODI, alleKurz, baueModusSpiel, modusAusschluss, modusEintrag, modusStatistik, modusVon, modusWert, starkImModus, zaehleModus, type ModusEintrag } from '../src/kern/modus.ts';
import { rohSpiel, testModi, testSpiele } from '../src/kern/testdaten.ts';

const roh = (queue: number, art: string, aendern?: (i: any) => void) => { const r = rohSpiel({ nr: 9, start: 5, rolle: 'MIDDLE', champ: 'Ahri', gegner: 'Zed', sieg: true, queue }); const match: any = r.match; match.info.gameMode = art; match.info.gameType = 'MATCHED_GAME'; aendern?.(match.info); return { match, puuid: r.puuid }; };
const um = { champName: (_: number, n: string) => n };
describe('Spielmodi', () => {
  it('ordnet Warteschlangen zu, auch neue eines bekannten Modus', () => {
    expect([420, 440, 400, 430, 490, null].map((q) => modusVon(q))).toEqual(['ranked', 'ranked', 'normal', 'normal', 'normal', 'normal']);
    expect([modusVon(480, 'SWIFTPLAY'), modusVon(450, 'ARAM'), modusVon(2400, 'KIWI'), modusVon(9999, 'KIWI'), modusVon(1750, 'CHERRY'), modusVon(900, 'ARURF'), modusVon(1020, 'ONEFORALL')]).toEqual(['swift', 'aram', 'chaos', 'chaos', 'arena', 'urf', 'andere']);
  });
  it('lässt eigene Spiele, Bots, Swarm, Remakes und Kluft-Spiele weg', () => {
    const g = (q: number, art: string, f?: (i: any) => void) => { const r = roh(q, art, f); return modusAusschluss(r.match, r.puuid); };
    expect(g(450, 'ARAM')).toBeNull(); expect(g(2400, 'KIWI')).toBeNull(); expect(g(420, 'CLASSIC')).toBe('anderer Modus'); expect(g(0, 'ARAM')).toBe('anderer Modus'); expect(g(450, 'ARAM', (i) => (i.gameType = 'CUSTOM_GAME'))).toBe('anderer Modus');
    expect(g(1810, 'STRAWBERRY')).toBe('anderer Modus'); expect(g(870, 'CLASSIC', (i) => (i.participants[9].puuid = 'BOT'))).toBe('anderer Modus'); expect(g(450, 'ARAM', (i) => (i.gameDuration = 100))).toBe('Remake');
  });
  it('speichert keine fremden Namen und keine Rolle in ARAM', () => {
    const r = roh(450, 'ARAM', (i) => i.participants.forEach((p: any, n: number) => { p.riotIdGameName = `Geheim${n}`; })), s = baueModusSpiel(r.match, r.puuid, um);
    expect(s).toMatchObject({ modus: 'aram', rolle: null, gegner: null, champ: 'Ahri', sieg: true, platz: null }); expect(s.team.length).toBe(10); expect(s.team.filter((x) => x.wir).length).toBe(5); expect(JSON.stringify(s)).not.toMatch(/Geheim|puuid|test-ich/);
    const w = roh(480, 'SWIFTPLAY'); expect(baueModusSpiel(w.match, w.puuid, um)).toMatchObject({ modus: 'swift', rolle: 'MIDDLE', gegner: 'Zed' });
  });
  it('Arena rechnet mit der eigenen Gruppe und dem Platz', () => {
    const r = roh(1700, 'CHERRY', (i) => i.participants.forEach((p: any, n: number) => { p.playerSubteamId = Math.floor(n / 2) + 1; p.subteamPlacement = Math.floor(n / 2) + 1; })), ich = r.match.info.participants.find((p: any) => p.puuid === r.puuid), s = baueModusSpiel(r.match, r.puuid, um);
    expect(s.platz).toBe(ich.subteamPlacement); expect(s.team.filter((x) => x.wir).length).toBe(2);
  });
  it('rechnet die Statistik je Modus getrennt', () => {
    const alle = alleKurz(testSpiele(), testModi()), aram = modusStatistik(alle.filter((s) => s.modus === 'aram')); expect(aram.spiele).toBe(9); expect(aram.form.length).toBe(9); expect(aram.champs.reduce((n, c) => n + c.spiele, 0)).toBe(9);
    const s = (k: number | null, sieg: boolean, start: number) => ({ id: `${start}`, modus: 'aram' as const, queue: 450, start, dauer: 600, sieg, platz: null, rolle: null, champ: 'Lux', gegner: null, k, d: 2, a: 4, schaden: 10000, killBeteiligung: null });
    expect(modusStatistik([s(4, true, 1), s(null, false, 2), s(8, true, 3)])).toMatchObject({ spiele: 3, siege: 2, k: 6, d: 2, schadenMin: 1000, killBeteiligung: null, form: [true, false, true], champs: [{ id: 'Lux', spiele: 3, siege: 2 }] });
    expect(modusStatistik([])).toMatchObject({ spiele: 0, quote: 0, k: null });
  });
  it('zählt Champions je Modus richtig', () => {
    const e: ModusEintrag[] = [...Array(40)].map((_, i) => [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10], i < 30 ? 1 : 0]), m = zaehleModus('aram', e, (k) => `C${k}`, { quelle: 'q', abgerufen: 'x', patch: '1', rang: null, regionen: [] });
    expect(m.herkunft.spiele).toBe(40); expect(modusWert(m, 'C1')).toMatchObject({ spiele: 40, quote: 0.75 }); expect(modusWert(m, 'C10')).toMatchObject({ quote: 0.25 }); expect(modusWert(m, 'X')).toBeNull(); expect(starkImModus(m).map((g) => g.id).sort()).toEqual(['C1', 'C2', 'C3', 'C4', 'C5']);
    const r = roh(450, 'ARAM'); expect(modusEintrag(r.match)!.eintrag[0].length).toBe(10); r.match.info.gameDuration = 200; expect(modusEintrag(r.match)).toBeNull(); expect(modusEintrag(null)).toBeNull();
  });
  it('nimmt selbst eingetragene Spiele ohne alle Werte an und fragt Riot nicht nach Chaos', () => {
    const [vorlage] = testModi(), hand = { ...vorlage, id: 'hand-1', modus: 'chaos' as const, quelle: 'hand' as const, queue: null, k: 9, d: null, a: null, schaden: null, killBeteiligung: null, team: [], items: [] };
    expect(modusStatistik(alleKurz([], [hand]))).toMatchObject({ spiele: 1, k: 9, d: null, schadenMin: null }); expect(NUR_VON_HAND).toBe('chaos'); expect(ZAEHL_MODI).toEqual({ aram: 450 });
  });
});

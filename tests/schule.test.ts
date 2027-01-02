import { describe, expect, it } from 'vitest';
import type { Versuch } from '../src/kern/abgleich.ts';
import { ROLLEN, type Rolle } from '../src/kern/typen.ts';
import { FRAGEN, LANE, ORTE, QUELLEN, ROLLENHILFE, THEMEN, regelnVeraltet } from '../src/kern/schulfragen.ts';
import { ausEchten, ziehe } from '../src/kern/szenen.ts';
import { sammleSzenen } from '../aktion/szenen.ts';
import { aufLane, ausSpielen, baueRunde, dabei, dran, faecher, fragenFuer, gespiegelt, kernVon, MINDESTENS, RUNDE, sitzt, stelle, themenStand } from '../src/kern/schule.ts';
import { anteil, leer, zaehleZiele, ZIELE } from '../src/kern/rollenwerte.ts';
import { REGEL } from '../src/kern/regeln.ts';
import { testSpiele } from '../src/kern/testdaten.ts';

const TAG = 864e5, jetzt = new Date(2026, 11, 27, 12).getTime(), v = (f: string, r: boolean, t = jetzt): Versuch => ({ f, r, t, art: 'schule', g: 'x' });
const drin = ([x, y]: readonly number[]) => x >= 0 && x <= 100 && y >= 0 && y <= 100;

describe('Fragen', () => {
  it('ein gespeicherter Stand zu entfernten Fragen stört die Runde nicht', () => {
    const alt = { z: jetzt - 9 * TAG, falsch: true, kann: false } as never, r = baueRunde({ rolle: 'MIDDLE', stand: new Map([['s-feen', alt], ['w-feenlicht', alt]]), thema: 'sicht', jetzt });
    expect(r.length).toBeGreaterThan(0); expect(r.map((f) => f.id)).not.toContain('s-feen');
  });
  it('haben eindeutige Kennungen, drei verschiedene Antworten und eine Quelle', () => {
    expect(new Set(FRAGEN.map((f) => f.id)).size).toBe(FRAGEN.length);
    for (const f of FRAGEN) { expect(new Set(f.antworten.map((a) => a.text)).size, f.id).toBe(f.antworten.length); expect(f.antworten.length, f.id).toBeGreaterThanOrEqual(3); if (f.quelle === 'erfahrung') expect(f.art, f.id).toBe('rat'); else expect(QUELLEN[f.quelle]?.url, f.id).toMatch(/^https:/); expect(THEMEN.some((t) => t.id === f.thema), f.id).toBe(true); for (const h of f.hilft ?? []) expect(REGEL[h], `${f.id} ${h}`).toBeTruthy(); }
  });
  it('sind bei Kartenfragen für jede Antwort antippbar', () => { for (const f of FRAGEN) { const n = f.antworten.filter((a) => a.ort).length; expect([0, f.antworten.length], f.id).toContain(n); } });
  it('geben jeder Rolle genug Stoff in jedem Thema', () => { for (const r of ROLLEN) { expect(fragenFuer(r).length, r).toBeGreaterThan(30); for (const t of THEMEN) expect(fragenFuer(r, t.id).length, `${r} ${t.id}`).toBeGreaterThanOrEqual(5); } });
  it('erklären jede Rolle mit drei Aufgaben, drei Phasen und jedem Ziel', () => { for (const r of ROLLEN) { const h = ROLLENHILFE[r]; expect(h.aufgaben).toHaveLength(3); expect(h.phasen).toHaveLength(3); for (const z of ZIELE) expect(h.ziele[z], `${r} ${z}`).toBeTruthy(); } });
});

describe('Karte', () => {
  it('stellt „Du“ in jeder Szene mit Figuren auf die Karte und bleibt im Feld', () => {
    for (const r of ROLLEN) for (const f of fragenFuer(r)) {
      const s = stelle(f.szene, r), orte = [...Object.values(s.figuren), ...Object.values(s.danach), ...(s.wards ?? []), ...(s.wardsDanach ?? []), ...(s.wellen ?? []).map((w) => w.ort), ...f.antworten.flatMap((a) => (a.ort ? [a.ort] : []))] as (readonly number[])[];
      for (const o of orte) expect(drin(o), `${f.id} ${r} ${o}`).toBe(true);
      if (!f.szene.ohneDu && Object.keys(s.figuren).some((x) => !x.startsWith('g'))) expect(s.figuren[r], `${f.id} ${r}`).toBeTruthy();
      expect('ich' in s.danach, f.id).toBe(false);
    }
  });
  it('legt Mid-Szenen an dieselbe Stelle der anderen Lanes', () => {
    expect(aufLane([50, 50], 'TOP')).toEqual([9, 8.5]); expect(aufLane([50, 50], 'BOTTOM')).toEqual([91.5, 91]); expect(aufLane([40, 60], 'TOP')[1]).toBeGreaterThan(20); expect(aufLane([60, 40], 'BOTTOM')[1]).toBeLessThan(80); expect(aufLane([30, 40], 'TOP')).toEqual([30, 40]);
  });
  it('spiegelt Türme auf die Seite der Gegner', () => { const [x, y] = gespiegelt([6.6, 29.8]); expect([x, y]).toEqual([29.8, 6.6]); expect(gespiegelt([39.3, 57])).toEqual([57, 39.3]); });
  it('kennt die Plätze von Drache und Baron', () => { expect(ORTE.drache[1]).toBeGreaterThan(ORTE.baron[1]); expect(LANE.TOP[0]).toBeLessThan(LANE.BOTTOM[0]); });
});

describe('Lernstand', () => {
  it('zählt eine Frage nach zwei richtigen Antworten am Stück als gelernt', () => {
    expect(sitzt(faecher([v('a', true, 1), v('a', true, 2)]).get('a'))).toBe(true); expect(sitzt(faecher([v('a', true, 1), v('a', false, 2), v('a', true, 3)]).get('a'))).toBe(false);
    // Reihenfolge aus zwei Geräten ist egal, es zählt die Zeit.
    expect(faecher([v('a', false, 5), v('a', true, 1)]).get('a')).toMatchObject({ reihe: 0, falsch: true, mal: 2 });
  });
  it('lässt gelernte Fragen länger ruhen', () => { const f = faecher([v('a', true, jetzt - 2 * TAG), v('a', true, jetzt - TAG)]).get('a'); expect(dran(f, jetzt)).toBe(false); expect(dran(f, jetzt + 6.1 * TAG)).toBe(true); expect(dran(undefined, jetzt)).toBe(true); });
  it('zählt je Thema nur Fragen der eigenen Rolle', () => { const f = fragenFuer('TOP', 'ziele')[0], s = faecher([v(f.id, true, 1), v(f.id, true, 2)]); expect(themenStand('TOP', s).find((x) => x.thema === 'ziele')).toEqual({ thema: 'ziele', gelernt: 1, von: fragenFuer('TOP', 'ziele').length }); });
});

describe('Runde', () => {
  it('hat acht verschiedene Fragen, alle passend zur Rolle', () => { for (const r of ROLLEN) { const l = baueRunde({ rolle: r, stand: new Map() }); expect(l).toHaveLength(RUNDE); expect(new Set(l.map((f) => f.id)).size).toBe(RUNDE); for (const f of l) expect(!f.rollen || f.rollen.includes(r)).toBe(true); } });
  it('bringt Fragen zum häufigsten eigenen Fehler zuerst', () => {
    const mit = (f: string[]) => { let n = 0; for (let i = 0; i < 60; i++) n += baueRunde({ rolle: 'MIDDLE', fehler: f as any, stand: new Map() }).filter((x) => x.hilft?.includes('goldTod')).length; return n; };
    expect(FRAGEN.some((f) => f.hilft?.includes('goldTod'))).toBe(true); expect(mit(['goldTod'])).toBeGreaterThan(mit([]) * 1.5);
  });
  it('bringt falsch beantwortete Fragen frühestens am nächsten Tag wieder, höchstens eine je Runde', () => {
    const l = fragenFuer('JUNGLE', 'kampf').slice(0, 3), st = faecher(l.map((f) => v(f.id, false))), t = Math.max(...[...st.values()].map((x) => x.zuletzt));
    const zahl = (jetzt: number) => baueRunde({ rolle: 'JUNGLE', stand: st, jetzt }).filter((x) => l.includes(x)).length;
    for (let i = 0; i < 20; i++) { expect(zahl(t + 6e4)).toBe(0); expect(zahl(t + 2 * 864e5)).toBe(1); }
  });
  it('wiederholt nichts, solange es neue Fragen gibt, und fragt nie zweimal fast dasselbe', () => {
    for (const r of ROLLEN) { const versuche: any[] = [], ges = new Set<string>(); let t = jetzt;
      for (let i = 0; i < 6; i++) { const l = baueRunde({ rolle: r, stand: faecher(versuche), jetzt: t }); expect(new Set(l.map(kernVon)).size).toBe(l.length); expect(l.length).toBeGreaterThanOrEqual(MINDESTENS); for (const f of l) { expect(ges.has(f.id), `${r} ${f.id}`).toBe(false); ges.add(f.id); versuche.push({ ...v(f.id, i % 2 === 0), t: (t += 1000) }); } } }
  });
  it('bleibt beim gewählten Thema', () => { expect(baueRunde({ rolle: 'UTILITY', thema: 'sicht', stand: new Map() }).every((f) => f.thema === 'sicht')).toBe(true); });
});

describe('Fragen aus eigenen Spielen', () => {
  const spiele = testSpiele(jetzt), rollen = ROLLEN.filter((r) => ausSpielen(spiele, r, (x) => x).length);
  it('stimmen mit dem Spiel überein', () => {
    expect(rollen.length).toBeGreaterThan(0);
    for (const r of rollen) for (const f of ausSpielen(spiele, r, (x) => x)) {
      const s = spiele.find((x) => x.id === f.spiel)!; expect(s.rolle).toBe(r); expect(drin(f.szene.tod!)).toBe(true); expect(f.id).toContain(s.id);
      if (f.id.startsWith('e-gold')) expect(s.tode!.some((t) => (t.goldVorher ?? 0) >= 1300)).toBe(true);
      if (f.id.startsWith('e-ziel')) expect(s.objekte!.some((o) => !o.unser && s.tode!.some((t) => o.sek > t.sek && o.sek - t.sek <= 60))).toBe(true);
    }
  });
  it('kommen höchstens einmal je Runde vor', () => { const r = rollen[0], l = baueRunde({ rolle: r, stand: new Map(), eigene: ausSpielen(spiele, r, (x) => x) }); expect(l.filter((f) => f.spiel).length).toBeLessThanOrEqual(1); expect(l).toHaveLength(RUNDE); });
  it('zählt nur Ziele des eigenen Teams', () => { for (const r of ROLLEN) for (const x of Object.values(dabei(spiele, r))) expect(x!.ich).toBeLessThanOrEqual(x!.team); });
});

describe('Beteiligung je Rolle', () => {
  const match = { info: { participants: Array.from({ length: 10 }, (_, i) => ({ participantId: i + 1, teamId: i < 5 ? 100 : 200, teamPosition: ROLLEN[i % 5] as Rolle })) } }, tod = (killerId: number, assistingParticipantIds: number[] = [], monsterType = 'DRAGON') => ({ type: 'ELITE_MONSTER_KILL', killerId, assistingParticipantIds, monsterType });
  it('zählt das eigene Team, nie die Gegner in derselben Liste', () => { const z = leer(); expect(zaehleZiele(z, match, { info: { frames: [{ events: [tod(2, [3, 7, 8]), tod(7, [10])] }] } })).toBe(true); expect(z.ziele.drache).toEqual({ mal: 2, rollen: [0, 2, 1, 0, 1] }); });
  it('überspringt Ziele ohne Spieler und Spiele ohne Verlauf', () => { const z = leer(); expect(zaehleZiele(z, match, null)).toBe(false); zaehleZiele(z, match, { info: { frames: [{ events: [tod(0), tod(2, [], 'FREMD')] }] } }); expect(z.ziele.drache.mal).toBe(0); expect(z.spiele).toBe(1); });
  it('nennt keinen Anteil aus zu wenigen Zielen', () => { const z = leer(); z.ziele.drache = { mal: 99, rollen: [10, 90, 40, 40, 60] }; expect(anteil(z, 'drache', 'MIDDLE')).toBe(null); z.ziele.drache.mal = 100; expect(anteil(z, 'drache', 'MIDDLE')).toBe(0.4); });
});

describe('Szenen aus echten Ranked-Spielen', () => {
  // Ein kleines Spiel: Bei 12:10 bis 12:20 fallen drei Gegner, bei 12:40 fällt der Drache an Blau, der Support hilft.
  const match = { info: { queueId: 420, gameVersion: '16.24.1', participants: [...Array(10)].map((_, i) => ({ participantId: i + 1, teamId: i < 5 ? 100 : 200, teamPosition: ROLLEN[i % 5], championName: `C${i}`, puuid: `geheim-${i}`, riotIdGameName: 'geheim' })) } };
  const pf = (i: number, min: number) => ({ position: { x: 1000 + i * 900, y: 1000 + i * 700 }, championStats: { health: i === 9 && min >= 13 ? 0 : 500 }, totalGold: i === 0 ? 4000 : 3000, minionsKilled: i === 0 ? 90 : 60, jungleMinionsKilled: 0 });
  const ev = (sek: number, x: object) => ({ timestamp: sek * 1000, ...x });
  const ereignisse = [ev(200, { type: 'CHAMPION_KILL', killerId: 6, victimId: 1 }), ev(730, { type: 'CHAMPION_KILL', killerId: 2, victimId: 7 }), ev(735, { type: 'CHAMPION_KILL', killerId: 2, victimId: 8 }), ev(740, { type: 'CHAMPION_KILL', killerId: 3, victimId: 10 }), ev(760, { type: 'ELITE_MONSTER_KILL', monsterType: 'DRAGON', killerId: 2, killerTeamId: 100, assistingParticipantIds: [5] })];
  const verlauf = { info: { frames: [...Array(16)].map((_, m) => ({ timestamp: m * 60000, participantFrames: Object.fromEntries([...Array(10)].map((_, i) => [i + 1, pf(i, m)])), events: ereignisse.filter((e) => Math.ceil(e.timestamp / 60000) === m) })) } };
  const sz = ziehe('1', match, verlauf), d = { schema: 1 as const, herkunft: {} as any, szenen: sz };
  it('geben genau das wieder, was im Verlauf steht', () => {
    const holt = sz.find((s) => s.art === 'holt')!, hilft = sz.find((s) => s.art === 'hilft')!, gold = sz.find((s) => s.art === 'gold')!;
    expect(holt).toMatchObject({ kills: 3, beute: 'drache', nach: 20 }); expect((holt as any).falsch).not.toContain('drache'); expect(hilft).toMatchObject({ rolle: 'UTILITY', ziel: 'drache' }); expect((hilft as any).falsch).toHaveLength(3); expect(gold).toMatchObject({ rolle: 'TOP', mehr: { kills: 0, farm: 90 }, weniger: { kills: 1, farm: 60 } });
  });
  it('enthalten keine Spielernamen', () => { expect(JSON.stringify(sz)).not.toContain('geheim'); });
  it('werden zu Fragen mit der richtigen Antwort vorn, nur Kills gegen Vasallen und höchstens eine je Runde', () => {
    const l = ausEchten(d, 'TOP', (x) => x); expect(l.map((f) => f.antworten[0].text)).toEqual(['C0: 0 Kills, 90 Vasallen und Monster']); expect(ausEchten(d, 'MIDDLE', (x) => x)).toEqual([]); expect(ausEchten(null, 'TOP', (x) => x)).toEqual([]);
    for (const f of l) { expect(new Set(f.antworten.map((a) => a.text)).size).toBe(f.antworten.length); for (const o of Object.values(f.szene.figuren)) expect(drin(o!)).toBe(true); }
    const viele = ['a', 'b', 'c'].flatMap((k) => l.map((f) => ({ ...f, id: f.id + k }))), r = baueRunde({ rolle: 'TOP', stand: new Map(), echte: viele }); expect(r.filter((f) => f.echt)).toHaveLength(1); expect(new Set(r.map(kernVon)).size).toBe(r.length);
  });
  it('sammelt nur, wenn genug zusammenkommt, und schreibt keine Kennungen', async () => {
    let n = 0, zeit = 1e12; const datei: any[] = [], riot = { get: async (_: string, p: string) => { zeit += 100; return p.includes('/league/') ? [...Array(20)].map((_, i) => ({ puuid: `geheim-${n}-${i}` })) : p.includes('/ids') ? [`EUW1_${n++}`, `EUW1_${n++}`] : p.endsWith('/timeline') ? { info: { frames: verlauf.info.frames.map((f: any) => ({ ...f, participantFrames: Object.fromEntries(Object.entries(f.participantFrames).map(([k, x]: any) => [k, { ...x, totalGold: x.totalGold + n, position: { x: x.position.x + n * 20, y: x.position.y } }])) })) } } : n <= 2 ? { info: { ...match.info, gameVersion: '16.20.1' } } : match; } } as any, ab = { lies: () => datei.at(-1)?.[1] ?? null, schreib: (p: string, x: any) => datei.push([p, x]) } as any;
    expect((await sammleSzenen(ab, riot, 0.01, '', () => zeit)).szenen).toBe(0); expect(datei).toHaveLength(0);
    const e = await sammleSzenen(ab, riot, 1, '16.23', () => zeit); expect(datei[0][1].herkunft.patch).toBe('16.24'); expect(e.szenen).toBeGreaterThanOrEqual(40); expect(datei[0][0]).toBe('meta/szenen.json'); expect(JSON.stringify(datei[0][1])).not.toMatch(/geheim|EUW1_/); expect(new Set(datei[0][1].szenen.map((s: any) => s.id)).size).toBe(e.szenen);
    // Ein zweiter Lauf ergänzt, ohne etwas zu verlieren oder doppelt zu zählen. Ein neuer Patch beginnt von vorn.
    const z = await sammleSzenen(ab, riot, 0.2, '16.24', () => zeit), ids = datei[1][1].szenen.map((s: any) => s.id); expect(new Set(ids).size).toBe(ids.length); expect(z.szenen).toBeGreaterThanOrEqual(e.szenen); for (const x of datei[0][1].szenen) expect(ids).toContain(x.id);
    expect((await sammleSzenen(ab, riot, 0.01, '16.25', () => zeit)).szenen).toBe(0);
  });
});

describe('Regelstand', () => {
  it('meldet einen neueren Patch, auch über den Jahreswechsel', () => {
    expect(regelnVeraltet('16.24')).toBe(false); expect(regelnVeraltet('16.23')).toBe(false); expect(regelnVeraltet('16.25')).toBe(true); expect(regelnVeraltet('17.1')).toBe(true); expect(regelnVeraltet(null)).toBe(false);
  });
});

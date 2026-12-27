import { describe, expect, it } from 'vitest';
import type { Versuch } from '../src/kern/abgleich.ts';
import { ROLLEN, type Rolle } from '../src/kern/typen.ts';
import { FRAGEN, LANE, ORTE, QUELLEN, ROLLENHILFE, THEMEN } from '../src/kern/schulfragen.ts';
import { aufLane, ausSpielen, baueRunde, dabei, dran, faecher, fragenFuer, gespiegelt, RUNDE, sitzt, stelle, tageAmStueck, themenStand } from '../src/kern/schule.ts';
import { anteil, leer, zaehleZiele, ZIELE } from '../src/kern/rollenwerte.ts';
import { REGEL } from '../src/kern/regeln.ts';
import { testSpiele } from '../src/kern/testdaten.ts';

const TAG = 864e5, jetzt = new Date(2026, 11, 27, 12).getTime(), v = (f: string, r: boolean, t = jetzt): Versuch => ({ f, r, t, art: 'schule', g: 'x' });
const drin = ([x, y]: readonly number[]) => x >= 0 && x <= 100 && y >= 0 && y <= 100;

describe('Fragen', () => {
  it('haben eindeutige Kennungen, drei verschiedene Antworten und eine Quelle', () => {
    expect(new Set(FRAGEN.map((f) => f.id)).size).toBe(FRAGEN.length);
    for (const f of FRAGEN) { expect(new Set(f.antworten.map((a) => a.text)).size, f.id).toBe(f.antworten.length); expect(f.antworten.length, f.id).toBeGreaterThanOrEqual(3); expect(QUELLEN[f.quelle]?.url, f.id).toMatch(/^https:/); expect(THEMEN.some((t) => t.id === f.thema), f.id).toBe(true); for (const h of f.hilft ?? []) expect(REGEL[h], `${f.id} ${h}`).toBeTruthy(); }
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
  it('lässt gelernte Fragen länger ruhen', () => { const f = faecher([v('a', true, jetzt - 2 * TAG), v('a', true, jetzt - TAG)]).get('a'); expect(dran(f, jetzt)).toBe(false); expect(dran(f, jetzt + 2.1 * TAG)).toBe(true); expect(dran(undefined, jetzt)).toBe(true); });
  it('zählt Tage am Stück und verzeiht den heutigen Tag', () => { expect(tageAmStueck([v('a', true, jetzt - TAG), v('a', true, jetzt - 2 * TAG)], jetzt)).toBe(2); expect(tageAmStueck([v('a', true), v('a', true, jetzt - TAG)], jetzt)).toBe(2); expect(tageAmStueck([v('a', true, jetzt - 2 * TAG)], jetzt)).toBe(0); expect(tageAmStueck([], jetzt)).toBe(0); });
  it('zählt je Thema nur Fragen der eigenen Rolle', () => { const f = fragenFuer('TOP', 'ziele')[0], s = faecher([v(f.id, true, 1), v(f.id, true, 2)]); expect(themenStand('TOP', s).find((x) => x.thema === 'ziele')).toEqual({ thema: 'ziele', gelernt: 1, von: fragenFuer('TOP', 'ziele').length }); });
});

describe('Runde', () => {
  it('hat acht verschiedene Fragen, alle passend zur Rolle', () => { for (const r of ROLLEN) { const l = baueRunde({ rolle: r, stand: new Map() }); expect(l).toHaveLength(RUNDE); expect(new Set(l.map((f) => f.id)).size).toBe(RUNDE); for (const f of l) expect(!f.rollen || f.rollen.includes(r)).toBe(true); } });
  it('bringt Fragen zum häufigsten eigenen Fehler zuerst', () => {
    const mit = (f: string[]) => { let n = 0; for (let i = 0; i < 60; i++) n += baueRunde({ rolle: 'MIDDLE', fehler: f as any, stand: new Map() }).filter((x) => x.hilft?.includes('goldTod')).length; return n; };
    expect(FRAGEN.some((f) => f.hilft?.includes('goldTod'))).toBe(true); expect(mit(['goldTod'])).toBeGreaterThan(mit([]) * 1.5);
  });
  it('bringt falsch beantwortete Fragen wieder', () => { const f = fragenFuer('JUNGLE', 'kampf')[0]; let n = 0; for (let i = 0; i < 40; i++) if (baueRunde({ rolle: 'JUNGLE', stand: faecher([v(f.id, false)]), jetzt }).some((x) => x.id === f.id)) n++; expect(n).toBe(40); });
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
  it('kommen höchstens zweimal je Runde vor', () => { const r = rollen[0], l = baueRunde({ rolle: r, stand: new Map(), eigene: ausSpielen(spiele, r, (x) => x) }); expect(l.filter((f) => f.spiel).length).toBeLessThanOrEqual(2); expect(l).toHaveLength(RUNDE); });
  it('zählt nur Ziele des eigenen Teams', () => { for (const r of ROLLEN) for (const x of Object.values(dabei(spiele, r))) expect(x!.ich).toBeLessThanOrEqual(x!.team); });
});

describe('Beteiligung je Rolle', () => {
  const match = { info: { participants: Array.from({ length: 10 }, (_, i) => ({ participantId: i + 1, teamId: i < 5 ? 100 : 200, teamPosition: ROLLEN[i % 5] as Rolle })) } }, tod = (killerId: number, assistingParticipantIds: number[] = [], monsterType = 'DRAGON') => ({ type: 'ELITE_MONSTER_KILL', killerId, assistingParticipantIds, monsterType });
  it('zählt das eigene Team, nie die Gegner in derselben Liste', () => { const z = leer(); expect(zaehleZiele(z, match, { info: { frames: [{ events: [tod(2, [3, 7, 8]), tod(7, [10])] }] } })).toBe(true); expect(z.ziele.drache).toEqual({ mal: 2, rollen: [0, 2, 1, 0, 1] }); });
  it('überspringt Ziele ohne Spieler und Spiele ohne Verlauf', () => { const z = leer(); expect(zaehleZiele(z, match, null)).toBe(false); zaehleZiele(z, match, { info: { frames: [{ events: [tod(0), tod(2, [], 'FREMD')] }] } }); expect(z.ziele.drache.mal).toBe(0); expect(z.spiele).toBe(1); });
  it('nennt keinen Anteil aus zu wenigen Zielen', () => { const z = leer(); z.ziele.drache = { mal: 99, rollen: [10, 90, 40, 40, 60] }; expect(anteil(z, 'drache', 'MIDDLE')).toBe(null); z.ziele.drache.mal = 100; expect(anteil(z, 'drache', 'MIDDLE')).toBe(0.4); });
});

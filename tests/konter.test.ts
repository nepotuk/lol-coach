import { describe, expect, it } from 'vitest';
import daten from '../public/daten/champions.json';
import type { ChampionDaten, KonterRolle } from '../src/kern/typen.ts';
import { schwer } from '../src/kern/wissen.ts';
import { bereich, einstiegMid, konterBild, konterGeaendert, konterStand, matchupFinder, metaZeilen, passend, pruefeDaten } from '../src/kern/konter.ts';
import { abfragbar, baueFrage, gewicht, naechster } from '../src/kern/trainer.ts';
import { begruende, tipp } from '../src/kern/erklaerung.ts';
import { MERKMALE } from '../src/kern/merkmale.ts';
import { testMeta, zufall } from '../src/kern/testdaten.ts';

const ch = (daten as unknown as ChampionDaten).champions, { meta, konter } = testMeta(ch, 1.8e12), mid = konter.find((k) => k.rolle === 'MIDDLE')!, midMeta = meta.find((k) => k.rolle === 'MIDDLE')!;
const K = (p: Record<string, [string, number, number][]>, patch = '16.24'): KonterRolle => ({ schema: 1, rolle: 'MIDDLE', herkunft: { ...mid.herkunft, patch }, paare: Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v.map(([id, spiele, siege]) => ({ id, spiele, siege }))])) });

describe('Konter-Daten', () => {
  it('bestehen die Prüfung', () => expect(pruefeDaten(ch, meta, konter)).toEqual([]));
  it('Prüfung findet Fehler', () => {
    const p = pruefeDaten(ch, [{ ...midMeta, champions: [...midMeta.champions, midMeta.champions[0], { id: 'Quatsch', spiele: 5, siege: 9, bans: null }] }], [K({ Ahri: [['Zed', 100, 60], ['Zed', 100, 60], ['Ahri', 5, 2]], Zed: [['Ahri', 100, 60]] })]).join('\n');
    for (const t of ['doppelt', 'gibt es nicht', 'unmögliche', 'sich selbst', 'Gegenrichtung']) expect(p).toContain(t);
  });
  it('kein Gegner ist zugleich stark und schwach, je höchstens 5', () => { for (const k of konter) for (const id of Object.keys(k.paare)) { const b = konterBild(k, id); expect(b.stark.length).toBeLessThanOrEqual(5); expect(b.schwach.length).toBeLessThanOrEqual(5); expect(b.stark.filter((g) => b.schwach.some((s) => s.id === g.id))).toEqual([]); } });
  it('wenige Spiele sind unsicher oder fehlen ganz', () => {
    const b = konterBild(K({ Ahri: [['Zed', 30, 10], ['Fizz', 1000, 440], ['Lux', 10, 1], ['Annie', 60, 29]] }), 'Ahri');
    expect(b.schwach.map((g) => [g.id, g.sicher])).toEqual([['Fizz', true], ['Zed', false]].sort((a, c) => b.schwach.findIndex((g) => g.id === a[0]) - b.schwach.findIndex((g) => g.id === c[0])));
    expect(b.schwach.some((g) => g.id === 'Lux')).toBe(false); expect(b.sicherSchwach.map((g) => g.id)).toEqual(['Fizz']);
  });
  it('Wilson-Bereich stimmt mit bekanntem Wert', () => { const [u, o] = bereich(50, 100); expect(u).toBeCloseTo(0.4038, 3); expect(o).toBeCloseTo(0.5962, 3); });
  it('schweres Matchup nur bei deutlichen Zahlen', () => { const f = matchupFinder({ MIDDLE: K({ Ahri: [['Zed', 1000, 440], ['Fizz', 40, 10], ['Lux', 500, 260]] }) }); expect(f('Ahri', 'Zed', 'MIDDLE')?.schwer).toBe(true); expect(f('Ahri', 'Fizz', 'MIDDLE')).toBeNull(); expect(f('Ahri', 'Lux', 'MIDDLE')?.schwer).toBe(false); expect(f('Ahri', 'Zed', 'TOP')).toBeNull(); });
  it('Einstufung ohne genug Spiele bleibt leer', () => { const z = metaZeilen({ ...midMeta, champions: [{ id: 'Ahri', spiele: 30, siege: 29, bans: 0 }, { id: 'Lux', spiele: 5000, siege: 2700, bans: 0 }] }); expect(z.map((x) => [x.id, x.stufe])).toEqual([['Lux', 'S'], ['Ahri', null]]); });
  it('Einstufung ist bei wenigen Spielen vorsichtig, aber nicht unfair', () => { const h = (spiele: number) => ({ ...midMeta, herkunft: { ...midMeta.herkunft, spiele } }), z = metaZeilen({ ...h(5000), champions: [{ id: 'Ahri', spiele: 60, siege: 30, bans: 0 }, { id: 'Lux', spiele: 60, siege: 60 * 0.6, bans: 0 }, { id: 'Zed', spiele: 3000, siege: 1380, bans: 0 }, { id: 'Vex', spiele: 3000, siege: 1590, bans: 0 }] }); expect(z.map((x) => [x.id, x.stufe])).toEqual([['Vex', 'S'], ['Lux', 'A'], ['Ahri', 'B'], ['Zed', 'D']]); });
  it('Einstufung bleibt leer, wenn den Champion dort kaum jemand spielt', () => { const m = { ...midMeta, herkunft: { ...midMeta.herkunft, spiele: 11509 }, champions: [{ id: 'Vladimir', spiele: 60, siege: 43, bans: 0 }, { id: 'Lux', spiele: 900, siege: 460, bans: 0 }] }, z = metaZeilen(m); expect(z.map((x) => [x.id, x.stufe])).toEqual([['Lux', 'A'], ['Vladimir', null]]); expect(passend({ ...m, champions: [{ id: 'Kennen', spiele: 63, siege: 40, bans: 0 }] }, ch, schwer, 'IRON', [])).toEqual([]); });
  it('höchstens drei Einstiegs-Champions, alle einfach und Fernkampf', () => { const e = einstiegMid(metaZeilen(midMeta), ch, schwer, ['Ahri']); expect(e.length).toBeLessThanOrEqual(3); for (const x of e) { expect(schwer(x.id)).toBeLessThan(3); expect(ch[x.id].reichweite).toBeGreaterThanOrEqual(500); expect(x.id).not.toBe('Ahri'); } });
  it('meldet deutliche Änderungen nur nach neuem Patch', () => {
    const alt = konterStand(K({ Ahri: [['Zed', 1000, 440], ['Fizz', 1000, 430], ['Lux', 1000, 560]] }), 'Ahri');
    expect(konterGeaendert(alt, konterStand(K({ Ahri: [['Lux', 1000, 440]] }, '16.25'), 'Ahri'))).toEqual(['Lux']); expect(konterGeaendert(alt, konterStand(K({ Ahri: [['Lux', 1000, 440]] }), 'Ahri'))).toBeNull();
    expect(konterGeaendert(alt, konterStand(K({ Ahri: [['Zed', 1000, 440], ['Fizz', 1000, 430]] }, '16.25'), 'Ahri'))).toBeNull(); expect(konterGeaendert(alt, konterStand(K({ Ahri: [['Annie', 1000, 440], ['Vex', 1000, 430]] }, '16.25'), 'Ahri'))).toEqual(['Vex', 'Annie']);
  });
});

describe('Trainer', () => {
  it('fragt nur Eindeutiges: genau eine richtige Antwort, die anderen zeigen klar in die Gegenrichtung', () => {
    let gestellt = 0; const r = zufall(7);
    for (const k of konter) for (const id of Object.keys(k.paare)) for (const art of ['schwach', 'stark'] as const) {
      const f = baueFrage(k, id, art, r); if (!f) { expect(abfragbar(k, id, art)).toBe(false); continue; }
      gestellt++; expect(f.antworten.length).toBe(4); expect(new Set(f.antworten).size).toBe(4); expect(f.antworten).toContain(f.richtig);
      for (const a of f.antworten) { const m = k.paare[id].find((x) => x.id === a)!; expect(m.spiele).toBeGreaterThanOrEqual(50); expect(m.siege / m.spiele < 0.5).toBe((a === f.richtig) === (art === 'schwach')); }
    }
    expect(gestellt).toBeGreaterThan(20);
  });
  const L = (kann: boolean, erg: string) => ({ schema: 1 as const, id: 'x', kann, kannSeit: null, konter: null, geaendert: {}, versuche: [...erg].map((c, i) => ({ t: 1e12 + i, g: 'a', r: c === 'o', art: 'schwach' as const })) });
  it('Falsches kommt öfter, Abgehaktes selten', () => { expect(gewicht(L(false, 'ox'))).toBeGreaterThan(gewicht(undefined)); expect(gewicht(L(false, 'ooo'))).toBeLessThan(gewicht(undefined)); expect(gewicht(L(true, 'ooo'))).toBeLessThan(gewicht(L(false, 'ooo'))); expect(gewicht(L(true, 'o'))).toBeGreaterThan(0); });
  it('wiederholt nicht direkt denselben Champion', () => { const r = zufall(3); for (let i = 0; i < 100; i++) expect(naechster(['a', 'b', 'c', 'd', 'e'], () => undefined, ['a', 'b', 'c'], r)).toMatch(/[de]/); expect(naechster(['a'], () => undefined, ['a'], r)).toBe('a'); expect(naechster([], () => undefined)).toBeNull(); });
});

describe('Erklärungen', () => {
  it('Merkmale verweisen nur auf vorhandene Champions', () => expect(Object.keys(MERKMALE).filter((id) => !ch[id])).toEqual([]));
  it('für alle Paare sauberer Text', () => { let mit = 0, n = 0; const l = Object.values(ch); for (const a of l) for (const b of l) if (a !== b) { n++; const g = begruende(a, b), t = tipp(a, b); if (g) mit++; for (const x of [g ?? '', t]) if (/undefined|null|NaN|<|„“/.test(x)) throw new Error(`${a.id}/${b.id}: ${x}`); } expect(mit / n).toBeGreaterThan(0.6); });
});

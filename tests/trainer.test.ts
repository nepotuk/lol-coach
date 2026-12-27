import { describe, expect, it } from 'vitest';
import daten from '../public/daten/champions.json';
import datenEn from '../public/daten/champions-en.json';
import type { Champion, ChampionDaten, Faehigkeit } from '../src/kern/typen.ts';
import { sauber } from '../src/kern/merkmale.ts';
import { baueKoennen, duellDran, GENUG, koennenFragbar } from '../src/kern/trainer.ts';
import { wissen } from '../src/kern/wissen.ts';
import { zufall } from '../src/kern/testdaten.ts';

const de = (daten as unknown as ChampionDaten).champions, en = datenEn as unknown as Record<string, Partial<Champion>>;
const satzDe = (id: string) => (f: Faehigkeit) => wissen(id)?.kann[f.taste] ?? sauber(f.text), satzEn = (f: Faehigkeit) => sauber(f.text);

describe('Trainer fragt nach Fähigkeiten', () => {
  it('hat auf Deutsch zu jedem Champion eine Frage, auf Englisch zu fast allen', () => {
    const l = Object.values(de); expect(l.filter((c) => !koennenFragbar(c, satzDe(c.id))).map((c) => c.id)).toEqual([]);
    expect(l.filter((c) => koennenFragbar({ ...c, ...en[c.id] }, satzEn)).length / l.length).toBeGreaterThan(0.95);
  });
  it('vier verschiedene Antworten, genau eine passt zum Satz, und der Satz verrät sie nicht', () => {
    const r = zufall(5);
    for (const c of Object.values(de)) for (let i = 0; i < 5; i++) {
      const q = baueKoennen(c, satzDe(c.id), [], r)!, f = c.faehigkeiten.find((x) => x.taste === q.richtig)!;
      expect(new Set(q.antworten).size).toBe(4); expect(q.antworten).toContain(q.richtig); expect(q.text).toBe(satzDe(c.id)(f));
      expect(q.antworten.filter((t) => satzDe(c.id)(c.faehigkeiten.find((x) => x.taste === t)!) === q.text)).toEqual([q.richtig]);
      expect(q.text.toLowerCase()).not.toContain(f.name.toLowerCase()); expect(q.text).not.toMatch(new RegExp(`\\b${q.richtig}\\b`));
    }
  });
  it('nimmt zuerst Tasten, die noch nicht dran waren', () => { const r = zufall(9); for (let i = 0; i < 40; i++) expect(baueKoennen(de.Ahri, satzDe('Ahri'), ['P', 'Q', 'W', 'R'], r)!.richtig).toBe('E'); });
  it('ohne Text oder Champion gibt es keine Frage', () => { expect(koennenFragbar(undefined, () => 'x')).toBe(false); expect(baueKoennen(de.Ahri, () => '')).toBeNull(); });
  it('Duelle kommen allein erst ab genug Champions, vorher nur ab und zu und nie doppelt in einer Runde', () => {
    expect(duellDran(GENUG, 0, () => 0.99)).toBe(true); expect(duellDran(GENUG - 1, 3, () => 0.99)).toBe(false); expect(duellDran(1, 1, () => 0.1)).toBe(true); expect(duellDran(1, 0, () => 0)).toBe(false); expect(duellDran(0, 0, () => 0)).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { hoechsterRang, koennenVon, quizSchwere } from '../src/kern/koennen.ts';
import { REGELN } from '../src/kern/regeln.ts';
import { laneTipps, tippFuer } from '../src/kern/tipps.ts';
import { kasse, KAPITEL, geschafft, naechsteStufe, quizTag, rechneAb, sprungOffen, sprungVon, sprungZiel, uebersprungen, type Eintrag } from '../src/kern/belohnung.ts';
import { baueRunde, baueSprung, kernVon, schwere } from '../src/kern/schule.ts';
import { woerterFragen } from '../src/kern/quizwissen.ts';
import { GLOSSAR } from '../src/ui/glossar.ts';
import type { Rolle } from '../src/kern/typen.ts';

const v = (r: string, t = 1) => [...r].map((x, i) => ({ r: x === '1', t: t + i, g: 'g', art: 'schule' as const }));
const ROLLEN: Rolle[] = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'], mehr = woerterFragen(GLOSSAR), JETZT = new Date('2027-01-02T12:00:00').getTime();
const stand = (stufe: string) => ({ stand: [{ queue: 'solo' as const, stufe, division: 'IV', lp: 0, siege: 1, niederlagen: 1 }] });

describe('Können', () => {
  it('folgt dem höchsten Rang, auch nach dem Zurücksetzen', () => {
    expect(koennenVon(hoechsterRang([stand('DIAMOND'), null, stand('IRON')]))).toBe(3); expect(koennenVon(hoechsterRang([stand('GOLD')]))).toBe(2); expect(koennenVon(hoechsterRang([stand('IRON')]))).toBe(1); expect(koennenVon(hoechsterRang([]))).toBe(1); for (const r of ['MASTER', 'GRANDMASTER', 'CHALLENGER']) expect(koennenVon(hoechsterRang([stand(r)])), r).toBe(4);
  });
  it('steigt mit einer Serie und sinkt bei vielen Fehlern', () => {
    expect(([1, 2, 3, 4] as const).map((k) => quizSchwere([], k))).toEqual([1, 3, 4, 5]); expect(quizSchwere(v('11111'), 1)).toBe(2); expect(quizSchwere(v('1'.repeat(40)), 1)).toBe(5); expect(quizSchwere(v('1111'), 1)).toBe(1); expect(quizSchwere(v('0101100'), 3)).toBe(3); expect(quizSchwere(v('0'.repeat(30)), 4)).toBe(4); expect(quizSchwere(v('0000'), 1)).toBe(1);
  });
  it('hat für jeden Fehler vier verschiedene Ratschläge', () => { for (const r of REGELN) expect(new Set([1, 2, 3, 4].map((k) => tippFuer(r.id, k as 1).naechstes)).size, r.id).toBe(4); for (const r of ROLLEN) expect(new Set(([1, 3, 4] as const).flatMap((k) => laneTipps(r, k))).size).toBe(9); });
  it('stellt Könnern schwerere Fragen', () => {
    const mittel = (l: ReturnType<typeof baueRunde>) => l.reduce((s, f) => s + schwere(f), 0) / l.length;
    for (const rolle of ROLLEN) { const a = (koennen: 1 | 3 | 5) => Array.from({ length: 12 }, () => mittel(baueRunde({ rolle, stand: new Map(), fehler: [], eigene: [], jetzt: JETZT, wissen: mehr, koennen }))).reduce((x, y) => x + y) / 12; expect(a(3) - a(1), rolle).toBeGreaterThan(0.8); expect(a(5), rolle).toBeGreaterThan(4); }
  });
});

describe('Sprungtest', () => {
  const a = (r: string) => [...r].map((x, i) => ({ id: `f${i}`, richtig: x === '1', schon: false })) as never;
  const spring = (b: Eintrag[], r: string, t = JETZT) => { const von = sprungVon(kasse(b))!; return [...b, { ...rechneAb(b, a(r), null, t, von).eintrag, t: t + b.length * 60000, g: 'g' }]; };
  it('bringt vier Richtige ein Kapitel weiter und fünf zwei', () => {
    const b0: Eintrag[] = [], b4 = spring(b0, '11101'), b5 = spring(b0, '11111');
    expect(naechsteStufe(kasse(b4))!.id).toBe('k2-1'); expect(naechsteStufe(kasse(b5))!.id).toBe('k3-1'); expect(geschafft(kasse(b4), 'k1-1')).toBe(true); expect(uebersprungen(kasse(b4), 'k1-1')).toBe(true); expect(geschafft(kasse(b4), 'k2-1')).toBe(false);
    expect(sprungZiel(KAPITEL[7], 5)!.id).toBe('k9');
  });
  it('nimmt bei einem Fehlversuch nichts weg und ist zweimal am Tag offen', () => {
    let b = spring([], '11100'); const k = kasse(b); expect(naechsteStufe(k)!.id).toBe('k1-1'); expect(k.xp).toBeGreaterThan(0); expect(sprungOffen(k, KAPITEL[0], quizTag(JETZT))).toBe(1);
    b = spring(b, '00000'); expect(sprungOffen(kasse(b), KAPITEL[0], quizTag(JETZT))).toBe(0); expect(sprungOffen(kasse(b), KAPITEL[0], quizTag(JETZT + 86400000))).toBe(2);
  });
  it('lässt den Baron nicht überspringen', () => { let b: Eintrag[] = []; for (let i = 0; i < 4; i++) b = spring(b, '11111'); expect(naechsteStufe(kasse(b))!.id).toBe('k9-1'); expect(sprungVon(kasse(b))).toBeNull(); });
  it('stellt fünf verschiedene, schwere Fragen und beim nächsten Mal andere', () => {
    for (const rolle of ROLLEN) for (const von of KAPITEL.slice(0, -1)) {
      const s = new Map(), l = baueSprung(von, { rolle, stand: s, mehr, jetzt: JETZT }); expect(l.length, `${rolle} ${von.id}`).toBe(5); expect(new Set(l.map(kernVon)).size).toBe(5); expect(l.filter((f) => schwere(f) >= 2).length, `${rolle} ${von.id} ${l.map((f) => f.id)}`).toBeGreaterThanOrEqual(von.id === 'k7' || von.id === 'k8' ? 2 : 4);
      l.forEach((f) => s.set(f.id, { fach: 1, faellig: JETZT + 1e6, zuletzt: JETZT, n: 1, f: 0 })); const zwei = baueSprung(von, { rolle, stand: s as never, mehr, jetzt: JETZT + 1000 }); expect(zwei.filter((f) => l.includes(f)).length, `${rolle} ${von.id}`).toBeLessThanOrEqual(von.id === 'k7' || von.id === 'k8' ? 5 : 1);
    }
  });
});

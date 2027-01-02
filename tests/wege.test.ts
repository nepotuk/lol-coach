import { describe, expect, it } from 'vitest';
import { REGELN } from '../src/kern/regeln.ts';
import { THEMEN } from '../src/kern/schulfragen.ts';
import { TRAINING } from '../src/kern/schule.ts';
import { UEBEN, wegWeiter } from '../src/kern/wege.ts';
import { neueWegeAn } from '../src/kern/wertung.ts';
import { VERSUCHE, versuchAn } from '../cockpit/funktionen.ts';

const fenster = (w: string) => ({ start: undefined, coach: 'coach', spiele: 'spiele', nachspiel: 'vorspiel', vorspiel: 'vorspiel', lernen: 'lernen', training: 'training', trainer: 'champions', champions: 'champions' } as Record<string, string | undefined>)[w.split('/')[0]];
const lauf = (...w: string[]) => w.slice(1).reduce((s, x, i) => wegWeiter(s, w[i], x, fenster), [] as string[]);

describe('Wege durch die App', () => {
  it('das Kreuz führt dorthin, wo man herkam', () => {
    expect(lauf('start', 'coach', 'spiele', 'spiele/1', 'nachspiel/1').at(-1)).toBe('spiele/1');
    expect(lauf('start', 'coach', 'training', 'trainer/runde', 'champions').at(-1)).toBe('training');
    expect(lauf('start', 'coach', 'training', 'lernen', 'lernen/quiz/lane').at(-1)).toBe('training');
  });
  it('dreht sich nie im Kreis und endet auf der Startseite', () => {
    expect(lauf('start', 'coach', 'spiele/1', 'nachspiel/1', 'spiele/1')).toEqual(['start', 'coach']);
    expect(lauf('start', 'coach', 'training', 'lernen', 'training')).toEqual(['start', 'coach']);
    expect(lauf('start', 'coach', 'training', 'start')).toEqual([]);
  });
  it('kennt zu jedem Fehler passende Fragen', () => { const da = [...THEMEN, ...TRAINING].map((x) => x.id as string); for (const r of REGELN) expect(da, r.id).toContain(UEBEN[r.id]); });
  it('gilt, bis es im Cockpit zurückgenommen wird', () => {
    for (const v of [undefined, null, {}, { coachScore: { an: false, zeit: 1 } }]) { expect(neueWegeAn(v)).toBe(true); expect(versuchAn(v, 'neueWege')).toBe(true); }
    expect(neueWegeAn({ neueWege: { an: false, zeit: 1 } })).toBe(false); expect(versuchAn({ neueWege: { an: false, zeit: 1 } }, 'neueWege')).toBe(false); expect(versuchAn({}, 'coachScore')).toBe(false); expect(VERSUCHE).toHaveLength(2);
  });
});

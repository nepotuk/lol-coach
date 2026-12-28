import { describe, expect, it } from 'vitest';
import daten from '../public/daten/champions.json';
import { ROLLEN, type ChampionDaten } from '../src/kern/typen.ts';
import { abSechs, besserWarten, faenger, laufweg, paarGefahr, paarPlan, planSatz, REITER, REITER_NAME, ziele } from '../src/kern/lane.ts';
import { combosVon } from '../src/kern/team.ts';
import { zufall } from '../src/kern/testdaten.ts';
import { englisch } from '../src/ui/uebersetzen.ts';

const C = (daten as unknown as ChampionDaten).champions, ch = Object.values(C);
/** Jeder Satz muss auf Deutsch und Englisch ganz sein. */
function pruefe(t: string) { const e = englisch(t); if (!/[.!?]$/.test(t) || /undefined|null|NaN/.test(t + e) || t.length > 330 || /\b(und|euch|nicht|von|dann|geht)\b/.test(e.replace(/“[^“”]*”/g, ''))) throw new Error(`${t}\n${e}`); }

describe('Vor dem Spiel, je Rolle', () => {
  it('jede Rolle hat höchstens vier Reiter, der Build steht rechts, kein Jungler-Reiter auf der Lane', () => { for (const r of ROLLEN) { expect(REITER[r].length).toBeLessThanOrEqual(4); expect(REITER[r].at(-1)).toBe('bau'); expect(new Set(REITER[r]).size).toBe(REITER[r].length); for (const x of REITER[r]) expect(REITER_NAME[x].length).toBeLessThanOrEqual(8); } });
  it('hat für jedes Paar einen Plan und eine Warnung', () => { ch.forEach((a, i) => ch.forEach((b, j) => { if (a !== b && (i + 2 * j) % 5 === 0) { const x = paarGefahr(a, b); [x.text, x.gegen, paarPlan(a, b)].forEach(pruefe); } })); }, 20000);
  it('sagt für jede Rolle, wie man anfängt', () => { const r = zufall(5), eins = () => ch[Math.floor(r() * ch.length)]; for (let i = 0; i < 3000; i++) { const a = eins(), b = eins(), l = faenger([a, b, eins(), eins(), eins()]); if (a.id !== b.id) pruefe(planSatz(a, null, b, ROLLEN[i % 5])); expect(l.length).toBeLessThanOrEqual(3); l.forEach((x) => pruefe(x.text)); const w = besserWarten([a, b]); if (w) pruefe(w); } });
  it('das Beispiel des Users: AP-Twitch und Pantheon gegen Smolder und Ziggs', () => {
    const { Twitch, Pantheon, Smolder, Ziggs } = C; expect(combosVon(Smolder, Ziggs)).toEqual([]);
    expect(paarGefahr(Smolder, Ziggs).text).toMatch(/^Ziggs macht euch mit „.*“ \(E\) langsam\. Dann trifft Smolder/); expect(planSatz(Twitch, 'A', Smolder, 'BOTTOM')).toMatch(/^Du wirst früher stark als Smolder/); expect(besserWarten([Smolder, Ziggs])).toMatch(/\(E\) von Smolder/); expect(abSechs(combosVon(Twitch, Pantheon)[0])).toBe(false);
  });
  it('Jungler fangen gegenüber von ihrem ersten Ziel an', () => {
    const wir = { TOP: C.Garen, MIDDLE: C.Ahri, BOTTOM: C.Jinx, UTILITY: C.Leona }, r = zufall(9), eins = () => ch[Math.floor(r() * ch.length)];
    for (let i = 0; i < 1500; i++) { const l = ziele(eins(), wir, { TOP: eins(), MIDDLE: eins(), BOTTOM: eins(), UTILITY: eins() }, ['TOP', 'MIDDLE', 'BOTTOM', 'UTILITY']), w = laufweg(l)!; expect(l.length).toBe(4); expect(w.ziel.r).not.toBe('MIDDLE'); expect(w.text).toMatch(w.ziel.r === 'TOP' ? /^Fang unten an/ : /^Fang oben an/); pruefe(w.text); if (w.sonst) { pruefe(w.sonst); expect(w.sonst).not.toContain(` ${w.ziel.p.name} `); } }
    expect(laufweg([])).toBeNull(); expect(ziele(C.Vi, {}, {}, ['TOP'])).toEqual([]);
  });
});

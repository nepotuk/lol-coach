// Vor dem Spiel: was in den ersten Minuten zählt, je Rolle anders. Alles hier leitet die App aus den Fähigkeiten ab. Es sind Erklärungen, keine Messwerte.
import type { Champion, Rolle } from './typen.ts';
import type { Bau } from './bau.ts';
import { combosVon, nenne, ruf, RUFE, wann, type Baue, type Combo } from './team.ts';
import { folgeText } from './folgen.ts';
import { phaseMit, wissen } from './wissen.ts';

/** Welche Reiter welche Rolle sieht. Der erste ist zu Beginn offen, „bau“ steht immer rechts. */
export type Reiter = 'lane' | 'kombo' | 'helfen' | 'weg' | 'ganks' | 'kampf' | 'bau';
export const REITER: Record<Rolle, Reiter[]> = { BOTTOM: ['lane', 'kombo', 'kampf', 'bau'], UTILITY: ['lane', 'kombo', 'kampf', 'bau'], MIDDLE: ['lane', 'helfen', 'kampf', 'bau'], TOP: ['lane', 'kampf', 'bau'], JUNGLE: ['weg', 'ganks', 'kampf', 'bau'] };
export const REITER_NAME: Record<Reiter, string> = { lane: 'Lane', kombo: 'Kombo', helfen: 'Helfen', weg: 'Weg', ganks: 'Ganks', kampf: 'Kampf', bau: 'Build' };

const fern = (c: Champion) => c.reichweite >= 400, SPAET = { f: 0, m: 1, s: 2 } as const;
/** Womit ein Champion langsam macht, laut den kurzen Sätzen zu seinen Tasten */
const langsam = (c: Champion) => (['Q', 'W', 'E'] as const).find((t) => /langsam/.test(wissen(c.id)?.kann[t] ?? ''));

/** Wer wird früher stark? Daraus folgt, ob man am Anfang Druck macht oder wartet. */
export function planSatz(ich: Champion, bau: Bau | null, g: Champion, r: Rolle): string {
  const d = SPAET[phaseMit(ich.id, r, bau, ich.schaden)] - SPAET[phaseMit(g.id, r, null, g.schaden)];
  if (d < 0) return `Du wirst früher stark als ${g.name}. Such am Anfang kurze Kämpfe.`;
  if (d > 0) return r === 'UTILITY' ? `${g.name} wird früher stark als du. Bleib am Anfang nah bei deinem ADC.` : `${g.name} wird früher stark als du. Hol am Anfang sicher Vasallen und warte auf deine Items.`;
  return `Du und ${g.name} werdet etwa zur gleichen Zeit stark. Greif an, wenn ${g.name} gerade eine wichtige Fähigkeit benutzt hat.`;
}
/** Zwei Gegner ohne feste Combo sind trotzdem gefährlich. Hier steht, wie, und was hilft. */
export function paarGefahr(a: Champion, b: Champion): { text: string; gegen: string } {
  const [x, y] = langsam(a) ? [a, b] : [b, a], t = langsam(x);
  if (t) return { text: `${x.name} macht euch mit ${nenne(x, t)} langsam. Dann trifft ${y.name} euch leichter.`, gegen: `Trifft euch ${nenne(x, t)} von ${x.name}, geht sofort zurück. Danach habt ihr kurz Zeit zum Angreifen.` };
  if (fern(a) && fern(b)) return { text: `${a.name} und ${b.name} treffen euch beide aus der Entfernung.`, gegen: 'Bleibt in Bewegung und steht nicht dicht zusammen.' };
  if (!fern(a) && !fern(b)) return { text: `${a.name} und ${b.name} müssen beide nah an euch heran.`, gegen: 'Haltet Abstand und geht zurück, sobald beide zusammen nach vorn kommen.' };
  const [f, n] = fern(a) ? [a, b] : [b, a]; return { text: `${f.name} trifft euch aus der Entfernung, ${n.name} muss nah heran.`, gegen: `Greift ${n.name} an, wenn ${n.name} zu weit vorn steht.` };
}
/** Was jemand mit einem langsamen Gegner macht. Sätze, die von einem festgehaltenen Gegner ausgehen, passen hier nicht. */
const langsamDann = (c: Champion, mit: Champion) => { const t = folgeText(c, 'nach', mit); return t && !/noch einmal|noch länger|wieder|estgehalten|festsitzt/.test(t) ? t : `Genau dann greift ${c.name} an.`; };
/** Und dasselbe für zwei aus dem eigenen Team */
export function paarPlan(a: Champion, b: Champion): string {
  const [x, y] = langsam(a) ? [a, b] : [b, a], t = langsam(x);
  if (t) return `${x.name} macht einen Gegner mit ${nenne(x, t)} langsam.` + ' ' + langsamDann(y, x);
  if (fern(a) && fern(b)) return `${a.name} und ${b.name} treffen beide aus der Entfernung. Greift denselben Gegner an und geht zurück, bevor er antwortet.`;
  if (!fern(a) && !fern(b)) return `${a.name} und ${b.name} müssen beide nah heran. Geht zusammen hinein, nie einzeln.`;
  const [f, n] = fern(a) ? [a, b] : [b, a]; return `${n.name} geht vor, ${f.name} greift denselben Gegner aus der Entfernung an.`;
}
/** Steht schon eine feste Combo da, hilft als zweiter Plan nur, was mit langsam machen beginnt. */
export const zweiterPlan = (ich: Champion, p: Champion): string | null => (langsam(ich) ? `${ich.name} macht einen Gegner mit ${nenne(ich, langsam(ich)!)} langsam.` + ' ' + langsamDann(p, ich) : null);
/** Beim Nachlegen ist R oft nur eine Zugabe. Dann zählt, womit der Erste anfängt. */
export const abSechs = (c: Combo) => (c.art === 'folge' ? RUFE[c.wer[0]]?.f === 'R' : /\(R\)/.test(c.text));
/** Wann die eigene Combo schiefgeht: Der Gegner springt weg oder drängt euch zurück. */
export function besserWarten(gegner: Champion[]): string | null {
  const s = gegner.find((g) => g.merkmale.sprung && !['P', 'R'].includes(g.merkmale.sprung)); if (s) return `Wartet am besten, bis ${nenne(s, s.merkmale.sprung!)} von ${s.name} weg ist${wann(s, s.merkmale.sprung!)}. Sonst entkommt ${s.name}.`;
  const w = gegner.find((g) => ruf(g, 'w') && ruf(g, 'w') !== 'R'); return w ? `Wartet am besten, bis ${nenne(w, ruf(w, 'w')!)} von ${w.name} weg ist${wann(w, ruf(w, 'w')!)}. Damit drängt ${w.name} euch weg.` : null;
}
/** Wer einen allein erwischt, höchstens drei. Zuerst die, die ohne ihre große Fähigkeit fangen. */
export const faenger = (sie: Champion[]): { wer: Champion; text: string }[] => sie.filter((c) => ruf(c, 'f') && ruf(c, 'f') !== 'P').sort((a, b) => +(ruf(a, 'f') === 'R') - +(ruf(b, 'f') === 'R')).slice(0, 3).map((c) => ({ wer: c, text: `${c.name} fängt dich mit ${nenne(c, ruf(c, 'f')!)}${wann(c, ruf(c, 'f')!)}.` }));

type Auf = Partial<Record<Rolle, Champion>>;
export interface Ziel { r: Rolle; p: Champion; g: Champion | undefined; c: Combo | undefined; /** Der Gegner dort kann nicht wegspringen */ fest: boolean }
/** Welche Lane sich lohnt: Combo mit dem Mitspieler, und der Gegner kommt schlecht weg. */
export function ziele(ich: Champion, wir: Auf, sie: Auf, lanes: Rolle[], bau: Baue = {}): Ziel[] {
  return lanes.flatMap((r): (Ziel & { wert: number })[] => { const p = wir[r]; if (!p) return []; const g = sie[r], c = combosVon(ich, p, 1, bau)[0], fest = !!g && !g.merkmale.sprung && !g.merkmale.unverwundbar; return [{ r, p, g, c, fest, wert: (c ? 2 : 0) + (fest ? 1.5 : 0) }]; }).sort((a, b) => b.wert - a.wert).map(({ wert: _, ...z }) => z);
}
/** Der Laufweg im Jungle endet dort, wo der erste Angriff am besten klappt. Also fängt man auf der anderen Seite an. */
export function laufweg(l: Ziel[]): { ziel: Ziel; text: string; sonst: string | null } | null {
  const ziel = l.find((z) => z.r !== 'MIDDLE'); if (!ziel) return null; const unten = ziel.r !== 'TOP', dann = l.find((z) => z !== ziel && (z.r === 'MIDDLE' || (z.r !== 'TOP') !== unten));
  return { ziel, text: unten ? `Fang oben an und räum deine Lager nach unten. So bist du zuerst bei ${ziel.p.name}.` : `Fang unten an und räum deine Lager nach oben. So bist du zuerst bei ${ziel.p.name}.`, sonst: dann ? `Klappt es dort nicht, räum weiter und schau bei ${dann.p.name} vorbei.` : null };
}

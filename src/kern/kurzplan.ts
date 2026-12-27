// Der Plan vor dem Spiel in Kurzform: je Ansicht höchstens drei Sätze. Sie kommen aus denselben Regeln wie die langen Texte unter „Mehr dazu“.
import type { Champion, Rolle } from './typen.ts';
import type { Bau } from './bau.ts';
import { tipp } from './erklaerung.ts';
import { combosVon, fuerDenJungler, gegenDenJungler, gegenwehr, PARTNER, teamCombos } from './team.ts';
import { teamHinweis } from './vorspiel.ts';
import { duellMit } from './wissen.ts';

/** `wer` ist das Bild daneben. `text` bleibt vollständig, damit das Wörterbuch ihn kennt. Gekürzt wird erst nach dem Übersetzen. */
export interface KurzZeile { wer: string | null; text: string; saetze: 1 | 2 }
export const MAX_SAETZE = 3;
export type Aufgestellt = Partial<Record<Rolle, Champion>>;

/** Die ersten n Sätze, ohne die Klammer mit der Abklingzeit. Satzzeichen in Namen von Fähigkeiten und „Dr. Mundo“ beenden keinen Satz. */
export function kurz(text: string, n = 1): string {
  const t = text.replace(/ \((?:anfangs \d+ Sekunden Abklingzeit|\d+ seconds cooldown at first)\)/g, ''); let drin = false, da = 0;
  for (let i = 0; i < t.length; i++) {
    const z = t[i]; if (z === '„') drin = true; else if (z === '“') drin = !drin; else if (z === '”') drin = false;
    else if (!drin && /[.!?]/.test(z) && (i === t.length - 1 || t[i + 1] === ' ') && !/\bDr$/.test(t.slice(0, i)) && ++da === n) return t.slice(0, i + 1);
  }
  return t;
}
const zeile = (wer: string | null, text: string, saetze: 1 | 2 = 1): KurzZeile => ({ wer, text, saetze });

export function kurzLane(ich: Champion, r: Rolle, bau: Bau | null, gegner: Champion | undefined, partner: Champion | undefined, ziel: string | null): KurzZeile[] {
  const d = gegner && duellMit(ich, bau, gegner, r), c = partner && PARTNER[r] && combosVon(ich, partner, 1)[0];
  return [
    ...(d ? [zeile(gegner!.id, d.kampf)] : []), ...(gegner ? [zeile(gegner.id, tipp(ich, gegner))] : [zeile(null, 'Trage deinen Gegner auf der Lane ein, dann steht hier euer Duell.')]),
    ...(c ? [zeile(partner!.id, c.text)] : ziel ? [zeile(null, ziel)] : []),
  ].slice(0, MAX_SAETZE);
}
/** Für Jungler: bis zu drei Lanes, zuerst die, auf denen die Fähigkeiten zusammenpassen. */
export function kurzGanks(ich: Champion, wir: Aufgestellt): KurzZeile[] {
  const l = (['TOP', 'MIDDLE', 'BOTTOM', 'UTILITY'] as const).flatMap((r) => { const p = wir[r]; return p ? [{ p, c: combosVon(ich, p, 1)[0] }] : []; }).sort((a, b) => +!!b.c - +!!a.c).slice(0, MAX_SAETZE);
  return l.length ? l.map(({ p, c }) => zeile(p.id, c ? c.text : `Mit ${p.name} greifst du einfach denselben Gegner an.`)) : [zeile(null, 'Trage deine Mitspieler ein, dann steht hier für jede Lane, was ihr zusammen könnt.')];
}
export function kurzJungler(ich: Champion, r: Rolle, unser: Champion | undefined, ihrer: Champion | undefined, gegner: Champion | undefined): KurzZeile[] {
  const gegen = ihrer ? zeile(ihrer.id, gegenDenJungler(ich, ihrer), 2) : zeile(null, 'Trage den gegnerischen Jungler ein, dann steht hier, womit er anfängt.');
  if (r === 'JUNGLE') return [gegen];
  return [unser ? zeile(unser.id, fuerDenJungler(ich, unser, gegner)) : zeile(null, 'Trage euren Jungler ein, dann stehen hier eure Combos.'), gegen];
}
export function kurzKampf(wir: Champion[], sie: Champion[]): KurzZeile[] {
  const a = teamCombos(wir, 1)[0], b = teamCombos(sie, 1)[0], h = teamHinweis(wir);
  const l = [...(a ? [zeile(a.wer[0], a.text)] : []), ...(b ? [zeile(b.wer[0], gegenwehr(b, sie, wir))] : []), ...(h ? [zeile(null, h)] : [])];
  return l.length ? l : [zeile(null, wir.length < 3 || sie.length < 3 ? 'Trage mehr Champions ein, dann steht hier euer Plan für den großen Kampf.' : 'Kämpft lieber in kleinen Gruppen, denn hier passt keine große Fähigkeit von allein zusammen.')];
}

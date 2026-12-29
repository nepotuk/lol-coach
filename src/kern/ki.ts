// Fragen an Claude. Genutzt von der GitHub Action (mit Schlüssel) und vom Cockpit am Mac (über Claude Code).
import type { Spiel } from './typen.ts';
import { werteAus } from './regeln.ts';
const zahl = { anyOf: [{ type: 'integer' }, { type: 'null' }] }, text = { anyOf: [{ type: 'string' }, { type: 'null' }] }, wahr = { anyOf: [{ type: 'boolean' }, { type: 'null' }] };
const objekt = (p: Record<string, unknown>) => ({ type: 'object', properties: p, required: Object.keys(p), additionalProperties: false });
export const FOTO = objekt({ sieg: wahr, dauerMinuten: zahl, dauerSekunden: zahl, meinChampion: text, gegnerChampion: text, k: zahl, d: zahl, a: zahl, cs: zahl, gold: zahl, schaden: zahl, vision: zahl, controlWards: zahl, hinweis: text });
export const ERKLAERUNG = objekt({ kurz: { type: 'string' }, momente: { type: 'array', items: objekt({ minute: { type: 'integer' }, was: { type: 'string' }, besser: { type: 'string' } }) }, uebung: { type: 'string' } });
export const fotoFrage = (name: string) => `Das ist ein Foto vom Endbildschirm eines Spiels League of Legends. Lies nur ab, was du sicher erkennst. Alles, was unscharf, verdeckt oder nicht zu sehen ist, wird null. Schätze nichts. Der gesuchte Spieler heißt „${name}“; ist er nicht zu finden, nimm die hervorgehobene Zeile, sonst bleiben alle Spielerwerte null. Champions auf Englisch oder Deutsch so, wie sie dort stehen. „gegnerChampion“ nur, wenn Text oder Bild eindeutig zeigen, wer auf derselben Rolle spielte. „hinweis“: ein kurzer deutscher Satz, was unlesbar war, sonst null.`;
export function erklaerFrage(s: Spiel, alle: Spiel[]) {
  const a = werteAus(s, alle);
  return `Du bist ein geduldiger Coach für League of Legends. Erkläre dieses beendete Spiel auf Deutsch in einfachen, kurzen Sätzen für jemanden, der oft nicht weiß, worauf er achten soll. Erkläre Fachbegriffe in Klammern.\nRegeln: Nutze nur die Daten unten. Positionen gibt es nur für Tode, Goldstände nur einmal pro Minute. Behaupte nichts, was die Daten nicht zeigen, und schreib „vermutlich“, wenn du etwas ableitest. Vergleiche nicht mit Rängen.\n„kurz“: 3 bis 5 Sätze. „momente“: höchstens 4 wichtige Minuten mit „was“ und „besser“. „uebung“: genau eine Übung für das nächste Spiel.\n\nDATEN\n${JSON.stringify({ spiel: { ...s, roh: undefined }, erkannt: a.befunde.map((b) => b.was), gut: a.gut })}`;
}

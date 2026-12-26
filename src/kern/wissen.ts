// Was man über einen Champion wissen muss, um ihn zu spielen: Art, Schwierigkeit, beste Zeit, kurze Sätze zu jeder Taste. Von der App geschrieben, keine Messwerte.
import WISSEN from './knowhow.json';
import type { Rolle } from './typen.ts';

type Satz = { de: string; en: string };
type Art = 'KA' | 'DU' | 'AS' | 'MB' | 'MK' | 'MN' | 'SC' | 'TA' | 'FA' | 'HF';
export type Phase = 'f' | 'm' | 's';
export interface Wissen extends Satz { kurz: string; voll: string; rolle?: Partial<Record<Rolle, Satz>>; typ: Art; phase: Phase; schwer: 1 | 2 | 3; kann: Record<'P' | 'Q' | 'W' | 'E' | 'R', string> }
export const wissen = (id: string) => (WISSEN as unknown as Record<string, Wissen>)[id] as Wissen | undefined;
/** Eigene Einschätzung statt Riots Zahl: Riot nennt Garen mittelschwer und Fiora leicht. */
export const schwer = (id: string): 1 | 2 | 3 => wissen(id)?.schwer ?? 2;
export const SCHWER = { 1: 'Leicht', 2: 'Mittel', 3: 'Schwer' } as const;
export const PHASE: Record<Phase, string> = { f: 'Früh', m: 'Mitte', s: 'Spät' };

/** Als Support oder im Jungle spielt sich derselbe Champion anders: Ein Magier wird zum Schadens-Support, ein Tank zum Angriffs-Support. */
export function spielArt(typ: Art, r: Rolle): Art | 'SP' {
  if (r === 'UTILITY') return ['MB', 'MK', 'MN', 'SC', 'AS'].includes(typ) ? 'SP' : ['KA', 'DU', 'TA'].includes(typ) ? 'FA' : typ;
  if (r !== 'JUNGLE' && typ === 'HF') return 'MK';
  return typ === 'FA' ? 'TA' : typ === 'DU' && r === 'JUNGLE' ? 'KA' : typ;
}
export const ART: Record<Art | 'SP', { name: string; job: string; team: string; pass: string }> = {
  KA: { name: 'Kämpfer', job: 'Geh in den Nahkampf und bleib dran. Du hältst etwas aus und machst dauerhaft Schaden.', team: 'Geh kurz nach deinem Tank rein und kämpf gegen den, der dir am nächsten steht.', pass: 'Lass dich nicht aus der Ferne müde schießen. Geh erst rein, wenn du wirklich rankommst.' },
  DU: { name: 'Duellant', job: 'Gewinn Duelle und mach Druck auf einer Seitenlane. So muss der Gegner zu dir kommen.', team: 'Bleib lieber auf der Seitenlane. Kommst du dazu, geh von der Seite auf den ADC oder den Magier.', pass: 'Schau auf die Karte. Siehst du mehrere Gegner nicht, sind sie vielleicht auf dem Weg zu dir.' },
  AS: { name: 'Assassine', job: 'Schalte schnell den Gegner aus, der viel Schaden macht und wenig aushält. Meist ist das der ADC oder der Magier.', team: 'Warte, bis die Gegner ihre Betäubungen benutzt haben. Dann komm von der Seite.', pass: 'Eine Betäubung reicht, und du stirbst. Überleg vorher, wie du wieder rauskommst.' },
  MB: { name: 'Burst-Magier', job: 'Halte einen Gegner fest und setz sofort alles auf ihn. Er soll sterben, bevor er reagieren kann.', team: 'Bleib hinter deinem Tank. Wer festgehalten wird, bekommt alles von dir ab.', pass: 'Sind deine Fähigkeiten weg, bist du wehrlos. Geh dann zurück und warte, bis sie wieder da sind.' },
  MK: { name: 'Magier', job: 'Mach aus sicherem Abstand viel Schaden, am besten an mehreren Gegnern gleichzeitig.', team: 'Bleib hinten und triff, wen du gefahrlos erreichst. Heb dir eine Fähigkeit auf für den, der auf dich zuspringt.', pass: 'Assassinen und Jungler suchen dich. Steh nicht allein und merk dir, wo sie gerade sind.' },
  MN: { name: 'Nahkampf-Magier', job: 'Geh mitten in die Gegner und mach Schaden an allen um dich herum.', team: 'Warte, bis der Kampf läuft und die Gegner dicht stehen. Dann geh rein und nutz deine R.', pass: 'Geh nicht als Erster rein. Wenn alle auf dich gehen, stirbst du, bevor dein Schaden wirkt.' },
  SC: { name: 'Schütze', job: 'Mach über den ganzen Kampf Schaden. Du bist stark, solange dich niemand erreicht.', team: 'Bleib hinter deinem Tank und greif den an, der dir am nächsten steht. Lauf nicht nach vorn, um jemanden zu jagen.', pass: 'Du hältst fast nichts aus. Steh nie allein und lauf nach jedem Angriff ein Stück.' },
  TA: { name: 'Tank', job: 'Geh zuerst rein, halte Gegner fest und fang Schaden für dein Team ab.', team: 'Eröffne, wenn dein Team in der Nähe ist. Stell dich danach zwischen die Gegner und deinen ADC.', pass: 'Geh nie allein rein. Schau vorher, ob dein Team mitkommen kann.' },
  FA: { name: 'Angriffs-Support', job: 'Fang einen Gegner oder eröffne den Kampf, damit dein Team ihn besiegen kann.', team: 'Eröffne, wenn dein Team nah genug ist. Oder bleib hinten und halte Gegner von deinem ADC fern.', pass: 'Geht dein Angriff daneben, zieh dich zurück, bis er wieder bereit ist.' },
  HF: { name: 'Schutz-Support', job: 'Halte dein Team am Leben, vor allem den Mitspieler, der am meisten Schaden macht.', team: 'Steh neben deinem ADC. Heb deine wichtigste Fähigkeit auf, bis ihn jemand angreift.', pass: 'Du bist ein leichtes Ziel. Geh nicht allein los, um Wards zu setzen.' },
  SP: { name: 'Schadens-Support', job: 'Triff die Gegner auf der Lane immer wieder aus der Ferne. So kann dein ADC in Ruhe spielen.', team: 'Steh hinter deinem Team und hilf dabei, einen Gegner nach dem anderen zu besiegen.', pass: 'Du hältst wenig aus. Und lass deinem ADC die Vasallen.' },
};
const ANFANG: Record<'lane' | 'jungle' | 'support', Record<Phase, string>> = {
  lane: { f: 'Du bist jetzt stark. Such kurze Kämpfe, sobald deine Fähigkeiten bereit sind, und hol dir einen Vorsprung.', m: 'Hol Vasallen und kämpf nur, wenn es gut für dich ausgeht. Richtig stark wirst du mit Stufe 6 und dem ersten großen Item.', s: 'Du bist noch schwach. Hol Vasallen, stirb nicht und warte auf deine Items.' },
  jungle: { f: 'Räum die ersten Lager und geh dann gleich auf eine Lane. Jetzt bist du stärker als viele andere.', m: 'Räum deine Lager und geh auf eine Lane, wenn der Gegner dort weit vorn steht. Ab Stufe 6 wirst du gefährlich.', s: 'Räum zuerst deine Lager. Geh nur auf eine Lane, wenn es fast sicher klappt.' },
  support: { f: 'Schon ab Stufe 2 oder 3 bist du gefährlich. Geh rein, wenn dein ADC mitkommen kann.', m: 'Such mit deinem ADC kurze Kämpfe und zieh dich dann zurück. Ab Stufe 6 kannst du mehr wagen.', s: 'Spiel vorsichtig und schütz deinen ADC. Später im Spiel wirst du stark.' },
};
export interface Anleitung { art: string; job: string; anfang: string; team: string; pass: string }
export function anleitung(id: string, r: Rolle): Anleitung | null {
  const w = wissen(id); if (!w) return null; const { name, ...a } = ART[spielArt(w.typ, r)];
  return { art: name, ...a, anfang: ANFANG[r === 'JUNGLE' ? 'jungle' : r === 'UTILITY' ? 'support' : 'lane'][w.phase] };
}

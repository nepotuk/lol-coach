// Was man über einen Champion wissen muss, um ihn zu spielen: Art, Schwierigkeit, beste Zeit, kurze Sätze zu jeder Taste. Von der App geschrieben, keine Messwerte.
import WISSEN from './knowhow.json';
import BAUWISSEN from './bauwissen.json';
import { denkbar, type Bau } from './bau.ts';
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
function spielArt(typ: Art, r: Rolle): Art | 'SP' {
  if (r === 'UTILITY') return ['MB', 'MK', 'MN', 'SC', 'AS'].includes(typ) ? 'SP' : ['KA', 'DU', 'TA'].includes(typ) ? 'FA' : typ;
  if (r !== 'JUNGLE' && typ === 'HF') return 'MK';
  return typ === 'FA' ? 'TA' : typ === 'DU' && r === 'JUNGLE' ? 'KA' : typ;
}
// Diese Builds passen zur üblichen Art eines Champions. Jeder andere ändert, wie man ihn spielt.
const NATUR: Record<Art, string> = { KA: 'FKH', DU: 'FKH', AS: 'LKH', MB: 'A', MK: 'A', MN: 'A', SC: 'KHF', TA: 'T', FA: 'T', HF: 'S' };
export type SpielArt = Art | 'SP' | 'AX' | 'LX';
/** Die Spielweise mit einem bestimmten Build: Malphite mit AP ist kein Tank mehr, Twitch mit AP kein gewöhnlicher Schütze. */
export function artMit(id: string, r: Rolle, b: Bau | null, c: { schaden: string; reichweite: number }): SpielArt | null {
  const t = wissen(id)?.typ; if (!t) return null; const haupt = denkbar(id, t, c.schaden, r)[0], fern = c.reichweite >= 400, x = b ?? haupt;
  if (NATUR[t].includes(x) || (x === haupt && x !== 'T' && !['TA', 'FA', 'HF'].includes(t) && !(t === 'SC' && 'AL'.includes(x)))) return spielArt(t, r);
  if (x === 'T' && t === 'SC') return 'HF'; if (x === 'T') return r === 'UTILITY' ? 'FA' : 'TA'; if (x === 'S') return 'HF';
  if (x === 'A') return r === 'UTILITY' && fern ? 'SP' : t === 'SC' ? 'AX' : t === 'HF' ? 'MK' : t === 'AS' ? 'MB' : fern ? 'MK' : 'MN';
  if (x === 'L') return fern ? 'LX' : 'AS'; return fern ? 'SC' : 'KA';
}
export const ART: Record<SpielArt, { name: string; job: string; team: string; pass: string }> = {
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
  AX: { name: 'AP-Schütze', job: 'Mit AP machen vor allem deine Fähigkeiten den Schaden. Setz sie ein und geh zurück, bis sie wieder bereit sind.', team: 'Bleib am Rand und triff mehrere Gegner auf einmal. Geh erst wieder vor, wenn deine Fähigkeiten bereit sind.', pass: 'Lass dich nicht auf lange Kämpfe ein. Die gewinnt ein normaler Schütze gegen dich.' },
  LX: { name: 'Burst-Schütze', job: 'Mach mit wenigen Treffern sehr viel Schaden, am besten aus großer Entfernung.', team: 'Such dir den ADC oder den Magier aus und triff ihn, bevor der Kampf richtig losgeht.', pass: 'Gegen Tanks machst du wenig Schaden. Später im Spiel sind normale Schützen stärker als du.' },
  SP: { name: 'Schadens-Support', job: 'Triff die Gegner auf der Lane immer wieder aus der Ferne. So kann dein ADC in Ruhe spielen.', team: 'Steh hinter deinem Team und hilf dabei, einen Gegner nach dem anderen zu besiegen.', pass: 'Du hältst wenig aus. Und lass deinem ADC die Vasallen.' },
};
const ANFANG: Record<'lane' | 'jungle' | 'support', Record<Phase, string>> = {
  lane: { f: 'Du bist jetzt stark. Such kurze Kämpfe, sobald deine Fähigkeiten bereit sind, und hol dir einen Vorsprung.', m: 'Hol Vasallen und kämpf nur, wenn es gut für dich ausgeht. Richtig stark wirst du mit Stufe 6 und dem ersten großen Item.', s: 'Du bist noch schwach. Hol Vasallen, stirb nicht und warte auf deine Items.' },
  jungle: { f: 'Räum die ersten Lager und geh dann gleich auf eine Lane. Jetzt bist du stärker als viele andere.', m: 'Räum deine Lager und geh auf eine Lane, wenn der Gegner dort weit vorn steht. Ab Stufe 6 wirst du gefährlich.', s: 'Räum zuerst deine Lager. Geh nur auf eine Lane, wenn es fast sicher klappt.' },
  support: { f: 'Schon ab Stufe 2 oder 3 bist du gefährlich. Geh rein, wenn dein ADC mitkommen kann.', m: 'Such mit deinem ADC kurze Kämpfe und zieh dich dann zurück. Ab Stufe 6 kannst du mehr wagen.', s: 'Spiel vorsichtig und schütz deinen ADC. Später im Spiel wirst du stark.' },
};
/** Mit einem ungewöhnlichen Build wird ein Champion zu einer anderen Zeit stark. */
export const phaseMit = (id: string, r: Rolle, b: Bau | null, schaden: string): Phase => { const w = wissen(id); if (!w) return 'm'; const l = denkbar(id, w.typ, schaden, r); return !b || b === l[0] || NATUR[w.typ].includes(b) ? w.phase : b === 'K' ? 's' : 'm'; };
export interface Anleitung { art: string; job: string; anfang: string; team: string; pass: string }
export function anleitung(id: string, r: Rolle, b: Bau | null, c: { schaden: string; reichweite: number }): Anleitung | null {
  const art = artMit(id, r, b, c); if (!art) return null; const { name, ...a } = ART[art];
  return { art: name, ...a, anfang: ANFANG[r === 'JUNGLE' ? 'jungle' : r === 'UTILITY' ? 'support' : 'lane'][phaseMit(id, r, b, c.schaden)] };
}
/** Der wichtigste Satz: erst zum Build, dann zur Rolle, dann allgemein. */
export const merksatz = (id: string, r: Rolle, b: Bau | null): Satz | undefined => { const w = wissen(id); return (BAUWISSEN as Record<string, Satz>)[`${id} ${b}`] ?? w?.rolle?.[r] ?? w; };

type Ich = 'AF' | 'N' | 'D' | 'L' | 'F' | 'T' | 'S';
const ICH: Record<SpielArt, Ich> = { AX: 'AF', MB: 'AF', MK: 'AF', SP: 'AF', MN: 'N', AS: 'N', SC: 'D', LX: 'L', KA: 'F', DU: 'F', TA: 'T', FA: 'T', HF: 'S' };
type Er = 'SC' | 'MA' | 'AS' | 'KA' | 'TA' | 'HF';
const ER: Record<SpielArt, Er> = { SC: 'SC', AX: 'SC', LX: 'SC', MB: 'MA', MK: 'MA', MN: 'MA', SP: 'MA', AS: 'AS', KA: 'KA', DU: 'KA', TA: 'TA', FA: 'TA', HF: 'HF' };
const DUELL: Record<Ich, Record<Er, (g: string) => string>> = {
  AF: {
    SC: (g) => `Kämpf nur kurz: Setz deine Fähigkeiten ein und geh sofort zurück. In einem langen Kampf macht ${g} mehr Schaden als du.`,
    MA: (g) => `Weich der wichtigsten Fähigkeit von ${g} aus und antworte sofort danach. Wer zuerst trifft, gewinnt oft.`,
    AS: (g) => `Halte Abstand und heb eine Fähigkeit auf, bis ${g} auf dich zukommt. Erst danach greifst du an.`,
    KA: (g) => `Triff ${g} immer wieder aus der Ferne. Lass dich nicht auf einen langen Kampf aus der Nähe ein.`,
    TA: (g) => `Allein besiegst du ${g} kaum. Spar deine Fähigkeiten für die anderen Gegner.`,
    HF: (g) => `${g} schützt andere, hält aber selbst wenig aus. Triff, wenn gerade niemand danebensteht.` },
  N: {
    SC: (g) => `Warte, bis ${g} zu weit vorn steht, dann setz alles ein. Reicht es nicht, geh wieder zurück.`,
    MA: (g) => `Weich zuerst der wichtigsten Fähigkeit von ${g} aus. Danach bist du dran.`,
    AS: (g) => `Geh nicht zuerst rein. Lass ${g} anfangen und schlag zurück, sobald die Fähigkeiten weg sind.`,
    KA: (g) => `In langen Kämpfen gewinnt ${g}. Geh rein, mach deinen Schaden und geh sofort wieder raus.`,
    TA: (g) => `Allein besiegst du ${g} kaum. Such dir im Kampf lieber den ADC oder den Magier.`,
    HF: (g) => `Warte, bis ${g} den Schild oder die Heilung benutzt hat. Dann geh rein.` },
  D: {
    SC: (g) => `Greif an, wenn ${g} gerade einen Vasallen holt. Hör auf, sobald du im Nachteil bist.`,
    MA: (g) => `Bleib in Bewegung und weich aus. Sind die Fähigkeiten von ${g} weg, gewinnst du mit normalen Angriffen.`,
    AS: (g) => `Bleib nah an deinem Team und an deinem Turm. Allein hast du gegen ${g} schlechte Karten.`,
    KA: (g) => `Greif an und lauf dabei zurück. Kommt ${g} an dich heran, verlierst du meistens.`,
    TA: (g) => `Greif ${g} in Ruhe weiter an, solange du sicher stehst. Items gegen Rüstung helfen dir hier sehr.`,
    HF: (g) => `Allein ist ${g} leichte Beute. Achte darauf, wer danebensteht.` },
  L: {
    SC: (g) => `Triff mit deiner stärksten Fähigkeit und geh wieder weg. In einem langen Kampf ist ${g} stärker.`,
    MA: (g) => `${g} hält wenig aus. Zwei gute Treffer reichen oft, also warte auf den richtigen Moment.`,
    AS: (g) => `Ihr könnt euch beide sehr schnell töten. Bleib auf Abstand und triff ${g} zuerst.`,
    KA: (g) => `Triff aus der Ferne und geh zurück. Baut ${g} Rüstung, wird dein Schaden schnell kleiner.`,
    TA: (g) => `Gegen ${g} machst du wenig Schaden. Such dir lieber ein anderes Ziel.`,
    HF: (g) => `${g} hält wenig aus. Triff, bevor ein Schild oder eine Heilung kommt.` },
  F: {
    SC: (g) => `Komm von der Seite oder aus dem Gebüsch. Bist du erst einmal dran, hat ${g} wenig Chancen.`,
    MA: (g) => `Geh früh kein Risiko ein und schone dein Leben. Kommst du an ${g} heran, gewinnst du meistens.`,
    AS: (g) => `Du hältst mehr aus als ${g}. Zieh den Kampf in die Länge.`,
    KA: (g) => `Kämpf, wenn deine Fähigkeiten bereit sind und die von ${g} nicht.`,
    TA: (g) => `${g} ist schwer zu besiegen. Hol lieber Türme und Drachen, statt lange zu kämpfen.`,
    HF: (g) => `Kommst du an ${g} heran, gewinnst du. Vorher musst du den Betäubungen ausweichen.` },
  T: {
    SC: (g) => `Du hältst viel aus, machst aber wenig Schaden. Halte ${g} fest, wenn dein Team in der Nähe ist.`,
    MA: (g) => `Gegen ${g} hilft dir Magieresistenz. Geh nicht allein auf ${g} los, sondern warte auf dein Team.`,
    AS: (g) => `${g} kann dich kaum schnell töten. Stell dich vor die Mitspieler, die wenig aushalten.`,
    KA: (g) => `Ein langes Duell gewinnt meistens ${g}. Kämpf nur kurz und hilf danach deinem Team.`,
    TA: (g) => `Weder du noch ${g} stirbt schnell. Wichtiger ist, wer zuerst beim Drachen oder auf einer anderen Lane hilft.`,
    HF: (g) => `Halte ${g} fest, bevor ein Schild kommt, und lass dein Team den Schaden machen.` },
  S: {
    SC: (g) => `Allein besiegst du ${g} nicht. Schütz deinen Mitspieler, dann gewinnt ihr zusammen.`,
    MA: (g) => `Steh nicht direkt neben deinem Mitspieler, sonst trifft ${g} euch beide auf einmal.`,
    AS: (g) => `Heb deinen Schild oder deine Heilung auf, bis ${g} auf jemanden losgeht.`,
    KA: (g) => `Halte ${g} auf Abstand. Kommt ${g} an deinen Mitspieler, hilf sofort.`,
    TA: (g) => `Achte auf die Fähigkeit, mit der ${g} euch fängt. Ist sie weg, könnt ihr angreifen.`,
    HF: (g) => `Weder du noch ${g} macht viel Schaden. Hilf deinem Mitspieler beim Angreifen.` },
};
type Kopf = { id: string; name: string; schaden: string; reichweite: number };
/** Was der eigene Build für dieses Duell bedeutet: wie man kämpft und wer später stärker wird. */
export function duellMit(ich: Kopf, b: Bau | null, er: Kopf, r: Rolle): { kampf: string; spaeter: string } | null {
  const a = artMit(ich.id, r, b, ich), e = artMit(er.id, r, null, er); if (!a || !e) return null; const nah = ich.reichweite < 400;
  const rang = (p: Phase) => 'fms'.indexOf(p), d = rang(phaseMit(ich.id, r, b, ich.schaden)) - rang(phaseMit(er.id, r, null, er.schaden)), g = er.name;
  const k: Ich = nah && ICH[a] === 'AF' ? 'N' : ICH[a];
  return { kampf: DUELL[k][ER[e]](g), spaeter: d > 0 ? `Später wirst du stärker als ${g}. Du musst früh nichts riskieren.` : d < 0 ? `${g} wird später stärker als du. Hol dir vorher einen Vorsprung.` : `Du und ${g} werdet etwa zur gleichen Zeit stark. Wer seltener stirbt, hat den Vorteil.` };
}

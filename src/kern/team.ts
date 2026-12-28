// Zusammenspiel: welche Fähigkeiten zweier Champions ineinandergreifen. Die Tabelle ist von Hand gepflegt, ein Test prüft jeden Eintrag gegen Riots Beschreibung.
// Alles hier ist eine Erklärung der App und nie ein Messwert. Gemessene Siegquoten von Duos stehen getrennt davon (duo.ts).
import type { Champion, Rolle } from './typen.ts';
import type { Bau } from './bau.ts';
import { folgeText } from './folgen.ts';

/** f = fängt einen Gegner und eröffnet damit den Kampf, b = bleibt an Vasallen hängen, h = wirft hoch,
 *  v = stärkt Verbündete mit Schild, Heilung oder Tempo, w = drängt Gegner weg, t = große Fähigkeit für den Kampf mit dem ganzen Team */
export type Rufe = Partial<Record<'f' | 'b' | 'h' | 'v' | 'w' | 't', string>>;
const TABELLE = `Aatrox h:Q|Ahri f:E b:E|Alistar f:W h:Q w:W|Ambessa f:R|Amumu f:Q b:Q t:R|Anivia f:Q|Annie f:Q t:R|Ashe f:R|AurelionSol t:R|Aurora t:R|Azir w:R|Bard f:Q v:W|Belveth h:W|Blitzcrank f:Q b:Q h:E|Brand f:Q b:Q t:R|Braum h:R f:R|Briar f:Q|Camille f:E|Cassiopeia f:R t:R|Chogath h:Q|Darius f:E|Diana t:R|Draven w:E|Ekko f:W|Elise f:E b:E|Evelynn f:W|Fiddlesticks f:Q t:R|Fizz f:R h:R|Galio f:E h:E v:R t:R|Gangplank t:R|Gnar t:R|Gragas f:E h:E w:R
Hecarim f:R t:R|Heimerdinger f:E|Hwei f:E v:W|Irelia f:E|Ivern f:Q b:Q v:E|Janna f:Q h:Q w:R v:E|JarvanIV f:Q h:Q t:R|Jax f:E|Jayce w:E|Karma f:W v:E|Karthus t:R|Katarina t:R|Kayle v:R|Kennen t:R|Kindred v:R|Kled f:Q|KSante f:Q w:W|Leblanc f:E b:E|LeeSin h:R v:W|Leona f:E t:R|Lillia f:R t:R|Lissandra f:R t:R|Lulu v:E h:R|Lux f:Q v:W|Malphite f:R h:R t:R|Malzahar f:R|Maokai f:W t:R|Mel f:E v:W|Milio v:E w:Q|MissFortune t:R|MonkeyKing f:R h:R t:R|Mordekaiser f:E
Morgana f:Q b:Q v:E t:R|Nami f:Q h:Q v:E t:R|Nautilus f:Q b:Q h:R|Neeko f:E h:R t:R|Nidalee v:E|Nilah f:R t:R|Nocturne f:E|Nunu f:W h:W|Orianna v:E t:R|Ornn f:R h:R t:R|Pantheon f:W|Poppy f:E w:R|Pyke f:Q b:Q|Qiyana f:R t:R|Quinn w:E|Rakan f:W h:W v:E t:R|Rammus f:E|RekSai f:W h:W|Rell f:W h:W t:R|Renata f:Q b:Q v:W t:R|Renekton f:W|Riven f:W h:Q|Rumble t:R|Ryze f:W|Samira t:R|Sejuani f:Q h:Q t:R|Senna f:W v:Q|Seraphine v:W f:R t:R|Sett f:E|Shen f:E v:R|Singed f:E h:E
Sion f:R h:Q|Sivir v:R|Skarner f:E|Sona v:W f:R t:R|Soraka v:W|Swain f:E|Sylas f:E h:E|Syndra f:E|TahmKench f:W h:W v:R|Taliyah f:W h:W|Taric f:E v:Q|Thresh f:Q b:Q v:W|Tristana w:R|TwistedFate f:W|Udyr f:E|Urgot f:E|Varus f:R|Vayne w:E|Veigar f:E|Velkoz f:E h:E|Vi f:Q h:R|Viego f:W b:W|Vladimir t:R|Volibear f:Q|Warwick f:R|Xerath f:E b:E|XinZhao h:Q w:R|Yasuo h:Q|Yone f:R h:Q t:R|Yuumi v:E|Zaahen h:Q|Zac f:E h:E t:R
Ziggs w:W|Zilean f:Q v:R|Zoe f:E b:E|Zyra f:E h:R t:R`;
export const RUFE: Record<string, Rufe> = Object.fromEntries(TABELLE.split(/[|\n]/).map((z) => { const [id, ...m] = z.trim().split(' '); return [id, Object.fromEntries(m.map((x) => x.split(':')))]; }));

export interface Combo { art: 'spezial' | 'folge' | 'schutz' | 'team'; /** Wer anfängt und wer nachlegt */ wer: [string, string]; titel: string; text: string; /** Was man selbst dabei beachtet. Bei Combos der Gegner entfällt das. */ rat?: string }
export const ruf = (c: Champion, r: keyof Rufe) => RUFE[c.id]?.[r];
const faehigkeit = (c: Champion, taste: string) => c.faehigkeiten.find((x) => x.taste === taste);
export const nenne = (c: Champion, taste: string) => `„${faehigkeit(c, taste)?.name ?? taste}“ (${taste === 'P' ? 'Passiv' : taste})`;
export const wann = (c: Champion, taste: string) => { const z = faehigkeit(c, taste)?.abklingzeit[0]; return z && z > 1 ? ` (anfangs ${Math.round(z)} Sekunden Abklingzeit)` : ''; };
const schuetze = (c: Champion) => c.klassen.includes('Marksman');
/** Womit ein Champion einen Gegner festhält: am liebsten die Fähigkeit zum Fangen */
const halt = (c: Champion) => ruf(c, 'f') ?? ruf(c, 'h') ?? (c.merkmale.kontrolle !== 'P' && !/^(Yorick|Rengar)$/.test(c.id) ? c.merkmale.kontrolle : undefined);
/** Schild oder Heilung für Verbündete, wo `v` etwas anderes ist: Tempo, Schutz vor dem Tod, stärkere Treffer */
const NUR_ANDERS: Record<string, string | undefined> = { Nami: 'W', Renata: 'E', Kayle: 'W', Sivir: undefined, Zilean: undefined, Kindred: undefined, TahmKench: undefined };
const schutz = (c: Champion) => (c.id in NUR_ANDERS ? NUR_ANDERS[c.id] : ruf(c, 'v'));

/** Welchen Build jemand spielt, soweit bekannt. Manche Combos hängen daran. */
export type Baue = Partial<Record<string, Bau | null>>;
/** Combos, bei denen `b` eine Eigenheit hat, die `a` auslöst. Grundlage sind Riots Beschreibungen. */
function spezial(a: Champion, b: Champion): Combo | null {
  const A = a.name, B = b.name, k = halt(a), sch = schutz(a), mach = (titel: string, text: string, rat?: string): Combo => ({ art: 'spezial', wer: [a.id, b.id], titel, text, rat });
  if (b.id === 'Yasuo' && ruf(a, 'h')) return mach('Hochwerfen und draufspringen', `${A} wirft Gegner mit ${nenne(a, ruf(a, 'h')!)} hoch. Genau dann folgt ${B} mit ${nenne(b, 'R')}.`);
  if (a.id === 'Braum' && schuetze(b)) return mach('Vier Treffer zum Betäuben', `${A} markiert einen Gegner, danach zählen auch die Angriffe von ${B}. Nach vier Treffern ist der Gegner betäubt.`);
  if (a.id === 'Orianna' && (ruf(b, 'f') || b.merkmale.sprung) && !schuetze(b)) return mach('Kugel mitgeben', `${A} legt die Kugel mit ${nenne(a, 'E')} auf ${B}. Ist ${B} mitten in den Gegnern, zieht ${nenne(a, 'R')} sie zusammen.`);
  if (b.id === 'Lucian' && sch) return mach('Schilde machen stärker', `Bekommt ${B} von ${A} einen Schild oder Heilung, machen die nächsten zwei Angriffe mehr Schaden. Gute Fähigkeit dafür: ${nenne(a, sch)}.`);
  if (b.id === 'Lucian' && k) return mach('Festhalten macht stärker', `Hält ${A} einen Gegner mit ${nenne(a, k)} fest, machen die nächsten zwei Angriffe von ${B} mehr Schaden.`);
  if (b.id === 'Nilah' && sch) return mach('Heilung wirkt stärker', `Heilung und Schilde von ${A} wirken bei ${B} stärker.`, 'Kämpft deshalb dicht beieinander.');
  if (k && b.id === 'Samira') return mach('Festhalten und hinspringen', `Hält ${A} einen Gegner mit ${nenne(a, k)} fest, springt ${B} mit dem nächsten Angriff direkt hin.`);
  if (k && b.id === 'Kaisa') return mach('Plasma stapelt schneller', `Hält ${A} einen Gegner mit ${nenne(a, k)} fest, stapelt sich das Plasma von ${B} schneller. Danach springt ${B} mit ${nenne(b, 'R')} hinterher.`);
  if (k && b.id === 'Jhin') return mach('Aus der Ferne festhalten', `Trifft ${A} einen Gegner zuerst, hält ${B} ihn kurz danach mit ${nenne(b, 'W')} aus großer Entfernung fest.`);
  if (b.id === 'Xayah' && a.id === 'Rakan') return mach('Hinein und zurück', `${A} wirft Gegner mit ${nenne(a, 'W')} hoch, ${B} hält sie mit ${nenne(b, 'E')} fest, sobald drei Federn hinter ihnen liegen. Danach kommt ${A} mit ${nenne(a, 'E')} sicher zurück zu ${B}.`);
  return null;
}
function richtung(a: Champion, b: Champion, bau: Baue): Combo[] {
  const l: Combo[] = [], A = a.name, B = b.name, s = spezial(a, b), f = ruf(a, 'f'), v = ruf(a, 'v'), dazu = (art: Combo['art'], titel: string, text: string, rat?: string) => l.push({ art, wer: [a.id, b.id], titel, text, rat });
  if (s) l.push(s);
  // Neue Champions haben noch keinen eigenen Satz. Dann steht da nur, was sicher stimmt.
  if (f) dazu('folge', 'Fangen und nachlegen', `${folgeText(a, 'start', b, bau[a.id]) ?? `Trifft ${A} mit ${nenne(a, f)}, kommt der Gegner kurz nicht weg.`} ${folgeText(b, 'nach', a, bau[b.id]) ?? `Dann greift ${B} sofort denselben Gegner an.`}`);
  if (v && (schuetze(b) || b.merkmale.sprung)) dazu('schutz', 'Stärken und angreifen', b.merkmale.sprung && !schuetze(b) ? `Springt ${B} mit ${nenne(b, b.merkmale.sprung)} hinein, hilft ${A} mit ${nenne(a, v)}.` : `Wenn ${B} angreift, hilft ${A} mit ${nenne(a, v)}.`, 'So gewinnt ihr kurze Schlagabtausche.');
  return l;
}
/** Die stärksten Combos zweier Champions, höchstens `max`. Leer, wenn die Fähigkeiten nichts Besonderes hergeben. */
export function combosVon(a: Champion, b: Champion, max = 2, bau: Baue = {}): Combo[] {
  const rang = { spezial: 0, folge: 1, schutz: 2, team: 3 }, alle = [...richtung(a, b, bau), ...richtung(b, a, bau)].sort((x, y) => rang[x.art] - rang[y.art]), aus: Combo[] = [];
  for (const c of alle) if (!aus.some((x) => x.titel === c.titel) && aus.length < max) aus.push(c);
  return aus;
}
/** Große Fähigkeiten, die im Kampf mit allen zusammenpassen: einer fängt an, einer legt nach. */
export function teamCombo(team: Champion[]): Combo | null {
  const start = team.find((c) => ruf(c, 'f') === 'R' && ruf(c, 't')) ?? team.find((c) => ruf(c, 'f') === 'R') ?? team.find((c) => ruf(c, 't') && ruf(c, 'f')), folge = team.find((c) => c !== start && ruf(c, 't') && ruf(c, 'f') !== 'R') ?? team.find((c) => c !== start && ruf(c, 't'));
  if (!start || !folge) return null;
  const r = ruf(start, 'f')!; return { art: 'team', wer: [start.id, folge.id], titel: 'Der große Kampf', text: `${start.name} fängt mit ${nenne(start, r)} an, ${folge.name} legt mit ${nenne(folge, ruf(folge, 't')!)} nach. Beides zusammen entscheidet oft den Kampf.` };
}
/** Combos für den Kampf mit allen: erst die großen Fähigkeiten, dann Paare mit einer besonderen Wirkung. Gibt es beides nicht, das erste Paar zum Fangen und Nachlegen. */
export function teamCombos(team: Champion[], max = 3, bau: Baue = {}): Combo[] {
  const gross = teamCombo(team), paare = team.flatMap((a, i) => team.slice(i + 1).flatMap((b) => combosVon(a, b, 1, bau))), spezial = paare.filter((c) => c.art === 'spezial');
  const l = [...(gross ? [gross] : []), ...spezial]; return (l.length ? l : paare.filter((c) => c.art === 'folge').slice(0, 1)).slice(0, max);
}
/** Hier hilft etwas Genaueres als Abstand halten. */
const GEGEN: Record<string, string> = {
  Bard: 'Steht nicht direkt vor einer Wand und nicht hintereinander. Sonst seid ihr betäubt.', Poppy: 'Steht nicht direkt vor einer Wand. Nur dort seid ihr betäubt.', Qiyana: 'Steht nicht direkt vor einer Wand. Nur dort seid ihr betäubt.',
  Skarner: 'Steht nicht direkt vor einer Wand. Nur dort seid ihr betäubt.', Veigar: 'Bleibt in der Mitte des Käfigs stehen, bis er weg ist. Nur der Rand betäubt.', Cassiopeia: 'Dreht euch weg, bevor es trifft. Dann werdet ihr nur langsamer.',
  Braum: 'Hat Braum euch getroffen, geht sofort zurück. Nach vier Treffern seid ihr betäubt.',
  Karma: 'Lauft sofort weit weg, dann reißt die Verbindung.', Leblanc: 'Lauft sofort weit weg, dann reißt die Verbindung.', Nocturne: 'Lauft sofort weit weg, dann reißt die Verbindung.', Kled: 'Lauft sofort weit weg, dann reißt die Verbindung.',
  Senna: 'Wer getroffen ist, geht sofort weg von den anderen. Sonst sitzt ihr beide fest.', Sett: 'Steht nicht auf beiden Seiten. Dann werdet ihr nur langsamer.', Zilean: 'Trifft euch die erste Bombe, geht sofort zurück. Erst die zweite betäubt.',
};
/** Wie man sich gegen eine Combo wehrt. `wir` sind die, die sie abbekommen. */
export function gegenwehr(c: Combo, sie: Champion[], wir: Champion[]): string {
  const a = sie.find((x) => x.id === c.wer[0])!, b = sie.find((x) => x.id === c.wer[1])!, f = halt(a);
  if (c.art === 'team') return `Steht nicht eng zusammen, solange ${nenne(a, ruf(a, 'f') ?? 'R')} von ${a.name} bereit ist.`;
  if (c.art === 'schutz' || (!f && ruf(a, 'v'))) return `Wartet, bis ${nenne(a, ruf(a, 'v')!)} von ${a.name} weg ist${wann(a, ruf(a, 'v')!)}. Erst dann ${b.name} angreifen.`;
  if (f && GEGEN[a.id]) return GEGEN[a.id];
  if (f && ruf(a, 'b') === f) return `Steht hinter euren Vasallen, dann bleibt ${nenne(a, f)} von ${a.name} an ihnen hängen.`;
  const weg = f && a.merkmale.sprung === f ? wir.find((x) => ruf(x, 'w')) : undefined;
  if (weg) return `Springt ${a.name} hinein, drängt ${weg.name} mit ${nenne(weg, ruf(weg, 'w')!)} zurück. Hebt das dafür auf.`;
  if (f && f !== 'P') return `Haltet Abstand, bis ${nenne(a, f)} von ${a.name} verbraucht ist${wann(a, f)}. Direkt danach könnt ihr angreifen.`;
  return `Greift ${b.name} an, wenn ${a.name} gerade nicht daneben steht.`;
}
/** Kommt der eigene Jungler: Was tue ich auf der Lane, damit es klappt? */
export function fuerDenJungler(ich: Champion, jungler: Champion, gegner?: Champion): string {
  const k = halt(ich);
  if (gegner?.merkmale.sprung && gegner.merkmale.sprung !== 'P') return `Wartet, bis ${nenne(gegner, gegner.merkmale.sprung)} von ${gegner.name} verbraucht ist${wann(gegner, gegner.merkmale.sprung)}. Ohne diese Fähigkeit kommt ${gegner.name} schlecht weg.`;
  if (k && !ruf(jungler, 'f')) return `${ich.name} hebt ${nenne(ich, k)} auf, bis ${jungler.name} da ist. Dann hält ${ich.name} den Gegner fest, und ${jungler.name} macht den Schaden.`;
  return `Die Welle soll nah an eurem Turm stehen. Dann hat ${gegner?.name ?? 'der Gegner'} einen langen Weg zurück.`;
}
/** Kommt der gegnerische Jungler: Womit fängt er an, und was hebe ich auf? */
export function gegenDenJungler(ich: Champion, jungler: Champion): string {
  const f = ruf(jungler, 'f') ?? jungler.merkmale.sprung ?? ruf(jungler, 'h') ?? jungler.merkmale.kontrolle, m = ich.merkmale, weg = m.unverwundbar ?? m.sprung ?? ruf(ich, 'w') ?? m.kontrolle;
  const erst = f && f !== 'P' ? `${jungler.name} fängt meist mit ${nenne(jungler, f)} an${wann(jungler, f)}.` : `${jungler.name} hat keine schnelle Fähigkeit zum Fangen.`;
  return weg && weg !== 'P' ? `${erst} Heb ${nenne(ich, weg)} dafür auf.` : `${erst} Du kommst schlecht weg, also stell früh einen Ward in den Fluss.`;
}
/** Mit wem ich auf der Lane stehe. Der Jungler steht allein. */
export const PARTNER: Partial<Record<Rolle, Rolle>> = { BOTTOM: 'UTILITY', UTILITY: 'BOTTOM' };
/** Fähigkeiten des Gegners, auf die es im Duell ankommt, mit Abklingzeit */
export function achteAuf(g: Champion): { taste: string; name: string; was: string; sek: number | null }[] {
  const WAS = { kontrolle: 'hält dich fest', sprung: 'springt heran oder weg', unverwundbar: 'macht kurz unangreifbar', zauberschild: 'blockt Fähigkeiten', heilung: 'heilt', schild: 'gibt Schutz', unsichtbar: 'macht unsichtbar' } as const, nach = new Map<string, string[]>();
  for (const [m, was] of Object.entries(WAS)) { const t = g.merkmale[m as keyof typeof WAS]; if (t) nach.set(t, [...(nach.get(t) ?? []), was]); }
  return [...nach].flatMap(([taste, was]) => { const f = faehigkeit(g, taste); return f ? [{ taste, name: f.name, was: was[0], sek: f.abklingzeit[0] > 1 ? Math.round(f.abklingzeit[0]) : null }] : []; }).slice(0, 3);
}

/** Mit wem man eine gemeinsame Combo plant. Der erste Eintrag ist der wichtigste. */
export const PARTNER_WAHL: Record<Rolle, Rolle[]> = { TOP: ['JUNGLE'], JUNGLE: ['BOTTOM', 'MIDDLE', 'TOP', 'UTILITY'], MIDDLE: ['JUNGLE'], BOTTOM: ['UTILITY', 'JUNGLE'], UTILITY: ['BOTTOM', 'JUNGLE'] };
/** Drei einfache Gewohnheiten je Lane */
export const LANE_TIPPS: Record<Rolle, string[]> = {
  TOP: ['Halte die Vasallen vor deinem Turm. Dann muss dein Gegner weit nach vorn und euer Jungler kommt leicht heran.', 'Weißt du nicht, wo der gegnerische Jungler ist, bleib in der Nähe deines Turms.', 'Heb Teleport für einen Kampf um den Drachen oder für den Weg zurück auf die Lane auf.'],
  JUNGLE: ['Geh auf eine Lane, wenn der Gegner dort weit vorn steht. Sonst räum lieber deine Lager.', 'Sei beim Drachen, kurz bevor er erscheint, nicht erst danach.', 'Klappt ein Angriff nicht sofort, geh wieder und hol dir das nächste Lager.'],
  MIDDLE: ['Triff mit deinen Fähigkeiten zuerst Vasallen, und den Gegner dann, wenn er selbst einen holen will.', 'Schau auf die Karte, bevor du nach vorn gehst. In der Mitte kommen Gegner von zwei Seiten.', 'Ist deine Welle beim gegnerischen Turm, hilf kurz auf einer Seite oder stell einen Ward.'],
  BOTTOM: ['Der letzte Treffer an Vasallen bringt dir sicheres Gold. Das zählt mehr als jeder gewagte Angriff.', 'Greif an, wenn dein Support vorn ist, und geh zurück, wenn er zurückgeht.', 'Greif im großen Kampf den Gegner an, den du aus sicherem Abstand erreichst. Meist ist das der vorderste.'],
  UTILITY: ['Lass deinem ADC die Vasallen und steh so, dass der Gegner nicht frei angreifen kann.', 'Stell früh einen Ward in den Fluss und einen in das Gebüsch auf der Lane.', 'Setz deine wichtigste Fähigkeit erst ein, wenn dein ADC nah genug zum Mitmachen ist.'],
};

// Wissensfragen neben der Taktikkarte: Fachwörter, Items, Champions und Drachenarten. Vieles entsteht aus den Spieldaten, damit es nach einem Patch weiter stimmt.
import { GRUBEN_INFO, ELEMENTE } from './gruben.ts';
import { minute, ort, zahl } from './format.ts';
import type { ItemDaten } from './items.ts';
import type { Schwere } from './koennen.ts';
import { PROFI_ITEMS } from './profifragen.ts';
import { totFuer } from './tod.ts';
import type { Champion, DrachenArt, Faehigkeit } from './typen.ts';
import type { Frage, Thema } from './schulfragen.ts';

export const WISSEN: { id: Thema; name: string }[] = [{ id: 'woerter', name: 'Fachwörter' }, { id: 'items', name: 'Items' }, { id: 'champs', name: 'Champions' }];
/** Fachwörter, die Spieler im Chat und in Videos ständig benutzen */
export const WOERTER: { id: string; name: string; text: string; stufe?: Schwere }[] = [
  { id: 'gank', name: 'Gank', text: 'Ein Überraschungsangriff auf eine Lane, meistens vom Jungler.' },
  { id: 'roam', name: 'Roaming', text: 'Du verlässt deine Lane, um woanders auf der Karte zu helfen.' },
  { id: 'freeze', name: 'Freeze', text: 'Du hältst die Vasallenwelle nah vor deinem Turm fest, damit dein Gegner weit vorkommen muss.' },
  { id: 'push', name: 'Push', text: 'Du besiegst die Vasallen schnell, damit deine Welle zum gegnerischen Turm läuft.' },
  { id: 'split', name: 'Splitpush', text: 'Einer greift allein eine Seitenlane an, während das Team woanders ist.' },
  { id: 'peel', name: 'Peel', text: 'Du hältst Gegner von deinem ADC oder Magier fern.' },
  { id: 'poke', name: 'Poke', text: 'Du triffst den Gegner immer wieder aus der Ferne, ohne richtig zu kämpfen.' },
  { id: 'engage', name: 'Engage', text: 'Du beginnst den Kampf, zum Beispiel mit einem Sprung oder einer Betäubung.' },
  { id: 'allin', name: 'All-in', text: 'Du setzt alles ein und kämpfst, bis einer besiegt ist.' },
  { id: 'trade', name: 'Trade', text: 'Ein kurzer Schlagabtausch auf der Lane. Danach gehen beide wieder auseinander.' },
  { id: 'dive', name: 'Tower Dive', text: 'Du greifst einen Gegner unter seinem eigenen Turm an.' },
  { id: 'kite', name: 'Kiten', text: 'Du greifst an, läufst ein Stück und greifst wieder an, damit dich niemand erreicht.' },
  { id: 'aoe', name: 'AoE', text: 'Schaden, der alle in einem Bereich trifft und nicht nur einen Gegner.' },
  { id: 'burst', name: 'Burst', text: 'Sehr viel Schaden in ganz kurzer Zeit.' },
  { id: 'snow', name: 'Snowball', text: 'Ein kleiner Vorsprung am Anfang wird immer größer.' },
  { id: 'feed', name: 'Feeden', text: 'Jemand stirbt so oft, dass der Gegner davon richtig stark wird.' },
  { id: 'ace', name: 'Ace', text: 'Alle fünf Gegner sind gleichzeitig besiegt.' },
  { id: 'wave', name: 'Wave Clear', text: 'Wie schnell ein Champion eine ganze Vasallenwelle besiegen kann.' },
  { id: 'back', name: 'Backdoor', text: 'Jemand greift heimlich die Basis an, während die Gegner woanders sind.' },
  { id: 'smite', name: 'Smite', text: 'Der Zauber des Junglers, der einem Monster auf einen Schlag viel Schaden macht.' },
  { id: 'ult', name: 'Ultimate', text: 'Die stärkste Fähigkeit eines Champions. Sie liegt auf der Taste R.' },
  { id: 'cd', name: 'Cooldown', text: 'Die Zeit, bis du eine Fähigkeit wieder benutzen kannst.' },
  { id: 'scale', name: 'Skalieren', text: 'Ein Champion ist am Anfang schwach und wird mit Items und Level immer stärker.' },
  { id: 'flank', name: 'Flanke', text: 'Du kommst im Kampf von der Seite oder von hinten statt von vorn.' },
  { id: 'slowpush', name: 'Slow Push', stufe: 3, text: 'Du baust über mehrere Wellen eine immer größere Gruppe Vasallen auf.' },
  { id: 'crash', name: 'Crash', stufe: 3, text: 'Deine ganze Welle läuft in den gegnerischen Turm und stirbt dort.' },
  { id: 'bounce', name: 'Bounce', stufe: 3, text: 'Nachdem deine Welle am Gegner-Turm gestorben ist, schiebt die nächste von selbst zurück zu dir.' },
  { id: 'prio', name: 'Prio', stufe: 3, text: 'Deine Welle ist vorn, deshalb kannst du die Lane vor deinem Gegner verlassen.' },
  { id: 'tempo', name: 'Tempo', stufe: 3, text: 'Du bist früher fertig als dein Gegner und nutzt diese Sekunden für den nächsten Schritt.' },
  { id: 'cross', name: 'Cross-Map', stufe: 3, text: 'Der Gegner holt etwas auf der einen Seite der Karte, ihr nehmt euch gleichzeitig etwas auf der anderen.' },
  { id: 'zoning', name: 'Zoning', stufe: 3, text: 'Du stehst so, dass sich der Gegner nicht mehr an seine Vasallen herantraut.' },
  { id: 'proxy', name: 'Proxy', stufe: 3, text: 'Du besiegst die Vasallen schon hinter dem gegnerischen Turm.' },
  { id: 'spike', name: 'Power Spike', stufe: 3, text: 'Ein Moment, ab dem ein Champion plötzlich viel stärker ist, etwa durch ein Item oder Level 6.' },
  { id: 'weak', name: 'Weakside', stufe: 3, text: 'Die Seite der Karte, auf der euer Jungler nicht hilft. Wer dort steht, spielt vorsichtig.' },
  { id: 'disengage', name: 'Disengage', stufe: 2, text: 'Du beendest einen Kampf, bevor er richtig anfängt, und ziehst dein Team heraus.' },
  { id: 'invade', name: 'Invade', stufe: 2, text: 'Ihr geht früh in den Dschungel der Gegner, um dort Lager oder Kills zu holen.' },
];
const LEER = { figuren: {} };
/** Fragen zu Items. Zahlen aus dem Wiki, Stand siehe REGELSTAND. */
const ITEMFRAGEN: Frage[] = [
  { id: 'i-heilung', thema: 'items', wissen: true, bild: { art: 'item', id: '3165' }, frage: 'Dein Gegner heilt sich ständig hoch. Welche Art Item hilft?', antworten: [{ text: 'Eins mit „Klaffende Wunden“' }, { text: 'Eins mit viel Lauftempo' }, { text: 'Eins mit viel Mana' }], warum: 'Klaffende Wunden senken seine Heilung um 40 %. Für Magier gibt es das Morellonomikon.', art: 'regel', quelle: 'wiki', szene: LEER },
  { id: 'i-wunden2', thema: 'items', wissen: true, bild: { art: 'item', id: '3075' }, frage: 'Zwei aus deinem Team haben schon „Klaffende Wunden“. Bringt ein drittes Item davon noch mehr?', antworten: [{ text: 'Nein, die Wirkung addiert sich nicht' }, { text: 'Ja, dann heilt er sich gar nicht mehr' }, { text: 'Ja, die Wirkung wird verdreifacht' }], warum: 'Es bleibt bei 40 % weniger Heilung. Kauf lieber etwas, das dich stärker macht.', art: 'regel', quelle: 'wiki', szene: LEER },
  { id: 'i-ruestung', thema: 'items', wissen: true, bild: { art: 'item', id: '3047' }, frage: 'Ein Zed macht dir viel normalen Schaden. Welcher Wert schützt dich?', antworten: [{ text: 'Rüstung' }, { text: 'Magieresistenz' }, { text: 'Mana' }], warum: 'Rüstung senkt normalen Schaden, Magieresistenz senkt magischen. Schau in der Punktetafel, wer dir am meisten wehtut.', art: 'regel', quelle: 'wiki', szene: LEER },
  { id: 'i-mr', thema: 'items', wissen: true, bild: { art: 'item', id: '3111' }, frage: 'Das gegnerische Team hat drei Magier. Welcher Wert schützt dich?', antworten: [{ text: 'Magieresistenz' }, { text: 'Rüstung' }, { text: 'Angriffstempo' }], warum: 'Magier machen fast immer magischen Schaden. Merkurs Schuhe helfen früh und lassen dich kürzer betäubt sein.', art: 'regel', quelle: 'wiki', szene: LEER },
  { id: 'i-durchdringung', thema: 'items', wissen: true, bild: { art: 'item', id: '3036' }, frage: 'Der gegnerische Tank hat sehr viel Rüstung. Was brauchst du als ADC?', antworten: [{ text: 'Rüstungsdurchdringung' }, { text: 'Mehr Mana' }, { text: 'Mehr Lauftempo' }], warum: 'Sie übergeht einen Teil seiner Rüstung. Lord Dominiks Grüße bringt 35 % davon.', art: 'regel', quelle: 'wiki', szene: LEER },
  { id: 'i-leerenstab', thema: 'items', wissen: true, bild: { art: 'item', id: '3135' }, frage: 'Als Magier machst du kaum noch Schaden, weil alle Magieresistenz haben. Was hilft?', antworten: [{ text: 'Magiedurchdringung' }, { text: 'Chance auf kritische Treffer' }, { text: 'Rüstung' }], warum: 'Der Leerenstab übergeht 40 % der Magieresistenz. Er lohnt sich, sobald die Gegner welche kaufen.', art: 'regel', quelle: 'wiki', szene: LEER },
  { id: 'i-zhonya', thema: 'items', wissen: true, bild: { art: 'item', id: '3157' }, frage: 'Was passiert, wenn du Zhonyas Stundenglas benutzt?', antworten: [{ text: 'Du bist 2,5 Sekunden unverwundbar, kannst aber nichts tun' }, { text: 'Du heilst dich ganz' }, { text: 'Du springst nach vorn' }], warum: 'Es ist gut, wenn alle auf dich losgehen. Benutz es, wenn dein Team schon nah ist und dir danach hilft.', art: 'regel', quelle: 'wiki', szene: LEER },
  { id: 'i-engel', thema: 'items', wissen: true, bild: { art: 'item', id: '3026' }, frage: 'Was macht der Schutzengel?', antworten: [{ text: 'Er belebt dich einmal wieder, wenn du stirbst' }, { text: 'Er gibt dir Flügel und mehr Tempo' }, { text: 'Er heilt dein ganzes Team' }], warum: 'Nach 4 Sekunden stehst du mit einem Teil deines Lebens wieder da. Danach muss er lange aufladen.', art: 'regel', quelle: 'wiki', szene: LEER },
  { id: 'i-schleier', thema: 'items', wissen: true, bild: { art: 'item', id: '3102' }, frage: 'Was macht der Schleier der Todesfee?', antworten: [{ text: 'Er fängt eine gegnerische Fähigkeit ab' }, { text: 'Er macht dich unsichtbar' }, { text: 'Er zeigt dir alle Gegner' }], warum: 'Der Schild hält genau eine Fähigkeit auf. Gut gegen Champions, die dich mit einem Treffer festhalten.', art: 'regel', quelle: 'wiki', szene: LEER },
  { id: 'i-todeshaube', thema: 'items', wissen: true, bild: { art: 'item', id: '3089' }, frage: 'Für wen ist Rabadons Todeshaube gemacht?', antworten: [{ text: 'Für Magier' }, { text: 'Für ADCs' }, { text: 'Für Tanks' }], warum: 'Sie erhöht die gesamte Fähigkeitsstärke um 30 %. Am meisten bringt sie, wenn du schon andere Magier-Items hast.', art: 'regel', quelle: 'wiki', szene: LEER },
  { id: 'i-randuin', thema: 'items', wissen: true, bild: { art: 'item', id: '3143' }, frage: 'Der gegnerische ADC trifft dich ständig kritisch. Was hilft dir als Tank?', antworten: [{ text: 'Randuins Omen' }, { text: 'Rabadons Todeshaube' }, { text: 'Dorans Ring' }], warum: 'Mit Randuins Omen bekommst du 30 % weniger Schaden durch kritische Treffer. Dazu gibt es viel Rüstung.', art: 'regel', quelle: 'wiki', szene: LEER },
  { id: 'i-start-magier', thema: 'items', wissen: true, bild: { art: 'item', id: '1056' }, frage: 'Womit startest du als Magier am besten auf der Lane?', antworten: [{ text: 'Mit Dorans Ring' }, { text: 'Mit einem Kontroll-Auge' }, { text: 'Mit Stiefeln allein' }], warum: 'Er gibt dir Fähigkeitsstärke und Leben. Für die ersten Minuten reicht das gut.', art: 'rat', quelle: 'wiki', szene: LEER },
  { id: 'i-start-adc', thema: 'items', wissen: true, bild: { art: 'item', id: '1055' }, frage: 'Womit startest du als ADC am besten auf der Lane?', antworten: [{ text: 'Mit Dorans Klinge' }, { text: 'Mit Dorans Ring' }, { text: 'Ohne Item' }], warum: 'Sie gibt dir Angriffsschaden und Leben, und deine Treffer heilen dich ein wenig.', art: 'rat', quelle: 'wiki', szene: LEER },
  { id: 'i-kontroll', thema: 'items', wissen: true, bild: { art: 'item', id: '2055' }, frage: 'Was kostet ein Kontroll-Auge, also ein Control Ward?', antworten: [{ text: '75 Gold' }, { text: '300 Gold' }, { text: 'Nichts' }], warum: 'Vier Nahkampf-Vasallen bringen schon mehr. Nimm bei jedem Einkauf eins mit.', art: 'regel', quelle: 'wiki', szene: LEER },
  { id: 'i-teile', thema: 'items', wissen: true, bild: { art: 'item', id: '6655' }, frage: 'Dein großes Item kostet noch zu viel. Was machst du mit 1.000 Gold in der Basis?', antworten: [{ text: 'Schon ein Teil davon kaufen' }, { text: 'Alles sparen und zurücklaufen' }, { text: 'Fünf Heiltränke kaufen' }], warum: 'Große Items bestehen aus kleineren Teilen. Jedes Teil macht dich sofort stärker.', art: 'rat', quelle: 'wiki', szene: LEER },
  { id: 'i-stiefel', thema: 'items', wissen: true, bild: { art: 'item', id: '3158' }, frage: 'Warum kauft fast jeder Stiefel?', antworten: [{ text: 'Man läuft schneller und weicht leichter aus' }, { text: 'Man bekommt mehr XP' }, { text: 'Man macht doppelten Schaden' }], warum: 'Schneller sein hilft beim Fliehen, beim Jagen und auf dem Weg zum Drachen. Du kannst nur ein Paar tragen.', art: 'rat', quelle: 'wiki', szene: LEER },
  { id: 'i-solari', thema: 'items', wissen: true, bild: { art: 'item', id: '3190' }, frage: 'Was macht das Amulett der eisernen Solari?', antworten: [{ text: 'Es gibt Verbündeten in deiner Nähe einen Schild' }, { text: 'Es macht nur dich stärker' }, { text: 'Es stellt einen Ward auf' }], warum: 'Benutz es, bevor der große Schaden kommt. Vor allem Supports und Tanks bauen es.', art: 'regel', quelle: 'wiki', szene: LEER },
  { id: 'i-build', thema: 'items', wissen: true, bild: { art: 'item', id: '3078' }, frage: 'Wann änderst du deinen gewohnten Bau?', antworten: [{ text: 'Wenn die Gegner etwas haben, gegen das er nicht hilft' }, { text: 'Nie, der Plan steht fest' }, { text: 'In jedem Spiel zufällig' }], warum: 'Viel Heilung, viel Rüstung oder drei Magier sind gute Gründe. Schau dafür kurz in die Punktetafel.', art: 'rat', quelle: 'wiki', szene: LEER },
  { id: 'i3-schilde', thema: 'items', stufe: 3, wissen: true, bild: { art: 'item', id: '6695' }, frage: 'Die Gegner haben zwei Supports mit starken Schilden. Welches Item hilft einem Assassinen dagegen?', antworten: [{ text: 'Giftzahn der Schlange' }, { text: 'Saum der Nacht' }, { text: 'Seryldas Bitterkeit' }], warum: 'Er schwächt alle Schilde der Gegner, die du triffst. Saum der Nacht schützt nur dich selbst.', art: 'regel', quelle: 'wiki', szene: LEER },
  { id: 'i3-befreien', thema: 'items', stufe: 3, wissen: true, bild: { art: 'item', id: '3139' }, frage: 'Du bist ADC und wirst in jedem Kampf betäubt. Mit welchem Item befreist du dich selbst?', antworten: [{ text: 'Flinker Krummsäbel' }, { text: 'Schutzengel' }, { text: 'Sterbliche Mahnung' }], warum: 'Du löst ihn selbst aus, und er entfernt Betäubungen sofort. Nur gegen Hochschleudern hilft er nicht.', art: 'regel', quelle: 'wiki', szene: LEER },
  { id: 'i3-mikael', thema: 'items', stufe: 3, wissen: true, bild: { art: 'item', id: '3222' }, frage: 'Mit welchem Item befreist du einen Mitspieler aus einer Betäubung?', antworten: [{ text: 'Mikaels Segen' }, { text: 'Thymiaterion' }, { text: 'Amulett der eisernen Solari' }], warum: 'Es wirkt auf einen Verbündeten und heilt ihn dazu. Gegen Hochschleudern und Unterdrückung hilft es nicht.', art: 'regel', quelle: 'wiki', szene: LEER },
  { id: 'i3-leben', thema: 'items', stufe: 3, wissen: true, bild: { art: 'item', id: '3153' }, frage: 'Ein Tank hat sehr viel Leben, aber kaum Rüstung. Welches Item trifft ihn als ADC am härtesten?', antworten: [{ text: 'Klinge des gestürzten Königs' }, { text: 'Sterbliche Mahnung' }, { text: 'Flinker Krummsäbel' }], warum: 'Jeder Angriff zieht einen Anteil seines aktuellen Lebens ab. Rüstungsdurchdringung bringt wenig, wenn er kaum Rüstung hat.', art: 'regel', quelle: 'wiki', szene: LEER },
  { id: 'i3-beil', thema: 'items', stufe: 3, wissen: true, bild: { art: 'item', id: '3071' }, frage: 'Euer Team macht fast nur normalen Schaden. Welches Item senkt die Rüstung eines Gegners für euch alle?', antworten: [{ text: 'Schwarzes Beil' }, { text: 'Lord Dominiks Grüße' }, { text: 'Seryldas Bitterkeit' }], warum: 'Es verringert die Rüstung selbst, bis zu fünfmal um 6 %. Die anderen beiden wirken nur auf deinen eigenen Schaden.', art: 'regel', quelle: 'wiki', szene: LEER },
  { id: 'i3-tempo', thema: 'items', stufe: 3, wissen: true, bild: { art: 'item', id: '3110' }, frage: 'Drei Gegner leben von schnellen normalen Angriffen. Welches Item bremst ihr Angriffstempo?', antworten: [{ text: 'Gefrorenes Herz' }, { text: 'Randuins Omen' }, { text: 'Dornenpanzer' }], warum: 'Alle Gegner in deiner Nähe greifen 20 % langsamer an. Randuins Omen hilft gegen kritische Treffer, der Dornenpanzer gegen Heilung.', art: 'regel', quelle: 'wiki', szene: LEER },
  { id: 'i3-schlund', thema: 'items', stufe: 3, wissen: true, bild: { art: 'item', id: '3156' }, frage: 'Ein Magier besiegt dich als Kämpfer immer mit einer Combo. Welches Item gibt dir einen Schild nur gegen magischen Schaden?', antworten: [{ text: 'Schlund von Malmortius' }, { text: 'Steraks Pegel' }, { text: 'Tanz des Todes' }], warum: 'Der Schild kommt, sobald magischer Schaden dein Leben unter 30 % drückt. Dazu gibt es Magieresistenz.', art: 'regel', quelle: 'wiki', szene: LEER },
  { id: 'i3-liandry', thema: 'items', stufe: 3, wissen: true, bild: { art: 'item', id: '6653' }, frage: 'Zwei Gegner sind Tanks mit sehr viel Leben. Welches Item passt als Magier?', antworten: [{ text: 'Liandrys Qual' }, { text: 'Sturmblitz' }, { text: 'Schattenflamme' }], warum: 'Es brennt mit einem Anteil des maximalen Lebens. Schattenflamme ist für Ziele mit wenig Leben gemacht. Sturmblitz löst aus, wenn du in 2,5 Sekunden 25 % des maximalen Lebens als Schaden machst, das klappt bei Tanks selten.', art: 'regel', quelle: 'wiki', szene: LEER },
  ...PROFI_ITEMS,
];
/** Was ein Wert bringt. Erkannt wird er am Namen in den Itemdaten, deutsch oder englisch. */
const WERTE: { de: string; en: string; nutzen: string }[] = [
  { de: 'Angriffsschaden', en: 'Attack Damage', nutzen: 'Damit treffen deine normalen Angriffe härter.' },
  { de: 'Fähigkeitsstärke', en: 'Ability Power', nutzen: 'Damit werden Fähigkeiten von Magiern stärker.' },
  { de: 'Rüstung', en: 'Armor', nutzen: 'Rüstung schützt dich vor normalem Schaden.' },
  { de: 'Magieresistenz', en: 'Magic Resist', nutzen: 'Magieresistenz schützt dich vor magischem Schaden.' },
  { de: 'Leben', en: 'Health', nutzen: 'Mit mehr Leben hältst du länger durch.' },
  { de: 'Angriffstempo', en: 'Attack Speed', nutzen: 'Damit greifst du schneller hintereinander an.' },
  { de: 'Chance auf kritische Treffer', en: 'Critical Strike Chance', nutzen: 'Kritische Treffer machen viel mehr Schaden als normale.' },
  { de: 'Lebensraub', en: 'Life Steal', nutzen: 'Lebensraub heilt dich, wenn du angreifst.' },
  { de: 'Fähigkeitstempo', en: 'Ability Haste', nutzen: 'Damit kannst du deine Fähigkeiten öfter benutzen.' },
];
/** Bekannte Items der Kluft, nach deren wichtigstem Wert sich fragen lässt */
const BEKANNT = [3157, 3165, 3036, 3075, 3089, 3065, 3143, 3026, 3102, 3031, 3072, 3153, 3135, 3071, 3074, 3083, 3084, 3068, 3110, 3100, 3115, 3116, 4645, 6653, 6655, 3046, 3085, 3033, 3091, 6676, 3142, 3748, 6333, 3161, 3742, 2504, 4401, 3047, 3111, 3006];
/** Bei diesen Champions hängt die Schadensart stark vom Bau ab, dazu gibt es keine Frage. */
const UNKLAR = new Set(['Udyr', 'Shyvana', 'Kayle', 'Varus', 'Twitch', 'Smolder', 'Kayn', 'Gwen']);
type Zufall = () => number;
const zieh = <X>(l: X[], n: number, r: Zufall): X[] => { const a = [...l], aus: X[] = []; while (a.length && aus.length < n) aus.push(a.splice(Math.floor(r() * a.length), 1)[0]); return aus; };

export function woerterFragen(glossar: { id: string; name: string; text: string }[], r: Zufall = Math.random): Frage[] {
  // Begriffe, deren Erklärung den Namen schon verrät, taugen nicht als Frage.
  const alle: typeof WOERTER = [...WOERTER, ...glossar.filter((b) => !['unsicher', 'ward', 'cs', 'kb', 'cc', 'objectives', 'seite', 'lane'].includes(b.id) && !b.text.toLowerCase().includes(b.name.toLowerCase()))];
  return alle.map((w) => ({ id: `w-${w.id}`, thema: 'woerter', wissen: true, frage: 'Welches Wort passt dazu?', satz: w.text, ...(w.stufe && { stufe: w.stufe }), antworten: [w, ...zieh(alle.filter((x) => x !== w && (w.stufe !== 3 || x.stufe === 3)), 2, r)].map((x) => ({ text: x.name })), warum: `${w.name}: ${w.text}`, art: 'regel', quelle: 'wiki', szene: LEER }));
}
export function itemFragen(d: ItemDaten | null, r: Zufall = Math.random): Frage[] {
  const aus = d ? ITEMFRAGEN.filter((f) => d.items[f.bild!.id]) : ITEMFRAGEN.map((f) => ({ ...f, bild: undefined }));
  for (const id of d ? BEKANNT : []) {
    const i = d!.items[id]; if (!i) continue; const namen = i.werte.map((w) => w.replace(/^[\d.,]+\s?%?\s?/, '')), hat = WERTE.filter((w) => namen.includes(w.de) || namen.includes(w.en)), erster = WERTE.find((w) => namen[0] === w.de || namen[0] === w.en), falsch = WERTE.filter((w) => !hat.includes(w)); if (!erster || falsch.length < 2) continue;
    aus.push({ id: `i-wert-${id}`, thema: 'items', wissen: true, kern: `i-wert-${erster.de}`, bild: { art: 'item', id: String(id) }, frage: `Was gibt dir ${i.name}?`, antworten: [erster, ...zieh(falsch, 2, r)].map((w) => ({ text: w.de })), warum: `${erster.nutzen} Das Item kostet ${zahl(i.gold)} Gold.`, art: 'regel', quelle: 'wiki', szene: LEER });
  }
  return aus;
}
/** Abklingzeit der Ultimate auf Level 6. 0, wenn sie aus der Reihe fällt, zum Beispiel bei Verwandlungen. */
const ult6 = (c: Champion) => { const a = c.faehigkeiten.find((f) => f.taste === 'R')?.abklingzeit ?? []; return a.length === 3 && a[0] >= 60 ? a[0] : 0; };
/** Ihre Reichweite wechselt oder wächst im Spiel, dazu gibt es keine Frage. */
const WECHSELT = new Set('jinx,tristana,twitch,kogmaw,aphelios,kayle,jayce,senna,smolder,kindred,zeri,twistedfate,azir'.split(','));
/** Zu jedem Champion mehrere Fragen, von Name und Schadensart bis zum Rechnen mit Abklingzeiten. `satz` liefert die Beschreibung in der Sprache der App. */
export function championFragen(champions: Record<string, Champion>, ids: string[], satz: (id: string, f: Faehigkeit) => string, r: Zufall = Math.random): Frage[] {
  const alle = Object.values(champions), taste = (f: Faehigkeit) => ({ text: `${f.taste === 'P' ? (ort.en ? 'Passive' : 'Passiv') : f.taste}: ${f.name}` });
  return ids.flatMap((id): Frage[] => {
    const c = champions[id]; if (!c) return []; const aus: Frage[] = [], bild = { art: 'champ' as const, id }, gemein = { thema: 'champs' as const, wissen: true as const, bild, art: 'regel' as const, quelle: 'wiki' as const, szene: LEER };
    const aehnlich = alle.filter((x) => x.id !== id && x.klassen[0] === c.klassen[0]); if (aehnlich.length >= 2) aus.push({ ...gemein, id: `c-name-${id}`, kern: 'c-name', roh: true, frage: 'Wie heißt dieser Champion?', antworten: [c, ...zieh(aehnlich, 2, r)].map((x) => ({ text: x.name })), warum: `Das ist ${c.name}.` });
    if (!UNKLAR.has(id) && (c.schaden === 'magisch' ? c.klassen.includes('Mage') : c.schaden === 'physisch' && c.klassen.some((k) => ['Marksman', 'Assassin', 'Fighter'].includes(k)))) {
      const m = c.schaden === 'magisch'; aus.push({ ...gemein, id: `c-schaden-${id}`, kern: 'c-schaden', frage: `Welchen Schaden macht ${c.name} vor allem?`, antworten: [{ text: m ? 'Magischen Schaden' : 'Normalen Schaden' }, { text: m ? 'Normalen Schaden' : 'Magischen Schaden' }, { text: 'Gar keinen Schaden' }], warum: m ? 'Dagegen hilft Magieresistenz, zum Beispiel aus Merkurs Schuhen.' : 'Dagegen hilft Rüstung, zum Beispiel aus Beschichteten Stahlkappen.' }); }
    // Nur Fähigkeiten, deren Beschreibung weder den Namen noch die Taste verrät
    const klar = c.faehigkeiten.length >= 4 ? c.faehigkeiten.filter((f) => { const t = satz(id, f); return !!t && !t.toLowerCase().includes(f.name.toLowerCase()) && !new RegExp(`\\b${f.taste}\\b`).test(t); }) : [];
    for (const f of klar) { const sek = f.abklingzeit[0]; aus.push({ ...gemein, id: `c-kann-${id}-${f.taste}`, kern: `c-kann-${id}`, roh: true, frage: `Welche Fähigkeit von ${c.name} ist das?`, zitat: satz(id, f), antworten: [f, ...zieh(c.faehigkeiten.filter((x) => x.taste !== f.taste), 2, r)].map(taste), warum: f.taste === 'P' ? 'Eine passive Fähigkeit wirkt von selbst, ohne dass du eine Taste drückst.' : sek > 1 ? `Am Anfang ist sie ${Math.round(sek)} Sekunden lang weg, wenn sie benutzt wurde.` : 'Merk dir das Bild, dann erkennst du sie im Kampf sofort.' }); }
    // Schwere Fragen für alle, denen Namen und Schadensarten zu leicht sind. Die Zeiten stehen in den Spieldaten.
    const sek = ult6(c), auf5 = (n: number) => Math.round(n / 5) * 5;
    if (sek) {
      const ult = c.faehigkeiten.find((f) => f.taste === 'R')!;
      aus.push({ ...gemein, id: `c-ult-${id}`, kern: 'c-ult', stufe: 4, frage: `Wie lange ist die Ultimate von ${c.name} auf Level 6 weg?`, antworten: [sek, ...zieh([auf5(sek * 0.55), auf5(sek * 0.75), auf5(sek * 1.3), auf5(sek * 1.55)], 3, r)].map((n) => ({ text: `${zahl(n)} Sekunden` })), warum: `Auf Level 16 sind es nur noch ${zahl(ult.abklingzeit[2])} Sekunden. Merk dir nach dem Kampf die Uhrzeit, dann weißt du, wann sie wieder droht.` });
      const t = 420 + Math.floor(r() * 24) * 10;
      aus.push({ ...gemein, id: `c-uhr-${id}`, kern: 'c-uhr', stufe: 5, frage: `${c.name} benutzt bei ${minute(t)} auf Level 6 die Ultimate. Ab wann rechnest du wieder mit ihr?`, antworten: [sek, ...zieh([auf5(sek * 0.5), auf5(sek * 0.72), auf5(sek * 1.35), auf5(sek * 1.65)], 3, r)].map((n) => ({ text: `Ab ${minute(t + n)}` })), warum: `Sie ist ${zahl(sek)} Sekunden lang weg. Bis dahin könnt ihr einen Kampf suchen, den ${c.name} sonst entscheidet.` });
      const tempo = [20, 25, 30, 40, 50, 60][Math.floor(r() * 6)], mit = (h: number) => Math.round((sek * 100) / (100 + h)), falsch = [...new Set([Math.round(sek * (1 - tempo / 100)), sek - tempo, mit(tempo / 2), mit(tempo * 2.2), mit(tempo * 3.5)])].filter((n) => Math.abs(n - mit(tempo)) >= 3);
      const eng = falsch.filter((n, i) => falsch.slice(0, i).every((x) => Math.abs(x - n) >= 2)); if (eng.length >= 3) aus.push({ ...gemein, id: `c-tempo-${id}`, kern: 'c-tempo', stufe: 4, frage: `Die Ultimate von ${c.name} braucht auf Level 6 normal ${zahl(sek)} Sekunden. Wie lange sind es mit ${tempo} Fähigkeitstempo?`, antworten: [mit(tempo), ...eng.slice(0, 3)].map((n) => ({ text: `Rund ${zahl(n)} Sekunden` })), warum: `Teile die Zeit durch ${zahl(1 + tempo / 100, tempo % 10 ? 2 : 1)}. Fähigkeitstempo ist also kein Prozentwert, den man einfach abzieht.` });
      const spaeter = alle.filter((x) => x.id !== id && ult6(x) >= sek + 20); if (spaeter.length >= 3 && sek <= 110) aus.push({ ...gemein, bild: undefined, id: `c-erst-${id}`, kern: 'c-erst', roh: true, stufe: 4, frage: 'Alle vier haben auf Level 6 gerade ihre Ultimate benutzt. Wer hat sie zuerst wieder?', antworten: [c, ...zieh(spaeter, 3, r)].map((x) => ({ text: x.name })), warum: `${c.name} braucht nur ${zahl(sek)} Sekunden, die anderen mindestens 20 mehr. Solche Champions kämpfen gern früh ein zweites Mal.` });
    }
    const weit = (x: Champion) => x.klassen[0] === 'Marksman' && x.reichweite >= 400 && !WECHSELT.has(x.id.toLowerCase()), kurz = weit(c) ? alle.filter((x) => weit(x) && x.reichweite <= c.reichweite - 50) : [];
    if (kurz.length >= 3) aus.push({ ...gemein, bild: undefined, id: `c-weit-${id}`, kern: 'c-weit', roh: true, stufe: 4, frage: 'Wer trifft mit normalen Angriffen aus der größten Entfernung?', antworten: [c, ...zieh(kurz, 3, r)].map((x) => ({ text: x.name })), warum: `${c.name} trifft aus ${zahl(c.reichweite)} Einheiten. Gegen so jemanden gewinnst du auf der Lane keinen langen Schlagabtausch aus der Ferne.` });
    const grund = c.faehigkeiten.filter((f) => ['Q', 'W', 'E'].includes(f.taste) && f.abklingzeit[0] > 1), lang = [...grund].sort((a, b) => b.abklingzeit[0] - a.abklingzeit[0]);
    if (grund.length === 3 && lang[0].abklingzeit[0] - lang[1].abklingzeit[0] >= 3) aus.push({ ...gemein, id: `c-lang-${id}`, kern: 'c-lang', roh: true, stufe: 4, frage: `Welche Fähigkeit von ${c.name} ist auf der Lane am längsten weg, wenn sie benutzt wurde?`, antworten: lang.map(taste), warum: `Am Anfang ${zahl(Math.round(lang[0].abklingzeit[0]))} Sekunden lang. Das ist dein Zeitfenster für einen Angriff.` });
    return aus;
  });
}
/** Was sich auf der Karte ändert, sobald die Drachenart feststeht */
const KARTE: Partial<Record<DrachenArt, string>> = {
  feuer: 'Am Eingang zum Drachen verschwinden Mauern.', berg: 'Im Dschungel und am Drachen stehen neue Felsen.', ozean: 'Im Dschungel wachsen größere und neue Büsche.',
  wolke: 'Im Dschungel gibt es Zonen, in denen du schneller läufst.', hextech: 'Tore bringen dich schnell quer über die Karte.', chemtech: 'Die Pflanzen im Dschungel wirken stärker.' };
/** Zu welchem Team welcher Drache am besten passt */
const PASST: Partial<Record<DrachenArt, [string, string]>> = {
  feuer: ['Euer Team lebt davon, Gegner mit viel Schaden auf einmal zu besiegen.', 'Er erhöht direkt euren Schaden. Wer schnell besiegt, will genau das.'],
  berg: ['Bei euch spielen drei Tanks mit viel Rüstung und Magieresistenz.', 'Der Bonus rechnet mit dem, was ihr schon habt. Je mehr Rüstung, desto mehr kommt dazu.'],
  ozean: ['Ihr trefft lange aus der Ferne und werdet dabei selbst getroffen.', 'Ihr bekommt zwischen den Treffern Leben zurück und könnt länger bleiben als die Gegner.'],
  wolke: ['Ihr wollt ständig auf einer anderen Seite der Karte in Überzahl sein.', 'Mit mehr Lauftempo seid ihr zuerst da. Im Kampf selbst hilft er am wenigsten.'],
  hextech: ['Euer ADC und euer Magier wollen schneller angreifen und öfter Fähigkeiten benutzen.', 'Er gibt beides zusammen: Angriffstempo und Fähigkeitstempo.'],
  chemtech: ['Euer Support heilt viel, und die Gegner haben viele Betäubungen.', 'Heilungen werden stärker, und Betäubungen halten kürzer.'] };
/** Was die sechs Drachenarten bringen und was ein Team daraus macht. Texte und Zahlen aus gruben.ts. */
export function drachenFragen(r: Zufall = Math.random): Frage[] {
  return ELEMENTE.flatMap((e): Frage[] => { const i = GRUBEN_INFO[e], andere = ELEMENTE.filter((x) => x !== e), ohne = { thema: 'ziele' as const, wissen: true as const, art: 'regel' as const, quelle: 'wiki' as const, szene: LEER }, gemein = { ...ohne, bild: { art: 'grube' as const, id: e } }; return [
    { ...gemein, id: `d-bonus-${e}`, kern: 'd-bonus', stufe: 2, frage: `Was bekommt dein Team, wenn ihr diesen Drachen besiegt: ${i.name}?`, antworten: [e, ...zieh(andere, 2, r)].map((x) => ({ text: GRUBEN_INFO[x].bringt })), warum: 'Der Bonus gilt für alle fünf und bleibt bis zum Ende des Spiels.' },
    { ...gemein, id: `d-seele-${e}`, kern: 'd-seele', stufe: 3, frage: `Ihr habt vier Drachen. Was bringt euch diese Drachenseele: ${i.name}?`, antworten: [e, ...zieh(andere, 3, r)].map((x) => ({ text: GRUBEN_INFO[x].mehr! })), warum: 'Die Drachenseele bekommt nur das Team, das zuerst vier Drachen besiegt. Oft entscheidet sie das Spiel.' },
    { ...gemein, id: `d-karte-${e}`, kern: 'd-karte', stufe: 4, frage: `Ab dem dritten Drachen steht die Art fest: ${i.name}. Was ändert sich auf der Karte?`, antworten: [e, ...zieh(andere, 3, r)].map((x) => ({ text: KARTE[x]! })), warum: 'Das gilt bis zum Ende des Spiels. Schau dir die neuen Wege an, bevor ihr das nächste Mal dort kämpft.' },
    { ...ohne, id: `d-passt-${e}`, kern: 'd-passt', stufe: 3, art: 'rat', frage: 'Welcher Drache hilft diesem Team am meisten?', satz: PASST[e]![0], antworten: [e, ...zieh(andere, 3, r)].map((x) => ({ text: GRUBEN_INFO[x].name })), warum: PASST[e]![1] }]; });
}
/** Fragen zum Rechnen, jedes Mal mit anderen Zahlen. So gehen die schweren Fragen nie aus. */
export function rechenFragen(r: Zufall = Math.random): Frage[] {
  const aus: Frage[] = [], gemein = { wissen: true as const, art: 'regel' as const, quelle: 'wiki' as const, szene: LEER }, eins = <X>(l: X[]) => l[Math.floor(r() * l.length)];
  for (const min of [16, 20, 24, 28, 32, 36, 40]) for (const level of [11, 13, 15, 17]) {
    if (level < min / 2.6 || level > min * 0.8) continue; const auf5 = (n: number) => Math.round(n / 5) * 5, tot = auf5(totFuer(level, min * 60)); aus.push({ ...gemein, thema: 'kampf', id: `g-tod-${min}-${level}`, kern: 'g-tod', stufe: 4, frage: `Minute ${min}: Ein Gegner auf Level ${level} stirbt. Wie lange ist er ungefähr weg?`, antworten: [tot, ...zieh([auf5(tot * 0.45), auf5(tot * 0.7), auf5(tot * 1.35), auf5(tot * 1.7)], 3, r)].map((n) => ({ text: `Rund ${zahl(n)} Sekunden` })), warum: 'So lange seid ihr in Überzahl. Entscheide sofort, ob das für einen Turm, den Drachen oder den Baron reicht.' }); }
  for (const a of [480, 615, 750, 890, 1025, 1170]) for (const schuh of [false, true]) {
    const t = a + Math.floor(r() * 9) * 5, d = schuh ? 273 : 300; aus.push({ ...gemein, thema: 'lane', id: `g-blitz-${a}-${schuh ? 1 : 0}`, kern: 'g-blitz', stufe: schuh ? 5 : 3, frage: schuh ? `Dein Gegner trägt Ionische Stiefel und benutzt bei ${minute(t)} „Blitz“. Ab wann hat er ihn wieder?` : `Dein Gegner benutzt bei ${minute(t)} „Blitz“. Ab wann hat er ihn wieder?`,
      antworten: [d, ...(schuh ? [300, 240, 200] : [240, 360, 180])].map((n) => ({ text: `Ab ${minute(t + n)}` })), warum: schuh ? 'Die Schuhe geben 10 Tempo für Beschwörerzauber. Aus 300 Sekunden werden so 273.' : 'Blitz braucht 5 Minuten. Schreib dir die Zeit kurz in den Chat, dann weiß auch dein Jungler Bescheid.' }); }
  for (const ruest of [50, 60, 80, 100, 120, 150, 200, 250, 300]) {
    const an = (x: number) => Math.round(100000 / (100 + x)), auf10 = (n: number) => Math.round(n / 10) * 10, w = auf10(an(ruest)), falsch = [...new Set([auf10(Math.max(80, 1000 - ruest * 2)), auf10(w * 0.7), auf10(w * 1.3), auf10(w * 0.5)])].filter((n) => Math.abs(n - w) >= 40);
    aus.push({ ...gemein, thema: 'items', id: `g-ruest-${ruest}`, kern: 'g-ruest', stufe: 5, frage: `Ein Gegner hat ${ruest} Rüstung. Du machst 1.000 normalen Schaden ohne Durchdringung. Wie viel kommt an?`, antworten: [w, ...falsch.slice(0, 3)].map((n) => ({ text: `Rund ${zahl(n)}` })), warum: '100 Rüstung halbieren den Schaden, bei 300 kommt nur noch ein Viertel an. Deshalb lohnt sich Durchdringung gegen Tanks so sehr.' }); }
  for (const ruest of [120, 150, 200, 250, 300]) {
    const mit = (x: number) => Math.round(1000 / (1 + x / 100) / 10) * 10, w = mit(ruest * 0.65), vor = mit(ruest), l = [...new Set([mit(ruest * 0.82), mit(ruest * 0.4), Math.round(vor * 1.02 / 10) * 10])].filter((n) => Math.abs(n - w) >= 30); if (l.length < 3) continue;
    aus.push({ ...gemein, thema: 'items', bild: { art: 'item', id: '3036' }, id: `g-durch-${ruest}`, kern: 'g-durch', stufe: 5, frage: `Ein Tank hat ${ruest} Rüstung. Von 1.000 Schaden kommen rund ${zahl(vor)} an. Wie viel sind es mit 35 % Rüstungsdurchdringung?`, antworten: [w, ...l].map((n) => ({ text: `Rund ${zahl(n)}` })), warum: `Für dich zählt er dann nur noch als Ziel mit ${zahl(Math.round(ruest * 0.65))} Rüstung. Je mehr Rüstung er kauft, desto mehr bringt dir das Item.` }); }
  for (const [min, level] of [[22, 12], [24, 14], [27, 15], [29, 14], [31, 16], [34, 17], [37, 18]]) {
    const t = min * 60 + Math.floor(r() * 10) * 5, d = Math.round(totFuer(level, t) / 5) * 5, m = (x: number) => minute(t + Math.round((d * x) / 5) * 5); aus.push({ ...gemein, thema: 'kampf', id: `g-zurueck-${min}`, kern: 'g-zurueck', stufe: 5, frage: `Ein Gegner auf Level ${level} stirbt bei ${minute(t)}. Bis wann fehlt er ungefähr?`, antworten: [1, 0.5, 1.4, 1.8].map((x) => ({ text: `Bis ${m(x)}` })), warum: `Er ist rund ${zahl(d)} Sekunden weg. Zieh die Zeit für den Weg ab, dann weißt du, was ihr bis dahin noch schafft.` }); }
  for (const a of [600, 780, 960, 1140, 1290]) {
    const t = a + Math.floor(r() * 6) * 10, weg = eins([20, 25, 30]), d = 8 + weg + 30; aus.push({ ...gemein, art: 'rat', quelle: 'erfahrung', thema: 'ziele', id: `g-rueck-${a}`, kern: 'g-rueck', stufe: 5, frage: `Der Drache kommt bei ${minute(t)}. Dein Weg aus der Basis dauert ${weg} Sekunden, und du willst 30 Sekunden vorher dort sein. Wann startest du spätestens den Rückruf?`, antworten: [d, d - 30, d - 8, d + 30].map((n) => ({ text: `Bei ${minute(t - n)}` })), warum: `8 Sekunden Rückruf, ${weg} Sekunden Weg und 30 Sekunden Vorsprung. Fürs Einkaufen brauchst du noch ein paar Sekunden mehr.` }); }
  for (const a of [330, 365, 410, 455, 500, 560, 615]) {
    const t = a + Math.floor(r() * 5) * 5, m = eins([2, 3]); aus.push({ ...gemein, thema: 'ziele', id: `g-drache-${a}`, kern: 'g-drache', stufe: 4, frage: `Der erste Drache fällt bei ${minute(t)}. Jeder weitere fällt, sobald er erscheint. Wann kommt frühestens Nummer ${m + 1}?`, antworten: [m, m - 0.5, m + 0.5, m + 1].map((n) => ({ text: `Bei ${minute(t + n * 300)}` })), warum: 'Zwischen zwei Drachen liegen immer 5 Minuten. Plane Rückruf und Wellen danach, nicht erst, wenn er da ist.' }); }
  return aus;
}

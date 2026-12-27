import { EN } from './en.ts';
/** Fachbegriffe, kurz erklärt. „suche“ sind Schreibweisen, die im Text antippbar werden. */
export interface Begriff { id: string; name: string; text: string; suche: string[] }
export const GLOSSAR: Begriff[] = [
  { id: 'adc', name: 'ADC', suche: ['ADC', 'AD Carry'], text: 'Die Rolle auf der Botlane, die mit normalen Angriffen viel Schaden macht. Früh schwach, spät sehr stark.' },
  { id: 'baron', name: 'Baron', suche: ['Baron', 'Barone', 'Baronen'], text: 'Das stärkste neutrale Monster. Wer es besiegt, bekommt für einige Minuten starke Vasallen und mehr Schaden.' },
  { id: 'bann', name: 'Bannrate', suche: ['Bannrate'], text: 'In wie viel Prozent der Spiele ein Champion vor dem Start gesperrt wurde.' },
  { id: 'cc', name: 'Kontrolle (CC)', suche: ['CC'], text: 'Fähigkeiten, die dich festhalten, betäuben oder verlangsamen.' },
  { id: 'cw', name: 'Control Ward', suche: ['Control Ward', 'Control Wards'], text: 'Ein Ward, den du im Laden für 75 Gold kaufst. Er bleibt stehen, bis ihn jemand zerstört, und schaltet gegnerische Wards in der Nähe aus.' },
  { id: 'cs', name: 'CS', suche: ['CS'], text: 'Kurz für „Creep Score“: wie viele Vasallen und Monster du mit dem letzten Schlag besiegt hast. Jeder bringt Gold.' },
  { id: 'drache', name: 'Drache', suche: ['Drache', 'Drachen'], text: 'Neutrales Monster im unteren Fluss. Jeder besiegte Drache gibt deinem ganzen Team einen dauerhaften Bonus.' },
  { id: 'farm', name: 'Farm', suche: ['Farm', 'farmen', 'Farmen'], text: 'Gold verdienen, indem du Vasallen und Monster besiegst.' },
  { id: 'feenlicht', name: 'Feenlicht', suche: ['Feenlicht', 'Feenlichter'], text: 'Ein Ring aus leuchtenden Pilzen am Boden. Stellst du dort einen Ward hin, siehst du 45 Sekunden lang einen größeren Bereich.' },
  { id: 'herold', name: 'Herold', suche: ['Herold', 'Herolde', 'Herolden'], text: 'Neutrales Monster im oberen Fluss. Es hilft deinem Team, Türme zu zerstören.' },
  { id: 'kda', name: 'KDA', suche: ['KDA'], text: 'Kills, Tode und Hilfen (Assists) in einem Spiel, zum Beispiel 5 / 3 / 7.' },
  { id: 'kb', name: 'Kill-Beteiligung', suche: ['Kill-Beteiligung'], text: 'An wie viel Prozent der Kills deines Teams du mit Kill oder Hilfe beteiligt warst.' },
  { id: 'lane', name: 'Laning-Phase', suche: ['Laning-Phase', 'Lane'], text: 'Die ersten rund 15 Minuten, in denen du auf deiner Lane gegen deinen direkten Gegner spielst.' },
  { id: 'matchup', name: 'Matchup', suche: ['Matchup', 'Matchups'], text: 'Das Duell zwischen deinem Champion und dem direkten Gegner. Manche sind von Natur aus schwerer.' },
  { id: 'meta', name: 'Meta', suche: ['Meta'], text: 'Was im aktuellen Patch besonders gut funktioniert und oft gespielt wird.' },
  { id: 'objectives', name: 'Objectives', suche: ['Objectives'], text: 'Wichtige Ziele auf der Karte: Drachen, Baron, Herold und Türme.' },
  { id: 'patch', name: 'Patch', suche: ['Patch'], text: 'Ein Update des Spiels, etwa alle zwei Wochen. Danach können Champions stärker oder schwächer sein.' },
  { id: 'pick', name: 'Pickrate', suche: ['Pickrate'], text: 'In wie viel Prozent der Spiele ein Champion in dieser Rolle gewählt wurde.' },
  { id: 'remake', name: 'Remake', suche: ['Remake', 'Remakes'], text: 'Ein Spiel, das kurz nach dem Start abgebrochen wurde, weil jemand fehlte. Es zählt nicht.' },
  { id: 'seite', name: 'Seitenlane', suche: ['Seitenlane', 'Seitenlanes'], text: 'Top- oder Botlane, wenn die Teams sich nach der Laning-Phase in der Mitte treffen.' },
  { id: 'vision', name: 'Vision Score', suche: ['Vision Score'], text: 'Wie viel Sicht du deinem Team verschafft und dem Gegner genommen hast, vor allem durch Wards.' },
  { id: 'ward', name: 'Ward', suche: ['Ward', 'Wards'], text: 'Ein kleiner Gegenstand, der dir einen Bereich der Karte zeigt. Den gelben Ward hat jeder von Anfang an, er ist kostenlos und lädt wieder auf.' },
  { id: 'welle', name: 'Vasallenwelle', suche: ['Vasallenwelle', 'Welle', 'Wellen'], text: 'Eine Gruppe Vasallen. Am Anfang kommt alle 30 Sekunden eine neue, ab Minute 14 alle 25 und ab Minute 30 alle 20 Sekunden.' },
  { id: 'quote', name: 'Siegquote', suche: ['Siegquote', 'Siegquoten'], text: 'Wie viel Prozent der Spiele gewonnen wurden. 50 % ist ausgeglichen.' },
  { id: 'unsicher', name: 'Noch nicht sicher', suche: [], text: 'Hinter dieser Zahl stecken wenige Spiele, oder sie liegt sehr nah an 50 %. Nimm sie als Hinweis, nicht als Tatsache.' },
  { id: 'xp', name: 'XP', suche: ['XP'], text: 'Erfahrungspunkte. Damit steigst du im Spiel Level auf. Du bekommst sie, wenn Gegner in deiner Nähe sterben.' },
];
const bau = (wort: (s: string) => string, art: string) => {
  const nach = new Map(GLOSSAR.flatMap((b) => b.suche.map((s) => [art.includes('i') ? wort(s).toLowerCase() : wort(s), b] as const)));
  return { nach, muster: new RegExp(`(?<![\\p{L}-])(${[...nach.keys()].map((k) => k.replace(/[()]/g, '\\$&')).sort((a, b) => b.length - a.length).join('|')})(?![\\p{L}-])`, art) };
};
const DEUTSCH = bau((s) => s, 'gu'); let englisch: typeof DEUTSCH | undefined;
/** Zerlegt einen Text. Jeder Begriff wird nur beim ersten Vorkommen antippbar. */
export function zerlege(t: string, en = false): (string | { wort: string; begriff: Begriff })[] {
  const { nach, muster } = en ? (englisch ??= bau((s) => EN[s] ?? s, 'giu')) : DEUTSCH, aus: ReturnType<typeof zerlege> = [], schon = new Set<string>(); let ab = 0;
  const namen = [...t.matchAll(/[„“][^“”]*[“”]/g)].map((m) => [m.index, m.index + m[0].length]);
  // In Namen von Fähigkeiten wie „Zorn des Drachen“ ist kein Fachwort gemeint.
  for (const m of t.matchAll(muster)) { const b = nach.get(en ? m[0].toLowerCase() : m[0])!; if (schon.has(b.id) || namen.some(([a, z]) => m.index > a && m.index < z)) continue; schon.add(b.id); if (m.index > ab) aus.push(t.slice(ab, m.index)); aus.push({ wort: m[0], begriff: b }); ab = m.index + m[0].length; }
  if (ab < t.length) aus.push(t.slice(ab)); return aus;
}

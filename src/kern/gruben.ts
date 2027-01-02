// Was gerade in den beiden Gruben lebt: unten der Drache mit seiner Art, oben Larven, Herold oder Baron. Zeiten und Boni sind Spielregeln (Stand Patch 26.24, wiki.leagueoflegends.com).
import type { DrachenArt } from './typen.ts';

export type Oben = 'larven' | 'herold' | 'baron';
/** Unten: Drachenart, 'drache' bei unbekannter Art, null wenn die Grube leer ist. Oben genauso. */
export type Gruben = [DrachenArt | 'drache' | null, Oben | null];
/** So nennt Riot die Arten im Spielverlauf. */
export const DRACHE: Record<string, DrachenArt> = { FIRE_DRAGON: 'feuer', EARTH_DRAGON: 'berg', WATER_DRAGON: 'ozean', AIR_DRAGON: 'wolke', HEXTECH_DRAGON: 'hextech', CHEMTECH_DRAGON: 'chemtech', ELDER_DRAGON: 'ahnen' };
export const ELEMENTE: DrachenArt[] = ['feuer', 'berg', 'ozean', 'wolke', 'hextech', 'chemtech'];

/** Was oben zu dieser Zeit überhaupt erscheinen kann */
export const obenUm = (sek: number): Oben | null => (sek >= 1200 ? 'baron' : sek >= 900 && sek < 1185 ? 'herold' : sek >= 480 && sek < 885 ? 'larven' : null);

/** Liest aus Riots Ereignissen, was zu einem Zeitpunkt lebt. */
export function grubenAus(ereignisse: any[], sek: number): Gruben {
  const kills = ereignisse.filter((e) => e.type === 'ELITE_MONSTER_KILL').map((e) => ({ sek: e.timestamp / 1000, art: e.monsterType as string, sub: e.monsterSubType as string | undefined, team: e.killerTeamId as number })).sort((a, b) => a.sek - b.sek);
  const drachen = kills.filter((k) => k.art === 'DRAGON'), vorher = drachen.filter((k) => k.sek <= sek), naechster = drachen.find((k) => k.sek > sek), letzter = vorher.at(-1);
  // Hat ein Team vier Drachen, kommt der Ahnendrache, und zwar erst nach sechs Minuten.
  const seele = [100, 200].some((t) => vorher.filter((k) => k.team === t && k.sub !== 'ELDER_DRAGON').length >= 4), ab = letzter ? letzter.sek + (seele ? 360 : 300) : 300;
  const unten = sek < ab ? null : seele ? 'ahnen' : (naechster?.sub && DRACHE[naechster.sub]) || 'drache';
  const kann = obenUm(sek), weg = (art: string) => kills.filter((k) => k.art === art && k.sek <= sek);
  const oben = kann === 'larven' ? weg('HORDE').length < 3 : kann === 'herold' ? !weg('RIFTHERALD').length : kann === 'baron' ? sek >= (weg('BARON_NASHOR').at(-1)?.sek ?? -1e9) + 360 : false;
  return [unten, oben ? kann : null];
}

/** Feste Drachenart für eine ausgedachte Übungsszene, damit alle sechs Arten vorkommen */
export const uebungsDrache = (id: string): DrachenArt => ELEMENTE[[...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % ELEMENTE.length];

export type GrubenId = DrachenArt | 'drache' | Oben;
export interface GrubenInfo { name: string; /** Zweite Zeile in der Legende */ art: string; bringt: string; mehr?: string; wann: string }
const IMMER = 'Der erste kommt bei 5:00, jeder weitere 5 Minuten nach dem letzten.';
const el = (name: string, art: string, bringt: string, mehr: string): GrubenInfo => ({ name, art, bringt, mehr, wann: IMMER });
export const GRUBEN_INFO: Record<GrubenId, GrubenInfo> = {
  drache: { name: 'Drache', art: '', bringt: 'Jeder Drache gibt deinem ganzen Team einen Bonus bis zum Spielende. Welcher es ist, hängt von der Art ab.', wann: IMMER },
  feuer: el('Höllendrache', 'Hölle', '3 % mehr Angriffsschaden und 3 % mehr Fähigkeitsstärke.', 'Deine Treffer lösen eine Explosion aus, höchstens alle 3 Sekunden.'),
  berg: el('Bergdrache', 'Berg', '5 % mehr Rüstung und 5 % mehr Magieresistenz.', 'Nach 5 Sekunden ohne Schaden bekommst du einen Schild.'),
  ozean: el('Ozeandrache', 'Ozean', 'Alle 5 Sekunden bekommst du 2 % deines fehlenden Lebens zurück.', 'Triffst du Gegner, bekommst du Leben und Mana zurück.'),
  wolke: el('Wolkendrache', 'Wolken', 'Außerhalb von Kämpfen läufst du 5 % schneller. Verlangsamungen wirken 5 % schwächer.', 'Du läufst 15 % schneller, nach deiner Ultimate für 6 Sekunden sogar 60 %.'),
  hextech: el('Hextech-Drache', 'Hextech', '5 Fähigkeitstempo und 5 % mehr Angriffstempo.', 'Deine Treffer verlangsamen und springen auf weitere Gegner über, alle 8 Sekunden.'),
  chemtech: el('Chemtech-Drache', 'Chemtech', 'Betäubungen und Ähnliches halten 6 % kürzer. Deine Heilungen und Schilde sind 6 % stärker.', 'Unter der Hälfte deines Lebens machst du 13 % mehr Schaden und bekommst 13 % weniger ab.'),
  ahnen: { name: 'Ahnendrache', art: 'Ahnen', bringt: 'Für 2:30 Minuten verbrennen deine Treffer die Gegner. Wer dabei unter 20 % Leben fällt, ist sofort besiegt.', wann: 'Er kommt erst, wenn ein Team vier Drachen hat, 6 Minuten nach dem vierten.' },
  larven: { name: 'Larven', art: '', bringt: 'Eure Angriffe lassen Türme brennen. Je mehr Larven ihr holt, desto stärker.', mehr: 'Holt ihr alle drei, hilft euch dazu ein kleines Wesen gegen Türme.', wann: 'Drei Stück ab 8:00, nur einmal im Spiel. Um 14:45 verschwinden sie.' },
  herold: { name: 'Herold', art: '', bringt: 'Er lässt ein Auge fallen. Setz es auf einer Lane ein, dann rammt er für euch die Türme.', mehr: 'Nach 4 Minuten ruft das Auge den Herold von selbst, dort wo du gerade stehst. Setz es vorher selbst auf einer Lane ein.', wann: 'Ab 15:00, nur einmal im Spiel. Um 19:45 verschwindet er.' },
  baron: { name: 'Baron Nashor', art: '', bringt: 'Für 3 Minuten mehr Angriffsschaden und Fähigkeitsstärke für alle aus deinem Team, die gerade leben.', mehr: 'Vasallen in eurer Nähe werden viel stärker, und der Rückruf dauert nur halb so lang.', wann: 'Ab 20:00, danach 6 Minuten nach jedem Sieg über ihn wieder.' },
};

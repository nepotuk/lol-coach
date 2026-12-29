export type Rolle = 'TOP' | 'JUNGLE' | 'MIDDLE' | 'BOTTOM' | 'UTILITY';
export const ROLLEN: Rolle[] = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
export const ROLLEN_NAME: Record<Rolle, string> = { TOP: 'Toplane', JUNGLE: 'Jungle', MIDDLE: 'Midlane', BOTTOM: 'ADC', UTILITY: 'Support' };

/** Werte eines Spielers. null heißt: nicht bekannt (zum Beispiel bei Fotos). Nie schätzen. */
export interface Werte {
  champ: string;
  k: number | null; d: number | null; a: number | null;
  cs: number | null; gold: number | null; schaden: number | null;
  vision: number | null; controlWards: number | null;
  killBeteiligung: number | null; schadensanteil: number | null;
  cs10: number | null; cs15: number | null;
  gold10: number | null; gold15: number | null;
  xp10: number | null; xp15: number | null;
  /** Sekunde, in der das erste fertige große Item gekauft wurde */
  erstesItem: number | null; erstesItemId: number | null;
}

/** eigen, mitte und gegen gibt es nur auf der ARAM-Brücke. */
export type Gebiet = 'top' | 'mid' | 'bot' | 'fluss' | 'jungle' | 'basis' | 'eigen' | 'mitte' | 'gegen';
export interface Tod {
  sek: number; x: number; y: number; gebiet: Gebiet; gegnerHaelfte: boolean;
  /** Ungenutztes Gold laut letztem Minuten-Stand vor dem Tod. null, wenn danach noch eingekauft wurde. */
  goldVorher: number | null; goldStandSek: number | null;
  beteiligte: number;
  /** Sekunden bis zum Wiederbeleben. null oder nicht da: unbekannt */
  tot?: number | null;
  /** Schaden von gegnerischen Champions kurz vor dem Tod, der meiste zuerst. Fehlt bei Spielen, die vor dieser Funktion geladen wurden. */
  von?: Schadensquelle[];
  sonst?: { turm: number; monster: number; vasallen: number };
  /** Wer den letzten Schlag hatte. null: kein Champion */
  letzter?: string | null;
  /** Nur ARAM: Kills des eigenen Teams höchstens 10 Sekunden vor oder nach diesem Tod */
  dafuer?: number;
}
/** `womit`: Taste mit dem meisten Schaden, A für normale Angriffe, P für das Passiv, Z für Entzünden. null: Item oder unbekannt */
export interface Schadensquelle { champ: string; rolle: Rolle | string; n: number; womit: 'Q' | 'W' | 'E' | 'R' | 'P' | 'A' | 'Z' | null; womitN: number }
export type ObjektArt = 'drache' | 'baron' | 'herold' | 'larven' | 'atakhan';
export type DrachenArt = 'feuer' | 'berg' | 'ozean' | 'wolke' | 'hextech' | 'chemtech' | 'ahnen';
/** `drache`: Art des Drachen. null: Riot nennt sie nicht, fehlt: älteres Spiel */
export interface Objekt { sek: number; art: ObjektArt; unser: boolean; ichDabei: boolean; drache?: DrachenArt | null }

export interface Verlauf {
  /** Index = Minute. Mein Gold minus Gold des direkten Gegners, Teamgold minus Gegnerteam */
  goldDiff: (number | null)[]; teamGoldDiff: number[]; xpDiff: (number | null)[];
  cs: number[]; csGegner: (number | null)[];
}

/** Platz für spätere Video-Analyse: Ausschnitte mit Zeitstempeln, noch ungenutzt. */
export interface Medium { art: 'video' | 'foto'; pfad: string; vonSek?: number; bisSek?: number; notiz?: string }

export interface Spiel {
  schema: 1;
  id: string;
  quelle: 'riot' | 'foto' | 'hand' | 'test';
  start: number; dauer: number; queue: number | null; patch: string | null;
  sieg: boolean; rolle: Rolle;
  ich: Werte; gegner: Werte | null;
  /** Wie viele Drachen, Barone und Herolde mein Team geholt hat und an wie vielen ich beteiligt war */
  teamObjekte: number | null; meineObjekte: number | null;
  tode: Tod[] | null; objekte: Objekt[] | null; verlauf: Verlauf | null;
  /** Alles, was ich gekauft habe, ohne rückgängig gemachte Käufe. Fehlt bei Spielen, die vor dieser Funktion geladen wurden. */
  kaeufe?: { sek: number; id: number }[];
  /** Sekunden, in denen ich und mein direkter Gegner einen Ward gestellt haben. Fehlt bei Spielen, die vor dieser Funktion geladen wurden. */
  wards?: { ich: number[]; gegner: number[] | null };
  team: { champ: string; rolle: string; wir: boolean; k: number; d: number; a: number }[];
  /** Rohwerte aller zehn für den Coach Score, gleiche Reihenfolge wie `team`, siehe wertung.ts. null: Riot gibt sie nicht her */
  roh?: (number | null)[][] | null;
  /** Schaden nach Art, Heilung, Wards und mehr für alle zehn, gleiche Reihenfolge wie `team`, siehe mehrwerte.ts. null: Riot gibt sie nicht her */
  mehr?: (number | null)[][] | null;
  medien: Medium[];
}

/** `url` steht nur an Werten aus der zweiten Quelle, sie muss dort verlinkt sein. */
export interface MatchupWert { id: string; spiele: number; siege: number; url?: string }
export interface Vergleich { schema: 1; rolle: Rolle; quelle: string; abgerufen: string; patch: string | null; paare: Record<string, { id: string; spiele: number; quote: number; url: string }[]> }
export interface Herkunft { quelle: string; abgerufen: string; patch: string | null; rang: string | null; regionen: string[]; spiele: number; test?: boolean }
/** Was ein Patch mit einem Champion gemacht hat. `items`: Nicht er selbst, aber Items, die er oft kauft */
export type Aenderung = 'staerker' | 'schwaecher' | 'angepasst' | 'items';
export interface MetaChampion { id: string; spiele: number; siege: number; bans: number | null; /** Aus so vielen Spielen kommen seine Zahlen, wenn es nicht alle sind */ von?: number; /** In diesem Patch geändert, und es gelten noch die Zahlen von davor */ wartet?: Aenderung }
export interface MetaRolle { schema: 1; rolle: Rolle; herkunft: Herkunft; champions: MetaChampion[]; /** Siehe `gewichtAus` */ gewicht?: number }
export interface KonterRolle { schema: 1; rolle: Rolle; herkunft: Herkunft; /** champ -> Gegner mit Spielen und Siegen aus Sicht von champ */ paare: Record<string, MatchupWert[]> }

export interface Faehigkeit { taste: 'P' | 'Q' | 'W' | 'E' | 'R'; name: string; abklingzeit: number[]; text: string }
export type Merkmal = 'sprung' | 'kontrolle' | 'schild' | 'heilung' | 'unsichtbar' | 'verlangsamt' | 'zauberschild' | 'unverwundbar' | 'projektilblock';
export interface Champion {
  id: string; key: number; name: string; titel: string; klassen: string[]; schwierigkeit: number;
  reichweite: number; ressource: string; schaden: 'magisch' | 'physisch' | 'gemischt';
  faehigkeiten: Faehigkeit[]; merkmale: Partial<Record<Merkmal, 'P' | 'Q' | 'W' | 'E' | 'R'>>; tippsGegen: string[]; tippsMit: string[];
}
export interface ChampionDaten { patch: string; abgerufen: string; champions: Record<string, Champion> }

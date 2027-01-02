// Belohnungen im Quiz: XP, Level, Sterne, Coins, Serie, Tagesaufgaben. Alles wird aus dem Quizbuch berechnet, damit zwei Geräte nie doppelt zählen.
import type { GrubenId } from './gruben.ts';
import { STUFE } from './rang.ts';
import type { Thema } from './schulfragen.ts';

/** Eine Zeile im Quizbuch. Mit `k` gilt sie nur einmal, auch wenn zwei Geräte sie schreiben. */
export interface Eintrag {
  t: number; g: string; a: 'start' | 'runde' | 'truhe' | 'kauf' | 'joker' | 'rang' | 'duell' | 'baron'; k?: string; xp?: number; coins?: number;
  /** Nur bei Runden: gespieltes Level, Zahl der Fragen, richtige, längste Folge richtiger, geholte Sterne */
  level?: string; n?: number; gut?: number; folge?: number; sterne?: number; /** Zählte doppelt, dafür ist ein gekaufter Verdoppler weg */ doppel?: boolean;
  /** Nur beim Start: an welchen Tagen vorher schon geübt wurde */
  tage?: number[]; /** Nur beim Kauf */ was?: string;
  /** Nur beim Sprungtest: das Kapitel, in dem er begann, und wohin es ging. Ohne `bis` hat es nicht gereicht. Ältere Fassungen der App zählen ihn als gewöhnliche Runde. */
  von?: string; bis?: string;
  /** Bei „rang“: Punkte für eine Antwort im Quiz-Ranked, gewonnen oder verloren. Bei einer Runde: Sie war Ranked. */
  lp?: number; ranked?: boolean;
  /** Bei „duell“ und „baron“: Kennung des Freundes. `aus` ist der Ausgang eines Duells. */
  gegen?: string; aus?: 'sieg' | 'remis' | 'niederlage';
}
export interface Quizbuch { schema: 1; id: string; versuche: []; buch: Eintrag[]; geaendert: Record<string, number> }
const schluessel = (e: Eintrag) => e.k ?? `${e.t}|${e.g}`;
/** Beide Fassungen zusammen, jede Zeile einmal. Bei gleichem `k` gilt die frühere. */
export function vereineBuch(a: Eintrag[], b: Eintrag[]): Eintrag[] {
  const m = new Map<string, Eintrag>(); for (const e of [...a, ...b].sort((x, y) => x.t - y.t || x.g.localeCompare(y.g))) if (!m.has(schluessel(e))) m.set(schluessel(e), e);
  return [...m.values()];
}

// ---- Tage. Ein Quiztag endet um 4 Uhr morgens, damit eine lange Nacht noch zählt. Die Nummer des Tages ist überall auf der Welt gleich.
const TAG = 864e5;
export const quizTag = (t: number) => { const d = new Date(t - 4 * 36e5); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / TAG; };
export const SCHILD_ALLE = 5, SCHILDE_HOECHSTENS = 2;
export interface Serie { tage: number; rekord: number; schilde: number; heute: boolean; gesamt: number; /** Gestern fehlt, zwei Runden heute retten die Serie von so vielen Tagen */ rettbar: number }
/**
 * Tage am Stück mit mindestens einer Runde. Ein Schild deckt einen verpassten Tag automatisch ab. Man beginnt mit einem und bekommt alle fünf Lerntage eins dazu.
 * Ohne Schild lässt sich genau ein verpasster Tag mit zwei Runden am Tag danach retten. Ein gekaufter Schild gilt ab seinem Tag, nie rückwirkend.
 */
export function serieAus(runden: Map<number, number>, heute: number, gekauft: ReadonlySet<number> = new Set()): Serie {
  const tage = [...runden.keys()].filter((t) => t <= heute).sort((a, b) => a - b); let n = 0, rekord = 0, schilde = 1, zuletzt: number | null = null, rettbar = 0;
  const dazu = (t: number) => { if (gekauft.has(t)) schilde = Math.min(SCHILDE_HOECHSTENS, schilde + 1); };
  /** Geht die verpassten Tage durch. Reichen die Schilde nicht für alle, bleibt keiner davon verbraucht. */
  const deckt = (von: number, bis: number) => { let s = schilde, ganz = true; for (let t = von; t <= bis; t++) { if (gekauft.has(t)) s = Math.min(SCHILDE_HOECHSTENS, s + 1); if (s > 0) s--; else ganz = false; } if (ganz) schilde = s; else for (let t = von; t <= bis; t++) dazu(t); return ganz; };
  for (const t of gekauft) if (!tage.length || t < tage[0]) dazu(t);
  for (const t of tage) {
    const luecke = zuletzt == null ? 0 : t - zuletzt - 1;
    if (luecke > 0) { if (deckt(zuletzt! + 1, t - 1)) { /* Schilde haben gereicht */ } else if (luecke === 1 && runden.get(t)! >= 2) { /* gerettet */ } else { if (t === heute && luecke === 1) rettbar = n; n = 0; } }
    n++; rekord = Math.max(rekord, n); zuletzt = t; if ((tage.indexOf(t) + 1) % SCHILD_ALLE === 0) schilde = Math.min(SCHILDE_HOECHSTENS, schilde + 1); dazu(t);
  }
  const offen = zuletzt == null ? 0 : heute - zuletzt - 1;
  // Heute noch nicht geübt: Die Serie steht, solange die Schilde reichen.
  if (offen > 0 && !deckt(zuletzt! + 1, heute - 1)) { if (offen === 1) rettbar = n; n = 0; }
  if (zuletzt != null && zuletzt < heute) dazu(heute);
  return { tage: n, rekord, schilde, heute: zuletzt === heute, gesamt: tage.length, rettbar };
}

// ---- Spielerlevel
/** XP, die man für ein Level insgesamt braucht: 0, 60, 140, 240, 360 … Jeder Aufstieg braucht 20 mehr als der vorige. */
export const xpFuer = (level: number) => 10 * (level - 1) * (level + 4);
export function levelVon(xp: number) { let n = 1; while (xpFuer(n + 1) <= xp) n++; const von = xpFuer(n), bis = xpFuer(n + 1); return { level: n, in: xp - von, von: bis - von, fehlt: bis - xp }; }
export const TITEL: [number, string, GrubenId | null][] = [[1, 'Vasall', null], [4, 'Kanonenvasall', null], [7, 'Supervasall', null], [10, 'Larve', 'larven'], [14, 'Herold', 'herold'], [18, 'Bergdrache', 'berg'], [22, 'Höllendrache', 'feuer'], [27, 'Baron', 'baron'], [33, 'Ahnendrache', 'ahnen'], [40, 'Legende', 'ahnen']];
export const titelFuer = (level: number) => [...TITEL].reverse().find((t) => level >= t[0])!;
export const naechsterTitel = (level: number) => TITEL.find((t) => level < t[0]) ?? null;

// ---- Levelkarte
export interface Kapitel { id: string; name: string; text: string; thema: Thema | null; /** Kommt dazu, damit sich im Kapitel nichts wiederholt */ dazu?: Thema; boss: GrubenId; bossName: string }
export const KAPITEL: Kapitel[] = [
  { id: 'k1', name: 'Der Anfang', text: 'So gewinnst du ein Spiel', thema: 'basis', dazu: 'woerter', boss: 'larven', bossName: 'Larven' },
  { id: 'k2', name: 'Fachwörter', text: 'Was heißt Gank, Peel und Poke?', thema: 'woerter', boss: 'wolke', bossName: 'Wolkendrache' },
  { id: 'k3', name: 'Wer macht was?', text: 'Die fünf Rollen', thema: 'rolle', dazu: 'champs', boss: 'berg', bossName: 'Bergdrache' },
  { id: 'k4', name: 'Auf der Lane', text: 'Farmen, Wellen, Rückruf', thema: 'lane', dazu: 'items', boss: 'ozean', bossName: 'Ozeandrache' },
  { id: 'k5', name: 'Item-Schmiede', text: 'Was du wann kaufst', thema: 'items', dazu: 'lane', boss: 'hextech', bossName: 'Hextech-Drache' },
  { id: 'k6', name: 'Drache und Baron', text: 'Wann, wo und wer hingeht', thema: 'ziele', boss: 'herold', bossName: 'Herold' },
  { id: 'k7', name: 'Karte und Wards', text: 'Gefahr früher sehen', thema: 'sicht', dazu: 'ziele', boss: 'chemtech', bossName: 'Chemtech-Drache' },
  { id: 'k8', name: 'Champion-Kunde', text: 'Fähigkeiten und Schaden', thema: 'champs', dazu: 'items', boss: 'feuer', bossName: 'Höllendrache' },
  { id: 'k9', name: 'Teamkampf', text: 'Wo du stehst, wen du triffst', thema: 'kampf', dazu: 'champs', boss: 'baron', bossName: 'Baron Nashor' },
];
export interface Stufe { id: string; kapitel: Kapitel; nr: number; boss: boolean; fragen: number; noetig: number }
const JE_KAPITEL = 4;
/** `k3-4` ist das vierte Level im dritten Kapitel und damit der Boss. Ab Kapitel 4 braucht man mehr richtige Antworten. */
export function stufe(id: string): Stufe | null {
  const m = /^(k\d)-([1-9])$/.exec(id), nr = Number(m?.[2]), k = KAPITEL.find((x) => x.id === m?.[1]); if (!k || nr > JE_KAPITEL) return null;
  const boss = nr === JE_KAPITEL, spaet = KAPITEL.indexOf(k) >= 3; return { id, kapitel: k, nr, boss, fragen: boss ? 8 : 6, noetig: (boss ? 5 : 3) + (spaet ? 1 : 0) };
}
export const stufenVon = (k: Kapitel) => Array.from({ length: JE_KAPITEL }, (_, i) => stufe(`${k.id}-${i + 1}`)!);
export const WEG = KAPITEL.flatMap(stufenVon);
/** Der letzte Boss. Ihn muss jeder wirklich besiegen. */
export const BARON = WEG.at(-1)!.id;
/** Wie schwer die Fragen eines Levels sein sollen: von 1 am Anfang gleichmäßig bis 5 beim Baron. Für alle gleich, egal welcher Rang. */
export const zielSchwere = (s: Stufe) => 1 + (4 * WEG.findIndex((x) => x.id === s.id)) / (WEG.length - 1);
/** Ein Stern für bestanden, zwei für höchstens einen Fehler, drei für alles richtig */
export const sterneFuer = (gut: number, n: number, noetig: number) => (gut >= n ? 3 : gut < noetig ? 0 : gut >= n - 1 ? 2 : 1);
/** Niemand bleibt stecken: Nach drei Versuchen öffnet sich das nächste Level auch ohne Stern. Nur der Baron muss besiegt werden. */
export const VERSUCHE = 3;

// ---- Kasse
export interface Kasse { xp: number; coins: number; sterne: Map<string, number>; mal: Map<string, number>; runden: Map<number, number>; gekauft: Set<string>; truhen: Set<number>; summe: number; /** An welchen Tagen ein Schild gekauft wurde */ schilde: Set<number>; /** Gekaufte Verdoppler insgesamt und noch übrige */ doppelt: number; doppel: number; /** Kapitel, die jemand mit dem Sprungtest übersprungen hat */ frei: Set<string>; /** Nicht bestandene Sprungtests je Tag und Kapitel */ daneben: Map<string, number>; /** Punkte im Quiz-Ranked, jetzt und der höchste Stand */ lp: number; lpHoch: number; /** Gespielte Ranked-Runden */ ranked: number }
export function kasse(buch: Eintrag[]): Kasse {
  const k: Kasse = { xp: 0, coins: 0, sterne: new Map(), mal: new Map(), runden: new Map(), gekauft: new Set(), truhen: new Set(), summe: 0, schilde: new Set(), doppelt: 0, doppel: 0, frei: new Set(), daneben: new Map(), lp: 0, lpHoch: 0, ranked: 0 };
  for (const e of vereineBuch(buch, [])) {
    k.xp += e.xp ?? 0; k.coins += e.coins ?? 0;
    if (e.a === 'start') for (const t of e.tage ?? []) k.runden.set(t, Math.max(1, k.runden.get(t) ?? 0));
    if (e.von) { const a = KAPITEL.findIndex((x) => x.id === e.von), z = KAPITEL.findIndex((x) => x.id === e.bis), s = `${quizTag(e.t)}|${e.von}`; if (a >= 0 && z > a) KAPITEL.slice(a, z).forEach((x) => k.frei.add(x.id)); else k.daneben.set(s, (k.daneben.get(s) ?? 0) + 1); }
    if (e.a === 'rang') { k.lp = Math.max(0, k.lp + (e.lp ?? 0)); k.lpHoch = Math.max(k.lpHoch, k.lp); } if (e.ranked) k.ranked++;
    if (e.doppel) k.doppel--; if (e.a === 'runde') { const t = quizTag(e.t); k.runden.set(t, (k.runden.get(t) ?? 0) + 1); if (e.level) { k.mal.set(e.level, (k.mal.get(e.level) ?? 0) + 1); k.sterne.set(e.level, Math.max(k.sterne.get(e.level) ?? 0, e.sterne ?? 0)); } }
    if (e.a === 'kauf' && e.was) { k.gekauft.add(e.was); if (e.was === 'schild') k.schilde.add(quizTag(e.t)); if (e.was === 'doppel') { k.doppelt++; k.doppel++; } } if (e.a === 'truhe') k.truhen.add(quizTag(e.t));
  }
  k.coins = Math.max(0, k.coins); k.doppel = Math.max(0, k.doppel); k.summe = [...k.sterne.values()].reduce((a, b) => a + b, 0); return k;
}
export const geschafft = (k: Kasse, id: string) => (k.sterne.get(id) ?? 0) > 0 || (id !== BARON && (k.mal.get(id) ?? 0) >= VERSUCHE) || uebersprungen(k, id);
/** Mit dem Sprungtest übergangen und noch nicht gespielt */
export const uebersprungen = (k: Kasse, id: string) => k.frei.has(id.split('-')[0]) && !k.sterne.get(id);
/** Das Level, das als Nächstes dran ist. null: Der Baron ist besiegt, und Ranked ist offen. */
export const naechsteStufe = (k: Kasse): Stufe | null => WEG.find((x) => !geschafft(k, x.id)) ?? null;
export const rangOffen = (k: Kasse) => !naechsteStufe(k);
export const offen = (k: Kasse, id: string) => geschafft(k, id) || naechsteStufe(k)?.id === id;

// ---- Quiz-Ranked: öffnet sich nach dem Baron. Jeder beginnt in Eisen IV, jede Antwort bringt oder kostet Punkte. Es geht hoch und runter, aber nie unter null.
const RAENGE = Object.keys(STUFE), DIVISION = ['IV', 'III', 'II', 'I'];
/** 100 Punkte je Division. Ab Meister gibt es keine Divisionen, Großmeister und Herausforderer beginnen bei diesen Punkten. */
const AB = [...Array.from({ length: 8 }, (_, i) => i * 400), 3100, 3500];
export const RANG_FRAGEN = 8, RANG_RICHTIG = 10;
/** Was eine falsche Antwort kostet, je Rang mehr. In Eisen reichen vier von zehn, ganz oben braucht man gut sechs von zehn. */
const RANG_FALSCH = [6, 7, 8, 9, 10, 11, 12, 14, 16, 18];
/** So schwer sind die Fragen je Rang. Schon in Eisen so wie kurz vor dem Baron. */
const RANG_SCHWERE = [4, 4.2, 4.4, 4.6, 4.8, 5, 5, 5, 5, 5];
export interface QuizRang { /** 0 Eisen bis 9 Herausforderer */ i: number; name: string; /** „Gold II“ */ text: string; /** Punkte in der Division, ab Meister seit Meister */ lp: number; /** Anteil bis zur nächsten Stufe */ anteil: number; /** Die nächste Stufe und was bis dahin fehlt. null ganz oben */ naechste: { text: string; fehlt: number } | null }
export function quizRang(lp: number): QuizRang {
  const i = AB.findLastIndex((x) => lp >= x), name = STUFE[RAENGE[i]], d = i < 7 ? Math.floor((lp - AB[i]) / 100) : 0, von = i < 7 ? AB[i] + d * 100 : AB[i], bis = i < 7 ? von + 100 : AB[i + 1];
  return { i, name, text: i < 7 ? `${name} ${DIVISION[d]}` : name, lp: lp - (i < 7 ? von : AB[7]), anteil: bis ? (lp - von) / (bis - von) : 1, naechste: bis ? { text: quizRangName(bis), fehlt: bis - lp } : null };
}
const quizRangName = (lp: number) => { const i = AB.findLastIndex((x) => lp >= x); return i < 7 ? `${STUFE[RAENGE[i]]} ${DIVISION[Math.floor((lp - AB[i]) / 100)]}` : STUFE[RAENGE[i]]; };
export const QUIZ_RAENGE = RAENGE.map((r, i) => ({ i, name: STUFE[r], ab: AB[i], falsch: RANG_FALSCH[i] }));
/** Was eine Antwort beim jetzigen Stand bringt oder kostet */
export const rangPlus = (lp: number, richtig: boolean, boden = 0) => (richtig ? RANG_RICHTIG : -Math.min(Math.max(0, lp - boden), RANG_FALSCH[quizRang(lp).i]));
/** Abstiegsschutz: Unter den Anfang des Rangs fällt man erst in einer Runde, die genau dort beginnt. Divisionen sind nicht geschützt. */
export const rangBoden = (beginn: number, hoechster: number) => { const ab = AB[quizRang(Math.max(beginn, hoechster)).i]; return beginn === ab ? 0 : ab; };
export const rangSchwere = (lp: number) => RANG_SCHWERE[quizRang(lp).i];

// ---- Sprungtest: wer mehr kann, überspringt ein Kapitel samt Boss. Den Baron muss jeder selbst besiegen.
export const SPRUNG = { fragen: 5, noetig: 4, /** So oft am Tag lässt sich ein verpasster Test wiederholen */ amTag: 2 };
/** Das Kapitel, aus dem man gerade springen kann. Null im letzten Kapitel und danach. */
export function sprungVon(k: Kasse): Kapitel | null { const x = naechsteStufe(k)?.kapitel; return x && KAPITEL.indexOf(x) < KAPITEL.length - 1 ? x : null; }
export const sprungOffen = (k: Kasse, von: Kapitel, tag: number) => Math.max(0, SPRUNG.amTag - (k.daneben.get(`${tag}|${von.id}`) ?? 0));
/** Vier von fünf bringen ein Kapitel weiter, alle fünf gleich zwei. */
export function sprungZiel(von: Kapitel, gut: number): Kapitel | null { const weite = gut >= SPRUNG.fragen ? 2 : gut >= SPRUNG.noetig ? 1 : 0; return weite ? KAPITEL[Math.min(KAPITEL.length - 1, KAPITEL.indexOf(von) + weite)] : null; }

// ---- Tagesaufgaben: drei am Tag, für alle gleich und zusammen in einer Runde zu schaffen
export interface Aufgabe { id: string; text: string; ziel: number; wert: number }
type Heute = { runden: number; gut: number; folge: number; level: number; xp: number };
const AUFGABEN: { id: string; text: string; ziel: number; wert: (h: Heute) => number }[][] = [
  [{ id: 'runde', text: 'Spiel eine Runde', ziel: 1, wert: (h) => h.runden }],
  [{ id: 'gut5', text: 'Beantworte 5 Fragen richtig', ziel: 5, wert: (h) => h.gut }, { id: 'folge3', text: 'Hab 3 richtige Antworten in Folge', ziel: 3, wert: (h) => h.folge }, { id: 'gut6', text: 'Beantworte 6 Fragen richtig', ziel: 6, wert: (h) => h.gut }, { id: 'folge4', text: 'Hab 4 richtige Antworten in Folge', ziel: 4, wert: (h) => h.folge }],
  [{ id: 'level', text: 'Spiel Baron Trail oder Ranked', ziel: 1, wert: (h) => h.level }, { id: 'xp50', text: 'Sammle 50 XP', ziel: 50, wert: (h) => h.xp }, { id: 'xp60', text: 'Sammle 60 XP', ziel: 60, wert: (h) => h.xp }],
];
export function aufgaben(buch: Eintrag[], tag: number): Aufgabe[] {
  const l = buch.filter((e) => e.a === 'runde' && quizTag(e.t) === tag), h: Heute = { runden: l.length, gut: l.reduce((n, e) => n + (e.gut ?? 0), 0), folge: Math.max(0, ...l.map((e) => e.folge ?? 0)), level: l.filter((e) => e.level || e.von || e.ranked).length, xp: l.reduce((n, e) => n + (e.xp ?? 0), 0) };
  return AUFGABEN.map((a) => { const x = a[tag % a.length]; return { id: x.id, text: x.text, ziel: x.ziel, wert: Math.min(x.ziel, x.wert(h)) }; });
}
export const TRUHE = { coins: 30, xp: 20 };

// ---- Eine Runde abrechnen
export const XP = { richtig: 10, joker: 5, nochmal: 2, runde: 10 }, COINS = { erste: 10, stern: 5, boss: 20, alles: 5, aufstieg: 20, woche: 50, /** Im Training: eine Coin für je zwei neue richtige Antworten, dazu eine, wenn alles stimmt */ je: 2, trainingAlles: 1, trainingAufstieg: 5, /** Je übersprungenes Kapitel */ sprung: 10, /** Im Ranked je richtige Antwort, dazu einmalig für jeden neuen Rang */ ranked: 1, rang: 50 }, JOKER = 10;
/** So viel bringt eine Runde höchstens, ohne die Extras für den ersten Tag, Aufstiege und die Woche. Ein Training bringt immer deutlich weniger als der Baron Trail. */
export const rangHoechstens = RANG_FRAGEN * COINS.ranked + COINS.alles;
export const hoechstens = (s: Stufe | null, fragen = 8) => (s ? 3 * COINS.stern + COINS.alles + (s.boss ? COINS.boss : 0) : Math.floor(fragen / COINS.je) + COINS.trainingAlles);
export interface Antwort { richtig: boolean; /** Mit Joker gelöst */ joker?: boolean; /** Heute schon einmal richtig gehabt */ schon?: boolean }
export interface Abrechnung { eintrag: Omit<Eintrag, 't' | 'g'>; vorher: Kasse; nachher: Kasse; serieVorher: Serie; serie: Serie; neueSterne: number; sterne: number; aufstieg: boolean; gruende: [string, number][]; /** Nur beim Sprungtest: das Kapitel, in dem es weitergeht */ ziel: Kapitel | null }
export function rechneAb(buch: Eintrag[], antworten: Antwort[], level: Stufe | null, jetzt: number, sprung: Kapitel | null = null, /** Nur im Ranked: höchster Punktestand vor der Runde und jetzt */ ranked: { vorher: number; hoch: number } | null = null): Abrechnung {
  const heute = quizTag(jetzt), vorher = kasse(buch), n = antworten.length, gut = antworten.filter((a) => a.richtig).length; let folge = 0, lauf = 0; for (const a of antworten) folge = Math.max(folge, (lauf = a.richtig ? lauf + 1 : 0));
  const doppel = vorher.doppel > 0, xp = (doppel ? 2 : 1) * (antworten.reduce((s, a) => s + (!a.richtig ? 0 : a.schon ? XP.nochmal : a.joker ? XP.joker : XP.richtig), 0) + XP.runde), sterne = level ? sterneFuer(gut, n, level.noetig) : 0, neueSterne = level ? Math.max(0, sterne - (vorher.sterne.get(level.id) ?? 0)) : 0;
  const mit = (e: Partial<Eintrag>) => [...buch, { t: jetzt, g: '~', ...e } as Eintrag], roh = kasse(mit({ a: 'runde', xp })), serieVorher = serieAus(vorher.runden, heute, vorher.schilde), serie = serieAus(roh.runden, heute, roh.schilde), auf = levelVon(roh.xp).level - levelVon(vorher.xp).level, erste = !vorher.runden.has(heute);
  const ziel = sprung && sprungZiel(sprung, gut), weite = ziel ? KAPITEL.indexOf(ziel) - KAPITEL.indexOf(sprung) : 0, trail = !!level || !!sprung || !!ranked, neuerRang = ranked ? quizRang(ranked.hoch).i - quizRang(ranked.vorher).i : 0;
  const gruende = ([['Erste Runde heute', erste ? COINS.erste : 0], ['Neue Sterne', neueSterne * COINS.stern], ['Boss besiegt', level?.boss && sterne > 0 && !vorher.sterne.get(level.id) ? COINS.boss : 0], ['Sprung geschafft', weite * COINS.sprung], ['Ranked', ranked ? gut * COINS.ranked : 0], ['Neuer Rang', neuerRang * COINS.rang], ['Training', trail ? 0 : Math.floor(antworten.filter((a) => a.richtig && !a.schon && !a.joker).length / COINS.je)], ['Alles richtig', n > 0 && gut === n && (trail || antworten.some((a) => !a.schon)) ? (trail ? COINS.alles : COINS.trainingAlles) : 0], ['Level aufgestiegen', auf * (trail ? COINS.aufstieg : COINS.trainingAufstieg)], ['Sieben Tage am Stück', erste && serie.tage > 0 && serie.tage % 7 === 0 ? COINS.woche : 0]] as [string, number][]).filter((g) => g[1] > 0);
  const eintrag = { a: 'runde' as const, xp, coins: gruende.reduce((s, g) => s + g[1], 0), n, gut, folge, ...(doppel && { doppel }), ...(level && { level: level.id, sterne }), ...(sprung && { von: sprung.id, ...(ziel && { bis: ziel.id }) }), ...(ranked && { ranked: true }) };
  return { eintrag, vorher, nachher: kasse(mit(eintrag)), serieVorher, serie, neueSterne, sterne, aufstieg: auf > 0, gruende, ziel };
}

// ---- Shop: Aussehen und zwei Helfer, feste Preise
export type Sorte = 'figur' | 'karte' | 'feier' | 'bild' | 'rahmen' | 'titel';
export interface Ware { id: string; fach: Sorte; name: string; preis: number; /** Erst ab diesem Spielerlevel zu haben */ ab: number }
export const WAREN: Ware[] = [
  { id: 'figur-gold', fach: 'figur', name: 'Gold', preis: 0, ab: 1 }, { id: 'figur-rosa', fach: 'figur', name: 'Rosa', preis: 40, ab: 1 }, { id: 'figur-gruen', fach: 'figur', name: 'Gift', preis: 80, ab: 5 }, { id: 'figur-lila', fach: 'figur', name: 'Leere', preis: 120, ab: 8 }, { id: 'figur-weiss', fach: 'figur', name: 'Mondlicht', preis: 200, ab: 12 },
  { id: 'karte-wald', fach: 'karte', name: 'Kluft', preis: 0, ab: 1 }, { id: 'karte-winter', fach: 'karte', name: 'Winter', preis: 100, ab: 4 }, { id: 'karte-vulkan', fach: 'karte', name: 'Vulkan', preis: 180, ab: 9 }, { id: 'karte-nacht', fach: 'karte', name: 'Schatteninseln', preis: 260, ab: 14 },
  { id: 'feier-konfetti', fach: 'feier', name: 'Konfetti', preis: 0, ab: 1 }, { id: 'feier-funken', fach: 'feier', name: 'Funkenregen', preis: 90, ab: 6 }, { id: 'feier-poro', fach: 'feier', name: 'Schneegestöber', preis: 150, ab: 10 },
  { id: 'rahmen-ohne', fach: 'rahmen', name: 'Kein Rahmen', preis: 0, ab: 1 }, { id: 'rahmen-bronze', fach: 'rahmen', name: 'Bronze', preis: 60, ab: 1 }, { id: 'rahmen-frost', fach: 'rahmen', name: 'Frost', preis: 110, ab: 4 }, { id: 'rahmen-gold', fach: 'rahmen', name: 'Gold', preis: 170, ab: 8 }, { id: 'rahmen-hextech', fach: 'rahmen', name: 'Hextech', preis: 240, ab: 11 }, { id: 'rahmen-feuer', fach: 'rahmen', name: 'Drachenfeuer', preis: 350, ab: 16 },
  { id: 'titel-ohne', fach: 'titel', name: 'Kein Titel', preis: 0, ab: 1 }, { id: 'titel-vasall', fach: 'titel', name: 'Vasallenschreck', preis: 50, ab: 1 }, { id: 'titel-ward', fach: 'titel', name: 'Wardmeister', preis: 90, ab: 5 }, { id: 'titel-drache', fach: 'titel', name: 'Drachentöter', preis: 150, ab: 8 }, { id: 'titel-baron', fach: 'titel', name: 'Baronjäger', preis: 220, ab: 12 }, { id: 'titel-legende', fach: 'titel', name: 'Kluftlegende', preis: 400, ab: 20 },
];
/** Das Startbild gibt es für jeden Champion einzeln, deshalb steht es nicht in der Liste oben. */
export const bildWare = (champ: string, name: string): Ware => ({ id: `bild-${champ}`, fach: 'bild', name, preis: 60, ab: 1 });
/** Helfer verbrauchen sich. `k` sorgt dafür, dass zwei Geräte nie doppelt bezahlen. */
export interface Helfer { id: 'schild' | 'doppel'; name: string; text: string; preis: number }
export const HELFER: Helfer[] = [
  { id: 'schild', name: 'Schild', text: 'Rettet deine Serie, wenn du einen Tag verpasst.', preis: 60 },
  { id: 'doppel', name: 'Doppelte XP', text: 'Deine nächste Runde zählt doppelt.', preis: 50 },
];
export const helferStand = (h: Helfer, k: Kasse, s: Serie, heute: number): 'voll' | 'morgen' | 'aktiv' | 'coins' | 'ja' => (h.id === 'schild' ? (s.schilde >= SCHILDE_HOECHSTENS ? 'voll' : k.schilde.has(heute) ? 'morgen' : null) : k.doppel > 0 ? 'aktiv' : null) ?? (k.coins < h.preis ? 'coins' : 'ja');
export const helferKauf = (h: Helfer, k: Kasse, heute: number): Omit<Eintrag, 't' | 'g'> => ({ a: 'kauf', k: h.id === 'schild' ? `schild-${heute}` : `doppel-${k.doppelt + 1}`, was: h.id, coins: -h.preis });
export const GRUND: Record<Sorte, string> = { figur: 'figur-gold', karte: 'karte-wald', feier: 'feier-konfetti', bild: 'bild-ohne', rahmen: 'rahmen-ohne', titel: 'titel-ohne' };
/** Was gerade benutzt wird. Nur, was auch gekauft ist. */
export const benutzt = (wahl: Partial<Record<Sorte, string>> | undefined, k: Kasse, f: Sorte) => { const w = wahl?.[f]; return w && k.gekauft.has(w) ? w : GRUND[f]; };
export const kaufbar = (w: Ware, k: Kasse): 'da' | 'level' | 'coins' | 'ja' => (!w.preis || k.gekauft.has(w.id) ? 'da' : levelVon(k.xp).level < w.ab ? 'level' : k.coins < w.preis ? 'coins' : 'ja');
/** Wer schon vor den Leveln geübt hat, bekommt dafür XP und Coins. Der Eintrag gilt nur einmal. */
export const startEintrag = (versuche: { t: number; r: boolean }[]): Omit<Eintrag, 't' | 'g'> => { const gut = versuche.filter((v) => v.r).length; return { a: 'start', k: 'start', xp: gut * XP.richtig, coins: gut, tage: [...new Set(versuche.map((v) => quizTag(v.t)))].sort((a, b) => a - b) }; };

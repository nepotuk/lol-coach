// Fehlererkennung mit festen Regeln. Verglichen wird nur mit dem eigenen Durchschnitt und dem direkten Gegner, nie mit Rang-Werten.
import type { Spiel } from './typen.ts';
import { KENNZAHLEN, gleichWieder, istSwift, schnitt, todeMitGold, gegnerPause, todeVorObjekt, vielGold, wardPause, WARD_PAUSE, wertVon, type KennzahlId, type Schnitt } from './kennzahlen.ts';
import { ortVon } from './spiel.ts';
import type { Grenzen, WerteDatei, WertId } from './werte.ts';
import { liste, mehrzahl, minute, prozent, zahl } from './format.ts';

export type RegelId = 'farm10' | 'farm15' | 'farmGesamt' | 'farmEinbruch' | 'laneGold' | 'laneXp' | 'todeFrueh' | 'todeSerie' | 'todeObjekt' | 'todeTief'
  | 'killBeteiligung' | 'schaden' | 'objekte' | 'vision' | 'wardPause' | 'controlWards' | 'goldTod' | 'itemSpaet';
export type Bereich = 'Farm' | 'Lane' | 'Tode' | 'Wirkung' | 'Vision' | 'Gold';

export interface Befund {
  regel: RegelId; schwere: 1 | 2 | 3; was: string; warum: string; naechstes: string;
  /** gesetzt, wenn ein Teil der Aussage nur geschätzt ist */
  vermutung?: string;
  minuten: { sek: number; text: string }[];
}
export interface Matchup { schwer: boolean; quote: number; spiele: number }
interface Kontext { s: Spiel; o: (id: KennzahlId) => Schnitt | null; matchup: Matchup | null; /** Aus gezählten Spielen des eigenen Rangs, siehe werte.ts */ grenzen?: Grenzen | null }
/** Ab diesem Rückstand auf den direkten Gegner gibt es einen Hinweis: weiter hinten als drei von vier Spielern im eigenen Rang. `fest` gilt, solange noch nicht genug gezählt ist, und in Swiftplay. */
const grenze = (k: Kontext, id: WertId, fest: number) => (istSwift(k.s) ? null : k.grenzen?.abstand[id]) ?? fest;
export interface Regel {
  id: RegelId; bereich: Bereich; titel: string; kennzahl: KennzahlId; warum: string; naechstes: string;
  pruefe: (k: Kontext) => { schwere: 1 | 2 | 3; was: string; minuten?: Befund['minuten']; vermutung?: string } | null;
}

/** Vergleicht mit Durchschnitt und Gegner. Liefert den Satz dazu, wenn mindestens einer der Abstände groß genug ist. */
function hinten({ s, o }: Kontext, id: KennzahlId, abSchnitt: (avg: number) => number, abGegner: number): { stark: number; satz: string } | null {
  const k = KENNZAHLEN[id], w = wertVon(id, s);
  if (w == null) return null;
  const dir = k.besser === 'hoch' ? 1 : -1;
  const avg = o(id), g = k.gegner?.(s) ?? null;
  const a = avg ? ((avg.wert - w) * dir) / Math.max(abSchnitt(avg.wert), 1e-9) : 0;
  const b = g != null ? ((g - w) * dir) / abGegner : 0;
  const stark = Math.max(a, b);
  if (stark < 1) return null;
  const teile = [];
  if (avg && a > 0) teile.push(`dein Schnitt liegt bei ${k.zeige(avg.wert)}`);
  // Beim ersten Item sind es Uhrzeiten. „Min. und …“ liest sich schlecht, deshalb zwei Sätze.
  const item = id === 'erstesItem';
  if (g != null && b > 0) teile.push(item ? `dein Gegner hatte seins bei ${k.zeige(g).replace(/ Min\.$/, '')}` : `dein Gegner hatte ${k.zeige(g)}`);
  const satz = item ? teile.map((x) => x.charAt(0).toUpperCase() + x.slice(1)).join(' ') : liste(teile);
  return { stark, satz: satz.charAt(0).toUpperCase() + satz.slice(1).replace(/\.$/, '') };
}
const schwere = (stark: number): 1 | 2 | 3 => (stark >= 2.2 ? 3 : stark >= 1.5 ? 2 : 1);
const matchupSatz = (m: Matchup | null) => (m?.schwer ? ` Das Matchup war laut Konter-Daten schwer (${prozent(m.quote, 1)} Siegquote), das ist schon eingerechnet.` : '');
const orte = (t: Parameters<typeof ortVon>[0][]) => liste([...new Set(t.map(ortVon))]);

/** Ab diesem Anteil des Tempos aus der Laning-Phase gilt die Farm danach als gehalten. Von Hand festgelegt, nicht gemessen. */
export const FARM_GEHALTEN = 0.7;
export const REGELN: Regel[] = [
  {
    id: 'farm10', bereich: 'Farm', titel: 'Wenig Farm in den ersten 10 Minuten', kennzahl: 'cs10',
    warum: 'Jeder verpasste Vasall ist verlorenes Gold. Dein erstes Item kommt später, und du bist in den ersten Kämpfen schwächer.',
    naechstes: 'Achte bis Minute 10 nur auf eins: jeden Vasallen mit dem letzten Schlag holen. Tausche Schaden nur, wenn gerade kein Vasall stirbt.',
    pruefe: (k) => {
      const f = k.matchup?.schwer ? 1.5 : 1, h = hinten(k, 'cs10', (a) => Math.max(8, a * 0.12) * f, grenze(k, 'cs10', 12) * f);
      return h && { schwere: schwere(h.stark), was: `Bei Minute 10 hattest du ${k.s.ich.cs10} CS. ${h.satz}.${matchupSatz(k.matchup)}`, minuten: [{ sek: 300, text: 'Letzte Schläge in der Lane ansehen' }] };
    },
  },
  {
    id: 'farm15', bereich: 'Farm', titel: 'Wenig Farm bis Minute 15', kennzahl: 'cs15',
    warum: 'Bis Minute 15 entsteht der größte Teil deines Goldes aus Vasallen. Wer hier zurückliegt, muss es sich über riskante Kämpfe zurückholen.',
    naechstes: 'Kehre nach jedem Rückzug sofort zur nächsten Vasallenwelle zurück. Geh erst danach auf andere Lanes.',
    pruefe: (k) => {
      const f = k.matchup?.schwer ? 1.5 : 1, h = hinten(k, 'cs15', (a) => Math.max(11, a * 0.12) * f, grenze(k, 'cs15', 18) * f);
      return h && { schwere: schwere(h.stark), was: `Bei Minute 15 hattest du ${k.s.ich.cs15} CS. ${h.satz}.${matchupSatz(k.matchup)}`, minuten: [{ sek: 720, text: 'Welche Welle hast du verpasst?' }] };
    },
  },
  {
    id: 'farmGesamt', bereich: 'Farm', titel: 'Wenig Farm im ganzen Spiel', kennzahl: 'csMin',
    warum: 'Farm ist das sicherste Gold im Spiel. Fehlt es, fehlen dir am Ende ganze Items.',
    naechstes: 'Frag dich nach jedem Kampf: Wo ist die nächste freie Welle? Hol sie, bevor du wieder in der Gruppe läufst.',
    pruefe: (k) => {
      const h = hinten(k, 'csMin', () => 0.8, grenze(k, 'csMin', 1.2));
      return h && { schwere: schwere(h.stark), was: `Du hattest ${KENNZAHLEN.csMin.zeige(wertVon('csMin', k.s)!)} CS pro Minute. ${h.satz}.` };
    },
  },
  {
    id: 'farmEinbruch', bereich: 'Farm', titel: 'Farm bricht nach der Lane ein', kennzahl: 'csHalten',
    warum: 'Nach der Laning-Phase liegen Wellen auf den Seitenlanes. Holst du sie nicht, bekommst du kaum noch Gold, während der Gegner weiter farmt.',
    naechstes: 'Hol ab Minute 15 jede Welle auf der Seitenlane, solange kein Drache oder Baron ansteht. Danach zurück zum Team.',
    pruefe: (k) => {
      const w = wertVon('csHalten', k.s), g = KENNZAHLEN.csHalten.gegner!(k.s), avg = k.o('csHalten');
      // In Swiftplay kommen ab Minute 12 mehr Wellen. Dort sagt der Vergleich mit den ersten 15 Minuten nichts aus.
      if (w == null || w >= FARM_GEHALTEN || istSwift(k.s)) return null;
      if (!((g != null && g - w > 0.15) || (avg && avg.wert - w > 0.12) || w < 0.45)) return null;
      return { schwere: w < 0.4 ? 3 : w < 0.55 ? 2 : 1, was: `Nach Minute 15 hast du nur noch ${prozent(w)} deines vorherigen Farm-Tempos geschafft.${g != null && g > w ? ` Dein Gegner hielt ${prozent(g)}.` : ''}`, minuten: [{ sek: 960, text: 'Ab hier: Wo waren freie Wellen?' }] };
    },
  },
  {
    id: 'laneGold', bereich: 'Lane', titel: 'Gold-Rückstand in der Lane', kennzahl: 'gold15',
    warum: 'Mit weniger Gold hat dein Gegner früher stärkere Items. Dann verlierst du auch Kämpfe, die sonst ausgeglichen wären.',
    naechstes: 'Liegst du hinten, spiel sicher: farm nah an deinem Turm und warte auf deinen Jungler, statt den Rückstand allein aufzuholen.',
    pruefe: (k) => {
      const { s, matchup } = k, a = wertVon('gold10', s), b = wertVon('gold15', s), f = matchup?.schwer ? 1.5 : 1;
      const stark = Math.max(a == null ? 0 : -a / (grenze(k, 'gold10', 500) * f), b == null ? 0 : -b / (grenze(k, 'gold15', 800) * f));
      if (stark < 1) return null;
      const teile = [a != null && a < 0 && `bei Minute 10 lagst du ${zahl(-a)} Gold hinten`, b != null && b < 0 && `bei Minute 15 ${zahl(-b)} Gold${a != null && a < 0 ? '' : ' hinten'}`].filter(Boolean) as string[];
      const satz = liste(teile);
      return { schwere: schwere(stark), was: `Gegen deinen direkten Gegner: ${satz}.${matchupSatz(matchup)}`, minuten: groessterGoldverlust(s) };
    },
  },
  {
    id: 'laneXp', bereich: 'Lane', titel: 'XP-Rückstand in der Lane', kennzahl: 'xp15',
    warum: 'Ein Level weniger heißt weniger Leben und schwächere Fähigkeiten. Besonders vor Level 6 entscheidet das Kämpfe.',
    naechstes: 'Bleib auch dann in der Nähe der Vasallen, wenn du sie nicht treffen kannst. XP bekommst du schon fürs Danebenstehen.',
    pruefe: (k) => {
      const { s, matchup } = k, a = wertVon('xp10', s), b = wertVon('xp15', s), f = matchup?.schwer ? 1.5 : 1, g10 = grenze(k, 'xp10', 600), g15 = grenze(k, 'xp15', 1000);
      const stark = Math.max(a == null ? 0 : -a / (g10 * f), b == null ? 0 : -b / (g15 * f));
      if (stark < 1) return null;
      const bei15 = b != null && b < 0 && (a == null || -b / g15 >= -a / g10);
      return { schwere: schwere(stark), was: `Bei Minute ${bei15 ? 15 : 10} lagst du ${zahl(-(bei15 ? b! : a!))} XP hinter deinem Gegner.${matchupSatz(matchup)}` };
    },
  },
  {
    id: 'todeFrueh', bereich: 'Tode', titel: 'Zu frühe Tode', kennzahl: 'todeFrueh',
    warum: 'Ein früher Tod kostet doppelt: Der Gegner bekommt Gold, und du verpasst eine ganze Welle.',
    naechstes: 'Hast du weniger als die Hälfte deines Lebens, geh zurück, statt noch eine Welle zu holen. Schau vor jedem Vorstoß auf die Minikarte.',
    pruefe: ({ s }) => {
      const t = s.tode?.filter((x) => x.sek < 600) ?? [];
      // Swiftplay beginnt auf Level 3, Kämpfe gibt es dort früher. Zwei frühe Tode sind normal.
      const n = t.length - (istSwift(s) ? 1 : 0);
      return n < 2 ? null : { schwere: n >= 4 ? 3 : n === 3 ? 2 : 1, was: `Du bist vor Minute 10 schon ${t.length}-mal gestorben (${t.map((x) => minute(x.sek)).join(', ')}).`, minuten: t.map((x) => ({ sek: x.sek, text: `Früher Tod ${ortVon(x)}` })) };
    },
  },
  {
    id: 'todeSerie', bereich: 'Tode', titel: 'Gleich nach dem Wiederbeleben gestorben', kennzahl: 'todeSerie',
    warum: 'Nach einem Tod liegst du zurück. Wer sofort wieder kämpft, tut das mit Nachteil und macht den Rückstand größer.',
    naechstes: 'Farm nach einem Tod erst eine sichere Welle, bevor du wieder kämpfst. Atme einmal durch und schau, wer vom Gegner fehlt.',
    pruefe: ({ s }) => {
      const r = gleichWieder(s) ?? []; if (!r.length) return null;
      const l = r.reduce((a, b) => (b.nach < a.nach ? b : a));
      return { schwere: Math.min(3, r.length) as 1 | 2 | 3, was: `Bei ${minute(l.tod.sek)} bist du gestorben, nur ${mehrzahl(l.nach, 'Sekunde', 'Sekunden')} nach dem Wiederbeleben.${r.length > 1 ? ` So etwas ist ${r.length}-mal passiert.` : ''}`, minuten: r.map((x) => ({ sek: x.tod.sek, text: 'Gleich nach dem Wiederbeleben gestorben' })) };
    },
  },
  {
    id: 'todeObjekt', bereich: 'Tode', titel: 'Tode kurz vor Drache oder Baron', kennzahl: 'todeObjekt',
    warum: 'Bist du tot, kämpft dein Team in Unterzahl. Der Gegner bekommt Drache oder Baron fast geschenkt.',
    naechstes: 'Steht Drache oder Baron an, sei eine Minute vorher am Leben und beim Team. Geh dann nicht mehr allein auf eine Seitenlane.',
    pruefe: ({ s }) => {
      const t = todeVorObjekt(s) ?? [];
      if (!t.length) return null;
      const baron = t.some((x) => x.objekt.art === 'baron');
      return {
        schwere: baron || t.length > 2 ? 3 : t.length === 2 ? 2 : 1,
        was: liste(t.map((x) => `${x.objekt.sek - x.tod.sek} Sekunden nach deinem Tod bei ${minute(x.tod.sek)} holte der Gegner den ${x.objekt.art === 'baron' ? 'Baron' : 'Drachen'}`)) + '.',
        vermutung: 'Ob der Gegner das Monster auch sonst bekommen hätte, sagen die Daten nicht.',
        minuten: t.map((x) => ({ sek: x.tod.sek, text: `Tod vor ${x.objekt.art === 'baron' ? 'Baron' : 'Drache'}` })),
      };
    },
  },
  {
    id: 'todeTief', bereich: 'Tode', titel: 'Tode in der gegnerischen Hälfte', kennzahl: 'todeTief',
    warum: 'Tief beim Gegner ist der Rückweg lang, und Hilfe ist weit weg. Solche Tode lassen sich am leichtesten vermeiden.',
    naechstes: 'Geh nur über den Fluss, wenn du mindestens drei Gegner auf der Karte siehst oder dein Team neben dir steht.',
    pruefe: ({ s }) => {
      const alle = s.tode ?? [], t = alle.filter((x) => x.gegnerHaelfte);
      return t.length < 3 ? null : { schwere: t.length >= 6 ? 3 : t.length >= 4 ? 2 : 1, was: `${t.length} deiner ${alle.length} Tode passierten in der gegnerischen Hälfte, ${orte(t)}.`, minuten: t.slice(0, 3).map((x) => ({ sek: x.sek, text: `Tod tief beim Gegner, ${ortVon(x)}` })) };
    },
  },
  {
    id: 'killBeteiligung', bereich: 'Wirkung', titel: 'Selten bei Kills dabei', kennzahl: 'killBeteiligung',
    warum: 'Fehlst du in Kämpfen, spielt dein Team dort zu viert. Außerdem entgeht dir Gold für Kills und Hilfen.',
    naechstes: 'Schieb deine Welle zuerst zum Gegner und lauf dann los. So verlierst du nichts, wenn du deinem Team hilfst.',
    pruefe: (k) => {
      const h = hinten(k, 'killBeteiligung', () => 0.12, grenze(k, 'killBeteiligung', 0.2));
      return h && { schwere: schwere(h.stark), was: `Du warst an ${prozent(k.s.ich.killBeteiligung!)} der Kills deines Teams beteiligt. ${h.satz}.` };
    },
  },
  {
    id: 'schaden', bereich: 'Wirkung', titel: 'Wenig Anteil am Schaden', kennzahl: 'schadensanteil',
    warum: 'Auf deiner Rolle verlässt sich das Team auf deinen Schaden. Fehlt er, gewinnt ihr Kämpfe trotz Vorteil nicht.',
    naechstes: 'Greif in Kämpfen immer den Gegner an, den du gefahrlos erreichst, statt auf das perfekte Ziel zu warten.',
    pruefe: (k) => {
      const h = hinten(k, 'schadensanteil', () => 0.06, grenze(k, 'schadensanteil', 0.1));
      return h && { schwere: schwere(h.stark), was: `Von dir kamen ${prozent(k.s.ich.schadensanteil!)} des Team-Schadens. ${h.satz}.` };
    },
  },
  {
    id: 'objekte', bereich: 'Wirkung', titel: 'Selten bei Drache und Baron dabei', kennzahl: 'objekte',
    warum: 'Drachen stärken das ganze Team dauerhaft, der Baron für 3 Minuten. Zu fünft holt ihr sie schneller und sicherer.',
    naechstes: 'Merk dir die Zeit des nächsten Drachen und sei 30 Sekunden vorher in der Nähe.',
    pruefe: (k) => {
      const w = wertVon('objekte', k.s), avg = k.o('objekte');
      if (w == null || (k.s.teamObjekte ?? 0) < 3) return null;
      if (!(w < 0.34 || (avg && avg.wert - w > 0.3))) return null;
      return { schwere: w === 0 ? 2 : 1, was: `Dein Team holte ${k.s.teamObjekte} große Monster (${istSwift(k.s) ? 'Drachen und Barone' : 'Drachen, Barone, Herolde'}). Du warst an ${k.s.meineObjekte} beteiligt.` };
    },
  },
  {
    id: 'vision', bereich: 'Vision', titel: 'Wenig Sicht auf der Karte', kennzahl: 'visionMin',
    warum: 'Ohne Wards siehst du den gegnerischen Jungler nicht kommen. Viele Tode fangen damit an.',
    naechstes: 'Stell deinen Ward in einen Busch am Fluss, bevor du nach vorn gehst. Dann siehst du früh, wer durch den Fluss kommt.',
    pruefe: (k) => {
      const h = hinten(k, 'visionMin', () => 0.25, grenze(k, 'visionMin', 0.4));
      return h && { schwere: Math.min(2, schwere(h.stark)) as 1 | 2, was: `Dein Vision Score lag bei ${zahl(wertVon('visionMin', k.s)!, 2)} pro Minute. ${h.satz}.` };
    },
  },
  {
    id: 'wardPause', bereich: 'Vision', titel: 'Lange keinen Ward gestellt', kennzahl: 'wardPause',
    warum: 'Dein gelber Ward ist kostenlos und lädt immer wieder auf. Liegt er voll in der Tasche, verschenkst du Sicht.',
    naechstes: 'Schau jedes Mal auf deinen Ward, wenn du aus der Basis kommst. Ist er bereit, stell ihn auf dem Weg zur Lane.',
    pruefe: ({ s }) => {
      const p = wardPause(s);
      // Fast jeder lässt einmal so lange aus. Ein Hinweis ist es nur, wenn dein direkter Gegner das nicht getan hat.
      const g = gegnerPause(s); if (!p || p.sek <= WARD_PAUSE || g == null || g > WARD_PAUSE) return null;
      return { schwere: p.sek >= 600 ? 2 : 1, was: `Zwischen ${minute(p.ab)} und ${minute(p.ab + p.sek)} hast du keinen Ward gestellt. Dein Gegner hat nie so lange gewartet.`, minuten: [{ sek: p.ab + WARD_PAUSE, text: 'Hier war dein Ward längst wieder bereit' }] };
    },
  },
  {
    // Außer Supports kauft kaum jemand Control Wards. Ein Hinweis ist das deshalb nur, wenn der direkte Gegner mehr gekauft hat.
    id: 'controlWards', bereich: 'Vision', titel: 'Weniger Control Wards als dein Gegner', kennzahl: 'controlWards',
    warum: 'Ein Control Ward kostet 75 Gold. Er bleibt stehen, bis ihn jemand zerstört, und schaltet gegnerische Wards aus.',
    naechstes: 'Hast du beim Einkaufen 75 Gold übrig, nimm einen Control Ward mit und stell ihn vor dem nächsten Drachen in den Fluss.',
    pruefe: ({ s }) => {
      const n = s.ich.controlWards, g = s.gegner?.controlWards;
      if (n == null || g == null || s.dauer < 1200 || g - n < (s.rolle === 'UTILITY' ? 2 : 1)) return null;
      return { schwere: 1, was: `Du hast ${n === 0 ? 'keinen Control Ward' : mehrzahl(n, 'Control Ward', 'Control Wards')} gekauft, dein Gegner ${g}.` };
    },
  },
  {
    id: 'goldTod', bereich: 'Gold', titel: 'Viel ungenutztes Gold beim Tod', kennzahl: 'goldTod',
    warum: 'Gold in der Tasche macht dich nicht stärker. Du kämpfst dann ohne das Item, das du schon bezahlen könntest.',
    naechstes: 'Hast du genug für das nächste Teil, schieb die Welle zum Gegner und geh einkaufen, bevor du wieder kämpfst.',
    pruefe: ({ s }) => {
      const t = todeMitGold(s) ?? [], max = Math.max(0, ...t.map((x) => x.goldVorher!));
      const mal = istSwift(s) ? 1.8 : 1; if (!(t.length >= 2 || max >= 2200 * mal)) return null;
      return {
        schwere: t.length >= 3 || max >= 2800 * mal ? 3 : 2,
        was: t.length === 1 ? `Bei deinem Tod um ${minute(t[0].sek)} hattest du rund ${zahl(Math.round(max / 100) * 100)} Gold nicht ausgegeben.` : `Bei ${t.length} Toden hattest du mehr als ${zahl(vielGold(s))} Gold nicht ausgegeben, einmal sogar rund ${zahl(Math.round(max / 100) * 100)}.`,
        vermutung: 'Der Goldstand kommt nur einmal pro Minute. Er kann beim Tod etwas höher gewesen sein.',
        minuten: t.map((x) => ({ sek: x.sek, text: `Tod mit rund ${zahl(Math.round(x.goldVorher! / 100) * 100)} Gold` })),
      };
    },
  },
  {
    id: 'itemSpaet', bereich: 'Gold', titel: 'Erstes Item kommt spät', kennzahl: 'erstesItem',
    warum: 'Mit dem ersten fertigen Item wird dein Champion spürbar stärker. Wer es zuerst hat, bestimmt die nächsten Kämpfe.',
    naechstes: 'Spar auf ein Item, statt mehrere anzufangen, und geh einkaufen, sobald das Gold für das nächste große Teil reicht.',
    pruefe: (k) => {
      const f = k.matchup?.schwer ? 1.3 : 1, h = hinten(k, 'erstesItem', () => 120 * f, 120 * f);
      return h && { schwere: schwere(h.stark), was: `Dein erstes großes Item war bei ${minute(k.s.ich.erstesItem!)} fertig. ${h.satz}.`, minuten: [{ sek: k.s.ich.erstesItem!, text: 'Erstes Item fertig' }] };
    },
  },
];
export const REGEL = Object.fromEntries(REGELN.map((r) => [r.id, r])) as Record<RegelId, Regel>;

function groessterGoldverlust(s: Spiel): Befund['minuten'] {
  const g = s.verlauf?.goldDiff ?? [];
  let best = 0, bei = -1;
  for (let i = 3; i < Math.min(16, g.length); i++) {
    if (g[i] == null || g[i - 2] == null) continue;
    const d = g[i]! - g[i - 2]!;
    if (d < best) { best = d; bei = i - 2; }
  }
  return bei > 0 && best < -250 ? [{ sek: bei * 60, text: `In 2 Minuten ${zahl(-best)} Gold verloren` }] : [];
}

export type MatchupFinder = (champ: string, gegner: string, rolle: Spiel['rolle']) => Matchup | null;
export interface Auswertung { befunde: Befund[]; gut: string; /** Bis zu drei Dinge, das stärkste zuerst. Das erste ist `gut`. */ gutes: string[]; matchup: Matchup | null; vergleichSpiele: number; minuten: Befund['minuten']; ohneTimeline: boolean }

/** Vergleichsbasis: bis zu 20 frühere Spiele derselben Rolle. */
export const fruehere = (s: Spiel, alle: Spiel[]) =>
  alle.filter((x) => x.rolle === s.rolle && x.id !== s.id && x.start < s.start).sort((a, b) => b.start - a.start).slice(0, 20);

export function werteAus(s: Spiel, alle: Spiel[], finde?: MatchupFinder, werte?: WerteDatei | null): Auswertung {
  const basis = fruehere(s, alle), cache = new Map<KennzahlId, Schnitt | null>();
  const o = (id: KennzahlId) => { if (!cache.has(id)) cache.set(id, schnitt(id, basis)); return cache.get(id)!; };
  const matchup = s.gegner && finde ? finde(s.ich.champ, s.gegner.champ, s.rolle) : null;
  const k: Kontext = { s, o, matchup, grenzen: werte?.rollen[s.rolle] };
  const befunde = REGELN.flatMap((r): Befund[] => {
    if (KENNZAHLEN[r.kennzahl].ohne?.includes(s.rolle)) return [];
    const b = r.pruefe(k);
    return b ? [{ regel: r.id, warum: r.warum, naechstes: r.naechstes, minuten: [], ...b }] : [];
  }).sort((a, b) => b.schwere - a.schwere || GEWICHT.indexOf(REGEL[a.regel].bereich) - GEWICHT.indexOf(REGEL[b.regel].bereich));
  const minuten = befunde.flatMap((b) => b.minuten).sort((a, b) => a.sek - b.sek)
    .filter((m, i, a) => i === 0 || m.sek - a[i - 1].sek > 45).slice(0, 5);
  const gutes = wasGutLief(k, befunde);
  return { befunde, gut: gutes[0], gutes, matchup, vergleichSpiele: basis.length, minuten, ohneTimeline: !s.verlauf };
}
const GEWICHT: Bereich[] = ['Tode', 'Lane', 'Farm', 'Gold', 'Wirkung', 'Vision'];

/** Höchstens drei Verbesserungen, möglichst aus verschiedenen Bereichen */
export function wichtigste(befunde: Befund[], n = 3): Befund[] {
  const erste = befunde.filter((b, i) => befunde.findIndex((x) => REGEL[x.regel].bereich === REGEL[b.regel].bereich) === i);
  return erste.slice(0, n);
}

const LOB: Partial<Record<KennzahlId, { ab: number; satz: (w: string) => string }>> = {
  cs10: { ab: 6, satz: (w) => `Starke Farm: ${w} CS bei Minute 10` }, csMin: { ab: 0.6, satz: (w) => `Gute Farm über das ganze Spiel: ${w} CS pro Minute` },
  killBeteiligung: { ab: 0.1, satz: (w) => `Du warst an ${w} der Kills deines Teams beteiligt` }, schadensanteil: { ab: 0.05, satz: (w) => `Starker Schaden: ${w} kamen von dir` },
  visionMin: { ab: 0.2, satz: (w) => `Gute Übersicht: Vision Score ${w} pro Minute` }, tode: { ab: 2, satz: (w) => `Sicher gespielt: nur ${w} ${w === '1' ? 'Tod' : 'Tode'}` },
  erstesItem: { ab: 60, satz: (w) => `Schnelles erstes Item: fertig bei ${w}` }, gold15: { ab: 500, satz: (w) => `Lane gewonnen: ${w} Gold gegen deinen Gegner bei Minute 15` },
};
/** Lobt nie etwas, das im selben Spiel als Fehler auftaucht. */
function wasGutLief({ s, o }: Kontext, befunde: Befund[]): string[] {
  const fehler = new Set(befunde.map((b) => { const k = REGEL[b.regel].kennzahl; return k?.startsWith('tode') ? 'tode' : k; }));
  const alle: { stark: number; satz: string }[] = [];
  for (const [id, l] of Object.entries(LOB) as [KennzahlId, NonNullable<(typeof LOB)[KennzahlId]>][]) {
    const k = KENNZAHLEN[id], w = wertVon(id, s);
    if (w == null || fehler.has(id)) continue;
    const dir = k.besser === 'hoch' ? 1 : -1, avg = o(id), g = k.gegner?.(s) ?? (id === 'gold15' ? 0 : null);
    const stark = Math.max(avg ? ((w - avg.wert) * dir) / l.ab : 0, g != null ? ((w - g) * dir) / (l.ab * 1.3) : 0);
    if (stark >= 0.8) {
      const mehr = avg && (w - avg.wert) * dir > 0 ? `. Dein Schnitt: ${k.zeige(avg.wert)}.` : g != null && id !== 'gold15' ? `. Dein Gegner: ${k.zeige(g)}.` : '.';
      alle.push({ stark, satz: (l.satz(k.zeige(w)) + mehr).replace(/\.\.(?=\s|$)/g, '.') });
    }
  }
  if (alle.length) return alle.sort((a, b) => b.stark - a.stark).slice(0, 3).map((x) => x.satz);
  if (s.tode && !s.tode.some((t) => t.sek < 600)) return ['Du bist in den ersten 10 Minuten nicht gestorben.'];
  if (s.ich.a != null && s.ich.k != null && s.ich.k + s.ich.a > 0) return [`Du hast an ${mehrzahl(s.ich.k + s.ich.a, 'Kill', 'Kills')} mitgewirkt.`];
  return [s.sieg ? 'Du hast das Spiel gewonnen.' : 'Du hast das Spiel zu Ende gespielt. Daraus lernst du am meisten.'];
}

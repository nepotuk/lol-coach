// Lernbereich: welche Fragen als Nächstes kommen, was schon sitzt und Fragen aus eigenen Spielen. Der Inhalt steht in schulfragen.ts.
import { obenUm, uebungsDrache, type GrubenId, type Oben } from './gruben.ts';
import type { Versuch } from './abgleich.ts';
import { minute, zahl } from './format.ts';
import type { RegelId } from './regeln.ts';
import { fehlteBei } from './kennzahlen.ts';
import { KARTE } from './spiel.ts';
import type { ObjektArt, Rolle, Spiel } from './typen.ts';
import { BARON, KAPITEL, RANG_FRAGEN, SPRUNG, stufe, zielSchwere, type Kapitel, type Stufe } from './belohnung.ts';
import type { Schwere } from './koennen.ts';
import { FRAGEN, LANE, ORTE, THEMEN, type FigurId, type Frage, type Ort, type Szene, type Thema } from './schulfragen.ts';

export const RUNDE = 8;
/** Vier Trainings neben dem Baron Trail. Jedes mischt Fragen aus seinen Themen. */
export interface Training { id: 'champs' | 'taktik' | 'items' | 'woerter'; name: string; text: string; themen: Thema[] }
export const TRAINING: Training[] = [
  { id: 'champs', name: 'Champion-Wissen', text: 'Fähigkeiten und Schaden', themen: ['champs'] },
  { id: 'taktik', name: 'Spieltaktik', text: 'Drache, Lane, Teamkampf', themen: ['basis', 'rolle', 'ziele', 'lane', 'sicht', 'kampf'] },
  { id: 'items', name: 'Items', text: 'Was du wann kaufst', themen: ['items'] },
  { id: 'woerter', name: 'Fachwörter', text: 'Gank, Peel und Poke', themen: ['woerter'] },
];
/** So viele Fragen einer Runde dürfen aus eigenen Spielen kommen */
export const AUS_SPIELEN = 1;
/** Und so viele aus echten Ranked-Spielen anderer */
export const AUS_ECHTEN = 1;
/** Und so viele aus Fachwörtern, Items, Champions und Drachenarten */
export const AUS_WISSEN = 2;
/** Weniger neue Fragen als das gibt es nie in einer Runde. Erst dann füllen die ältesten auf. */
export const MINDESTENS = 4;
/** Nach so vielen richtigen Antworten am Stück gilt eine Frage als gelernt */
export const SITZT = 2;
/** Tage, bis eine Frage wiederkommt, je nachdem, wie oft sie zuletzt am Stück richtig war */
const PAUSE = [1, 3, 7, 14, 30], TAG = 864e5;

export type Bereich = Thema | 'eigene' | 'echt';
/** Fragen, die fast dasselbe wollen */
const GRUPPEN: Record<string, string[]> = {
  drachekommt: ['z-vorher', 'z-sup-sicht', 'z-jgl-vorher', 's-wann', 'z-tod', 'z-gegnerseele'], ping: ['z-ping', 'z-ping-nein', 'z-top-tp', 'z-top-ohne', 'z-baron-blind'], zeit: ['z-erster', 'z-naechster', 'z-reihe'],
  gewonnen: ['b-kills', 'z-baron-gut', 'l-gewonnen', 'z-herold', 'z-baron', 'b-inhib'], gold: ['l-gold', 'j-gold', 'l-rueckruf'], fehlen: ['s-fehlen', 's-ping', 'k-spaet', 's-oben', 's-busch'], platz: ['k-platz', 'k-frueh', 'k-vorn', 'k-zuerst', 'k-eng'],
  turm: ['b-turm1', 'b-turm2'], welle: ['l-halten', 'l-schieben', 'l-spaeter'], lagerxp: ['r-lager', 'r3-lager'], baronsicht: ['z-baron-blind', 's3-baron'], friert: ['l3-freeze', 'l3-brechen', 'w-freeze'], blitz: ['l-blitzweg', 'l3-blitz'],
  wer: ['r-smite', 'r-sicht', 'r-mid', 'r-top', 'r-adc', 'r-farm-sup', 's-alle'],
};
/** Fragen von vor dem Sprungtest, die mehr als Grundwissen brauchen. Neuere tragen ihre Stufe selbst. */
const MITTEL = new Set(('b-turm2 b-quest b-warten b-inhibzeit r-top-split r-mid-frei r-top-tele r-mid-welle r-sup-allein r-jgl-frei z-naechster z-seele z-larven z-herold z-vorher z-ping-nein z-top-tp z-top-ohne z-top-larven z-jgl-vorher z-gegnerseele z-ahnen z-reihe l-rueckruf l-halten l-aggro l-hinten l-gewonnen l-spaeter l-level2 l-blitzweg l-kanonenwelle l-reihe j-seite j-lassen j-welle j-oben j-vorrang j-blitz '
  + 's-control s-anzahl s-hinten s-oben s-linse s-feen s-imbusch s-alleoben s-wann k-ziel k-platz k-jagen k-warten k-hinterher k-nachkill i-wunden2 i-durchdringung i-leerenstab i-randuin i-solari i-schleier w-freeze w-split w-peel w-poke w-kite w-dive w-back w-flank w-scale').split(' '));
/** Wie schwer eine Frage ist: 1 Grundwissen, 2 mittel, 3 schwer, 4 für Erfahrene, 5 sehr schwer */
export const schwere = (f: Frage): Schwere => f.stufe ?? (MITTEL.has(f.id) || f.id.startsWith('c-kann-') ? 2 : 1);
/** Für die Auswahl: erst, was zur gewünschten Schwere passt, dann das daneben. Der Zufall mischt ab und zu etwas Leichteres oder Schwereres dazu. */
const nachSchwere = (l: Frage[], k: number | undefined, zufall: () => number, streuung = 1.25) => (k ? l.map((f) => ({ f, w: Math.abs(schwere(f) - k) + zufall() * streuung })).sort((a, b) => a.w - b.w).map((x) => x.f) : mische(l, zufall));
const KERN = new Map(Object.entries(GRUPPEN).flatMap(([k, l]) => l.map((id) => [id, k] as const)));
export const kernVon = (f: Frage) => f.kern ?? KERN.get(f.id) ?? f.id;
export const schulId = (b: Bereich) => `schule-${b}`;
export const passt = (f: Frage, r: Rolle) => !f.rollen || f.rollen.includes(r);
export const fragenFuer = (r: Rolle, t?: Thema | null) => FRAGEN.filter((f) => passt(f, r) && (!t || f.thema === t));

export interface Fach { reihe: number; zuletzt: number; mal: number; falsch: boolean }
/** Stand je Frage, aus allen Versuchen in zeitlicher Folge */
export function faecher(versuche: Versuch[]): Map<string, Fach> {
  const m = new Map<string, Fach>();
  for (const v of [...versuche].sort((a, b) => a.t - b.t)) if (v.f) { const a = m.get(v.f); m.set(v.f, { reihe: v.r ? (a?.reihe ?? 0) + 1 : 0, zuletzt: v.t, mal: (a?.mal ?? 0) + 1, falsch: !v.r }); }
  return m;
}
export const sitzt = (f?: Fach) => !!f && f.reihe >= SITZT;
export const dran = (f: Fach | undefined, jetzt: number) => !f || jetzt - f.zuletzt >= PAUSE[Math.min(f.reihe, PAUSE.length - 1)] * TAG;

export interface ThemenStand { thema: Thema; gelernt: number; von: number }
export const themenStand = (r: Rolle, m: Map<string, Fach>): ThemenStand[] => THEMEN.map(({ id }) => { const l = fragenFuer(r, id); return { thema: id, gelernt: l.filter((f) => sitzt(m.get(f.id))).length, von: l.length }; });

/** Je höher, desto eher kommt die Frage dran. `fehler` ist nach Häufigkeit sortiert, der häufigste zuerst. */
export function gewicht(f: Frage, fach: Fach | undefined, fehler: RegelId[], jetzt: number): number {
  const platz = Math.min(...(f.hilft ?? []).map((h) => fehler.indexOf(h)).filter((i) => i >= 0)), hilft = Number.isFinite(platz) ? Math.max(2, 6 - platz) : 0;
  if (!fach) return 4 + hilft;
  return dran(fach, jetzt) ? 3 + hilft : hilft / 4 - 4;
}
export function mische<X>(l: X[], zufall = Math.random): X[] { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/** Eine Runde. Ohne Thema mischt sie alles, dann sind bis zu zwei Fragen aus eigenen Spielen dabei. */
export function baueRunde({ rolle, thema = null, themen = thema ? [thema] : null, fehler = [], stand, eigene = [], echte = [], wissen = [], jetzt = Date.now(), zufall = Math.random, anzahl = RUNDE, koennen }: { rolle: Rolle; thema?: Thema | null; /** Mehrere Themen zusammen, wie im Training */ themen?: Thema[] | null; fehler?: RegelId[]; stand: Map<string, Fach>; eigene?: Frage[]; echte?: Frage[]; wissen?: Frage[]; jetzt?: number; zufall?: () => number; anzahl?: number; koennen?: Schwere }): Frage[] {
  const alle = [...fragenFuer(rolle), ...eigene, ...echte, ...wissen].filter((f) => !themen || themen.includes(f.thema)), eins = themen?.length === 1, runde: Frage[] = [], kerne = new Set<string>();
  const nimm = (l: Frage[], n: number, streng = true) => { for (const f of l) { if (n <= 0 || runde.length >= anzahl) return; if (runde.includes(f) || (streng && kerne.has(kernVon(f)))) continue; runde.push(f); kerne.add(kernVon(f)); n--; } };
  // Gibt es zu einer Sache noch viele neue Fragen, kommt sie eher dran. Sonst bleiben am Ende nur ähnliche übrig, und eine Runde fragt fast dasselbe zweimal.
  const uebrig = new Map<string, number>(); for (const f of alle) if (!stand.has(f.id)) uebrig.set(kernVon(f), (uebrig.get(kernVon(f)) ?? 0) + 1);
  const nachWert = (l: Frage[]) => l.map((f) => ({ f, w: gewicht(f, stand.get(f.id), fehler, jetzt) + zufall() * 2.5 + Math.min(4, uebrig.get(kernVon(f))! - 1) - (koennen ? 3 * Math.abs(schwere(f) - koennen) : 0) })).sort((a, b) => b.w - a.w).map((x) => x.f), alter = (f: Frage) => stand.get(f.id)?.zuletzt ?? 0;
  const neu = nachWert(alle.filter((f) => !stand.has(f.id))), alt = alle.filter((f) => stand.has(f.id)).sort((a, b) => alter(a) - alter(b)), faellig = alt.filter((f) => dran(stand.get(f.id), jetzt));
  // Höchstens eine Wiederholung: die älteste falsch beantwortete, frühestens am nächsten Tag. Sonst nur Fragen, die noch nie dran waren.
  nimm(faellig.filter((f) => stand.get(f.id)!.falsch), 1);
  // Bei Fragen aus Spielen wechseln sich die Arten ab: Was am längsten nicht dran war, kommt zuerst.
  const zuletzt = new Map<string, number>(); for (const f of alt) zuletzt.set(kernVon(f), Math.max(zuletzt.get(kernVon(f)) ?? 0, alter(f)));
  const reihum = (l: Frage[]) => [...l].sort((a, b) => (zuletzt.get(kernVon(a)) ?? 0) - (zuletzt.get(kernVon(b)) ?? 0));
  nimm(reihum(neu.filter((f) => f.spiel)), AUS_SPIELEN); nimm(reihum(neu.filter((f) => f.echt)), AUS_ECHTEN); if (!eins) nimm(jeThema(neu.filter((f) => f.wissen), zufall, koennen), AUS_WISSEN); nimm(neu.filter((f) => !f.spiel && !f.echt && (eins || !f.wissen)), anzahl); nimm(reihum(neu.filter((f) => !f.wissen)), anzahl);
  // Alles Neue gesehen: erst fällige, die ältesten zuerst. Lieber eine kürzere Runde, als etwas von heute noch einmal zu fragen.
  nimm(faellig, anzahl); if (runde.length < MINDESTENS) nimm([...neu, ...faellig, ...alt], MINDESTENS - runde.length, false);
  return abwechselnd(runde, zufall);
}
/** Nie zwei Fragen zum selben Thema direkt nacheinander, solange es anders geht. */
function abwechselnd(runde: Frage[], zufall: () => number): Frage[] {
  const offen = mische(runde, zufall), aus: Frage[] = [];
  while (offen.length) { const i = offen.findIndex((f) => f.thema !== aus.at(-1)?.thema); aus.push(offen.splice(Math.max(0, i), 1)[0]); }
  return aus;
}
/** Gemischt, aber reihum aus jedem Thema. Sonst verdrängen die vielen Champion-Fragen alles andere. */
function jeThema(l: Frage[], zufall: () => number, koennen?: number, streuung?: number): Frage[] {
  const nach = new Map<Thema, Frage[]>(); for (const f of nachSchwere(l, koennen, zufall, streuung)) nach.set(f.thema, [...(nach.get(f.thema) ?? []), f]);
  const aus: Frage[] = [], stapel = mische([...nach.values()], zufall); for (let i = 0; aus.length < l.length; i++) for (const s of stapel) if (s[i]) aus.push(s[i]); return aus;
}
/** Die leichtesten zuerst, die schwersten zum Schluss. Bei gleicher Schwere bleibt die Mischung. */
const aufsteigend = (l: Frage[]) => [...l].sort((a, b) => schwere(a) - schwere(b));
/** So weit darf eine Frage von der gewünschten Schwere weg sein, solange es passende gibt */
const NAH = 1.1;
/**
 * Fragen für ein Level auf der Levelkarte, immer gleich viele. Wie schwer sie sind, hängt nur vom Level ab, nie vom Rang: am Anfang Grundwissen, beim Baron das Schwerste.
 * Zuerst nur, was noch nie dran war: drei aus dem Kapitel, der Rest aus einem Thema, das dazu passt. Beim Boss kommt auch etwas aus den Kapiteln davor.
 * Ist nichts Neues in der passenden Schwere mehr da, kommt lieber eine alte schwere Frage wieder als eine neue leichte.
 */
export function baueLevel(s: Stufe, { rolle, stand, mehr, jetzt = Date.now(), zufall = Math.random }: { rolle: Rolle; stand: Map<string, Fach>; /** Wissensfragen und echte Spiele */ mehr: Frage[]; jetzt?: number; zufall?: () => number }): Frage[] {
  const ziel = zielSchwere(s), alle = [...fragenFuer(rolle), ...mehr], runde: Frage[] = [], kerne = new Set<string>(), fach = (f: Frage) => stand.get(f.id), alter = (f: Frage) => fach(f)?.zuletzt ?? 0, baron = s.id === BARON, nah = (f: Frage) => Math.abs(schwere(f) - ziel) <= NAH;
  const nimm = (l: Frage[], n: number, streng = true) => { for (const f of l) { if (n <= 0 || runde.length >= s.fragen) return; if (runde.includes(f) || (streng && kerne.has(kernVon(f)))) continue; runde.push(f); kerne.add(kernVon(f)); n--; } };
  const aus = (themen: Thema[]) => alle.filter((f) => themen.includes(f.thema)), neu = (themen: Thema[]) => jeThema(aus(themen).filter((f) => !fach(f)), zufall, ziel, 0.7), alt = (themen: Thema[]) => aus(themen).filter(fach).sort((a, b) => alter(a) - alter(b)), faellig = (themen: Thema[]) => alt(themen).filter((f) => dran(fach(f), jetzt));
  const k = KAPITEL.indexOf(s.kapitel), eigen = [s.kapitel.thema!], davor = KAPITEL.slice(0, k).map((x) => x.thema!), dazu = s.kapitel.dazu ? [s.kapitel.dazu] : [], alles = [...eigen, ...dazu, ...davor], n = s.fragen, neben = s.boss && davor.length ? davor : dazu;
  // Eine alte falsche Antwort kommt noch einmal, frühestens am nächsten Tag. Beim Boss bis zu drei.
  nimm(faellig(s.boss ? alles : eigen).filter((f) => fach(f)!.falsch && nah(f)), s.boss ? 3 : 1);
  // Beim Baron sind mindestens sechs von acht Fragen das Schwerste, was es gibt.
  if (baron) { const hart = (l: Frage[]) => l.filter((f) => schwere(f) === 5); const denk = (l: Frage[]) => hart(l).filter((f) => !istZahl(f)); nimm(denk(neu(eigen)), 4); nimm(hart(neu(davor)).filter(istZahl), 1); nimm(denk(neu(davor)), 6 - runde.length); nimm(hart(alt(alles)), 6 - runde.length); }
  nimm(neu(eigen).filter(nah), neben.length ? (s.boss ? 5 : 3) - runde.filter((f) => eigen.includes(f.thema)).length : n); if (s.boss) nimm(alt(eigen).filter(nah), 3 - runde.filter((f) => eigen.includes(f.thema)).length);
  nimm(neu(neben).filter(nah), n); nimm(neu(dazu).filter(nah), n); nimm(neu(eigen).filter(nah), n);
  nimm(faellig(alles).filter(nah), n); nimm(alt(alles).filter((f) => nah(f) && jetzt - alter(f) > TAG), n);
  nimm(neu(alles), n); nimm(faellig(alles), n); nimm(alt(alles), n); nimm([...neu(alles), ...alt(alles)], n, false);
  return aufsteigend(abwechselnd(runde, zufall));
}

/** Reine Zahlenfragen: Zeiten, Schaden, Abklingzeiten. Höchstens drei je Runde, sonst wird aus dem Quiz eine Rechenstunde. */
export const istZahl = (f: Frage) => /^(g-|c-(uhr|tempo|ult)-)/.test(f.id), ZAHLEN = 3;
/** Eine Runde Quiz-Ranked: acht Fragen aus allen Themen. Je höher der Rang, desto mehr davon sind sehr schwer, ab Smaragd sieben von acht. Zuerst Neues, dann was am längsten her ist. Nie etwas aus eigenen oder fremden Spielen. */
export function baueRang(ziel: number, { rolle, stand, mehr, jetzt = Date.now(), zufall = Math.random }: { rolle: Rolle; stand: Map<string, Fach>; mehr: Frage[]; jetzt?: number; zufall?: () => number }): Frage[] {
  const alle = [...fragenFuer(rolle), ...mehr].filter((f) => !f.spiel && !f.echt && schwere(f) >= 4), runde: Frage[] = [], kerne = new Set<string>(), je = new Map<Thema, number>(), alter = (f: Frage) => stand.get(f.id)?.zuletzt ?? 0;
  const nimm = (l: Frage[], hoechstens: number, bis: number) => { for (const f of l) { if (runde.length >= bis) return; if (kerne.has(kernVon(f)) || (je.get(f.thema) ?? 0) >= hoechstens || (istZahl(f) && runde.filter(istZahl).length >= ZAHLEN)) continue; runde.push(f); kerne.add(kernVon(f)); je.set(f.thema, (je.get(f.thema) ?? 0) + 1); } };
  const neu = jeThema(alle.filter((f) => !stand.has(f.id)), zufall, ziel, 1), alt = alle.filter((f) => stand.has(f.id)).sort((a, b) => alter(a) - alter(b));
  // Was zuletzt falsch war, kommt frühestens am nächsten Tag wieder, höchstens zwei je Runde.
  nimm(alt.filter((f) => stand.get(f.id)!.falsch && dran(stand.get(f.id), jetzt) && schwere(f) >= Math.floor(ziel)), 2, 2);
  const hart = Math.round(1 + (ziel - 4) * 6), aus = (s: Schwere, n: number) => { const a = neu.filter((f) => schwere(f) === s), b = alt.filter((f) => schwere(f) === s); nimm(a, 2, n); nimm(b, 2, n); nimm([...a, ...b], 3, n); };
  aus(5, hart); aus(4, RANG_FRAGEN); aus(5, RANG_FRAGEN);
  return abwechselnd(runde, zufall);
}

/** Der Sprungtest: drei Fragen aus dem eigenen Kapitel und zwei aus dem nächsten, so schwer wie am Ende des nächsten. Zuerst Neues, Fragen von heute nur, wenn sonst nichts übrig ist. */
export function baueSprung(von: Kapitel, { rolle, stand, mehr, jetzt = Date.now(), zufall = Math.random }: { rolle: Rolle; stand: Map<string, Fach>; mehr: Frage[]; jetzt?: number; zufall?: () => number }): Frage[] {
  const alle = [...fragenFuer(rolle), ...mehr.filter((f) => !f.spiel && !f.echt)], kerne = new Set<string>(), runde: Frage[] = [], danach = KAPITEL[KAPITEL.indexOf(von) + 1], ziel = Math.max(2.5, zielSchwere(stufe(`${(danach ?? von).id}-4`)!)), frisch = (f: Frage) => { const x = stand.get(f.id); return !x ? 0 : jetzt - x.zuletzt > TAG ? 1 : 4; };
  const nimm = (thema: Thema, n: number) => { for (const f of alle.filter((x) => x.thema === thema).map((x) => ({ x, w: frisch(x) + Math.abs(ziel - schwere(x)) * 1.5 + zufall() * 0.4 })).sort((a, b) => a.w - b.w).map((x) => x.x)) { if (n <= 0) return; if (runde.includes(f) || kerne.has(kernVon(f))) continue; runde.push(f); kerne.add(kernVon(f)); n--; } };
  nimm(von.thema!, 3); if (danach) nimm(danach.thema!, SPRUNG.fragen - runde.length); nimm(von.thema!, SPRUNG.fragen - runde.length);
  return aufsteigend(abwechselnd(runde, zufall));
}

const NAME: Record<ObjektArt, string> = { drache: 'den Drachen', baron: 'den Baron', herold: 'den Herold', larven: 'eine Larve', atakhan: 'Atakhan' };
const ort = (x: number, y: number): Ort => [Math.max(3, Math.min(97, (x / KARTE) * 100)), Math.max(3, Math.min(97, 100 - (y / KARTE) * 100))];
/** Ab hier gilt Gold in der Tasche als liegen gelassen, wie bei der Regel „goldTod“ */
export const GOLD_AB = 1300;
/**
 * Fragen aus echten Situationen der letzten Spiele. Zeit, Ort und Gold stammen aus Riots Daten.
 * `name` übersetzt die Champion-Kennung. Höchstens eine Frage je Spiel und Art, die neuesten zuerst.
 */
export function ausSpielen(spiele: Spiel[], rolle: Rolle, name: (id: string) => string, letzte = 15): Frage[] {
  const aus: Frage[] = [];
  for (const s of [...spiele].filter((x) => x.rolle === rolle && x.tode?.length && x.quelle !== 'foto').sort((a, b) => b.start - a.start).slice(0, letzte)) {
    const kopf = `Dein Spiel mit ${name(s.ich.champ)}`, neu = (art: string, f: Omit<Frage, 'id' | 'art' | 'quelle' | 'spiel'>) => aus.push({ ...f, id: `e-${art}-${s.id}`, art: 'rat', quelle: 'spiel', spiel: s.id, kern: `e-${art}` });
    const vor = s.tode!.flatMap((t) => { const o = s.objekte?.find((x) => !x.unser && ['drache', 'baron', 'herold'].includes(x.art) && x.sek > t.sek && fehlteBei(t, x.sek)); return o ? [{ t, o }] : []; })[0];
    if (vor) neu('ziel', { thema: 'ziele', hilft: ['todeObjekt'], frage: `${kopf}: Du bist bei ${minute(vor.t.sek)} hier gestorben. ${Math.round(vor.o.sek - vor.t.sek)} Sekunden später holte der Gegner ${NAME[vor.o.art]}. Was hilft beim nächsten Mal?`,
      antworten: [{ text: 'Vor dem Ziel zurückziehen und am Leben bleiben' }, { text: 'Vor dem Ziel noch schnell einen Kill suchen' }, { text: 'Das Ziel nicht beachten' }], warum: 'Lebst du, seid ihr am Ziel zu fünft. Schau gut eine Minute vorher auf die Uhr und geh dann kein Risiko mehr ein.', szene: { uhr: minute(vor.t.sek), ziel: vor.o.art, gruben: vor.o.art === 'drache' ? [vor.o.drache ?? 'drache', null] : [null, vor.o.art as Oben], figuren: {}, tod: ort(vor.t.x, vor.t.y) } });
    const gold = s.tode!.filter((t) => t.goldVorher != null && t.goldVorher >= GOLD_AB && t !== vor?.t).sort((a, b) => b.goldVorher! - a.goldVorher!)[0];
    if (gold) neu('gold', { thema: 'lane', hilft: ['goldTod', 'itemSpaet'], frage: `${kopf}: Du bist bei ${minute(gold.sek)} mit rund ${zahl(Math.round(gold.goldVorher! / 100) * 100)} Gold in der Tasche gestorben. Was wäre besser gewesen?`,
      antworten: [{ text: 'Vorher zurückgehen und einkaufen' }, { text: 'Noch mehr Gold sparen' }, { text: 'Früher angreifen' }], warum: 'Mit dem gekauften Teil wärst du stärker in den Kampf gegangen. Schieb deine Welle und geh dann zurück.', szene: { uhr: minute(gold.sek), figuren: {}, tod: ort(gold.x, gold.y) } });
    const tief = s.tode!.find((t) => t.gegnerHaelfte && t.beteiligte >= 3 && t !== vor?.t && t !== gold);
    if (tief) neu('tief', { thema: 'sicht', hilft: ['todeTief', 'todeFrueh'], frage: `${kopf}: Bei ${minute(tief.sek)} haben dich hier ${tief.beteiligte} Gegner erwischt, auf ihrer Seite der Karte. Was hilft beim nächsten Mal?`,
      antworten: [{ text: 'Vorher zählen, wie viele Gegner du auf der Karte siehst' }, { text: 'Noch weiter nach vorn gehen' }, { text: 'Nur auf den eigenen Champion schauen' }], warum: 'Fehlen zwei oder mehr, kommen sie vielleicht zu dir. Dann geh zurück oder stell zuerst einen Ward.', szene: { uhr: minute(tief.sek), figuren: {}, tod: ort(tief.x, tief.y) } });
  }
  return aus;
}

/** Wie oft man bei den Zielen des eigenen Teams dabei war, aus den eigenen Spielen gezählt */
export function dabei(spiele: Spiel[], rolle: Rolle): Partial<Record<ObjektArt, { ich: number; team: number }>> {
  const m: Partial<Record<ObjektArt, { ich: number; team: number }>> = {};
  for (const s of spiele) if (s.rolle === rolle) for (const o of s.objekte ?? []) if (o.unser) { const e = (m[o.art] ??= { ich: 0, team: 0 }); e.team++; if (o.ichDabei) e.ich++; }
  return m;
}

/** Sicherer Platz je Rolle, wenn es zurückgeht */
const HEIM: Record<Rolle, Ort> = { TOP: [8, 34], JUNGLE: [38, 63], MIDDLE: [41.5, 58], BOTTOM: [66, 92], UTILITY: [70.5, 88.5] };
/** Wo der fehlende Gegner auftaucht */
const TAUCHT: Record<Rolle, Ort> = { TOP: [39, 37], JUNGLE: [40, 60], MIDDLE: [66, 72], BOTTOM: [58, 57], UTILITY: [58, 57] };
/** Schiebt einen Punkt der Midlane an dieselbe Stelle auf Top oder Bot. Alles abseits der Lane bleibt, wo es ist. */
export function aufLane([x, y]: Ort, r: Rolle): Ort {
  const laengs = (x - y) / 2, quer = (x + y) / 2 - 50; if (r === 'MIDDLE' || r === 'JUNGLE' || Math.abs(quer) > 6) return [x, y];
  // Am Turm beider Lanes stimmt der Abstand überein, weiter hinten läuft es Richtung Basis aus.
  const weg = Math.sign(laengs) * Math.min(76, Math.abs(laengs) * 2.4), a = Math.abs(weg), q = quer * 0.7; if (r === 'TOP') return weg < 0 ? [8.5 + q, 9 + a] : [9 + a, 8.5 + q]; return weg < 0 ? [91 - a, 91.5 + q] : [91.5 + q, 91 - a];
}
export interface Gestellt extends Omit<Szene, 'danach'> { danach: Partial<Record<FigurId, Ort>> }
/** Macht aus der gezeichneten Szene die für eine Rolle: „Du“ steht immer dort, wo die eigene Figur hingehört. */
export function stelle(s: Szene, ich: Rolle): Gestellt {
  const lane = !!s.aufLane, platz = (o: Ort) => (lane ? aufLane(o, ich) : o), vertreter = s.ohneDu || s.figuren[ich] ? null : (Object.keys(s.figuren).find((f) => !f.startsWith('g')) as Rolle | undefined) ?? null;
  const heisst = (f: string): FigurId => (vertreter && f === vertreter ? ich : vertreter && lane && f === `g${vertreter}` ? `g${ich}` : f) as FigurId;
  const figuren = Object.fromEntries(Object.entries(s.figuren).map(([f, o]) => [heisst(f), platz(o)])) as Gestellt['figuren'], { ich: selbst, ...rest } = s.danach ?? {};
  const danach = Object.fromEntries(Object.entries(rest).map(([f, o]) => [heisst(f), platz(o as Ort)])) as Gestellt['danach']; if (selbst) danach[ich] = selbst === 'heim' ? HEIM[ich] : platz(selbst);
  const aus: Gestellt = { ...s, figuren, danach, wellen: s.wellen?.map((w) => ({ ...w, ort: platz(w.ort), ...(w.nach && { nach: platz(w.nach) }) })) };
  if (s.gegnerWeg) { delete figuren[`g${ich}`]; danach[`g${ich}`] = TAUCHT[ich]; aus.ping = LANE[`g${ich}`]; }
  return aus;
}
/** Spiegelt am Fluss, der von links oben nach rechts unten läuft. */
export const gespiegelt = ([x, y]: Ort): Ort => [y, x];

/**
 * Was auf der Karte in den Gruben steht. Bei echten Spielen nur, was der Spielverlauf belegt.
 * Übungsszenen bekommen eine feste Drachenart und dazu, was zu der gezeigten Zeit erscheint. Liegt dort eine Antwort zum Antippen, bleibt die Grube frei.
 */
export function grubenIn(f: Frage): GrubenId[] {
  const s = f.szene, z = s.ziel;
  if (s.gruben) return s.gruben.filter((x) => x != null);
  if (f.echt || f.spiel) return z && z !== 'atakhan' ? [z] : [];
  const frei = (o: Ort) => !f.antworten.some((a) => a.ort && Math.hypot(a.ort[0] - o[0], a.ort[1] - o[1]) < 9), [min, sek] = (s.uhr ?? '0:0').split(':').map(Number), t = min * 60 + sek;
  const unten = z === 'drache' || (t >= 300 && frei(ORTE.drache)), oben = z && z !== 'drache' && z !== 'atakhan' ? z : frei(ORTE.baron) ? obenUm(t) : null;
  return [...(unten ? [uebungsDrache(f.id)] : []), ...(oben ? [oben] : [])];
}

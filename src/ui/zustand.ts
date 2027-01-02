// Zentraler Zustand der App. Ohne Verbindung laufen klar markierte Testdaten in einem eigenen, getrennten Lager.
import KLASSEN from '../kern/itemklassen.json';
import { bauAus, bauDatei, bauten, denkbar, type Bau, type BauDatei, type ItemKlasse } from '../kern/bau.ts';
import { wissen } from '../kern/wissen.ts';
import { erneuere, haltAn, uebergebenerZugang, zurVorschau } from './kanal.ts';
import { beispielTeams, stempel, type Teams } from '../kern/vorspiel.ts';
import { teamsVorbei, darfMerken, type Plan } from '../kern/plan.ts';
import type { ItemDaten } from '../kern/items.ts';
import { computed, effect, signal } from '@preact/signals';
import type { PartieStand } from '../kern/partie.ts';
import { teamsAus } from '../kern/partie.ts';
import { macheWeg, wegAusEigenen, wegDatei, type Weg, type WegDatei } from '../kern/weg.ts';
import { duoDatei, type DuoDatei } from '../kern/duo.ts';
import { variantenName, type GegnerDatei, type VariantenDatei } from '../kern/gegner.ts';
import { ort } from '../kern/format.ts';
import { spricht } from './uebersetzen.ts';
import type { Champion, ChampionDaten, KonterRolle, MetaRolle, Rolle, Spiel, Vergleich } from '../kern/typen.ts';
import { aktuellesZiel, coachRolle,macheAuswerter, nachZeit, rollenBild, type Auswerter, type Ziel } from '../kern/muster.ts';
import { matchupFinder, mitVergleich } from '../kern/konter.ts';
import { letzterRang, naechsterRang, rangDatei, rangIdAus, rangIdVon, WAHL_RAENGE, type RangDatei, type RangId, type RangListe } from '../kern/rang.ts';
import { HOECHSTENS, type Lernstand, type Notiz, type Versuch } from '../kern/abgleich.ts';
import type { Eintrag, Quizbuch, Sorte } from '../kern/belohnung.ts';
import { kennung, mitLauf, type Freundesliste, type Freundesstand } from '../kern/freunde.ts';
import { faellig } from '../kern/duell.ts';
import { widgetDaten } from '../kern/uebersicht.ts';
import { istSwift } from '../kern/kennzahlen.ts';
import { alleKurz, modusVon, NUR_VON_HAND, type ModusId, type ModusMeta, type ModusSpiel } from '../kern/modus.ts';
import { testFreunde, testMeta, testBauten, testWege, testModi, testModiMeta, testSpiele } from '../kern/testdaten.ts';
import { Abgleich, type Lage } from '../abgleich/abgleich.ts';
import { GhFehler, GitHub, setzeBasis } from '../abgleich/github.ts';
import { Speicher } from '../abgleich/speicher.ts';

export type Design = 'ios' | 'glas' | 'arena' | 'karte';
export interface Zugang { token: string; repo: string }
export interface Konto { name: string; tag: string; region: string }
export interface LadeStatus { zeit: number; ok: boolean; fehler: string | null; letzterErfolg: number | null; neu: number; spiele: number; patch: string | null; claude: boolean; gewartet?: boolean }
export interface MetaStatus { zeit: number; ok: boolean; fehler: string | null; patch: string | null; gesammelt: number; gezeigterPatch: string | null; probleme: string[]; luecken: { ohneDaten: string[]; ohneSichereKonter: string[] } | null; pruefung: { zeit: number; ok: boolean; ergebnis: { champion: string; geprueft: number; gleich: number }[] } | null }
export interface Feedback { schema: 1; id: string; art: 'fehler' | 'wunsch' | 'unklar'; text: string; zeit: number; geraet: string }
export interface Entwurf { schema: 1; id: string; foto: string; zeit: number; status: 'bereit' | 'von-hand' | 'erledigt'; werte: Record<string, any> | null; meldung: string | null }

const speicher = new Speicher();
const version = signal(0);
export const bereit = signal(false), zugang = signal<Zugang | null>(null), testAus = signal(false), imScriptable = signal(false);
export const lage = signal<Lage>({ zustand: 'bereit', fehler: null, offen: 0, zuletzt: null });
export const sprache = signal<'de' | 'en'>('de');
export const design = signal<Design>('arena'), schema = signal<'auto' | 'hell' | 'dunkel'>('auto');
export const wartetAufLaden = signal<number | null>(null), meldung = signal<string | null>(null);
/** Worauf gerade gewartet wird. Spiele laden, Foto auslesen und Erklären zeigen verschiedene Texte. */
export type Warten = 'spiele' | 'foto' | 'erklaerung';
const warteArt = signal<Warten>('spiele');
export const wartetAuf = computed<Warten | null>(() => (wartetAufLaden.value ? warteArt.value : null));
export const champDaten = signal<(ChampionDaten & { version?: string }) | null>(null);
/** Nur im Mac-Cockpit gesetzt. `beispiel` zeigt dort Testdaten, solange noch kein echtes Spiel da ist. */
export interface Cockpit { ok: boolean; repo: string | null; riot: number | null; claude: boolean; sammelt?: boolean }
export const cockpit = signal<Cockpit | null>(null), beispiel = signal(false);
/** Woher eine Zahl kommt und was nicht gemessen ist, steht nur in der Ansicht im Mac-Cockpit. Die App selbst bleibt einfach. */
export const zeigtHerkunft = computed(() => !!cockpit.value);
export const testmodus = computed(() => beispiel.value || (!zugang.value && !testAus.value));

/** Lager für den Testmodus: gleiche Schnittstelle, bleibt nur auf diesem Gerät. */
class Testlager {
  d = new Map<string, any>();
  lies = <T,>(p: string): T | null => this.d.get(p) ?? null;
  alle = <T,>(o: string): T[] => [...this.d].filter(([p]) => p.startsWith(o + '/')).map(([, v]) => v as T);
  async aendere(p: string, v: any, _art?: string) { this.d.set(p, v); version.value++; await speicher.setzeKv('test', [...this.d].filter(([k]) => /^(notizen|ziele|lernen|einstellungen|entwuerfe)\/|^spiele\/hand/.test(k))); }
  los = async () => {};
}
let test = new Testlager();
let abgleich = new Abgleich(speicher, null, () => aktualisiere());
const lager = () => (testmodus.value ? test : abgleich);
/** Einstellungen und Ladestand gelten auch dann, wenn das Cockpit gerade Testdaten zeigt. */
import { tagVon, zaehle, type Zaehltage } from '../kern/nutzung.ts';
import { mitClient, type ClientSpiel, type HelferStand } from '../kern/client.ts';
import type { RegelId } from '../kern/regeln.ts';
import { hoechsterRang, koennenVon, type Koennen } from '../kern/koennen.ts';
import { tippFuer } from '../kern/tipps.ts';
import type { SzenenDatei } from '../kern/szenen.ts';
import type { RollenDatei } from '../kern/rollenwerte.ts';
import type { WerteDatei } from '../kern/werte.ts';
import { neueWegeAn, wertungAn, type Versuche, type WertungDatei } from '../kern/wertung.ts';
const echt = () => (zugang.value ? abgleich : lager());
function aktualisiere() { lage.value = abgleich.lage; version.value++; }
const lies = <T,>(f: (l: { lies: Abgleich['lies']; alle: Abgleich['alle'] }) => T) => computed(() => { version.value; testmodus.value; return f(lager() as any); });
const liesEcht = <T,>(f: (l: Abgleich) => T) => computed(() => { version.value; testmodus.value; return f(echt() as Abgleich); });
export const echteSpiele = liesEcht((l) => l.alle<Spiel>('spiele').length);

export const spiele = lies((l) => nachZeit(l.alle<Spiel>('spiele')));
/** Spiele aus ARAM, Swiftplay, Arena und Co. Bewusst getrennt: Ziele, Fehler und Training rechnen nur mit `spiele`. */
const modiRoh = lies((l) => l.alle<ModusSpiel>('modi')), clientRoh = lies((l) => l.alle<ClientSpiel>('client'));
/** Champion-Namen zu Riots Nummern */
const nachNummer = computed(() => new Map(Object.values(champDaten.value?.champions ?? {}).map((c) => [Number(c.key), c.id])));
export const modiSpiele = computed(() => nachZeit(mitClient(modiRoh.value, clientRoh.value, (k) => nachNummer.value.get(k) ?? String(k))));
/** Meldung des Helfers am Windows-PC, der Mayhem-Spiele holt */
export const helfer = lies((l) => l.lies<HelferStand>('status/helfer.json'));
/** Swiftplay mit vollem Verlauf. Eigene Liste, damit die Schnitte von Ranked und Normal sauber bleiben. */
export const swiftSpiele = computed(() => modiSpiele.value.flatMap((s) => s.voll ?? []));
/** Swiftplay kennt die Rolle auch. Sie hilft, solange es noch kein Spiel in Ranked oder Normal gibt. */
export const modiRolle = computed(() => { const n = new Map<Rolle, number>(); for (const s of modiSpiele.value) if (s.rolle) n.set(s.rolle, (n.get(s.rolle) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null; });
/** Es gibt Spiele, aber keins in Ranked oder Normal. „Noch keine Spiele“ wäre dann falsch. */
export const nurModi = computed(() => !spiele.value.length && modiSpiele.value.length > 0);
export const alleSpiele = computed(() => alleKurz(spiele.value, modiSpiele.value));
export const modiMeta = lies((l) => Object.fromEntries(l.alle<ModusMeta>('meta').filter((m) => m.modus).map((m) => [m.modus, m])) as Partial<Record<ModusId, ModusMeta>>);
export const notizen = lies((l) => new Map(l.alle<Notiz>('notizen').map((n) => [n.id, n])));
export const ziele = lies((l) => l.alle<Ziel>('ziele'));
export const lernen = lies((l) => new Map(l.alle<Lernstand>('lernen').map((n) => [n.id, n])));
/** Runden, Truhen und Käufe im Quiz, je Monat eine Datei */
export const quizbuch = computed(() => [...lernen.value.values()].flatMap((l) => (l as unknown as Partial<Quizbuch>).buch ?? []).sort((a, b) => a.t - b.t));
export const quizwahl = computed(() => lernen.value.get('quiz-wahl') as unknown as Partial<Record<Sorte, string>> | undefined);
/** Auf einem neuen Gerät läuft gerade der allererste Abgleich. Leere Seiten sagen dann „Wird geladen“ statt „Noch nichts da“. */
export const ersterAbgleich = computed(() => !!zugang.value && !lage.value.zuletzt && !lage.value.fehler && lage.value.zustand !== 'offline');
export const konto = liesEcht((l) => l.lies<{ konto: Konto }>('einstellungen/konto.json')?.konto ?? null);
export const ladeStatus = liesEcht((l) => l.lies<LadeStatus>('status/laden.json'));
export const metaStatus = liesEcht((l) => l.lies<MetaStatus>('status/meta.json'));
export const raenge = lies((l) => l.alle<{ tag: string; zeit: number; stand: { queue: 'solo' | 'flex'; stufe: string; division: string; lp: number; siege: number; niederlagen: number }[] }>('rang').sort((a, b) => a.zeit - b.zeit));
export const entwuerfe = lies((l) => l.alle<Entwurf>('entwuerfe').filter((e) => e.status !== 'erledigt').sort((a, b) => b.zeit - a.zeit));
export const feedback = liesEcht((l) => l.alle<Feedback>('feedback'));
export const kiAntwort = (id: string) => (lager() as Abgleich).lies<any>(`ki/${id}.json`);
export const meinRang = computed(() => letzterRang(raenge.value));
// ---- Können: Tipps und Quiz richten sich nach dem höchsten bekannten Rang, oder nach dem, was man in den Einstellungen wählt.
export const koennenWahl = signal<Koennen | null>(null);
export async function setzeKoennen(k: Koennen | null) { koennenWahl.value = k; await speicher.setzeKv('koennen', k); }
export const koennen = computed<Koennen>(() => koennenWahl.value ?? koennenVon(hoechsterRang(raenge.value)));
export const tipp = (id: RegelId) => tippFuer(id, koennen.value);
type JeRolle<T> = Partial<Record<Rolle, T>>;
const platzMeta = lies((l) => Object.fromEntries(l.alle<MetaRolle>('meta').filter((m) => m.rolle).map((m) => [m.rolle, m])) as JeRolle<MetaRolle>);

// ---- Rang wählen: Unter „Mein Guide“ gilt der gewählte Rang, im Coach immer der eigene. Wer noch keinen hat, für den gilt der gewählte überall.
export const rangWahl = signal<RangId | null>(null), inStatistik = signal(false);
export async function setzeRang(r: RangId) { rangWahl.value = r; await speicher.setzeKv('rangwahl', r); }
const rangListe = lies((l) => (l.lies as (p: string) => RangListe | null | undefined)('meta/raenge.json')?.raenge ?? {});
/** Der Rang, aus dem die mitgelieferten Zahlen dieses Platzes stammen */
const platzRang = computed(() => rangIdAus(Object.values(platzMeta.value)[0]?.herkunft.rang));
export const eigenerRang = computed(() => rangIdVon(meinRang.value));
export const gewaehlterRang = computed(() => rangWahl.value ?? eigenerRang.value);
/** Für diese Ränge gibt es Zahlen. */
export const rangDa = computed(() => WAHL_RAENGE.filter((id) => id === platzRang.value || id in rangListe.value));
const zuZeigen = (soll: RangId | null) => (soll ? naechsterRang(soll, rangDa.value) : null) ?? platzRang.value;
const coachRang = computed(() => zuZeigen(eigenerRang.value ?? rangWahl.value));
/** Der Rang, um den es auf dieser Seite geht. Null, solange die App keinen kennt. */
export const sollRang = computed(() => (inStatistik.value ? gewaehlterRang.value : eigenerRang.value ?? rangWahl.value));
export const zeigtRang = computed(() => zuZeigen(sollRang.value));
const rangZahlen = (id: RangId | null) => (id && id !== platzRang.value ? (lager() as Abgleich).lies<RangDatei>(rangDatei(id)) ?? null : null);
const zahlenHier = computed(() => { version.value; testmodus.value; return rangZahlen(zeigtRang.value); }), zahlenCoach = computed(() => { version.value; testmodus.value; return rangZahlen(coachRang.value); });
/** Der gewählte Rang ist noch unterwegs. So lange gelten die mitgelieferten Zahlen. */
export const rangLaedt = computed(() => !!zeigtRang.value && zeigtRang.value !== platzRang.value && !zahlenHier.value);
effect(() => { if (!zugang.value || testmodus.value) return; for (const id of [zeigtRang.value, coachRang.value]) if (id && id !== platzRang.value) abgleich.brauche(rangDatei(id)); });
const jeRolle = <T extends { rolle: Rolle }>(l: T[]) => Object.fromEntries(l.map((m) => [m.rolle, m])) as JeRolle<T>;
export const meta = computed(() => (zahlenHier.value ? jeRolle(zahlenHier.value.meta) : platzMeta.value)), metaCoach = computed(() => (zahlenCoach.value ? jeRolle(zahlenCoach.value.meta) : platzMeta.value));
/** Wer in echten Ranked-Spielen bei Drache, Larven, Herold und Baron dabei ist. Fehlt, bis die Automatik genug gezählt hat. */
/** Was im eigenen Rang normal ist. Daraus kommen die Grenzen der Hinweise. */
export const werteDaten = lies((l) => (l.lies as (p: string) => WerteDatei | null | undefined)('meta/werte.json') ?? null);
/** Coach Score: nur beim Haupt-Repo und nur, solange er im Cockpit eingeschaltet ist. Eingeladene bekommen ihn erst, wenn der Besitzer ihn freigibt. */
const WERTUNG_BEI_ALLEN = false;
/** Im Cockpit unter „Neue Wege“ zurückzunehmen. Dann heißen und führen alle Stellen wieder wie davor. */
export const neueWege = liesEcht((l) => neueWegeAn(l.lies<Versuche>('einstellungen/versuche.json')));
/** Neuer oder alter Text, je nach Schalter */
export const neuOderAlt = <T,>(neu: T, alt: T): T => (neueWege.value ? neu : alt);
/** So heißt der Bereich mit Baron Trail und Ranked. „Gankmaster“ ist sonst die ganze App. */
export const quizName = () => neuOderAlt('Quiz', 'Gankmaster');
export const wertungDaten = liesEcht((l) => (!testmodus.value && (WERTUNG_BEI_ALLEN || zugang.value?.repo.endsWith('/lol-coach-daten')) && wertungAn(l.lies<Versuche>('einstellungen/versuche.json')) ? (l.lies as (p: string) => WertungDatei | null | undefined)('meta/coachscore.json') ?? null : null));
export const rollenWerte = lies((l) => (l.lies as (p: string) => RollenDatei | null | undefined)('meta/rollen.json') ?? null);
/** Szenen aus echten Ranked-Spielen für das Quiz */
export const echteSzenen = lies((l) => (l.lies as (p: string) => SzenenDatei | null | undefined)('meta/szenen.json') ?? null);
/** Gemessene Duos, je Datei ein Rollenpaar */
const platzDuos = lies((l) => l.alle<DuoDatei>('meta').filter((m) => m.duo));
export const duos = computed(() => Object.fromEntries((zahlenHier.value?.duos ?? platzDuos.value).map((m) => [duoDatei(...m.duo, m.gegen), m])));
const platzPaare = lies((l) => l.alle<KonterRolle>('konter')), vergleich = lies((l) => l.alle<Vergleich>('vergleich'));
const konterAus = (l: KonterRolle[]) => { const k = new Map(l.map((m) => [m.rolle, m])), v = new Map(vergleich.value.map((m) => [m.rolle, m])); return Object.fromEntries([...new Set([...k.keys(), ...v.keys()])].map((r) => [r, mitVergleich(k.get(r), v.get(r))])) as JeRolle<KonterRolle>; };
/** Die mitgelieferten Konter. „Kann ich“ merkt sich immer diese, sonst hieße jeder Wechsel des Rangs „Die Konter haben sich geändert“. */
export const konterPlatz = computed(() => konterAus(platzPaare.value));
export const konter = computed(() => (zahlenHier.value ? konterAus(zahlenHier.value.konter) : konterPlatz.value)), konterCoach = computed(() => (zahlenCoach.value ? konterAus(zahlenCoach.value.konter) : konterPlatz.value));
/** Kaufreihenfolge je Rolle, Champion und Build, gezählt aus Ranked-Spielen */
const platzWege = lies((l) => l.alle<WegDatei>('meta').filter((m) => m.wegRolle));
export const wegZahlen = computed(() => Object.fromEntries((zahlenHier.value?.wege ?? platzWege.value).map((m) => [m.wegRolle, m])) as JeRolle<WegDatei>);
/** Gezählte Spiele gehen vor. Gibt es für diesen Build noch keine, zählen die eigenen. */
export function wegFuer(id: string, r: Rolle, b: Bau): Weg | null {
  const e = wegZahlen.value[r]?.champions[id]?.find((x) => x.b === b); if (e) return macheWeg(e.zahl, e.woher);
  return wegAusEigenen(spiele.value.filter((s) => s.ich.champ === id && s.rolle === r && bauIn(s) === b), itemArt);
}
/** Gezählte Builds (AP, AD, Tank …) je Rolle */
const platzBauten = lies((l) => l.alle<BauDatei>('meta').filter((m) => m.bauRolle));
export const bauZahlen = computed(() => Object.fromEntries((zahlenHier.value?.bauten ?? platzBauten.value).map((m) => [m.bauRolle, m])) as JeRolle<BauDatei>);
/** Für die Empfehlung vor dem Spiel (kern/empfehlung.ts): was Gegner am Einkauf ändern, für alle Ränge gleich, und die Wege je Champion */
export const gegnerDaten = lies((l) => (l.lies as (p: string) => GegnerDatei | null | undefined)('meta/gegner.json') ?? null);
export function variantenFuer(r: Rolle): VariantenDatei | null {
  if (zahlenHier.value) return zahlenHier.value.varianten?.find((d) => d.varRolle === r) ?? null;
  const pfad = `meta/${variantenName(r)}.json`; version.value;
  // Nicht mitten im Zeichnen der Seite: Das Laden meldet selbst Änderungen
  if (zugang.value && !testmodus.value) queueMicrotask(() => abgleich.brauche(pfad));
  return (lager() as Abgleich).lies<VariantenDatei>(pfad) ?? null;
}
/** Item-Daten, die die Automatik nach einem Patch erneuert. Fehlen sie, gelten die mitgelieferten. */
export const itemDaten = liesEcht((l) => l.lies<ItemDaten>('meta/items.json')), itemDatenEn = liesEcht((l) => l.lies<ItemDaten>('meta/items-en.json'));
export const itemArt = (id: number): ItemKlasse | undefined => itemDaten.value?.klassen?.[id] ?? (KLASSEN as Record<string, ItemKlasse>)[id];
/** Der gewählte Build je Rolle und Champion. Bleibt nur auf diesem Gerät. */
export const bauWahl = signal<Record<string, Bau>>({});
export async function setzeBau(id: string, r: Rolle, b: Bau) { bauWahl.value = { ...bauWahl.value, [`${r} ${id}`]: b }; await speicher.setzeKv('bauwahl', bauWahl.value); }
const bauIn = (s: Spiel) => bauAus([...(s.kaeufe ?? []).map((k) => k.id), ...(s.kaeufe?.length || !s.ich.erstesItemId ? [] : [s.ich.erstesItemId])], itemArt);
/** Was zur Auswahl steht und was gerade gilt: die eigene Wahl, sonst der zuletzt gespielte Build, sonst der übliche. */
export function bauFuer(id: string, r: Rolle) {
  const c = champions.value[id], meine = spiele.value.filter((s) => s.ich.champ === id), eigener = [...meine.filter((s) => s.rolle === r), ...meine].map(bauIn).find((b) => b) ?? null, d = bauZahlen.value[r];
  const liste = bauten(d, id, denkbar(id, wissen(id)?.typ, c?.schaden ?? '', r), eigener), wahl = bauWahl.value[`${r} ${id}`], b = wahl && liste.some((x) => x.b === wahl) ? wahl : eigener ?? liste[0].b, x = liste.find((y) => y.b === b)!;
  const eigene = meine.filter((s) => bauIn(s) === b), gebaut = [...eigene.flatMap((s) => [...new Set(s.kaeufe?.map((k) => k.id) ?? [])]).reduce((m, i) => (itemArt(i) ? m.set(i, (m.get(i) ?? 0) + 1) : m), new Map<number, number>())].sort((x, y) => y[1] - x[1]).slice(0, 5);
  return { liste, b, eigene: eigene.length, gebaut, eigener, ueblich: liste[0].b, gemessen: !!liste[0].zahl, anteil: x.anteil, zahl: x.zahl, gezaehlt: !!d, selten: !x.zahl && (d?.champions[id]?.reduce((n, y) => n + y.spiele, 0) ?? 0) >= 30, rang: d?.herkunft.rang ?? null };
}
export const champions = computed(() => { const c = champDaten.value?.champions ?? {}, en = sprache.value === 'en' ? champEn.value : null; return en ? Object.fromEntries(Object.entries(c).map(([id, x]) => [id, { ...x, ...en[id] }])) : c; });
export const auswerter = computed(() => (sprache.value, macheAuswerter(spiele.value, matchupFinder(konterCoach.value), werteDaten.value)));
const swiftAuswerter = computed(() => (sprache.value, macheAuswerter(swiftSpiele.value, matchupFinder(konterCoach.value))));
/** Wertet jedes Spiel gegen die passenden eigenen Spiele aus: Swiftplay nur gegen Swiftplay. */
export const werteSpiel: Auswerter = (s) => (istSwift(s) ? swiftAuswerter : auswerter).value(s);
/** Die Partie, die zuletzt von selbst geholt wurde, wenn sie nicht auf der Kluft war. Bei Mayhem weiß die App damit, dass ein Spiel fehlt. Bleibt nur auf diesem Gerät. */
export interface LetztePartie { zeit: number; queue: number | null; champ: string; wir: string[]; sie: string[] }
export const letztePartie = signal<LetztePartie | null>(null);
/** Ein Mayhem-Spiel, das noch fehlt. Riot liefert es nie, es kommt über den Helfer am PC. */
export const offeneHand = (jetzt = Date.now()) => { const p = letztePartie.value; return p && modusVon(p.queue) === NUR_VON_HAND && jetzt - p.zeit < 12 * 36e5 && !modiSpiele.value.some((s) => s.modus === NUR_VON_HAND && s.start >= p.zeit - 5 * 6e4) ? p : null; };
/** Die im Coach gewählte Lane. Bleibt nur auf diesem Gerät. */
const laneWahl = signal<Rolle | null>(null);
export async function setzeLane(r: Rolle) { laneWahl.value = r; await speicher.setzeKv('lane', r); }
export const rolle = computed<Rolle | null>(() => coachRolle(laneWahl.value, aktuellesZiel(ziele.value)?.rolle ?? null, spiele.value));
export const zielAuf = (r: Rolle | null) => aktuellesZiel(ziele.value, r);
export const ziel = computed(() => (rolle.value ? zielAuf(rolle.value) : null));
/** Einzelheiten zu Toden gibt es nur in Ranked und Normal. Dieses Spiel wurde zuletzt Schritt für Schritt angesehen, bleibt nur auf diesem Gerät. */
export const durchgegangen = signal<number | null>(null);
/** Der Hinweis unter der Quiz-Legende verschwindet, sobald man einmal ein Symbol angetippt hat. */
export const legendeBekannt = signal(false);
export const kenntLegende = async () => { if (legendeBekannt.value) return; legendeBekannt.value = true; await speicher.setzeKv('legende', true); };
export async function merkeDurchgegangen(start: number) { if (start > (durchgegangen.value ?? 0)) { durchgegangen.value = start; await speicher.setzeKv('durchgegangen', start); } }
export const bildVon = (r: Rolle) => rollenBild(r, spiele.value, auswerter.value);
/** Eingeladene Person: hat nur einen Code bekommen und braucht nichts über Token, Schlüssel oder Repos zu wissen. */
export const istGast = computed(() => /\/lol-coach-gast(-\d+)?$/.test(zugang.value?.repo ?? ''));
/** Nur die Fassung mit dem Haupt-Repo darf das Design wechseln. Bei Eingeladenen ist es immer Arena. */
export const darfDesign = computed(() => !!cockpit.value || !!zugang.value?.repo.endsWith('/lol-coach-daten')), zeigtDesign = computed<Design>(() => (istGast.value ? 'arena' : design.value));
export const champName = (id: string) => champions.value[id]?.name ?? id;
export const champBild = (id: string) => `https://ddragon.leagueoflegends.com/cdn/${champDaten.value?.version ?? '16.24.1'}/img/champion/${id}.png`;
export const champSzene = (id: string) => `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${id}_0.jpg`;
/** Das hohe Bild aus dem Ladebildschirm */
export const champLade = (id: string) => `https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${id === 'Fiddlesticks' ? 'FiddleSticks' : id}_0.jpg`;

const geraet = (() => { const a = navigator.userAgent, n = /iPhone/.test(a) ? 'iphone' : /iPad/.test(a) ? 'ipad' : /Mac/.test(a) ? 'mac' : /Windows/.test(a) ? 'pc' : 'geraet'; return `${n}-${Math.random().toString(36).slice(2, 6)}`; })();

// ---- Ändern
export async function setzeNotiz(id: string, felder: Partial<Pick<Notiz, 'text' | 'gefuehl' | 'fehler'>>) {
  const t = Date.now(), alt = notizen.value.get(id) ?? { schema: 1 as const, id, text: '', gefuehl: null, fehler: null, geaendert: {} };
  await lager().aendere(`notizen/${id}.json`, { ...alt, ...felder, geaendert: { ...alt.geaendert, ...Object.fromEntries(Object.keys(felder).map((f) => [f, t])) } });
}
export async function setzeLernen(id: string, felder: Partial<Lernstand>, versuch?: Omit<Versuch, 't' | 'g'>) {
  const t = Date.now(), alt = lernen.value.get(id) ?? { schema: 1 as const, id, kann: false, kannSeit: null, konter: null, versuche: [], geaendert: {} };
  await lager().aendere(`lernen/${id}.json`, { ...alt, ...felder, versuche: versuch ? [...alt.versuche, { ...versuch, t, g: geraet }].slice(-HOECHSTENS) : alt.versuche, geaendert: { ...alt.geaendert, ...Object.fromEntries(Object.keys(felder).map((f) => [f, t])) } });
}
export async function schreibeBuch(...zeilen: Omit<Eintrag, 't' | 'g'>[]) {
  const t = Date.now(), id = `quiz-${new Date(t).toISOString().slice(0, 7)}`, alt = (lernen.value.get(id) as unknown as Quizbuch | undefined) ?? { schema: 1 as const, id, versuche: [], buch: [], geaendert: {} };
  await lager().aendere(`lernen/${id}.json`, { ...alt, buch: [...alt.buch, ...zeilen.map((z, i) => ({ t: t + i, g: geraet, ...z }))], geaendert: { buch: t } });
}
export const freundesliste = computed(() => lernen.value.get('freunde') as unknown as Freundesliste | undefined);
export const freunde = lies((l) => l.lies<Freundesstand>('status/freunde.json'));
/** Freundesliste samt den Zwischenständen laufender Runden */
export const meinSpiel = computed(() => mitLauf(freundesliste.value, lernen.value.get('duell-lauf')));
/** `dabei` schaltet das Teilen an und aus. Ein Name fügt hinzu oder nimmt eine Anfrage an, `null` entfernt oder lehnt ab. */
export async function setzeFreunde(x: { dabei?: boolean; frisch?: number; wer?: Record<string, string | null>; /** Duelle und Baron-Runden, Feld für Feld */ felder?: Record<string, unknown> }) {
  const t = Date.now(), alt = freundesliste.value ?? { schema: 1, id: 'freunde', versuche: [], geaendert: {} }, neu: Record<string, unknown> = { ...x.felder, ...(!alt.duellfaehig && { duellfaehig: true }), ...(x.dabei != null && { dabei: x.dabei }), ...(x.frisch && { frisch: x.frisch }), ...Object.fromEntries(Object.entries(x.wer ?? {}).map(([id, name]) => [`f:${kennung(id)}`, name ?? ''])) };
  await lager().aendere('lernen/freunde.json', { ...alt, ...neu, geaendert: { ...alt.geaendert, ...Object.fromEntries(Object.keys(neu).map((f) => [f, t])) } } as any);
}
// Steht ein Duell oder der Baron fest, kommt die Belohnung ins Quizbuch. Auf einem neuen Gerät erst nach dem ersten Abgleich.
effect(() => {
  if (!bereit.value || (zugang.value && !testmodus.value && !lage.value.zuletzt)) return;
  const neu = faellig(meinSpiel.value, freunde.value, quizbuch.value, Date.now());
  if (neu.length) queueMicrotask(() => void schreibeBuch(...neu));
});
export async function setzeQuizwahl(w: Partial<Record<Sorte, string>>) {
  const t = Date.now(), alt = (lernen.value.get('quiz-wahl') as any) ?? { schema: 1, id: 'quiz-wahl', versuche: [], geaendert: {} };
  await lager().aendere('lernen/quiz-wahl.json', { ...alt, ...w, geaendert: { ...alt.geaendert, ...Object.fromEntries(Object.keys(w).map((f) => [f, t])) } });
}
export async function nimmZiel(z: Ziel) {
  const jetzt = Date.now(), alt = zielAuf(z.rolle), neu = { ...z, id: `${jetzt}-${z.regel}`, ab: jetzt };
  if (alt) await lager().aendere(`ziele/${alt.id}.json`, { ...alt, beendet: jetzt, geaendert: { beendet: jetzt } });
  await lager().aendere(`ziele/${neu.id}.json`, neu);
  await schreibeWidget();
  zeige('Dein neues Ziel steht', alt ? async () => {
    const t = Date.now(); await lager().aendere(`ziele/${neu.id}.json`, { ...neu, beendet: neu.ab, geaendert: { beendet: t } });
    // 0 statt leer: So gewinnt die Rücknahme auch dann, wenn das andere Gerät noch das Ende kennt.
    await lager().aendere(`ziele/${alt.id}.json`, { ...alt, beendet: 0, geaendert: { beendet: t } }); await schreibeWidget();
  } : undefined);
}
export async function beendeZiel() { const z = ziel.value; if (z) { await lager().aendere(`ziele/${z.id}.json`, { ...z, beendet: Date.now(), geaendert: { beendet: Date.now() } }); await schreibeWidget(); } }
// ---- Mitzählen, welcher Bereich wie oft geöffnet wird. Steht offen in den Einstellungen und lässt sich dort ausschalten.
/** Erst auf true, wenn der Besitzer es auch für Eingeladene freigibt. Bis dahin wird nur bei ihm selbst gezählt. */
const ZAEHLT_BEI_ALLEN = false;
export const kannZaehlen = computed(() => !!zugang.value && !cockpit.value && !testmodus.value && (ZAEHLT_BEI_ALLEN || zugang.value.repo.endsWith('/lol-coach-daten')));
export const zaehltMit = computed(() => { version.value; return kannZaehlen.value && !abgleich.lies<{ aus?: boolean }>('einstellungen/zaehlen.json')?.aus; });
let zaehler: { id: string; tage: Zaehltage; offen: boolean } | null = null, gesendet = 0;
const holeZaehler = async () => (zaehler ??= (await speicher.kv<NonNullable<typeof zaehler>>('zaehler')) ?? { id: geraet, tage: {}, offen: false });
export async function zaehleBereich(b: string) {
  if (!zaehltMit.value) return; const z = await holeZaehler(); z.tage = zaehle(z.tage, b, tagVon(Date.now())); z.offen = true; await speicher.setzeKv('zaehler', z);
  gesendet ||= Date.now(); if (Date.now() - gesendet > 6e5) await sendeZaehler();
}
/** Gesammelt statt bei jedem Tippen: beim Verlassen der App, sonst höchstens alle zehn Minuten. */
export async function sendeZaehler() { if (!kannZaehlen.value) return; const z = await holeZaehler(); if (!z.offen) return; z.offen = false; gesendet = Date.now(); await speicher.setzeKv('zaehler', z); await abgleich.aendere(`nutzung/${z.id}.json`, { schema: 1, tage: z.tage }, 'ersetzen'); }
export async function stelleZaehlen(an: boolean) {
  const t = Date.now(); await abgleich.aendere('einstellungen/zaehlen.json', { schema: 1, aus: !an, geaendert: { aus: t } });
  if (!an) await vergissZaehler();
}
/** Wer ausschaltet, ist auch das Bisherige los. Andere Geräte räumen beim nächsten Öffnen auf. */
export async function vergissZaehler() { const z = await holeZaehler(); if (!Object.keys(z.tage).length) return; z.tage = {}; z.offen = true; await sendeZaehler(); }
const schreibeWidget = async () => { if (!testmodus.value) await abgleich.aendere('widget.json', widgetDaten(spiele.value, ziele.value, champName), 'ersetzen'); };
export async function setzeKonto(k: Konto) { const t = Date.now(); await echt().aendere('einstellungen/konto.json', { schema: 1, konto: k, geaendert: { konto: t } }); if (zugang.value && (!cockpit.value || cockpit.value.riot)) await jetztLaden(); }
export const setzeModusSpiel = async (s: ModusSpiel, entwurf?: Entwurf) => { await lager().aendere(`modi/${s.id}.json`, s); if (entwurf) await lager().aendere(`entwuerfe/${entwurf.id}.json`, { ...entwurf, status: 'erledigt' }); };
export async function setzeSpiel(s: Spiel, entwurf?: Entwurf) { await lager().aendere(`spiele/${s.id}.json`, s); if (entwurf) await lager().aendere(`entwuerfe/${entwurf.id}.json`, { ...entwurf, status: 'erledigt' }); await schreibeWidget(); }
export async function verwirfEntwurf(e: Entwurf) { await lager().aendere(`entwuerfe/${e.id}.json`, { ...e, status: 'erledigt' }); }

/** Reihenfolge der Symbole und wann „Letzte Spiele“ zuletzt offen war. Beides nur auf diesem Gerät. */
export const ordnung = signal<string[]>([]), gesehen = signal<number | null>(null);
export async function setzeOrdnung(o: string[]) { ordnung.value = o; await speicher.setzeKv('ordnung', o); }
export async function merkeGesehen() { const n = alleSpiele.value[0]?.start; if (n && n !== gesehen.value) { gesehen.value = n; await speicher.setzeKv('gesehen', n); } }
/** Beide Teams vor dem Spiel, von Hand eingetragen. Bleibt nur auf diesem Gerät. */
export const teams = signal<Teams>({ ich: 'BOTTOM', wir: {}, sie: {} });
/** Erst wenn hier etwas eingetragen wurde, gilt die Lane im Matchplan. Vorher ist es die Hauptrolle. */
export const teamsDa = signal(false);
/** Die Aufstellung vom letzten Spiel. Sie steht im Matchplan eingeklappt unter der normalen Startseite. */
export const alteTeams = signal<Teams | null>(null);
/** Ist das Spiel zu den Teams vorbei, beginnt der Matchplan wieder leer. Gemerkte Pläne für den Rückblick bleiben. */
export async function legeAlteTeamsWeg() {
  const t = teams.value; if (!teamsVorbei(t, alleSpiele.value.map((s) => s.start))) return;
  const leer: Teams = { ich: rolle.value ?? t.ich, wir: {}, sie: {} }; alteTeams.value = t; teams.value = leer;
  await speicher.setzeKv('teamsAlt', t); await speicher.setzeKv('teams', leer);
}
/** Leert beide Teams und bietet kurz an, das zurückzunehmen. */
export async function leereTeams(t: Teams) { const alt = teams.value; await setzeTeams(t); if (Object.keys(alt.wir).length + Object.keys(alt.sie).length) zeige('Teams geleert', async () => { teams.value = alt; await speicher.setzeKv('teams', alt); }); }
export async function setzeTeams(t: Teams) { const n = stempel(t, teams.value); teams.value = n; teamsDa.value = true; await speicher.setzeKv('teams', n); }
/** Das Beispielspiel bleibt nur im Arbeitsspeicher: nichts wird gespeichert oder übertragen. */
export function zeigeBeispiel() { teams.value = beispielTeams(rolle.value ?? teams.value.ich); teamsDa.value = true; }
export const plaene = lies((l) => l.alle<Plan>('plaene'));
let planUhr: ReturnType<typeof setTimeout> | undefined;
/** Merkt sich den Plan, sobald ein paar Sekunden lang nichts mehr geändert wurde. */
export function merkePlan(p: Plan) {
  clearTimeout(planUhr); planUhr = setTimeout(() => { if (darfMerken(p, plaene.value.find((x) => x.id === p.id))) void lager().aendere(`plaene/${p.id}.json`, p, 'ersetzen'); }, 4000);
}

// ---- Die Partie von selbst holen: Die Action fragt Riot alle paar Sekunden, bis das Spiel lädt. Hier wird nur auf ihre Antwort gewartet.
export interface Wache { id: string; ab: number; stand: 'sucht' | PartieStand['zustand'] | 'zu-lang' | 'offline'; fehler?: string }
export const wache = signal<Wache | null>(null);
const WACHE_MAX = 16 * 6e4;
export async function startePartie() {
  if (!zugang.value) { zeige('Im Testmodus gibt es keine echte Partie.'); return; }
  const w: Wache = { id: `${Date.now()}-${geraet}`, ab: Date.now(), stand: 'sucht' }; wache.value = w; await speicher.setzeKv('wache', w);
  await abgleich.aendere('wache/auftrag.json', { id: w.id, zeit: w.ab }, 'ersetzen'); await abgleich.los();
  if (abgleich.lage.fehler) { beendeWache({ stand: 'offline' }); return; } void schaueNachPartie(w.id);
}
export async function stoppePartie() { const w = wache.value; wache.value = null; await speicher.setzeKv('wache', undefined); if (w?.stand === 'sucht') { await abgleich.aendere('wache/auftrag.json', { id: w.id, zeit: Date.now(), stopp: true }, 'ersetzen'); await abgleich.los(); } }
function beendeWache(x: Partial<Wache>) { if (wache.value) wache.value = { ...wache.value, ...x }; void speicher.setzeKv('wache', undefined); }
async function schaueNachPartie(id: string) {
  while (wache.value?.id === id && wache.value.stand === 'sucht') {
    if (Date.now() - wache.value.ab > WACHE_MAX) { beendeWache({ stand: 'zu-lang' }); return; }
    if (document.visibilityState === 'visible') {
      const z = zugang.value, f = z && await new GitHub(z.token, z.repo).datei('status/partie.json').catch(() => null), s = f ? JSON.parse(f.text) as PartieStand : null;
      if (s?.auftrag === id && wache.value?.id === id) { if (s.zustand === 'da' && s.partie) { const p = s.partie; if (p.kluft) await setzeTeams(teamsAus(p, meta.value, teams.value.ich)); else { letztePartie.value = { zeit: s.zeit, queue: p.queue, champ: p.ich ?? '', wir: p.wir.map((x) => x.id), sie: p.sie.map((x) => x.id) }; await speicher.setzeKv('partie', letztePartie.value); } } beendeWache({ stand: s.zustand, fehler: s.fehler }); return; }
    }
    await new Promise((r) => setTimeout(r, 2500));
  }
}
/** Namen und Beschreibungen der Champions auf Englisch, nur bei Bedarf geladen */
type ChampText = Pick<Champion, 'name' | 'titel' | 'ressource' | 'faehigkeiten' | 'tippsGegen' | 'tippsMit'>;
const champEn = signal<Record<string, ChampText> | null>(null);
async function stelleSprache(s: 'de' | 'en') {
  if (s === 'en' && !champEn.peek()) champEn.value = await fetch('./daten/champions-en.json').then((r) => r.json()).catch(() => null);
  spricht.en = ort.en = s === 'en'; document.documentElement.lang = s; sprache.value = s;
}
export async function setzeSprache(s: 'de' | 'en') { await stelleSprache(s); await speicher.setzeKv('sprache', s); }
async function setzeAnsicht(f: { design?: Design; schema?: typeof schema.value }) {
  if (f.design) design.value = f.design; if (f.schema) schema.value = f.schema;
  await speicher.setzeKv('ansicht', { design: design.value, schema: schema.value });
}
/** Das Design gilt auf allen Geräten, hell oder dunkel nur auf diesem. */
export async function waehleDesign(d: Design) { await setzeAnsicht({ design: d }); await echt().aendere('einstellungen/design.json', { schema: 1, design: d, geaendert: { design: Date.now() } }); }
export const waehleSchema = (s: typeof schema.value) => setzeAnsicht({ schema: s });

export async function schickeFeedback(art: Feedback['art'], text: string) { const zeit = Date.now(), id = `${zeit}-${geraet}`; await abgleich.aendere(`feedback/${id}.json`, { schema: 1, id, art, text, zeit, geraet } satisfies Feedback, 'neu'); await abgleich.los(); }

// ---- Aufträge an die Action
async function auftrag(a: Record<string, unknown>, id = `${Date.now()}-${geraet}`) { await abgleich.aendere(`inbox/${id}.json`, { ...a, zeit: Date.now() }, 'neu'); await abgleich.los(); }
/** GitHub startet den stündlichen Lauf nicht zuverlässig. Ist der Stand älter als eine Stunde, fordert die App beim Öffnen selbst neue Spiele an, höchstens einmal je Stunde. */
export async function ladeWennAlt() {
  const alt = (t?: number | null) => !t || Date.now() - t > 55 * 6e4;
  if (!zugang.value || !konto.value || wartetAufLaden.value || document.visibilityState !== 'visible' || abgleich.lage.fehler || abgleich.lage.zustand === 'offline' || (cockpit.value && !cockpit.value.riot) || !alt(ladeStatus.value?.zeit) || !alt(await speicher.kv<number>('autoLaden'))) return;
  await speicher.setzeKv('autoLaden', Date.now()); await jetztLaden(true);
}
/** Ist das Spiel zu den eingetragenen Teams noch nicht da? Danach sind drei Stunden Zeit, dann gilt die Aufstellung als alt. */
export const fehltSpiel = (jetzt = Date.now()) => { const p = letztePartie.value, z = p && modusVon(p.queue) !== NUR_VON_HAND ? Math.max(p.zeit, teams.value.zeit ?? alteTeams.value?.zeit ?? 0) : teams.value.zeit ?? alteTeams.value?.zeit; return !!z && jetzt - z < 3 * 36e5 && !alleSpiele.value.some((s) => s.start > z - 5 * 6e4); };
/** Beim Öffnen von „Nach dem Spiel“. Fehlt das eben gespielte Spiel, wartet der Lauf bei Riot darauf, sonst reicht normales Laden. Höchstens alle fünf Minuten. */
export async function holeNachSpiel() {
  if (!zugang.value || !konto.value || (cockpit.value && !cockpit.value.riot)) return;
  await abgleich.los(); const alt = (t?: number | null) => !t || Date.now() - t > 5 * 6e4;
  if (wartetAufLaden.value || abgleich.lage.fehler || abgleich.lage.zustand === 'offline' || !alt(ladeStatus.value?.zeit) || !alt(await speicher.kv<number>('autoLaden'))) return;
  await speicher.setzeKv('autoLaden', Date.now()); await jetztLaden(true, fehltSpiel());
}
export async function jetztLaden(leise: unknown = false, warte: unknown = false) {
  const still = leise === true, bleib = warte === true, neuestes = alleSpiele.value[0]?.start ?? 0;
  if (!zugang.value) { zeige('Im Testmodus gibt es nichts zu laden.'); return; }
  const vorher = ladeStatus.value?.zeit;
  await auftrag({ art: 'laden', ...(bleib && { warte: true }) });
  if (abgleich.lage.zustand === 'offline') { if (!still) zeige('Kein Internet. Der Auftrag geht raus, sobald du wieder online bist.'); return; }
  if (abgleich.lage.fehler) return;
  // Läuft gerade noch der stündliche Lauf, zählt erst der eigene. Der meldet, dass er gewartet hat.
  const da = () => { const s = ladeStatus.value; return s?.zeit !== vorher && (!bleib || !!s?.gewartet || !s?.ok || (alleSpiele.value[0]?.start ?? 0) > neuestes); };
  warteBis(da, bleib ? 420 : 240, () => { const s = ladeStatus.value; return s?.ok ? (s.neu ? `${s.neu} ${s.neu === 1 ? 'neues Spiel' : 'neue Spiele'} geladen` : still ? null : 'Alles aktuell, keine neuen Spiele') : null; }, still);
}
function warteBis(fertig: () => boolean, sek: number, text: () => string | null, still = false, art: Warten = 'spiele') {
  const ab = Date.now(); warteArt.value = art; wartetAufLaden.value = ab;
  const tick = async () => {
    if (wartetAufLaden.value !== ab) return;
    await abgleich.los();
    if (fertig()) { wartetAufLaden.value = null; const x = text(); if (x) zeige(x); return; }
    if (Date.now() - ab > sek * 1000) { wartetAufLaden.value = null; if (!still) zeige('Das dauert gerade länger. Schau in ein paar Minuten noch einmal.'); return; }
    setTimeout(tick, 6000);
  };
  setTimeout(tick, 8000);
}
async function imCockpit(art: 'schluessel' | 'claude' | 'meta', x: unknown = {}): Promise<any> { try { return await (await fetch(`/${art}`, { method: 'POST', body: JSON.stringify(x) })).json(); } catch { return { ok: false, text: 'Das Cockpit antwortet nicht. Schließ das Fenster und öffne es neu.' }; } }
export async function frischeCockpit() { try { cockpit.value = await (await fetch('/lage')).json(); } catch { /* alter Stand bleibt */ } }
export async function setzeSchluessel(s: string): Promise<{ ok: boolean; text: string }> { const a = await imCockpit('schluessel', { schluessel: s, konto: konto.value }); if (a.ok) { await frischeCockpit(); if (konto.value) void jetztLaden(); } return a; }
export async function sammleMeta() { const a = await imCockpit('meta'); if (a.ok) cockpit.value = { ...cockpit.value!, sammelt: true }; zeige(a.ok ? 'Die Sammlung läuft, das dauert etwa zwei Stunden' : 'GitHub hat die Sammlung nicht gestartet. Versuch es gleich noch einmal.'); return !!a.ok; }
export async function erklaere(id: string) {
  if (cockpit.value?.claude) { const s = spiele.value.find((x) => x.id === id); if (!s) return; warteArt.value = 'erklaerung'; wartetAufLaden.value = Date.now(); const a = await imCockpit('claude', { art: 'erklaeren', spiel: s, alle: spiele.value.slice(0, 60) }); wartetAufLaden.value = null; await abgleich.aendere(`ki/${id}.json`, a.ok ? { schema: 1, id, status: 'fertig', zeit: Date.now(), ...a.antwort } : { schema: 1, id, status: 'fehler', meldung: a.text }, 'ersetzen'); zeige(a.ok ? 'Die Erklärung ist da' : a.text); return; }
  const alt = JSON.stringify(kiAntwort(id)); await auftrag({ art: 'erklaeren', id }); warteBis(() => JSON.stringify(kiAntwort(id)) !== alt, 300, () => 'Die Erklärung ist da', false, 'erklaerung'); }
export async function schickeFoto(base64: string) {
  const id = `foto-${Date.now()}`; await abgleich.aendere(`fotos/${id}.jpg`, base64, 'bild');
  if (cockpit.value?.claude) { warteArt.value = 'foto'; wartetAufLaden.value = Date.now(); const a = await imCockpit('claude', { art: 'foto', bild: base64, name: konto.value?.name ?? '' }); wartetAufLaden.value = null; await abgleich.aendere(`entwuerfe/${id}.json`, { schema: 1, id, foto: `fotos/${id}.jpg`, zeit: Date.now(), status: a.ok ? 'bereit' : 'von-hand', werte: a.ok ? a.antwort : null, meldung: a.ok ? null : a.text }, 'ersetzen'); beispiel.value = false; location.hash = `#/neu/${id}`; return; }
  await auftrag({ art: 'foto', id, name: konto.value?.name ?? '' }); warteBis(() => entwuerfe.value.some((e) => e.id === id), 300, () => 'Dein Foto ist ausgelesen. Prüf jetzt die Werte.', false, 'foto'); }
/** Holt ein Foto zum Prüfen aus dem privaten Repo. */
export async function holeFoto(pfad: string): Promise<string | null> { const z = zugang.value; if (!z) return null; try { const b = await new GitHub(z.token, z.repo).bild(pfad); return b && URL.createObjectURL(b); } catch { return null; } }

let weg: ReturnType<typeof setTimeout>;
/** Was „Rückgängig“ in der Meldung gerade zurücknimmt */
export const zurueck = signal<(() => unknown) | null>(null);
export function zeige(t: string, rueckgaengig?: () => unknown) { meldung.value = t; zurueck.value = rueckgaengig ?? null; clearTimeout(weg); weg = setTimeout(() => { meldung.value = null; zurueck.value = null; }, rueckgaengig ? 9000 : 4200); }
export function nimmZurueck() { const f = zurueck.value; clearTimeout(weg); meldung.value = null; zurueck.value = null; void f?.(); }

// ---- Verbindung
export async function verbinde(z: Zugang, merken = true): Promise<string | null> {
  try {
    const p = await new GitHub(z.token, z.repo).pruefe();
    if (!p.privat) return 'Dieses Repo ist öffentlich. Deine Daten gehören in ein privates Repo.';
    if (!p.schreiben) return 'Der Token darf hier nicht schreiben. Stell „Contents“ auf „Read and write“.';
  } catch (e) {
    const art = e instanceof GhFehler ? e.art : 'stoerung';
    if (art === 'offline' && !merken) { /* Scriptable ohne Netz: mit dem letzten Stand weitermachen */ }
    else return ({ offline: 'Keine Verbindung zu GitHub. Prüf dein Internet.', token: 'GitHub kennt diesen Token nicht. Ist er vollständig und noch gültig?', 'nicht-gefunden': 'Mit diesem Token ist das Repo nicht zu sehen. Hast du es beim Erstellen ausgewählt?' } as Record<string, string>)[art] ?? 'GitHub antwortet gerade nicht richtig. Versuch es gleich noch einmal.';
  }
  if (merken) await speicher.setzeKv('zugang', z);
  await starteAbgleich(z); return null;
}
async function starteAbgleich(z: Zugang) {
  if ((await speicher.kv('repo')) !== z.repo) { await speicher.weg('dateien', (await speicher.alle<{ pfad: string }>('dateien')).map((d) => d.pfad)); await speicher.setzeKv('repo', z.repo); }
  abgleich = new Abgleich(speicher, new GitHub(z.token, z.repo), aktualisiere); await abgleich.start();
  zugang.value = z; version.value++;
  void abgleich.los().then(uebernimm).then(ladeWennAlt);
}
/** Übernimmt Design und Champion-Daten, die mit dem Abgleich kamen. */
function uebernimm() {
  const d = lager().lies<{ design: Design }>('einstellungen/design.json')?.design; if (d && d !== design.value) void setzeAnsicht({ design: d });
  const c = abgleich.lies<ChampionDaten & { version: string }>('meta/champions.json'); if (c && c.version !== champDaten.value?.version) champDaten.value = c;
}
export async function trenne() { await speicher.leere(); zugang.value = null; testAus.value = true; await speicher.setzeKv('testAus', true); abgleich = new Abgleich(speicher, null, aktualisiere); wartetAufLaden.value = null; await setzeAnsicht({}); aktualisiere(); }
export async function testdatenWeg() { testAus.value = true; test = new Testlager(); await speicher.setzeKv('test', undefined); await speicher.setzeKv('testAus', true); version.value++; }
export async function testdatenAn() { testAus.value = false; await speicher.setzeKv('testAus', undefined); fuelleTest(); }
/** Ist der Stand der Freunde älter, bittet das die Automatik um einen neuen. Jede Bitte kostet eine Freiminute bei GitHub, deshalb mit Abstand. */
export const frischeFreunde = async (minuten: number) => { const l = freundesliste.value, jetzt = Date.now(); if (zugang.value && !testmodus.value && l?.dabei && (!l.duellfaehig || jetzt - Math.max(freunde.value?.zeit ?? 0, l.frisch ?? 0) > minuten * 6e4)) await setzeFreunde({ frisch: jetzt }); };
export const holeFreunde = () => (zugang.value ? abgleich.los() : undefined);
export const aktualisiereJetzt = () => abgleich.los().then(uebernimm).then(ladeWennAlt);

function fuelleTest(gemerkt: [string, any][] = []) {
  test = new Testlager(); testSpiele().forEach((s) => test.d.set(`spiele/${s.id}.json`, s)); testModi().forEach((s) => test.d.set(`modi/${s.id}.json`, s)); testModiMeta(champions.value).forEach((m) => test.d.set(`meta/modus-${m.modus}.json`, m));
  const m = testMeta(champions.value); m.meta.forEach((x) => test.d.set(`meta/${x.rolle}.json`, x)); m.konter.forEach((x) => test.d.set(`konter/${x.rolle}.json`, x)); m.duos.forEach((x) => test.d.set(`meta/${duoDatei(...x.duo, x.gegen)}.json`, x));
  const bau = testBauten(champions.value, m.meta); bau.forEach((x) => test.d.set(`meta/${bauDatei(x.bauRolle)}.json`, x)); testWege(bau).forEach((x) => test.d.set(`meta/${wegDatei(x.wegRolle)}.json`, x));
  test.d.set('status/laden.json', { zeit: Date.now(), ok: true, fehler: null, letzterErfolg: Date.now(), neu: 0, spiele: 27, patch: '16.24', claude: false } satisfies LadeStatus);
  Object.entries(testFreunde()).forEach(([k, v]) => test.d.set(k, v));
  gemerkt.forEach(([k, v]) => test.d.set(k, v)); version.value++;
}

export async function starte() {
  const scriptable = new URLSearchParams(location.search).has('scriptable');
  rangWahl.value = (await speicher.kv<RangId>('rangwahl')) ?? null;
  const kw = await speicher.kv<Koennen>('koennen'); koennenWahl.value = kw === 1 || kw === 2 || kw === 3 || kw === 4 ? kw : null;
  const od = await speicher.kv<string[]>('ordnung'); if (od) ordnung.value = od; gesehen.value = (await speicher.kv<number>('gesehen')) ?? null; durchgegangen.value = (await speicher.kv<number>('durchgegangen')) ?? null;
  laneWahl.value = (await speicher.kv<Rolle>('lane')) ?? null; legendeBekannt.value = !!(await speicher.kv<boolean>('legende')); letztePartie.value = (await speicher.kv<LetztePartie>('partie')) ?? null; const te = await speicher.kv<Teams>('teams'); if (te) { teams.value = te; teamsDa.value = true; } alteTeams.value = (await speicher.kv<Teams>('teamsAlt')) ?? null; bauWahl.value = (await speicher.kv<Record<string, Bau>>('bauwahl')) ?? {}; const wa = await speicher.kv<Wache>('wache');
  // Ohne eigene Wahl entscheidet die Sprache des Geräts: Deutsch bleibt Deutsch, alles andere beginnt auf Englisch.
  const sp = (await speicher.kv<'de' | 'en'>('sprache')) ?? (/^de/i.test(navigator.language) ? 'de' : 'en'); if (sp === 'en') await stelleSprache(sp);
  const a = await speicher.kv<{ design: Design; schema: 'auto' | 'hell' | 'dunkel' }>('ansicht'); if (a) { design.value = a.design; schema.value = a.schema; }
  testAus.value = scriptable || !!(await speicher.kv('testAus')); imScriptable.value = scriptable;
  const los = () => { if (zugang.value && document.visibilityState === 'visible') void aktualisiereJetzt(); };
  const amMac = new URLSearchParams(location.search).has('cockpit'); let z = amMac ? undefined : uebergebenerZugang() ?? await speicher.kv<Zugang>('zugang');
  if (amMac) { setzeBasis('/gh'); await frischeCockpit(); const r = cockpit.value?.repo; if (r) { z = { token: 'cockpit', repo: r }; } testAus.value = false; setInterval(frischeCockpit, 3e5); }
  if (z && !amMac && !scriptable && await zurVorschau(z, false)) return;
  if (z) await starteAbgleich(z);
  if (z && wa && Date.now() - wa.ab < WACHE_MAX) { wache.value = wa; void schaueNachPartie(wa.id); }
  if (amMac && z) { await abgleich.los(); beispiel.value = !echteSpiele.value; if (!location.hash) location.hash = beispiel.value ? '#/zentrale' : '#/start'; version.subscribe(() => { if (beispiel.peek() && echteSpiele.peek()) { beispiel.value = false; zeige('Deine ersten echten Spiele sind da'); } }); }
  champDaten.value = abgleich.lies('meta/champions.json') ?? (await fetch('./daten/champions.json').then((r) => r.json()).catch(() => null));
  // Brücke zum Scriptable-Skript auf dem iPhone. Der Token bleibt dort im Schlüsselbund und wird hier nicht gespeichert.
  (window as any).lolCoach = {
    verbinden: async (x: Zugang) => { imScriptable.value = true; const f = zugang.value?.token === x.token ? null : await verbinde(x, false); bereit.value = true; if (!f) await zurVorschau(x, true); return f; },
    // Das Foto liegt nach dem Senden auf dem Gerät, beide Fassungen teilen sich diesen Speicher. Erst danach geht es weiter in die neue.
    foto: async (b64: string) => { const weiter = haltAn(); location.hash = '#/neu'; try { await schickeFoto(b64); } finally { weiter?.(); } },
  };
  if ((!z || amMac) && !testAus.value) fuelleTest((await speicher.kv<[string, any][]>('test')) ?? []);
  if (scriptable && !z) setTimeout(() => (bereit.value = true), 8000); else bereit.value = true;
  addEventListener('online', los); document.addEventListener('visibilitychange', los);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void sendeZaehler(); }); if (kannZaehlen.value && !zaehltMit.value) void vergissZaehler();
  // Bleibt die App im Hintergrund offen, holt sie sich beim Zurückkommen die neue Fassung. In Scriptable beim Start nicht, dort sorgt schon der Sprung dafür.
  const neu = () => { if (!amMac && document.visibilityState === 'visible') void erneuere(imScriptable.value ? zugang.value : null); };
  document.addEventListener('visibilitychange', neu); addEventListener('pageshow', (e) => { if (e.persisted) neu(); }); if (!scriptable) neu(); setInterval(los, 90e3);
}

// Die Empfehlung vor dem Spiel: erst die Stärken und Schwächen der Gegner, dann eine Kaufliste mit Wahl und Grund.
// Vorgeschlagen wird nur, was dieser Champion mit diesem Build wirklich baut. Wie sehr die Gegner etwas daran ändern, ist gezählt (gegner.ts).
// Riot verlangt mehrere Möglichkeiten mit Grund und erlaubt keine Siegquoten je Item.
import { BAU_ZEIGEN, type Bau, type BauDatei, type BauZahl } from './bau.ts';
import { GEBAUT_AB, selbstGebaut, unmoeglich, VARIANTE_ANTEIL, verschoben, type Basis, type GegnerDatei, type Klasse, type VariantenDatei } from './gegner.ts';
import type { Item } from './items.ts';
import { liste } from './format.ts';
import type { Champion, Rolle } from './typen.ts';
import { artVon, ART_BAU, gruendeVon, TABELLE } from './vorspiel.ts';
import { MERKMALE } from './merkmale.ts';
import type { WegZahl } from './weg.ts';

/** Ab so viel mehr (Anteil der Spiele) wird ein Item gegen diese Gegner „deutlich öfter“ gekauft. Die kleinste Stufe, die an zurückgehaltenen Spielen auf einen Punkt genau stimmte. */
export const DEUTLICH = 0.05;

export interface Gegner { c: Champion; rolle: Rolle }
export interface Profil { /** Schaden nach dem, was gebaut wird. null: macht wenig Schaden */ schaden: 'physisch' | 'magisch' | 'gemischt' | null; /** baut überwiegend Tank */ tank: boolean; /** baut Tank oder Kämpfer mit Leben */ zaeh: boolean; heilung: boolean; schild: boolean; kontrolle: boolean; /** Kontrolle, die Zähigkeit verkürzt. Hochwerfen und Unterdrücken nicht. */ verkuerzbar: boolean; burst: boolean }
type Bauten = Partial<Record<Rolle, BauDatei>>;

// Zähigkeit verkürzt alle Kontrolle außer Hochwerfen, Unterdrücken, Schläfrigkeit, Nahsicht und Stasis (wiki.leagueoflegends.com/en-us/Tenacity).
// Auch Verlangsamungen werden kürzer. Die sind trotzdem kein Grund: Fast jeder Champion hat eine.
const VERKUERZBAR = /betäub|bezauber|verspott|furcht|fürchte|in Angst|flieh|festh|festge|festzu|hält [^.]{0,60}fest|verwurzel|(?<![a-zäöü])fessel|gefessel|gefangen|bewegungsunfähig gemacht|bewegungsunfähig macht|einschläf|schläft|Schlaf|Tierchen|polymorph|verstumm/i;
const zaehlbar = (c: Champion) => { const t = c.faehigkeiten.find((f) => f.taste === c.merkmale.kontrolle)?.text; return !!t && VERKUERZBAR.test(t) && !/unterdrück/i.test(t); };

/** Was dieser Gegner ist, gemessen an dem, was er in seiner Rolle baut. Ohne gezählte Spiele gilt Riots Einordnung. */
export function profilVon({ c, rolle }: Gegner, bauten: Bauten): Profil {
  const l: BauZahl[] = bauten[rolle]?.champions[c.id] ?? Object.values(bauten).flatMap((d) => d!.champions[c.id] ?? []);
  const n = l.reduce((a, x) => a + x.spiele, 0), anteil = (b: string) => l.reduce((a, x) => a + (b.includes(x.b) ? x.spiele : 0), 0) / (n || 1);
  let schaden: Profil['schaden'], tank: boolean, zaeh: boolean;
  if (n) { const ad = anteil('KHLF'), ap = anteil('A'); schaden = ad + ap < 0.5 ? null : ad > ap ? 'physisch' : 'magisch'; tank = anteil('T') >= 0.5; zaeh = anteil('TF') >= 0.5; }
  else { tank = c.klassen[0] === 'Tank'; schaden = tank || (c.klassen[0] === 'Support' && c.schaden !== 'physisch') ? null : c.schaden; zaeh = tank || c.klassen[0] === 'Fighter'; }
  return { schaden, tank, zaeh, heilung: !!c.merkmale.heilung, schild: !!c.merkmale.schild, kontrolle: !!c.merkmale.kontrolle, verkuerzbar: zaehlbar(c), burst: c.klassen[0] === 'Assassin' };
}

export type Thema = 'ruestung' | 'magie' | 'tanks' | 'heilung' | 'schilde' | 'kontrolle' | 'burst' | 'schadensart' | 'niemandZaeh' | 'wenigKontrolle' | 'laneSchaden' | 'laneSprung' | 'laneWeich';
export interface Punkt { thema: Thema; text: string; wer: string[] }
export interface Check { staerken: Punkt[]; schwaechen: Punkt[] }
const STAERKEN: [Thema, string, (p: Profil) => boolean, /** zählt auch allein, wenn es der direkte Gegner ist */ boolean?][] = [
  ['ruestung', 'Viel physischer Schaden', (p) => p.schaden === 'physisch'], ['magie', 'Viel magischer Schaden', (p) => p.schaden === 'magisch'], ['tanks', 'Halten viel aus', (p) => p.tank],
  ['heilung', 'Heilt sich oder andere stark', (p) => p.heilung, true], ['schilde', 'Nutzen Schilde', (p) => p.schild], ['burst', 'Können dich sehr schnell töten', (p) => p.burst, true], ['kontrolle', 'Viele Betäubungen und Stopps', (p) => p.kontrolle],
];
/** Wie viele von fünf zufälligen Gegnern eine Eigenschaft im Schnitt haben, gewichtet danach, wie oft sie gespielt werden */
function ueblich(champions: Record<string, Champion>, bauten: Bauten): (f: (p: Profil) => boolean) => number {
  const l: [Profil, number][] = Object.entries(bauten).flatMap(([rolle, d]) => Object.entries(d!.champions).flatMap(([id, z]): [Profil, number][] => (champions[id] ? [[profilVon({ c: champions[id], rolle: rolle as Rolle }, bauten), z.reduce((a, x) => a + x.spiele, 0)]] : [])));
  const alle: [Profil, number][] = l.length ? l : Object.values(champions).map((c) => [profilVon({ c, rolle: 'MIDDLE' }, {}), 1]), n = alle.reduce((a, [, w]) => a + w, 0);
  return (f) => (5 * alle.reduce((a, [p, w]) => a + (f(p) ? w : 0), 0)) / n;
}
/** Höchstens drei Stärken und zwei Schwächen. Eine Stärke ist, was bei diesen Gegnern öfter vorkommt als üblich. */
export function gegnerCheck(gegner: Gegner[], lane: string | undefined, champions: Record<string, Champion>, bauten: Bauten): Check {
  const p = gegner.map((g): [string, Profil] => [g.c.id, profilVon(g, bauten)]), mit = (f: (x: Profil) => boolean) => p.filter(([, x]) => f(x)).map(([id]) => id), normal = ueblich(champions, bauten);
  const staerken = STAERKEN.flatMap(([thema, text, f, allein]) => { const wer = mit(f), mehr = wer.length - normal(f), direkt = !!allein && !!lane && wer.includes(lane); return (wer.length >= 2 && mehr > 0) || direkt ? [{ thema, text, wer, mehr, direkt }] : []; })
    .sort((a, b) => Number(b.direkt) - Number(a.direkt) || b.mehr - a.mehr).slice(0, 3).map(({ thema, text, wer }) => ({ thema, text, wer }));
  // Zuerst, was dem direkten Gegner fehlt. Was schon als Stärke dasteht, kommt nicht noch einmal.
  const schwaechen: Punkt[] = [], direkt = gegner.find((g) => g.c.id === lane), dazu = (thema: Thema, text: string, wer: string[]) => schwaechen.push({ thema, text, wer });
  if (direkt) {
    const x = p.find(([id]) => id === lane)![1], c = direkt.c, name = c.name, da = (t: Thema) => staerken.some((s) => s.thema === t && s.wer.includes(c.id));
    if (x.schaden === 'physisch' && !da('ruestung')) dazu('laneSchaden', `${name} macht vor allem physischen Schaden. Rüstung hilft.`, [c.id]);
    if (x.schaden === 'magisch' && !da('magie')) dazu('laneSchaden', `${name} macht vor allem magischen Schaden. Magieresistenz hilft.`, [c.id]);
    // Nur bei Champions, deren Fähigkeiten geprüft sind. Bei neuen fehlt der Eintrag, und „kann nicht“ wäre geraten.
    if (c.id in MERKMALE && !c.merkmale.sprung && !c.merkmale.unverwundbar && !c.merkmale.unsichtbar) dazu('laneSprung', `${name} kann nicht wegspringen.`, [c.id]);
    if (!x.zaeh) dazu('laneWeich', `${name} hält wenig aus.`, [c.id]);
  }
  // Was nicht da ist, lässt sich erst sagen, wenn fast alle Gegner eingetragen sind
  if (gegner.length >= 4) {
    const macher = mit((x) => !!x.schaden), art = ['physisch', 'magisch'].find((a) => macher.length >= 3 && mit((x) => x.schaden === a).length === macher.length);
    if (art && !schwaechen.some((s) => s.thema === 'laneSchaden')) schwaechen.push({ thema: 'schadensart', text: art === 'physisch' ? 'Fast nur physischer Schaden, also hilft dir Rüstung gegen alle.' : 'Fast nur magischer Schaden, also hilft dir Magieresistenz gegen alle.', wer: macher });
    if (!mit((x) => x.zaeh).length) schwaechen.push({ thema: 'niemandZaeh', text: 'Niemand hält viel aus.', wer: gegner.map((g) => g.c.id) });
    if (mit((x) => x.kontrolle).length <= 1) schwaechen.push({ thema: 'wenigKontrolle', text: 'Kaum Betäubungen und Stopps.', wer: mit((x) => x.kontrolle) });
  }
  return { staerken, schwaechen: schwaechen.slice(0, 2) };
}

// ---- Gründe: Riots Item-Eigenschaft passend zu einem Merkmal genau dieses Gegners
export type Eigenschaft = 'wunden' | 'schildbrecher' | 'stase' | 'zaehigkeit' | 'durchdringung' | 'ruestung' | 'magie';
const EIGENSCHAFT: [Eigenschaft, (werte: string, text: string) => boolean, (p: Profil) => boolean, (wer: string) => string][] = [
  ['wunden', (_, t) => /Wunden/.test(t), (p) => p.heilung, (w) => `Verringert die Heilung von ${w}.`],
  ['schildbrecher', (_, t) => /Schildräuber|Schilde[^.]*verringert/.test(t), (p) => p.schild, (w) => `Schwächt die Schilde von ${w}.`],
  ['stase', (_, t) => /Stase/.test(t), (p) => p.burst, (w) => `Macht dich kurz unverwundbar. Hilft gegen ${w}.`],
  ['zaehigkeit', (w, t) => /Zähigkeit/.test(w) || /Entfernt alle[^.]*(kampfunfähig|Massenkontroll)/.test(t), (p) => p.verkuerzbar, (w) => `Hilft gegen die Betäubungen und Stopps von ${w}.`],
  ['durchdringung', (w, t) => /% (Rüstungs|Magie)durchdringung/.test(w) || /maximalen Lebens als/.test(t), (p) => p.tank, (w) => `Kommt besser durch die Abwehr von ${w}.`],
  ['ruestung', (w) => /\d Rüstung(?!sdurch)/.test(w), (p) => p.schaden === 'physisch', (w) => `Rüstung hilft gegen den physischen Schaden von ${w}.`],
  ['magie', (w) => /Magieresistenz/.test(w), (p) => p.schaden === 'magisch', (w) => `Magieresistenz hilft gegen den magischen Schaden von ${w}.`],
];
export const eigenschaften = (i: Item): Eigenschaft[] => EIGENSCHAFT.filter(([, hat]) => hat(i.werte.join(' · '), i.text)).map(([e]) => e);
export interface Grund { text: string; wer: string[]; /** null: nur gezählt, ohne passende Eigenschaft */ eigenschaft: Eigenschaft | null; /** true: gegen diese Gegner deutlich öfter gekauft. false: Die Eigenschaft passt, gezählt ist dazu nichts. */ gezaehlt: boolean }
const hat = (i: Item) => EIGENSCHAFT.filter(([, f]) => f(i.werte.join(' · '), i.text));
/** Für ein Item, das gegen diese Gegner deutlich öfter gekauft wird. `je` sind die Beiträge der Gegner. Die Eigenschaft muss zum direkten Gegner passen oder zu dem, der am meisten ausmacht.
 * Ohne passende Eigenschaft steht nur da, was gezählt ist, und das nur, wenn der direkte Gegner allein schon deutlich etwas ändert. */
export function grundFuer(item: Item, je: [string, number][], profile: Map<string, Profil>, namen: (id: string) => string, lane?: string, laneAllein = false): Grund | null {
  const plus = je.filter(([, w]) => w > 0).sort((a, b) => b[1] - a[1]).map(([g]) => g);
  for (const erster of [...(lane && plus.includes(lane) ? [lane] : []), ...plus.slice(0, 1)]) for (const [e, , passt, satz] of hat(item)) {
    if (!passt(profile.get(erster)!)) continue; const wer = [erster, ...plus.filter((g) => g !== erster && passt(profile.get(g)!))]; return { eigenschaft: e, wer, text: satz(liste(wer.map(namen))), gezaehlt: true };
  }
  return lane && laneAllein ? { eigenschaft: null, wer: [lane], text: `Gute Spieler kaufen das oft gegen ${namen(lane)}.`, gezaehlt: true } : null;
}
/** Welche angezeigte Stärke zu welcher Eigenschaft gehört */
export const STAERKE: Record<Eigenschaft, Thema> = { wunden: 'heilung', schildbrecher: 'schilde', stase: 'burst', zaehigkeit: 'kontrolle', durchdringung: 'tanks', ruestung: 'ruestung', magie: 'magie' };
/** Ein Satz, der auch ohne Zählung stimmt: Die Eigenschaft passt zum direkten Gegner oder zu einer angezeigten Stärke. Er sagt nie, wie oft etwas gekauft wird. */
export function passendZu(item: Item, check: Check, profile: Map<string, Profil>, namen: (id: string) => string, lane?: string): Grund | null {
  const l = hat(item), da = (e: Eigenschaft, passt: (p: Profil) => boolean) => check.staerken.find((s) => s.thema === STAERKE[e])?.wer.filter((g) => passt(profile.get(g)!)) ?? [];
  const mach = (e: Eigenschaft, wer: string[], satz: (w: string) => string): Grund => ({ eigenschaft: e, wer, text: satz(liste(wer.map(namen))), gezaehlt: false });
  for (const [e, , passt, satz] of l) if (lane && passt(profile.get(lane)!)) return mach(e, [lane, ...da(e, passt).filter((g) => g !== lane)], satz);
  for (const [e, , passt, satz] of l) { const wer = da(e, passt); if (wer.length) return mach(e, wer, satz); }
  return null;
}

// ---- Kaufliste
export interface Wahl { id: number; grund: Grund | null }
export interface VarianteWahl { id: number; /** Anteil an den ersten Items */ anteil: number; spiele: number; hoch: boolean }
export interface Empfehlung {
  check: Check;
  /** gezaehlt: Anpassung aus Spielen. tabelle: ohne gezählte Anpassung, feste Regeln. ohne: zu wenig über diesen Champion */
  quelle: 'gezaehlt' | 'tabelle' | 'ohne'; woher: 'rang' | 'hoch' | null;
  /** Wege nach dem ersten großen Item, der gewählte ist `variante` */
  varianten: VarianteWahl[]; variante: number | null;
  /** ein Paar, dahinter höchstens eine Alternative */
  schuhe: Wahl[];
  /** Plätze 1 bis 3, je mit bis zu zwei Möglichkeiten */
  plaetze: Wahl[][];
  /** „Danach passt eins davon“ */
  danach: Wahl[];
}
/** `ich`, `gegner` und `champions` aus den deutschen Daten (champDaten): Welche Kontrolle Zähigkeit verkürzt, steht im Fähigkeitstext. */
export interface Anfrage {
  ich: Champion; rolle: Rolle; bau: Bau; gegner: Gegner[]; champions: Record<string, Champion>; items: Record<string, Item>; klasse: Klasse;
  varianten?: VariantenDatei | null; daten?: GegnerDatei | null; bauten?: Bauten; /** Kaufweg dieses Builds, falls es noch keine Varianten gibt */ weg?: WegZahl | null; /** vom Spieler gewählt */ variante?: number | null;
}
/** Ersatz ohne Variantendatei: aus den Builds (Items am Ende) und dem Kaufweg (erstes Item) */
export function basisAus(z: BauZahl | undefined, w: WegZahl | null | undefined): Basis | null {
  if (!z?.items.length) return null;
  const i = [...z.items, ...z.schuhe].filter(([, n]) => selbstGebaut(n, z.spiele)).map(([id, n]): [number, number, number] => { const p = Math.round((1000 * n) / z.spiele) / 10; return [id, p, p]; });
  const f = Object.entries(w?.f[0] ?? {}), von = f.reduce((a, [, n]) => a + n, 0);
  return { n: z.spiele, woher: 'rang', i, v: f.sort((a, b) => b[1] - a[1]).filter(([, n]) => n / von >= VARIANTE_ANTEIL && n >= BAU_ZEIGEN).slice(0, 4).map(([id, n]) => ({ id: Number(id), n, von, mit: 0, dazu: [] })) };
}

export function empfehlung(a: Anfrage): Empfehlung {
  const { ich, rolle, bau, gegner, items, klasse, champions } = a, bauten = a.bauten ?? {}, lane = gegner.find((g) => g.rolle === rolle)?.c.id, team = gegner.map((g) => g.c.id).filter((id) => id !== lane);
  const check = gegnerCheck(gegner, lane, champions, bauten), profile = new Map(gegner.map((g) => [g.c.id, profilVon(g, bauten)])), namen = (id: string) => champions[id]?.name ?? id;
  const basis = a.varianten?.champions[ich.id]?.[bau] ?? basisAus(bauten[rolle]?.champions[ich.id]?.find((x) => x.b === bau), a.weg);
  const leer: Empfehlung = { check, quelle: 'ohne', woher: null, varianten: [], variante: null, schuhe: [], plaetze: [], danach: [] }; if (!basis) return leer;
  const nein = unmoeglich([...(a.daten?.nie ?? []), ...(a.varianten?.nie ?? [])]), da = (id: number) => !!items[id] && !!klasse(id), pool = basis.i.filter(([id]) => da(id));
  /** Was ohne Blick auf die Gegner gilt, und was die Gegner daran ändern */
  const eigen = new Map(pool.map(([id, p]) => [id, p / 100])), hoch = new Map(pool.map(([id, , p]) => [id, p / 100]));
  // Ohne gezählte Anpassung entscheidet die alte Tabelle, was vorn bei „Danach“ steht, aber nur unter dem, was der Champion baut
  const tabelle = new Set<number>(); if (!a.daten && gegner.length) for (const g of gruendeVon(gegner.map((x) => x.c), gegner.find((x) => x.c.id === lane)?.c)) for (const id of TABELLE[g.bedarf][ART_BAU[bau] ?? artVon(ich)] ?? []) tabelle.add(id);
  const merk = new Map<number, { lift: number; grund: Grund | null }>();
  const urteil = (id: number): { lift: number; grund: Grund | null } => {
    const alt = merk.get(id); if (alt) return alt; const ph = hoch.get(id) ?? eigen.get(id) ?? 0; let neu: { lift: number; grund: Grund | null } = { lift: 0, grund: null };
    if (a.daten && ph) {
      const v = verschoben(a.daten, bau, id, ph, lane, team), lift = v.p - ph;
      neu = { lift, grund: lift >= DEUTLICH ? grundFuer(items[id], v.je, profile, namen, lane, !!lane && verschoben(a.daten, bau, id, ph, lane, []).p - ph >= DEUTLICH) : null };
    }
    merk.set(id, neu); return neu;
  };

  const varianten = basis.v.filter((v) => da(v.id)).map((v) => ({ v, id: v.id, anteil: v.n / v.von, spiele: v.n, hoch: !!v.hoch }));
  const vorn = [...varianten].sort((x, y) => y.anteil + urteil(y.id).lift - (x.anteil + urteil(x.id).lift))[0];
  const gewaehlt = varianten.find((v) => v.id === a.variante) ?? vorn;
  // Anteil nach diesem ersten Item. Was dort nicht unter den häufigsten ist, zählt höchstens so viel wie das seltenste davon.
  const dazu = new Map((gewaehlt?.v.dazu ?? []).map(([id, n]) => [id, n / gewaehlt!.v.mit])), rest = dazu.size ? Math.min(...dazu.values()) : 1;
  const wert = (id: number) => (dazu.get(id) ?? Math.min(eigen.get(id) ?? 0, rest)) + urteil(id).lift;
  const ordne = (l: number[]) => l.map((id) => [id, wert(id)] as const).sort((x, y) => y[1] - x[1]).map(([id]) => id);
  /** Die Schwelle gilt für den Anteil mit den Gegnern: Was sonst selten ist, kann gegen diese Gegner dazugehören */
  const reicht = (id: number) => Math.max(eigen.get(id) ?? 0, hoch.get(id) ?? 0, dazu.get(id) ?? 0) + urteil(id).lift >= GEBAUT_AB;

  /** Innerhalb eines Platzes: gezählter Grund zum direkten Gegner, dann zu anderen, dann der Rest */
  const rang = (g: Grund | null) => (!g?.gezaehlt ? 2 : lane && g.wer.includes(lane) ? 0 : 1);
  const wahl = (l: number[]): Wahl[] => l.map((id) => ({ id, grund: urteil(id).grund })).sort((x, y) => rang(x.grund) - rang(y.grund));
  // Das häufigste Paar, dahinter eine Alternative: bevorzugt eine, die gegen diese Gegner deutlich öfter gekauft wird
  const [paar, ...andere] = ordne(pool.map(([id]) => id).filter((id) => klasse(id) === 'B' && reicht(id))), zweite = andere.find((id) => urteil(id).grund) ?? andere[0];
  const schuhe = wahl([paar, zweite].filter((id) => id !== undefined));
  const frei = ordne([...new Set([...pool.map(([id]) => id), ...dazu.keys()])].filter((id) => da(id) && klasse(id) !== 'B' && id !== gewaehlt?.id && reicht(id)));
  const vergeben: number[] = gewaehlt ? [gewaehlt.id] : [], plaetze: Wahl[][] = [];
  /** Nimmt die nächsten zwei, die zu allen früheren Plätzen passen. Untereinander dürfen sie sich ausschließen, es ist eine Wahl. */
  const nimm = (n: number) => { const l = frei.filter((id) => !vergeben.includes(id) && !vergeben.some((x) => nein(x, id))).slice(0, n); vergeben.push(...l); return wahl(l); };
  if (gewaehlt) plaetze.push(wahl([gewaehlt.id]));
  while (plaetze.length < 3) { const l = nimm(2); if (!l.length) break; plaetze.push(l); }
  // Was gegen diese Gegner deutlich öfter gekauft wird, steht hier zuerst
  const uebrig = frei.filter((id) => !vergeben.includes(id) && !vergeben.some((x) => nein(x, id))), vorrang = (id: number) => (urteil(id).grund ? 0 : tabelle.has(id) ? 1 : 2);
  const danach = wahl([...uebrig].sort((x, y) => vorrang(x) - vorrang(y)).slice(0, 3));
  // Wo nichts gezählt ist, darf eine passende Eigenschaft dastehen. Jeder Satz nur einmal, und die Reihenfolge bleibt.
  const gesagt = new Set([...schuhe, ...plaetze.flat(), ...danach].flatMap((x) => (x.grund ? [x.grund.text] : [])));
  for (const x of [...schuhe, ...plaetze.flat(), ...danach]) { if (x.grund) continue; const g = passendZu(items[x.id], check, profile, namen, lane); if (g && !gesagt.has(g.text)) { x.grund = g; gesagt.add(g.text); } }
  return { check, quelle: a.daten || !gegner.length ? 'gezaehlt' : 'tabelle', woher: basis.woher, varianten: varianten.map(({ v: _, ...x }) => x), variante: gewaehlt?.id ?? null, schuhe, plaetze, danach };
}

export interface Anders { id: number; wer: string[]; text: string }
/** Für den Guide: Items, die dieser Champion mit diesem Build gegen bestimmte direkte Gegner deutlich öfter kauft. Nur Gezähltes, höchstens drei Zeilen.
 * `gegner` sind die Champions, die auf dieser Lane gespielt werden, `ueblich` die Items, die ohnehin vorn in der Liste stehen. */
export function anderesKaufen(a: Omit<Anfrage, 'gegner' | 'variante'>, gegner: string[], ueblich: number[]): Anders[] {
  const { ich, rolle, bau, items, klasse, champions, daten } = a, bauten = a.bauten ?? {};
  const basis = a.varianten?.champions[ich.id]?.[bau] ?? basisAus(bauten[rolle]?.champions[ich.id]?.find((x) => x.b === bau), a.weg); if (!daten || !basis) return [];
  const profile = new Map(gegner.filter((g) => champions[g] && g !== ich.id).map((g) => [g, profilVon({ c: champions[g], rolle }, bauten)])), namen = (id: string) => champions[id]?.name ?? id;
  const l = basis.i.filter(([id]) => items[id] && klasse(id) && !ueblich.includes(id)).flatMap(([id, , hoch]) => {
    const ph = hoch / 100, plus = [...profile.keys()].map((g): [string, number] => [g, verschoben(daten, bau, id, ph, g, []).p - ph]).filter(([, d]) => d >= DEUTLICH && ph + d >= GEBAUT_AB).sort((x, y) => y[1] - x[1]);
    if (!ph || !plus.length) return [];
    // Der Grund ist die Eigenschaft, die zum stärksten dieser Gegner passt. Gezeigt werden dann nur die, zu denen sie auch passt.
    const e = hat(items[id]).find(([, , passt]) => passt(profile.get(plus[0][0])!)), wer = (e ? plus.filter(([g]) => e[2](profile.get(g)!)) : plus.slice(0, 1)).slice(0, 3).map(([g]) => g);
    return [{ id, wer, text: e ? e[3](liste(wer.map(namen))) : `Gute Spieler kaufen das oft gegen ${namen(wer[0])}.`, staerke: plus[0][1] }];
  });
  // Jeder Satz nur einmal
  return l.sort((x, y) => y.staerke - x.staerke).filter((x, i, alle) => alle.findIndex((y) => y.text === x.text) === i).slice(0, 3).map(({ id, wer, text }) => ({ id, wer, text }));
}

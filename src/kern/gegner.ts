// Was Gegner am Einkauf ändern, welche Items es nicht zusammen gibt und welche Wege ein Champion geht. Alles gezählt, nur Summen, nie Spieler.
// Gelernt wird die Anpassung aus Spielen ab Smaragd: In Eisen passt kaum jemand seine Items an. Der Grundbuild kommt aus dem eigenen Rang.
import { bauAus, BAU_GENUG, BAU_ZEIGEN, SCHUH, type Bau, type ItemKlasse } from './bau.ts';
import type { Eintrag } from './sammeln.ts';
import { ROLLEN, type Herkunft, type Rolle } from './typen.ts';
import { WEG_AB, type WegZaehler } from './weg.ts';

export type Klasse = (id: number) => ItemKlasse | null | undefined;
/** Führt Aufwertungen auf das Item zurück, das man kauft */
export type Form = (id: number) => number;
export const SCHUHFORM: Form = (id) => SCHUH[id] ?? id;
/** Aus Riots item.json: Verwandelte Items (specialRecipe) und verbesserte Schuhe zählen als ihre Grundform. So bleiben auch neue Items ohne feste Nummern richtig. */
export function grundformen(data: Record<string, any>): Form {
  const m = new Map<number, number>(Object.entries(SCHUH).map(([a, b]) => [Number(a), b]));
  for (const [id, x] of Object.entries<any>(data)) {
    if (x.specialRecipe && !x.tags?.includes('Lane')) m.set(Number(id), Number(x.specialRecipe));
    const vor = x.tags?.includes('Boots') && (x.from ?? []).find((f: string) => data[f]?.tags?.includes('Boots') && data[f].gold.total >= 900); if (vor) m.set(Number(id), Number(vor));
  }
  return (id) => m.get(id) ?? id;
}

/** Items, die sich später verwandeln (die Tränen-Items), gehen nicht zusammen. Nach der Verwandlung sieht es in den Spielen trotzdem so aus, deshalb reicht das Zählen hier nicht. */
export function verwandelte(data: Record<string, any>): [number, number][] {
  // Nur die Kluft: Andere Modi führen Kopien mit höheren Nummern
  const l = [...new Set(Object.entries<any>(data).filter(([id, x]) => Number(id) <= 9999 && x.maps?.['11'] && x.specialRecipe && !x.tags?.includes('Lane')).map(([, x]) => Number(x.specialRecipe)))].sort((a, b) => a - b);
  return l.flatMap((a, i) => l.slice(i + 1).map((b): [number, number] => [a, b]));
}

/** Ein Spieler eines Spiels: Champion, Rolle, Build, fertige Items und die fünf Gegner */
export interface Zeile { key: number; rolle: number; b: Bau; items: Set<number>; lane: number; team: number[] }
/** Wie in zaehleBauten: Mit nur einem fertigen Item steht der Build noch nicht fest. Nummer 0 ist ein Platz, der nach einem Patch nicht zählt. */
export const zeilen = (eintraege: Eintrag[], klasse: Klasse, form: Form = SCHUHFORM): Zeile[] => [...reihen(eintraege, klasse, form)];
/** Einzeln nacheinander, damit 160.000 Spiele nicht auf einmal im Speicher liegen */
export function* reihen(eintraege: Eintrag[], klasse: Klasse, form: Form = SCHUHFORM): Generator<Zeile> {
  for (const [c, , , items] of eintraege) {
    if (items?.length !== 10) continue;
    for (const [p, key] of c.entries()) {
      if (!key || items[p].filter((x) => { const y = klasse(x); return y && y !== 'B'; }).length < 2) continue;
      const b = bauAus(items[p], klasse); if (!b) continue;
      const g = p < 5 ? c.slice(5, 10) : c.slice(0, 5), r = p % 5;
      yield { key, rolle: r, b, items: new Set(items[p].map(form).filter((x) => klasse(x))), lane: g[r], team: g.filter((k, i) => i !== r && k) };
    }
  }
}
const gruppe = (z: Pick<Zeile, 'key' | 'rolle' | 'b'>) => `${z.key} ${z.rolle} ${z.b}`;
/** Je Champion, Rolle und Build: wie viele Spiele, und in wie vielen jedes Item da war */
export interface Anteile { n: number; i: Map<number, number> }
export function anteile(l: Zeile[]): Map<string, Anteile> {
  const m = new Map<string, Anteile>();
  for (const z of l) { const k = gruppe(z), x = m.get(k) ?? m.set(k, { n: 0, i: new Map() }).get(k)!; x.n++; for (const i of z.items) x.i.set(i, (x.i.get(i) ?? 0) + 1); }
  return m;
}

// ---- Verschiebungen. Je Item wird summiert, wie oft es gegen einen Gegner öfter gekauft wurde als üblich (O), und wie stark das allein durch Zufall schwankt (V).
/** Dämpfung: W = O / (V + DAEMPFUNG). Gemessen an zurückgehaltenen Spielen: 20 sagt richtig voraus, 60 ist zu vorsichtig. */
export const DAEMPFUNG = 20;
/** Nur was mindestens so viele Standardabweichungen (|O| / √V) vom Üblichen abweicht, bleibt. Bei 3 ist das durch Zufall etwa 3 von 1000. */
export const RAUSCHEN = 3;
/** Seltenere Items sagen auch mit vielen Spielen nichts: Dort liegt p(1-p) unter 0,02 */
export const ANTEIL_AB = 0.02;
/** Verschiebung in Log-Odds je Build des Spielers, Gegner und Item */
export type Schub = Partial<Record<Bau, Record<string, Record<string, number>>>>;
export interface GegnerDatei { schema: 1; herkunft: Herkunft; /** gegen den direkten Gegner */ lane: Schub; /** gegen jeden der vier anderen */ team: Schub; /** Items, die es nicht zusammen gibt */ nie: [number, number][] }

export function zaehleGegner(eintraege: Eintrag[], name: (key: number) => string | undefined, klasse: Klasse, herkunft: Omit<Herkunft, 'spiele'>, form: Form = SCHUHFORM, nie: [number, number][] = [], stellen = { daempfung: DAEMPFUNG, rauschen: RAUSCHEN }): GegnerDatei {
  const l = zeilen(eintraege, klasse, form), a = anteile(l), summe = new Map<string, [number, number]>();
  const ueblich = new Map([...a].flatMap(([k, x]) => (x.n < BAU_GENUG ? [] : [[k, [...x.i].map(([i, n]) => [i, n / x.n] as const).filter(([, p]) => p >= ANTEIL_AB && p < 1)] as const])));
  for (const z of l) {
    const u = ueblich.get(gruppe(z)); if (!u) continue;
    const wer = [...(z.lane ? [`L ${z.b} ${z.lane}`] : []), ...z.team.map((k) => `T ${z.b} ${k}`)];
    for (const [i, p] of u) { const d = (z.items.has(i) ? 1 : 0) - p, v = p * (1 - p); for (const w of wer) { const k = `${w} ${i}`, s = summe.get(k); if (s) { s[0] += d; s[1] += v; } else summe.set(k, [d, v]); } }
  }
  const lane: Schub = {}, team: Schub = {};
  for (const [k, [o, v]] of summe) {
    if (Math.abs(o) / Math.sqrt(v) < stellen.rauschen) continue;
    const [art, b, key, item] = k.split(' '), gegner = name(Number(key)); if (!gegner) continue;
    (((art === 'L' ? lane : team)[b as Bau] ??= {})[gegner] ??= {})[item] = Math.round((o / (v + stellen.daempfung)) * 100) / 100;
  }
  return { schema: 1, herkunft: { ...herkunft, spiele: eintraege.filter((e) => e[3]?.length === 10).length }, lane, team, nie };
}
/** Vorhergesagter Anteil: der übliche, verschoben um den Lane-Gegner und die vier anderen. Auch die Beiträge je Gegner, für den Grund. */
export function verschoben(d: GegnerDatei, b: Bau, item: number, ueblich: number, lane: string | undefined, team: string[]): { p: number; w: number; je: [string, number][] } {
  const je: [string, number][] = [], dazu = (s: Schub, g: string) => { const w = s[b]?.[g]?.[item]; if (w) je.push([g, w]); };
  if (lane) dazu(d.lane, lane); for (const g of team) dazu(d.team, g);
  const w = je.reduce((n, [, x]) => n + x, 0), p = Math.min(0.995, Math.max(0.005, ueblich));
  return { p: w ? 1 / (1 + Math.exp(-(Math.log(p / (1 - p)) + w))) : ueblich, w, je };
}

// ---- Items, die es nicht zusammen gibt. Riots Item-Liste nennt die Gruppen nicht, die Spiele zeigen sie.
/** So oft müsste ein Paar nach den Einzelanteilen zusammen vorkommen, damit sein Fehlen etwas sagt. Bei 10 erwarteten ist null durch Zufall etwa 1 zu 20.000. */
export const PAAR_ERWARTET = 10;
/** Bleibt es unter diesem Teil der Erwartung, gibt es das Paar nicht. Gemessen an 161.000 Spielen: Verbotene Paare kommen nie vor, das seltenste erlaubte bei knapp 5 %. */
export const PAAR_ANTEIL = 0.02;
export interface Paar { a: number; b: number; erwartet: number; gesehen: number }
export function paarZahlen(l: Iterable<Zeile>, klasse: Klasse): Paar[] {
  // Nur innerhalb desselben Champions, derselben Rolle und desselben Builds, sonst sähen Magier- und Schützen-Items wie verboten aus
  const je = new Map<string, Set<number>[]>(); for (const z of l) { const k = gruppe(z); (je.get(k) ?? je.set(k, []).get(k)!).push(z.items); }
  const erwartet = new Map<string, number>(), gesehen = new Map<string, number>();
  for (const spiele of je.values()) {
    const n = new Map<number, number>(); for (const s of spiele) { const x = [...s].filter((i) => klasse(i) !== 'B').sort((a, b) => a - b); x.forEach((i, j) => { n.set(i, (n.get(i) ?? 0) + 1); for (const k of x.slice(j + 1)) { const p = `${i} ${k}`; gesehen.set(p, (gesehen.get(p) ?? 0) + 1); } }); }
    const alle = [...n].sort((a, b) => a[0] - b[0]); alle.forEach(([a, x], j) => { for (const [b, y] of alle.slice(j + 1)) { const p = `${a} ${b}`; erwartet.set(p, (erwartet.get(p) ?? 0) + (x * y) / spiele.length); } });
  }
  return [...erwartet].filter(([, e]) => e >= PAAR_ERWARTET).map(([k, e]) => { const [a, b] = k.split(' ').map(Number); return { a, b, erwartet: e, gesehen: gesehen.get(k) ?? 0 }; });
}
export const nieZusammen = (l: Iterable<Zeile>, klasse: Klasse): [number, number][] => paarZahlen(l, klasse).filter((p) => p.gesehen <= p.erwartet * PAAR_ANTEIL).map((p) => [p.a, p.b]);

// ---- Wege eines Champions: Was gibt es, und was kommt nach dem ersten großen Item?
/** Ab diesem Anteil der ersten Items ist es ein eigener Weg: mindestens jedes zehnte Spiel, und nie weniger als BAU_ZEIGEN Spiele */
export const VARIANTE_ANTEIL = 0.1;
/** Vorgeschlagen wird nur, was nach Blick auf die Gegner in mindestens jedem zwanzigsten Spiel vorkommt */
export const GEBAUT_AB = 0.05;
/** So oft landen Items in einem Build, zu dem sie gar nicht passen (Krit bei AP, AP bei Krit): Bei 99 % dieser Fälle höchstens in 1 % der Spiele, gemessen an 4.400 Fällen ab 100 Spielen. */
export const AUSRUTSCHER = 0.01;
/** Baut der Champion das Item selbst? Auch zwei Standardfehler unter dem gemessenen Anteil muss er noch über den Ausrutschern liegen. */
export const selbstGebaut = (mit: number, n: number) => n > 0 && mit / n - 2 * Math.sqrt((mit / n) * (1 - mit / n) / n) > AUSRUTSCHER;
export interface Variante { /** erstes großes Item */ id: number; /** so oft zuerst gekauft, von `von` Spielen mit Verlauf */ n: number; von: number; /** Spiele mit Endstand, in denen es da war */ mit: number; /** was dann am häufigsten dazukommt, mit Spielzahl */ dazu: [number, number][]; /** Nur mit höheren Rängen genug */ hoch?: true }
export interface Basis { /** Spiele mit Endstand */ n: number; woher: 'rang' | 'hoch'; /** Item, Anteil im eigenen Rang, Anteil ab Smaragd, je in Prozent */ i: [number, number, number][]; v: Variante[] }
/** Liegt als meta/varianten-<Rolle>.json. Wie bei den Builds heißt das Feld absichtlich nicht `rolle`. */
export interface VariantenDatei { schema: 1; varRolle: Rolle; herkunft: Herkunft; champions: Record<string, Partial<Record<Bau, Basis>>>; nie: [number, number][] }
export const variantenName = (r: Rolle) => `varianten-${r}`;

const verboten = (nie: [number, number][]) => { const s = new Set(nie.map(([a, b]) => `${Math.min(a, b)} ${Math.max(a, b)}`)); return (a: number, b: number) => s.has(`${Math.min(a, b)} ${Math.max(a, b)}`); };
export const unmoeglich = verboten;
const erste = (w: WegZaehler[], rolle: number, key: number, b: Bau, form: Form) => {
  const m = new Map<number, number>(); let n = 0;
  for (const x of w) for (const [id, c] of Object.entries(x.wege[rolle]?.[key]?.[b]?.f[0] ?? {})) { const i = form(Number(id)); m.set(i, (m.get(i) ?? 0) + c); n += c; }
  return { m, n };
};
const wege = (f: { m: Map<number, number>; n: number }, anteil: number) => (f.n < WEG_AB ? [] : [...f.m].filter(([, c]) => c >= BAU_ZEIGEN && c / f.n >= anteil).sort((a, b) => b[1] - a[1]).slice(0, 4));

/** `hoch` sind die Spiele ab Smaragd. Zählt der eigene Rang selbst dazu, sind beide gleich und `wegeHoch` leer. */
export function zaehleVarianten(eigen: Zeile[], hoch: Zeile[], wegeEigen: WegZaehler[], wegeHoch: WegZaehler[], name: (key: number) => string | undefined, klasse: Klasse, herkunft: Herkunft, form: Form = SCHUHFORM, nie: [number, number][] = [], anteil = VARIANTE_ANTEIL): VariantenDatei[] {
  const je = (l: Zeile[]) => { const m = new Map<string, Zeile[]>(); for (const z of l) { const k = gruppe(z); (m.get(k) ?? m.set(k, []).get(k)!).push(z); } return m; }, nein = verboten(nie);
  const e = je(eigen), h = eigen === hoch ? e : je(hoch), champions = ROLLEN.map((): VariantenDatei['champions'] => ({}));
  for (const k of new Set([...e.keys(), ...h.keys()])) {
    const [key, rolle, b] = k.split(' ') as [string, string, Bau], wer = name(Number(key)); if (!wer) continue;
    const a = e.get(k) ?? [], o = h.get(k) ?? [], alle = h === e ? a : [...a, ...o], meine = a.length >= BAU_GENUG ? a : alle, oben = o.length >= BAU_GENUG ? o : alle; if (alle.length < WEG_AB) continue;
    const anteilIn = (l: Zeile[]) => anteile(l).values().next().value!, x = anteilIn(meine), y = anteilIn(oben), p = (z: Anteile, i: number) => (z.i.get(i) ?? 0) / z.n;
    const selbst = (z: Anteile, id: number) => selbstGebaut(z.i.get(id) ?? 0, z.n), prozent = (z: Anteile, id: number) => Math.round(p(z, id) * 1000) / 10;
    const i = [...new Set([...x.i.keys(), ...y.i.keys()])].filter((id) => selbst(x, id) || selbst(y, id)).sort((m, n) => p(x, n) - p(x, m) || p(y, n) - p(y, m)).map((id): [number, number, number] => [id, prozent(x, id), prozent(y, id)]);
    const r = Number(rolle), nur = wege(erste(wegeEigen, r, Number(key), b, form), anteil).map(([id, n]) => ({ id, n, von: erste(wegeEigen, r, Number(key), b, form).n, hoch: false }));
    // Zeigt der eigene Rang keine zwei Wege, kommen die dazu, die es mit höheren Rängen gibt
    if (nur.length < 2 && wegeHoch.length) { const f = erste([...wegeEigen, ...wegeHoch], r, Number(key), b, form); for (const [id, n] of wege(f, anteil)) if (!nur.some((v) => v.id === id)) nur.push({ id, n, von: f.n, hoch: true }); }
    const v = nur.map((w): Variante => {
      let mit = meine.filter((z) => z.items.has(w.id)); if (w.hoch || mit.length < BAU_GENUG) mit = alle.filter((z) => z.items.has(w.id));
      const c = new Map<number, number>(); for (const z of mit) for (const id of z.items) if (id !== w.id && klasse(id) !== 'B' && !nein(id, w.id)) c.set(id, (c.get(id) ?? 0) + 1);
      return { id: w.id, n: w.n, von: w.von, mit: mit.length, dazu: [...c].filter(([, n]) => n >= mit.length * GEBAUT_AB && n > 1).sort((m, n) => n[1] - m[1]).slice(0, 8), ...(w.hoch && { hoch: true as const }) };
    });
    (champions[r][wer] ??= {})[b] = { n: meine.length, woher: a.length >= BAU_GENUG ? 'rang' : 'hoch', i, v };
  }
  return ROLLEN.map((varRolle, r) => ({ schema: 1, varRolle, herkunft, champions: champions[r], nie }));
}

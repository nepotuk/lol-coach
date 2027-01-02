// Schreibt die Champion-Zahlen jedes Rangs in eine eigene Datei. In der App wählt man unter „Statistiken“ seinen Rang und lädt nur diese eine.
import type { ChampionDaten } from '../src/kern/typen.ts';
import type { ItemKlasse } from '../src/kern/bau.ts';
import { pruefeDaten } from '../src/kern/konter.ts';
import { rangDatei, rangNameVon, WAHL_RAENGE, type RangDatei, type RangListe } from '../src/kern/rang.ts';
import { zaehleBauten } from '../src/kern/bau.ts';
import { zaehleDuos } from '../src/kern/duo.ts';
import { nieZusammen, reihen, SCHUHFORM, zaehleGegner, zaehleVarianten, zeilen, type Form, type GegnerDatei, type VariantenDatei, type Zeile } from '../src/kern/gegner.ts';
import type { Herkunft } from '../src/kern/typen.ts';
import { zaehle, type Zustand } from '../src/kern/sammeln.ts';
import { macheWege } from '../src/kern/weg.ts';
import type { Ablage } from './dateien.ts';
import { fuerAuswertung } from '../src/kern/patchwechsel.ts';
import { GENUG_RANG } from './meta-sammeln.ts';

const stufeVon = (id: string) => (id === 'OBEN' ? null : id);
/** Nur lesen: Ein leerer Rang soll im Zählstand nicht auftauchen. */
const spieleIn = (z: Zustand, r: string | null) => (r ? z.stufen?.[r] ?? {} : z.spiele);
/** Ränge, für die noch nicht genug gezählt ist. Sie kommen beim zufälligen Sammeln doppelt so oft dran. Die gezielte Suche für die Spieler bleibt davon unberührt. */
export function mitFehlenden(raenge: (string | null)[], z: Zustand, genug = 2 * GENUG_RANG): (string | null)[] {
  const fehlt = WAHL_RAENGE.map(stufeVon).filter((r) => Object.keys(spieleIn(z, r)).length < genug); return [...new Set([...raenge, ...fehlt])].flatMap((r) => (fehlt.includes(r) ? [r, r] : [r]));
}
/** Gegner, Item-Paare und Wege aus dem Zählstand. Nach einem Patch zählen unveränderte Champions weiter, wie überall. */
export function itemRechner(z: Zustand, name: (k: number) => string | undefined, klasse: (i: number) => ItemKlasse | null, form: Form = SCHUHFORM, /** Paare aus Riots Item-Liste, zusätzlich zu den gezählten */ fest: [number, number][] = []) {
  const spiele = (r: string | null) => { const a = fuerAuswertung(z, r); return [...a.eintraege, ...a.gezielt]; };
  let oben: Zeile[] | undefined, paare: [number, number][] | undefined;
  const hoch = () => (oben ??= zeilen(spiele(null), klasse, form));
  // Welche Items es nicht zusammen gibt, zeigen alle Ränge gemeinsam
  const nie = () => (paare ??= [...fest, ...nieZusammen(reihen([null, ...Object.keys(z.stufen ?? {})].flatMap(spiele), klasse, form), klasse)]);
  return {
    /** Gelernt aus den Spielen ab Smaragd */
    gegner: (h: Omit<Herkunft, 'spiele'>): GegnerDatei => zaehleGegner(spiele(null), name, klasse, h, form, nie()),
    varianten(stufe: string | null, h: Omit<Herkunft, 'spiele'>): VariantenDatei[] {
      const l = stufe ? spiele(stufe) : null, wege = Object.values(z.wege ?? {});
      return zaehleVarianten(l ? zeilen(l, klasse, form) : hoch(), hoch(), wege.flatMap((t) => t[stufe ?? ''] ?? []), stufe ? wege.flatMap((t) => t[''] ?? []) : [], name, klasse, { ...h, spiele: l?.length ?? spiele(null).length }, form, nie());
    },
  };
}
/** Was für einen Rang noch nicht reicht, lässt die alten Zahlen stehen. Gibt zurück, welche Ränge neu geschrieben sind. */
export function schreibeRaenge(ab: Ablage, z: Zustand, ch: ChampionDaten['champions'], name: (k: number) => string | undefined, klasse: ((i: number) => ItemKlasse | null) | undefined, regionen: string[], genug = GENUG_RANG, rechner = klasse ? itemRechner(z, name, klasse) : undefined): string[] {
  const liste: RangListe = ab.lies<RangListe>('meta/raenge.json') ?? { schema: 1, raenge: {} }, neu: string[] = [];
  for (const id of WAHL_RAENGE) {
    const stufe = stufeVon(id), a = fuerAuswertung(z, stufe), { eintraege, gezielt: extra } = a; if (eintraege.length < genug) continue;
    const h = { quelle: 'Riot-API, eigene Zählung', abgerufen: new Date().toISOString(), patch: z.patch, rang: rangNameVon(id), regionen }, { meta, konter } = zaehle(eintraege, name, h, 10, extra, a), probleme = pruefeDaten(ch, meta, konter);
    if (probleme.length) { console.log(rangNameVon(id), 'nicht geschrieben:', probleme.slice(0, 3).join(' ')); continue; }
    const toepfe = Object.values(z.wege ?? {}), eigen = toepfe.flatMap((t) => t[stufe ?? ''] ?? []), hoch = stufe ? toepfe.flatMap((t) => t[''] ?? []) : [];
    const d: RangDatei = { schema: 1, rangId: id, meta, konter, duos: zaehleDuos(eintraege, name, h), bauten: klasse ? zaehleBauten([...eintraege, ...extra], name, klasse, h).filter((x) => x.herkunft.spiele) : [], wege: eigen.length ? macheWege(eigen, hoch, name, h).filter((x) => Object.keys(x.champions).length) : [], ...(rechner && { varianten: rechner.varianten(stufe, h).filter((x) => Object.keys(x.champions).length) }) };
    ab.schreib(rangDatei(id), d); liste.raenge[id] = { spiele: eintraege.length, patch: z.patch }; neu.push(id);
  }
  if (neu.length) ab.schreib('meta/raenge.json', liste);
  return neu;
}

// Rift Friends: Wer sich gegenseitig hinzufügt, sieht Level, Sterne, Serie und XP der Woche. Sonst wird nichts geteilt.
// Jeder legt seinen Stand in ein gemeinsames privates Archiv. Die Automatik gibt nur weiter, was beide Seiten erlaubt haben.
import { benutzt, kasse, levelVon, quizTag, serieAus, type Eintrag, type Sorte } from './belohnung.ts';

/** Liegt beim Spieler selbst. `f:<kennung>` enthält den Namen, solange man befreundet sein will, und ist leer nach dem Entfernen oder Ablehnen. */
export type Freundesliste = { schema: 1; id: 'freunde'; versuche: []; /** Fehlt es, hat man sich noch nicht entschieden: Anfragen kommen an, geteilt wird nichts. */ dabei?: boolean; frisch?: number; geaendert: Record<string, number> } & Record<`f:${string}`, string>;
export interface Stand { id: string; zeit: number; level: number; sterne: number; serie: number; /** XP je Quiztag, nur diese und die letzte Woche */ tage: Record<string, number>; titel?: string; bild?: string }
/** So liegt ein Spieler im gemeinsamen Archiv */
export interface Eintragung extends Stand { will: string[] }
export interface Freundesstand { zeit: number; freunde: Stand[]; /** Möchte mit mir befreundet sein, ich habe noch nicht geantwortet */ anfragen: string[] }

export const kennung = (id: string) => id.toLowerCase().replace(/\s+/g, '');
export const gewollt = (l: Freundesliste | null | undefined) => Object.entries(l ?? {}).flatMap(([k, v]) => (k.startsWith('f:') && typeof v === 'string' && v ? [v] : []));
/** Montag bis Sonntag. Tag 4 nach dem 1.1.1970 war ein Montag. */
export const wocheVon = (tag: number) => Math.floor((tag - 4) / 7), restTage = (tag: number) => 7 - ((((tag - 4) % 7) + 7) % 7);
export const xpIn = (tage: Record<string, number>, woche: number) => Object.entries(tage).reduce((n, [t, x]) => n + (wocheVon(Number(t)) === woche ? x : 0), 0);

export function meinStand(id: string, buch: Eintrag[], wahl: Partial<Record<Sorte, string>> | undefined, jetzt: number): Stand {
  const k = kasse(buch), heute = quizTag(jetzt), woche = wocheVon(heute), tage: Record<string, number> = {}, titel = benutzt(wahl, k, 'titel'), bild = benutzt(wahl, k, 'bild');
  for (const e of buch) if (e.a === 'runde') { const t = quizTag(e.t); if (t <= heute && wocheVon(t) >= woche - 1) tage[t] = (tage[t] ?? 0) + (e.xp ?? 0); }
  return { id, zeit: jetzt, level: levelVon(k.xp).level, sterne: k.summe, serie: serieAus(k.runden, heute, k.schilde).tage, tage, ...(titel !== 'titel-ohne' && { titel }), ...(bild !== 'bild-ohne' && { bild: bild.slice(5) }) };
}
/** Nur wer mich auch will, kommt mit seinem Stand zurück. Von allen anderen erfahre ich höchstens, dass sie anfragen. */
export function freundesstand(meine: Eintragung, liste: Freundesliste, alle: Eintragung[], jetzt: number): Freundesstand {
  const ich = kennung(meine.id), will = new Set(meine.will.map(kennung)), andere = alle.filter((x) => kennung(x.id) !== ich && x.will.some((w) => kennung(w) === ich));
  return { zeit: jetzt, freunde: andere.filter((x) => will.has(kennung(x.id))).map(({ will: _, ...s }) => s), anfragen: andere.filter((x) => !will.has(kennung(x.id)) && !(`f:${kennung(x.id)}` in liste)).map((x) => x.id) };
}
export interface Platz { stand: Stand; ich: boolean; xp: number; platz: number }
/** Gleich viele XP, gleicher Platz. */
export function rangliste(ich: Stand, freunde: Stand[], woche: number): Platz[] {
  const l = [{ stand: ich, ich: true }, ...freunde.map((stand) => ({ stand, ich: false }))].map((x) => ({ ...x, xp: xpIn(x.stand.tage, woche) })).sort((a, b) => b.xp - a.xp || +b.ich - +a.ich || a.stand.id.localeCompare(b.stand.id));
  return l.map((x) => ({ ...x, platz: 1 + l.filter((y) => y.xp > x.xp).length }));
}

// Der Plan vor dem Spiel, damit die App danach zeigen kann, was daraus geworden ist. Sie stellt nur gegenüber und behauptet keine Ursachen.
import type { Rolle, Spiel } from './typen.ts';
import type { Teams } from './vorspiel.ts';
import { STAERKE, type Empfehlung } from './empfehlung.ts';

export interface Plan { schema: 1; id: string; zeit: number; rolle: Rolle; champ: string; gegner: string | null; duell: { quote: number; spiele: number } | null; items: { id: number; gruende: string[] }[] }
export const PLAN_ALT = 45 * 6e4, PLAN_SPAET = 5 * 6e4;

/** Was im Plan steht: die ersten fünf Items mit Gegnergrund, so wie die Liste sie zeigt. Als Grund dient die angezeigte Stärke, sonst der Name des Gegners. */
export function planItems(e: Empfehlung, name: (id: string) => string): { id: number; gruende: { text: string }[] }[] {
  const l = [...e.plaetze.flat(), ...e.schuhe, ...e.danach].flatMap((x) => {
    const g = x.grund; if (!g) return []; const s = g.eigenschaft ? e.check.staerken.find((p) => p.thema === STAERKE[g.eigenschaft!] && p.wer.some((w) => g.wer.includes(w))) : undefined;
    return [{ id: x.id, gruende: g.eigenschaft ? [{ text: s?.text ?? name(g.wer[0]) }] : [] }];
  });
  return l.slice(0, 5);
}
/** null, solange Champion oder Gegner fehlen. */
export function planAus(t: Teams, items: { id: number; gruende: { text: string }[] }[], duell: Plan['duell']): Plan | null {
  const champ = t.wir[t.ich]; if (!champ || !Object.keys(t.sie).length || !t.nr || !t.zeit || t.beispiel) return null;
  return { schema: 1, id: String(t.nr), zeit: t.zeit, rolle: t.ich, champ, gegner: t.sie[t.ich] ?? null, duell, items: items.map((v) => ({ id: v.id, gruende: v.gruende.map((g) => g.text) })) };
}
/** Gehören die eingetragenen Teams zu einem Spiel, das schon vorbei ist? `starts`: Beginn der geladenen Spiele. Das Beispiel wird nie alt. */
export const teamsVorbei = (t: Teams, starts: number[], jetzt = Date.now()): boolean =>
  !t.beispiel && Object.keys(t.wir).length + Object.keys(t.sie).length > 0 && (!t.zeit || jetzt - t.zeit > PLAN_ALT || starts.some((s) => s > t.zeit! - PLAN_SPAET));
/** Was geplant war, darf sich hinterher nicht mehr ändern, auch wenn neue Zahlen andere Vorschläge ergäben. */
export const darfMerken = (neu: Plan, alt: Plan | undefined, jetzt = Date.now()): boolean => JSON.stringify(alt) !== JSON.stringify(neu) && jetzt - neu.zeit < (alt ? 10 * 6e4 : PLAN_ALT);
/** Der letzte Plan mit demselben Champion auf derselben Lane, kurz vor oder ganz am Anfang des Spiels eingetragen. */
export const planZu = (s: Pick<Spiel, 'start' | 'rolle'> & { ich: { champ: string } }, plaene: Plan[]): Plan | null =>
  plaene.filter((p) => p.champ === s.ich.champ && p.rolle === s.rolle && p.zeit >= s.start - PLAN_ALT && p.zeit <= s.start + PLAN_SPAET).sort((a, b) => b.zeit - a.zeit)[0] ?? null;

export interface PlanErgebnis { gegnerAnders: string | null; gold15: number | null; gekauft: { id: number; gruende: string[]; sek: number }[]; offen: { id: number; gruende: string[] }[] | null }
export function vergleiche(p: Plan, s: Spiel): PlanErgebnis {
  const wann = (id: number) => s.kaeufe?.find((k) => k.id === id)?.sek;
  return {
    gegnerAnders: p.gegner && s.gegner && s.gegner.champ !== p.gegner ? s.gegner.champ : null,
    gold15: s.ich.gold15 != null && s.gegner?.gold15 != null ? s.ich.gold15 - s.gegner.gold15 : null,
    gekauft: p.items.flatMap((i) => { const sek = wann(i.id); return sek == null ? [] : [{ ...i, sek }]; }).sort((a, b) => a.sek - b.sek),
    // Ohne Kaufverlauf lässt sich nichts dazu sagen.
    offen: s.kaeufe?.length ? p.items.filter((i) => wann(i.id) == null) : null,
  };
}

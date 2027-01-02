// Übersetzt alles Sichtbare an einer Stelle: kurz bevor Preact einen Text in die Seite schreibt.
// Die Seiten selbst bleiben deutsch geschrieben. Das Wörterbuch steht in en.ts, geprüft in tests/englisch.test.ts.
// Was Menschen selbst geschrieben haben, trägt translate={false} und bleibt unberührt.
import { Fragment, options, type ComponentChildren } from 'preact';
import { EN } from './en.ts';
import { folgenEnglisch } from '../kern/folgen.ts';

const maske = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const FOLGEN = folgenEnglisch();
/** Ein Satz endet nicht nach „Jarvan IV.“ und „Dr.“ */
const MEHRERE = /(?<!\bIV|\bDr)[.!?] /, SATZENDE = /(?<=[.!?])(?<!\bIV\.|\bDr\.) (?![^„]*“|und )/u;
interface Muster { re: RegExp; /** Seine Lücken reichen nie in den nächsten Satz. */ eng: boolean; nr: number[]; en: string; stark: boolean }
/** Sätze mit Lücken, die mit dem meisten festen Text zuerst. */
const MUSTER: Muster[] = Object.entries(EN).filter(([k]) => k !== '{0} und {1}' && /\{\d\}/.test(k) && /\p{L}/u.test(k.replace(/\{\d\}/g, '')))
  .sort(([a], [b]) => b.replace(/\{\d\}/g, '').length - a.replace(/\{\d\}/g, '').length)
  .map(([k, en]) => ({ re: new RegExp(`^${k.split(/(\{\d\})/).map((x) => (/^\{\d\}$/.test(x) ? '(.*?)' : maske(x))).join('')}$`, 'su'), nr: [...k.matchAll(/\{(\d)\}/g)].map((m) => +m[1]), en, eng: Object.hasOwn(FOLGEN, k), stark: (k.replace(/\{\d\}/g, '').match(/\p{L}/gu) ?? []).length >= 6 }));
const gross = (t: string) => t.charAt(0).toUpperCase() + t.slice(1), klein = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
const cache = new Map<string, string | null>();

/** Muster mit wenig festem Text („{0} Gold“) kommen erst dran, wenn sich der Satz nicht zerlegen lässt. */
function eines(t: string, stark = true): string | null {
  const fest = Object.hasOwn(EN, t) ? EN[t] : null; if (fest != null) return fest;
  for (const m of MUSTER) { if (m.stark !== stark) continue; const f = m.re.exec(t); if (f && !(m.eng && f.slice(1).some((w) => MEHRERE.test(w.replace(/„[^“]*“/g, ''))))) return m.en.replace(/\{(\d)\}/g, (_, n) => { const w = f[m.nr.indexOf(+n) + 1] ?? ''; return suche(w) ?? w; }); }
  return null;
}
/** null, wenn es zu diesem Text nichts gibt. */
function suche(roh: string): string | null {
  // „3 S / 1 N“ hat keine zwei Buchstaben hintereinander und muss trotzdem übersetzt werden.
  if (!/\p{L}{2}|\d S \/ \d/u.test(roh)) return null;
  const da = cache.get(roh); if (da !== undefined) return da;
  const vorn = /^\s*/.exec(roh)![0], hinten = /\s*$/.exec(roh)![0], t = roh.trim().replace(/\s+/g, ' ');
  // Mehrere Sätze, die alle einzeln im Wörterbuch stehen, gehen vor. Sonst greift ein Muster über Satzenden hinweg.
  const saetze = Object.hasOwn(EN, t) ? [t] : t.split(SATZENDE), je = saetze.length > 1 ? saetze.map((x) => eines(x)) : [null];
  // „KDA: Kills, Tode …“: Steht der Teil nach dem Doppelpunkt ganz im Wörterbuch, bleibt er zusammen.
  const doppelt = Object.hasOwn(EN, t) ? null : /^([^:.!?]+): (.+[.!?])$/su.exec(t), ganz = doppelt && Object.hasOwn(EN, doppelt[2]) ? `${suche(doppelt[1]) ?? doppelt[1]}: ${EN[doppelt[2]]}` : null;
  let e = ganz ?? (je.every((x) => x != null && /[.!?]$/.test(x)) ? je.join(' ') : eines(t));
  if (e == null && /^\p{Lu}/u.test(t)) { const x = eines(klein(t)); if (x != null) e = gross(x); }
  if (e == null && /^\p{Ll}/u.test(t)) { const x = eines(gross(t)); if (x != null) e = klein(x); }
  // Ein ganzer Satz mit Punkt am Ende, bevor er am Doppelpunkt zerlegt wird
  if (e == null && /[.!?]$/.test(t)) { const x = eines(t.slice(0, -1)); if (x != null) e = x + t.slice(-1); }
  // „12 Spiele“
  if (e == null) { const z = /^([\d.,+−-]+) (.+)$/su.exec(t), x = z && suche(z[2]); if (x) e = `${z[1]} ${/^(Second|Minute|Game|Day|Death|Kill)s?$/.test(x) ? klein(x) : x}`; }
  for (const teiler of [/( · )/u, /((?<=[.!?])(?<!\bIV\.|\bDr\.) )(?![^„]*“|und )/u, /( (?=\())/u, /(: )/u, /(, )/u, /( und | and | \/ )/u, null]) {
    if (e != null) break;
    if (!teiler) { const z = /^(.+?)([.!?:,…]+)$/su.exec(t), x = z && suche(z[1]); e = x ? x + z![2] : eines(t, false); break; }
    // „, beim Gegner“ steht mit Komma im Wörterbuch, deshalb zählt das Trennzeichen beim zweiten Teil mit.
    const l = t.split(teiler); if (l.length < 2) continue;
    const n = l.map((x, i) => (i % 2 ? '' : (i && l[i - 1] === ', ' && eines(`, ${x}`)) || (i ? (l[i - 1] === ' und ' ? ' and ' : l[i - 1]) : '') + (suche(x) ?? x))); 
    // „14:22 Min. Dein …“: Der Punkt der Abkürzung beendet auch den Satz.
    if (l[1] === ' ') for (let i = 0; i < l.length - 2; i += 2) if (l[i].endsWith('.') && !/[.!?]$/.test(n[i])) n[i] += '.';
    if (n.join('') !== t) e = n.join('');
  }
  const aus = e == null ? null : (/^[.,]/.test(e) ? '' : vorn) + e + hinten;
  if (cache.size > 6000) cache.clear(); cache.set(roh, aus); return aus;
}
/** Deutsch → Englisch. Unbekanntes bleibt, wie es ist. */
export function englisch(t: string): string { const e = suche(t) ?? t; return (/^\p{Lu}/u.test(t) ? gross(e) : e).replace(/„([^“]*)“/g, '“$1”'); }

export const spricht = { en: false };
/** Für Stellen, die nicht über die Seite laufen, etwa eine Rückfrage des Browsers. */
export const tr = (t: string) => (spricht.en ? englisch(t) : t);

const ATTRIBUTE = ['aria-label', 'placeholder', 'title', 'alt', 'label'];
/** Text neben Text gehört zu einem Satz („Patch “, 16.24, „ · Stand “) und wird zusammen übersetzt. */
function kinder(c: ComponentChildren): ComponentChildren {
  if (typeof c === 'string') return englisch(c);
  if (!Array.isArray(c)) return c;
  const aus: ComponentChildren[] = []; let lauf: (string | number)[] = [];
  const los = () => { if (!lauf.length) return; const ganz = lauf.join(''), e = lauf.length > 1 ? suche(ganz) : null; aus.push(e != null ? englisch(ganz) : lauf.map((x) => englisch(String(x))).join('')); lauf = []; };
  // Leere Stellen bleiben stehen, damit Preact die Nachbarn wiedererkennt.
  for (const x of c) { if (typeof x === 'string' || typeof x === 'number') lauf.push(x); else { los(); aus.push(Array.isArray(x) ? kinder(x) : x); } }
  los(); return aus;
}
const zuvor = options.vnode;
options.vnode = (v) => {
  if (spricht.en && (typeof v.type === 'string' || v.type === Fragment)) {
    const p = v.props as Record<string, any>;
    if (p.translate !== false) {
      for (const a of ATTRIBUTE) if (typeof p[a] === 'string') p[a] = englisch(p[a]);
      if (p.children != null && v.type !== 'textarea') p.children = kinder(p.children);
    }
  }
  zuvor?.(v);
};

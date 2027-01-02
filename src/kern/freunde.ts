// Rift Friends: Wer sich gegenseitig hinzufügt, sieht Level, Sterne, Serie und XP der Woche, dazu gemeinsame Duelle und den Baron zu zweit. Sonst wird nichts geteilt.
// Jeder legt seinen Stand in ein gemeinsames privates Archiv. Die Automatik gibt nur weiter, was beide Seiten erlaubt haben.
import { weiter } from './abgleich.ts';
import { benutzt, kasse, levelVon, quizTag, serieAus, type Eintrag, type Sorte } from './belohnung.ts';

/** Liegt beim Spieler selbst. `f:<kennung>` enthält den Namen, solange man befreundet sein will, und ist leer nach dem Entfernen oder Ablehnen. */
export type Freundesliste = { schema: 1; id: 'freunde'; versuche: []; /** Fehlt es, hat man sich noch nicht entschieden: Anfragen kommen an, geteilt wird nichts. */ dabei?: boolean; frisch?: number; /** Diese App kann Duelle. Alte Fassungen setzen das nie. */ duellfaehig?: boolean; geaendert: Record<string, number> } & Record<`f:${string}`, string> & Record<`d:${string}`, Duell> & /** `b:<woche>:<partnerkennung>:<zeit>`: richtige Antworten einer Angriffsrunde */ Record<`b:${string}`, number>;
export interface Stand { id: string; zeit: number; level: number; sterne: number; serie: number; /** XP je Quiztag, nur diese und die letzte Woche */ tage: Record<string, number>; /** Die letzten 60 Quiztage mit mindestens einer Runde. Fehlt bei alten Fassungen. */ spieltage?: number[]; titel?: string; bild?: string; duell?: boolean }
/** So liegt ein Spieler im gemeinsamen Archiv */
export interface Eintragung extends Stand { will: string[]; duelle?: (Duell & { id: string })[]; baron?: Treffer[] }
export interface Freundesstand { zeit: number; freunde: Stand[]; /** Möchte mit mir befreundet sein, ich habe noch nicht geantwortet */ anfragen: string[]; /** Die Seite der anderen. Fehlt beides, ist das eigene Skript noch alt. */ duelle?: Gegenduell[]; baron?: Treffer[] }

// ---- Quiz-Duell und Baron zu zweit: was geteilt wird. Gespielt und abgerechnet wird in duell.ts.
/** Ein Duell aus der Sicht dessen, der es speichert. `von` hat es begonnen, `gegen` ist der andere. */
export interface Duell { gegen: string; von: string; beginn: number; fragen: string[]; antworten: boolean[]; fertig?: number }
/** Was ich vom Duell eines Freundes bekomme. Ohne `antworten` weiß ich nur, dass er gespielt hat. */
export interface Gegenduell { id: string; mit: string; von: string; beginn: number; fragen: string[]; fertig: number | null; antworten?: boolean[] }
/** Eine Runde gegen den Baron. `mit` ist die Kennung des Partners, im Freundesstand der Name des Freundes. */
export interface Treffer { mit: string; woche: number; zeit: number; gut: number }
export const DUELL_FRAGEN = 7, DUELL_ZEIT = 864e5, DUELL_ALT = 14 * 864e5;

const text = (x: unknown, n = 60): x is string => typeof x === 'string' && x.length > 0 && x.length <= n;
const zahlOk = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const objekt = (x: unknown): x is Record<string, any> => !!x && typeof x === 'object' && !Array.isArray(x);
const reihe = (x: unknown, n: number): any[] => (Array.isArray(x) ? x.slice(0, n) : []);
/** Fremden Dateien wird nie blind geglaubt. Ob die App die Fragen kennt, prüft sie selbst. */
export function gueltigesDuell(d: unknown): Duell | null {
  if (!objekt(d) || !text(d.gegen) || !text(d.von) || !zahlOk(d.beginn) || !Array.isArray(d.fragen) || !Array.isArray(d.antworten)) return null;
  if (d.fragen.length !== DUELL_FRAGEN || !d.fragen.every((f) => typeof f === 'string' && /^[\w-]{1,40}$/.test(f)) || new Set(d.fragen).size !== DUELL_FRAGEN) return null;
  if (d.antworten.length > DUELL_FRAGEN || !d.antworten.every((a) => typeof a === 'boolean')) return null;
  return { gegen: d.gegen, von: d.von, beginn: d.beginn, fragen: [...d.fragen], antworten: [...d.antworten], ...(zahlOk(d.fertig) && d.fertig >= d.beginn && { fertig: d.fertig }) };
}
/** Wann die Herausforderung hinausging: mit der letzten Antwort, spätestens 24 Stunden nach Beginn. Null: noch in Arbeit. */
export const herausSeit = (d: { beginn: number; fertig?: number }, jetzt: number) => (d.fertig != null ? Math.min(d.fertig, d.beginn + DUELL_ZEIT) : jetzt >= d.beginn + DUELL_ZEIT ? d.beginn + DUELL_ZEIT : null);
/** Die Lauf-Datei `lernen/duell-lauf.json` hält Zwischenstände, damit sie den Ablauf bei GitHub nicht starten. Gelesen werden beide zusammen. */
export function mitLauf(liste: Freundesliste | null | undefined, lauf: unknown): Freundesliste | undefined {
  if (!liste) return undefined; const aus: Record<string, any> = { ...liste };
  for (const [k, v] of Object.entries(objekt(lauf) ? lauf : {})) {
    if (k.startsWith('d:')) aus[k] = k in aus ? weiter(aus[k], v, 0, 0) : v;
    // Eine fertige Baron-Runde steht in freunde.json und gilt. Nur laufende und abgebrochene stehen allein hier.
    else if (k.startsWith('b:') && !(k in aus)) aus[k] = v;
  }
  return aus as Freundesliste;
}
export const meineDuelle = (l: Freundesliste | null | undefined) => Object.entries(l ?? {}).flatMap(([k, v]) => { const d = k.startsWith('d:') ? gueltigesDuell(v) : null; return d ? [{ id: k.slice(2), ...d }] : []; });
export const meineRunden = (l: Freundesliste | null | undefined): Treffer[] => Object.entries(l ?? {}).flatMap(([k, v]) => { const m = /^b:(\d+):(.+):(\d+)$/.exec(k); return m && Number.isInteger(v) && (v as number) >= 0 && (v as number) <= DUELL_FRAGEN ? [{ woche: Number(m[1]), mit: m[2], zeit: Number(m[3]), gut: v as number }] : []; });

export const SPIELTAGE = 60;
const tagListe = (x: unknown): number[] => (Array.isArray(x) ? x.slice(-SPIELTAGE).filter((t): t is number => Number.isInteger(t)) : []);
/** Eine Datei aus dem gemeinsamen Archiv. Was nicht passt, fällt weg. */
function gelesen(x: unknown): Eintragung | null {
  if (!objekt(x) || !text(x.id)) return null;
  const n = (v: unknown, sonst = 0) => (zahlOk(v) ? v : sonst);
  return {
    id: x.id, zeit: n(x.zeit), level: n(x.level, 1), sterne: n(x.sterne), serie: n(x.serie), tage: Object.fromEntries(Object.entries(objekt(x.tage) ? x.tage : {}).filter(([, v]) => zahlOk(v)).slice(0, 20)) as Record<string, number>,
    ...(text(x.titel, 40) && { titel: x.titel }), ...(typeof x.bild === 'string' && /^[A-Za-z0-9]{1,30}$/.test(x.bild) && { bild: x.bild }), ...(x.duell === true && { duell: true }), ...(tagListe(x.spieltage).length && { spieltage: tagListe(x.spieltage) }),
    will: reihe(x.will, 200).filter((w) => text(w)),
    duelle: reihe(x.duelle, 200).flatMap((d) => { const g = gueltigesDuell(d); return g && text(d.id, 120) ? [{ id: d.id, ...g }] : []; }),
    baron: reihe(x.baron, 200).flatMap((r) => (objekt(r) && text(r.mit) && zahlOk(r.woche) && zahlOk(r.zeit) && Number.isInteger(r.gut) && r.gut >= 0 && r.gut <= DUELL_FRAGEN ? [{ mit: r.mit, woche: r.woche, zeit: r.zeit, gut: r.gut }] : [])),
  };
}

export const kennung = (id: string) => id.toLowerCase().replace(/\s+/g, '');
export const gewollt = (l: Freundesliste | null | undefined) => Object.entries(l ?? {}).flatMap(([k, v]) => (k.startsWith('f:') && typeof v === 'string' && v ? [v] : []));
/** Montag bis Sonntag. Tag 4 nach dem 1.1.1970 war ein Montag. */
export const wocheVon = (tag: number) => Math.floor((tag - 4) / 7), restTage = (tag: number) => 7 - ((((tag - 4) % 7) + 7) % 7);
export const xpIn = (tage: Record<string, number>, woche: number) => Object.entries(tage).reduce((n, [t, x]) => n + (wocheVon(Number(t)) === woche ? x : 0), 0);

export function meinStand(id: string, buch: Eintrag[], wahl: Partial<Record<Sorte, string>> | undefined, jetzt: number): Stand {
  const k = kasse(buch), heute = quizTag(jetzt), woche = wocheVon(heute), tage: Record<string, number> = {}, titel = benutzt(wahl, k, 'titel'), bild = benutzt(wahl, k, 'bild');
  for (const e of buch) if (e.a === 'runde') { const t = quizTag(e.t); if (t <= heute && wocheVon(t) >= woche - 1) tage[t] = (tage[t] ?? 0) + (e.xp ?? 0); }
  const spieltage = [...k.runden.keys()].filter((t) => t <= heute).sort((a, b) => a - b).slice(-SPIELTAGE);
  return { id, zeit: jetzt, level: levelVon(k.xp).level, sterne: k.summe, serie: serieAus(k.runden, heute, k.schilde).tage, tage, ...(spieltage.length && { spieltage }), ...(titel !== 'titel-ohne' && { titel }), ...(bild !== 'bild-ohne' && { bild: bild.slice(5) }) };
}
/** Nur wer mich auch will, kommt mit seinem Stand zurück. Von allen anderen erfahre ich höchstens, dass sie anfragen. */
export function freundesstand(meine: Eintragung, liste: Freundesliste, alle: unknown[], jetzt: number): Freundesstand {
  const ich = kennung(meine.id), will = new Set(meine.will.map(kennung)), andere = alle.flatMap((x) => gelesen(x) ?? []).filter((x) => kennung(x.id) !== ich && x.will.some((w) => kennung(w) === ich));
  const beide = andere.filter((x) => will.has(kennung(x.id)));
  return {
    zeit: jetzt, freunde: beide.map(({ will: _, duelle: __, baron: ___, ...s }) => s), anfragen: andere.filter((x) => !will.has(kennung(x.id)) && !(`f:${kennung(x.id)}` in liste)).map((x) => x.id),
    duelle: beide.flatMap((x) => x.duelle!.flatMap((d) => gegenseite(meine, x.id, d, jetzt) ?? [])),
    baron: beide.flatMap((x) => x.baron!.filter((r) => kennung(r.mit) === ich).map((r) => ({ ...r, mit: x.id }))),
  };
}
/** Das Duell eines Freundes, soweit ich es sehen darf. Sein Ergebnis erst, wenn ich fertig bin oder die Zeit abgelaufen ist. */
function gegenseite(meine: Eintragung, freund: string, d: Duell & { id: string }, jetzt: number): Gegenduell | null {
  const ich = kennung(meine.id), er = kennung(freund); if (kennung(d.gegen) !== ich || d.beginn < jetzt - DUELL_ALT) return null;
  const mein = meine.duelle?.find((x) => x.id === d.id);
  let fertig: number | null, sichtbar: boolean;
  if (kennung(d.von) === er && d.id.endsWith(`-${er}`)) {
    // Der Freund hat begonnen. Vor seinem Ende gibt es noch keine Herausforderung.
    fertig = herausSeit(d, jetzt); if (fertig == null) return null;
    sichtbar = mein?.fertig != null || jetzt >= fertig + DUELL_ZEIT;
  } else if (kennung(d.von) === ich && mein && kennung(mein.gegen) === er) {
    const meins = herausSeit(mein, jetzt); fertig = d.fertig ?? null;
    sichtbar = meins != null;
  } else return null;
  return { id: d.id, mit: freund, von: d.von, beginn: d.beginn, fragen: d.fragen, fertig, ...(sichtbar && { antworten: d.antworten }) };
}
export interface Platz { stand: Stand; ich: boolean; xp: number; platz: number }
/** Gleich viele XP, gleicher Platz. */
export function rangliste(ich: Stand, freunde: Stand[], woche: number): Platz[] {
  const l = [{ stand: ich, ich: true }, ...freunde.map((stand) => ({ stand, ich: false }))].map((x) => ({ ...x, xp: xpIn(x.stand.tage, woche) })).sort((a, b) => b.xp - a.xp || +b.ich - +a.ich || a.stand.id.localeCompare(b.stand.id));
  return l.map((x) => ({ ...x, platz: 1 + l.filter((y) => y.xp > x.xp).length }));
}

/** An welchen Quiztagen jemand gespielt hat. Alte Fassungen teilen nur die XP dieser und der letzten Woche. */
export function spieltageVon(s: Stand): number[] {
  if (Array.isArray(s.spieltage)) return tagListe(s.spieltage);
  return Object.entries(s.tage ?? {}).flatMap(([t, xp]) => (xp > 0 && Number.isInteger(Number(t)) ? [Number(t)] : []));
}
/** Quiztage am Stück, an denen beide gespielt haben, ab dem Tag der Freundschaft. Heute darf noch fehlen. */
export function zusammenSerie(meine: number[], seine: number[], seit: number, heute: number) {
  const ich = new Set(meine), er = new Set(seine), beide = (t: number) => t >= seit && ich.has(t) && er.has(t);
  let tage = 0; for (let t = beide(heute) ? heute : heute - 1; beide(t); t--) tage++;
  return { tage, ichFehle: !ich.has(heute), erFehlt: !er.has(heute) };
}
/** Seit wann jemand auf meiner Liste steht, als Quiztag. Null: unbekannt. */
export const freundSeit = (l: Freundesliste | null | undefined, id: string) => { const t = l?.geaendert?.[`f:${kennung(id)}`]; return t ? quizTag(t) : null; };
/** Wer die Woche allein gewonnen hat und XP hatte. Er trägt in der Woche danach die Krone. */
export function wochenSieger(ich: Stand, freunde: Stand[], woche: number): string | null {
  const erste = rangliste(ich, freunde, woche).filter((p) => p.platz === 1 && p.xp > 0);
  return freunde.length && erste.length === 1 ? erste[0].stand.id : null;
}
/** Wie es um Platz 1 steht: allein vorn mit so viel Vorsprung, gleichauf an der Spitze, oder so viel XP bis zur alleinigen Führung. */
export function abstand(l: Platz[]): { art: 'vorn' | 'gleich' | 'zurueck'; xp: number } {
  const ich = l.find((p) => p.ich)!, andere = Math.max(0, ...l.filter((p) => !p.ich).map((p) => p.xp));
  return ich.xp > andere ? { art: 'vorn', xp: ich.xp - andere } : ich.xp === andere ? { art: 'gleich', xp: ich.xp } : { art: 'zurueck', xp: andere - ich.xp + 1 };
}
/** Wen ich angenommen habe, dessen Stand aber noch nicht da ist. Er steht so lange weiter in den Anfragen. */
export function verbindet(l: Freundesliste | null | undefined, s: Freundesstand | null | undefined): string[] {
  const will = new Set(gewollt(l).map(kennung)), da = new Set((s?.freunde ?? []).map((x) => kennung(x.id)));
  return (s?.anfragen ?? []).filter((id) => will.has(kennung(id)) && !da.has(kennung(id)));
}

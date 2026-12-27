import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Tod } from '../kern/typen.ts';
import { GEBIET_NAME, KARTE, ortVon } from '../kern/spiel.ts';
import { BRUECKE } from '../kern/aram.ts';
import { haeufigstesGebiet, type TodImSpiel } from '../kern/orte.ts';
import { datum, mehrzahl, minute, zahl as schreibe } from '../kern/format.ts';
import { champDaten, champName } from './zustand.ts';

export interface Punkt { x: number; y: number; name: string; text: string }
/** Eine Linie, eine Achse. Finger oder Maus zeigt den genauen Wert, die Tabelle darunter alle. */
export function Linie({ punkte, titel, zeige, null0 = false, bezug, marken = [], achse }: { punkte: Punkt[]; titel: string; zeige: (n: number) => string; null0?: boolean; bezug?: { y: number; name: string }; marken?: number[]; achse: (x: number) => string }) {
  const [an, setze] = useState<number | null>(null), r = useRef<SVGSVGElement>(null), [B, setzeB] = useState(340);
  // Zeichnet in echter Breite, damit Schrift und Linien am Rechner nicht mitwachsen.
  useLayoutEffect(() => { const e = r.current; if (!e) return; const m = () => setzeB(Math.max(260, Math.round(e.clientWidth))), o = new ResizeObserver(m); m(); o.observe(e); return () => o.disconnect(); }, [punkte.length < 2]);
  if (punkte.length < 2) return <p class="leise">Dafür gibt es noch zu wenige Werte.</p>;
  const H = B > 520 ? 240 : 180, L = 46, R = 12, O = 12, U = 24;
  const xs = punkte.map((p) => p.x), ys = [...punkte.map((p) => p.y), ...(bezug ? [bezug.y] : []), ...(null0 ? [0] : [])];
  let min = Math.min(...ys), max = Math.max(...ys); const luft = (max - min || Math.abs(max) || 1) * 0.12; min -= luft; max += luft;
  const x0 = Math.min(...xs), x1 = Math.max(...xs), X = (v: number) => L + ((v - x0) / (x1 - x0 || 1)) * (B - L - R), Y = (v: number) => O + ((max - v) / (max - min)) * (H - O - U);
  const d = punkte.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join('');
  const ticks = null0 ? [...new Set([Math.max(...ys), 0, Math.min(...ys)])] : [Math.max(...ys), Math.min(...ys)];
  const sichtbar = ticks.filter((t, i) => ticks.findIndex((u) => Math.abs(Y(u) - Y(t)) < 14) === i);
  const finde = (e: PointerEvent) => { const b = r.current!.getBoundingClientRect(), px = ((e.clientX - b.left) / b.width) * B; let n = 0; punkte.forEach((p, i) => { if (Math.abs(X(p.x) - px) < Math.abs(X(punkte[n].x) - px)) n = i; }); setze(n); };
  const taste = (e: KeyboardEvent) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); setze((n) => Math.max(0, Math.min(punkte.length - 1, (n ?? punkte.length - 1) + (e.key === 'ArrowRight' ? 1 : -1)))); } };
  const p = an == null ? null : punkte[an];
  return <figure class="diagramm">
    <figcaption aria-live="polite">{p ? <><b>{p.text}</b> <span class="leise">{p.name}</span></> : <span class="leise">{titel}</span>}</figcaption>
    <svg ref={r} viewBox={`0 0 ${B} ${H}`} role="img" aria-label={`${titel}. Von ${punkte[0].text} bis ${punkte.at(-1)!.text}.`} tabIndex={0} onKeyDown={taste} onPointerMove={finde} onPointerDown={finde} onPointerLeave={() => setze(null)}>
      {sichtbar.map((t) => <g key={t}><line class={null0 && t === 0 ? 'null' : 'gitter'} x1={L} x2={B - R} y1={Y(t)} y2={Y(t)} /><text x={L - 6} y={Y(t) + 4} text-anchor="end">{zeige(t)}</text></g>)}
      {bezug && <line class="bezug" x1={L} x2={B - R} y1={Y(bezug.y)} y2={Y(bezug.y)} />}
      <text x={L} y={H - 6}>{achse(x0)}</text><text x={B - R} y={H - 6} text-anchor="end">{achse(x1)}</text>
      <path class="linie" d={d} />
      {marken.map((m) => { const q = punkte.reduce((a, b) => (Math.abs(b.x - m) < Math.abs(a.x - m) ? b : a)); return <circle key={m} class="marke" cx={X(q.x)} cy={Y(q.y)} r="4.500" />; })}
      {p && <><line class="kreuz" x1={X(p.x)} x2={X(p.x)} y1={O} y2={H - U} /><circle class="punkt" cx={X(p.x)} cy={Y(p.y)} r="5" /></>}
    </svg>
    {(bezug || marken.length > 0) && <p class="legende leise">{bezug && <span><i class="strich" />{bezug.name}</span>}{marken.length > 0 && <span><i class="kreis" />Deine Tode</span>}</p>}
    <details class="tabelle"><summary>Als Tabelle</summary><table><tbody>{punkte.map((q) => <tr key={q.x}><th scope="row">{q.name}</th><td>{q.text}</td></tr>)}</tbody></table></details>
  </figure>;
}
/** Karte der Tode. Orte stammen aus den Todes-Ereignissen der Riot-Daten und sind genau. */
const todText = (t: Tod) => `${ortVon(t)}${t.gegnerHaelfte && !['basis', 'eigen', 'mitte', 'gegen'].includes(t.gebiet) ? ', beim Gegner' : ''}${t.goldVorher != null && t.goldVorher >= 500 ? `, rund ${schreibe(Math.round(t.goldVorher / 100) * 100)} Gold übrig` : ''}`;
/** Welche Karte unter den Punkten liegt. Die Brücke ist ARAM. */
export type KartenArt = 'kluft' | 'bruecke';
const LAGE: Record<KartenArt, { x: number; y: number; b: number; h: number; bild: number }> = { kluft: { x: 0, y: 0, b: KARTE, h: KARTE, bild: 11 }, bruecke: { ...BRUECKE, bild: 12 } };
function Feld({ punkte, an, setze, hervor, karte = 'kluft' }: { karte?: KartenArt; punkte: { tod: Tod; name: string; zahl?: number }[]; an: number | null; setze: (n: number | null) => void; hervor?: number[] | null }) {
  const v = champDaten.value?.version ?? '16.24.1', L = LAGE[karte], links = (t: Tod) => (t.x - L.x) / L.b, oben = (t: Tod) => 1 - (t.y - L.y) / L.h;
  // Liegen Punkte dicht beieinander, zählt der nächste zum Finger.
  const tippe = (e: MouseEvent, i: number) => { let n = i; if (e.detail) { const b = (e.currentTarget as HTMLElement).parentElement!.getBoundingClientRect(), ab = (t: Tod) => Math.hypot(b.left + links(t) * b.width - e.clientX, b.top + oben(t) * b.height - e.clientY); punkte.forEach((p, k) => { if (ab(p.tod) < ab(punkte[n].tod)) n = k; }); } setze(an === n ? null : n); };
  return <div class={`feld ${punkte[0]?.zahl == null ? 'viele' : ''}`}><img src={`https://ddragon.leagueoflegends.com/cdn/${v}/img/map/map${L.bild}.png`} alt="" width="512" height="512" />
    {punkte.map(({ tod: x, name, zahl }, i) => <button type="button" key={i} class={`tod ${an === i ? 'an' : ''} ${hervor && !hervor.includes(i) ? 'matt' : ''}`} style={{ left: `${links(x) * 100}%`, top: `${oben(x) * 100}%` }} aria-label={name} aria-pressed={an === i} onClick={(e) => tippe(e, i)}><i>{zahl}</i></button>)}</div>;
}
/** Nur die Karte mit einem hervorgehobenen Tod. Ein Tipp auf einen anderen springt dorthin. */
export const TodesFeld = ({ tode, an, setze, karte }: { karte?: KartenArt; tode: Tod[]; an: number; setze: (n: number) => void }) => <figure class="todeskarte todesfeld"><Feld karte={karte} punkte={tode.map((tod, i) => ({ tod, zahl: i + 1, name: `Tod ${i + 1} bei ${minute(tod.sek)}, ${todText(tod)}` }))} an={an} setze={(n) => n != null && setze(n)} hervor={[an]} /></figure>;
/** Ein Spiel: nummerierte Punkte, darunter Zeit und Ort. `hervor` hebt die Tode zu einem Fehler heraus. */
export function SpielKarte({ tode, hervor = null, titel, zurueck, karte }: { karte?: KartenArt; tode: Tod[]; hervor?: number[] | null; titel?: string; zurueck?: () => void }) {
  const [an, setze] = useState<number | null>(null), t = an == null ? null : tode[an], h = haeufigstesGebiet(tode, 3);
  return <figure class="todeskarte"><Feld karte={karte} punkte={tode.map((tod, i) => ({ tod, zahl: i + 1, name: `Tod ${i + 1} bei ${minute(tod.sek)}, ${todText(tod)}` }))} an={an} setze={setze} hervor={hervor} />
    <figcaption aria-live="polite">{t ? <><b>Tod {an! + 1} · Minute {minute(t.sek)}</b><span class="leise">{todText(t)}</span></> : hervor ? <><b>{titel}</b><span class="leise">{hervor.length === tode.length && tode.length > 1 ? `Alle ${tode.length} Tode gehören` : hervor.length === 1 ? `Tod ${hervor[0] + 1} gehört` : `Tod ${hervor.slice(0, -1).map((i) => i + 1).join(', ')} und ${hervor.at(-1)! + 1} gehören`} zu diesem Fehler.</span></> : !tode.length ? <b>Kein einziger Tod. Stark!</b> : <><b>{h ? `${h.anzahl} von ${h.von} Toden ${GEBIET_NAME[h.gebiet]}` : mehrzahl(tode.length, 'Tod', 'Tode')}</b><span class="leise">Tippe auf einen Punkt.</span></>}</figcaption>
    {hervor && zurueck && <button type="button" class="knopf sanft" onClick={() => { setze(null); zurueck(); }}>Alle Tode zeigen</button>}</figure>;
}
/** Mehrere Spiele übereinander. Ein Tipp auf einen Punkt führt zum Spiel. */
export function SammelKarte({ liste, spiele }: { liste: TodImSpiel[]; spiele: number }) {
  const [an, setze] = useState<TodImSpiel | null>(null), i = an ? liste.findIndex((x) => x.spiel.id === an.spiel.id && x.nr === an.nr) : -1, x = liste[i], h = haeufigstesGebiet(liste.map((y) => y.tod));
  return <figure class="todeskarte"><Feld punkte={liste.map((y) => ({ tod: y.tod, name: `${champName(y.spiel.ich.champ)}, ${datum(y.spiel.start)}, Tod bei ${minute(y.tod.sek)}, ${todText(y.tod)}` }))} an={i < 0 ? null : i} setze={(n) => setze(n == null ? null : liste[n])} />
    <figcaption aria-live="polite">{x ? <><b>{champName(x.spiel.ich.champ)}{x.spiel.gegner ? ` gegen ${champName(x.spiel.gegner.champ)}` : ''} · Minute {minute(x.tod.sek)}</b><span class="leise">{datum(x.spiel.start)}, {todText(x.tod)}</span></> : !liste.length ? <b>Kein solcher Tod in {spiele === 1 ? 'diesem Spiel' : `den letzten ${spiele} Spielen`}.</b> : <><b>{h ? `Am häufigsten ${GEBIET_NAME[h.gebiet]}: ${h.anzahl} von ${h.von}` : `${mehrzahl(liste.length, 'Tod', 'Tode')}, kein klarer Schwerpunkt`}</b><span class="leise">{spiele === 1 ? 'Aus 1 Spiel.' : `Aus deinen letzten ${spiele} Spielen.`} Tippe auf einen Punkt.</span></>}</figcaption>
    {x && <a class="knopf sanft" href={`#/spiele/${x.spiel.id}`}>Dieses Spiel ansehen</a>}</figure>;
}
/** Nur Schmuck hinter dem Design „Taktikkarte“. */
export const BuehnenKarte = ({ tode }: { tode: Tod[] }) => <figure class="todeskarte gross"><Feld punkte={tode.map((tod) => ({ tod, name: '' }))} an={null} setze={() => {}} /></figure>;

import { useRef, useState } from 'preact/hooks';
import type { Tod } from '../kern/typen.ts';
import { KARTE } from '../kern/spiel.ts';
import { minute } from '../kern/format.ts';
import { champDaten } from './zustand.ts';

export interface Punkt { x: number; y: number; name: string; text: string }
/** Eine Linie, eine Achse. Finger oder Maus zeigt den genauen Wert, die Tabelle darunter alle. */
export function Linie({ punkte, titel, zeige, null0 = false, bezug, marken = [], achse }: { punkte: Punkt[]; titel: string; zeige: (n: number) => string; null0?: boolean; bezug?: { y: number; name: string }; marken?: number[]; achse: (x: number) => string }) {
  const [an, setze] = useState<number | null>(null), r = useRef<SVGSVGElement>(null);
  if (punkte.length < 2) return <p class="leise">Dafür gibt es noch zu wenige Werte.</p>;
  const B = 340, H = 180, L = 46, R = 12, O = 12, U = 24;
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
export function TodesKarte({ tode, gross = false }: { tode: Tod[]; gross?: boolean }) {
  const [an, setze] = useState<number | null>(null), v = champDaten.value?.version ?? '16.24.1', t = an == null ? null : tode[an];
  return <figure class={`todeskarte ${gross ? 'gross' : ''}`}>
    <div class="feld"><img src={`https://ddragon.leagueoflegends.com/cdn/${v}/img/map/map11.png`} alt="" width="512" height="512" />
      {tode.map((x, i) => <button type="button" key={i} class={`tod ${an === i ? 'an' : ''}`} style={{ left: `${(x.x / KARTE) * 100}%`, top: `${(1 - x.y / KARTE) * 100}%` }} aria-label={`Tod bei ${minute(x.sek)}`} onClick={() => setze(an === i ? null : i)}><i>{gross ? '' : i + 1}</i></button>)}</div>
    {!gross && <figcaption class="leise" aria-live="polite">{t ? `Tod ${an! + 1} bei ${minute(t.sek)}${t.gegnerHaelfte ? ', in der gegnerischen Hälfte' : ''}${t.goldVorher != null ? `, rund ${(Math.round(t.goldVorher / 100) * 100).toLocaleString('de-DE')} Gold übrig` : ''}` : tode.length ? 'Tippe auf einen Punkt.' : 'Kein einziger Tod. Stark!'}</figcaption>}
  </figure>;
}

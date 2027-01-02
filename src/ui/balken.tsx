// Zahlen als Bilder: ein Satz Balken und Säulen für die ganze App. Neben jedem Balken steht der genaue Wert, Farbe allein sagt nie etwas aus.
import type { ComponentChildren, RefObject } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { prozent } from '../kern/format.ts';
import { lageVon, urteilZu, type Paar } from '../kern/balken.ts';
import { T } from './teile.tsx';
export type { Paar };

type Stil = Record<string, string | number>;
const stil = (s: Stil) => s as any;
/** Zwei Balken je Wert, jede Zeile mit eigenem Maßstab: oben du, darunter womit verglichen wird. */
export function Vergleich({ reihen, ich = 'Du', andere = 'Gegner' }: { reihen: Paar[]; ich?: string; andere?: string }) {
  const l = reihen.filter((p) => p.ich != null || p.andere != null); if (!l.length) return null;
  // Ein Balken ohne Vergleich und ohne festes Ende wäre immer voll und sagte nichts. Dann steht nur die Zahl da.
  const Balken = ({ w, alle, text, k, wer }: { wer: string; w: number | null; alle: number[]; text?: string; k: string }) => { const b = w == null || alle.length < 2 ? null : lageVon(w, alle); return <span class={`vbalken ${k}`} role="img" aria-label={`${wer}: ${text ?? '–'}`}><i aria-hidden="true">{b && <i style={stil({ '--von': b.von, '--breit': b.breit })} />}</i><b class="zahlen">{text ?? '–'}</b></span>; };
  return <div class="vergleich"><p class="vlegende" aria-hidden="true"><span><i class={l.some((p) => urteilZu(p)) ? 'ich beide' : 'ich'} />{ich}</span><span><i class="andere" />{andere}</span></p>
    <ul>{l.map((p) => { const u = urteilZu(p), alle = [p.ich, p.andere, p.voll].filter((n): n is number => n != null), text = (w: number | null, i: 0 | 1) => (w == null ? undefined : p.texte?.[i] ?? p.zeige(w)); return <li key={p.name} class={u ?? ''}><span class="vname"><span><T t={p.name} /></span>{u === 'gut' ? <em class="gut">{`▲ ${p.worte?.[0] ?? 'besser'}`}</em> : u === 'schlecht' ? <em class="schlecht">{`▼ ${p.worte?.[1] ?? 'schlechter'}`}</em> : u === 'gleich' ? <em>gleich</em> : null}</span>
      <Balken k="ich" wer={ich} w={p.ich} alle={alle} text={text(p.ich, 0)} />{p.andere != null && <Balken k="andere" wer={andere} w={p.andere} alle={alle} text={text(p.andere, 1)} />}</li>; })}</ul></div>;
}
/** Siege und Niederlagen in einem Balken. Mit `max` zeigt die Länge, wie oft gespielt wurde. */
export const Siege = ({ siege, spiele, max = spiele }: { siege: number; spiele: number; max?: number }) => spiele > 0 ? <span class="siege" style={stil({ '--breit': spiele / max })} role="img" aria-label={`${siege} von ${spiele} gewonnen`}>{siege > 0 && <i class="gut" style={stil({ '--teil': siege })} />}{siege < spiele && <i class="schlecht" style={stil({ '--teil': spiele - siege })} />}</span> : null;
export const SiegeLegende = ({ laenge = false }: { laenge?: boolean }) => <p class="vlegende"><span><i class="gut" />Gewonnen</span><span><i class="schlecht" />Verloren</span>{laenge && <span>Länge: wie oft gespielt</span>}</p>;

/** Siegquote als Abstand zur Mitte. Die Mitte ist 50 %, `spanne` der größte Abstand in der Liste. */
export const Mitte = ({ quote, spanne }: { quote: number; spanne: number }) => { const a = Math.min(1, Math.abs(quote - 0.5) / (spanne || 1)); return <span class={`mitte50 ${quote >= 0.5 ? 'gut' : 'schlecht'}`} aria-hidden="true"><i style={stil({ '--breit': a / 2, '--von': quote >= 0.5 ? 0.5 : 0.5 - a / 2 })} /></span>; };
export const spanneVon = (l: { quote: number }[]) => Math.max(0, ...l.map((x) => Math.abs(x.quote - 0.5)));
/** Über einer Liste. Dort sind die Balken schmaler als die Seite, eine Skala stünde schief darüber. */
export const MitteErklaert = () => <p class="vlegende"><span><i class="strich50" />50 %</span><span><i class="gut" />Gewinnt öfter</span><span><i class="schlecht" />Verliert öfter</span></p>;
export const MitteLegende = ({ spanne }: { spanne: number }) => <p class="mittelegende" aria-hidden="true"><span>{prozent(0.5 - spanne)}</span><span>50 %</span><span>{prozent(0.5 + spanne)}</span></p>;

export interface BalkenReihe { id: string; vorn?: ComponentChildren; name: ComponentChildren; wert: number; text: string; neben?: string; ton?: 'wir' | 'sie' | 'schlecht' | 'gut'; ich?: boolean }
/** Rangliste aus Balken, alle im selben Maßstab. Mit `waehle` lassen sich die Zeilen antippen. */
export function Reihen({ l, max = Math.max(0, ...l.map((x) => x.wert)), waehle, an, name }: { l: BalkenReihe[]; max?: number; waehle?: (id: string) => void; an?: string | null; name: string }) {
  return <ul class="reihen" aria-label={name}>{l.map((x) => { const innen = <>{x.vorn}<span class="rname">{x.name}</span><i class={`rbalken ${x.ton ?? ''}`} aria-hidden="true"><i style={stil({ '--breit': max > 0 ? Math.max(0, x.wert) / max : 0 })} /></i><span class="rwert"><b class="zahlen">{x.text}</b>{x.neben && <span class="leise zahlen">{x.neben}</span>}</span></>; return <li key={x.id} class={`${x.ich ? 'ich' : ''}${an && an !== x.id ? ' blasser' : ''}`}>{waehle ? <button type="button" aria-pressed={an === x.id} onClick={() => waehle(x.id)}>{innen}</button> : <div>{innen}</div>}</li>; })}</ul>;
}

/** Zeichnet in echter Breite, damit Schrift und Linien am Rechner nicht mitwachsen. */
export function useBreite(r: RefObject<SVGSVGElement | null>, da: boolean, sonst = 340) {
  const [B, setze] = useState(sonst);
  useLayoutEffect(() => { const e = r.current; if (!e) return; const m = () => setze(Math.max(220, Math.round(e.clientWidth))), o = new ResizeObserver(m); m(); o.observe(e); return () => o.disconnect(); }, [da]);
  return B;
}
export interface Saeule { y: number; /** Steht beim Antippen neben dem Wert */ name: string; text: string; gut?: boolean | null; href?: string; /** Unter der Säule */ unten?: string }
/** Eine Säule je Spiel oder Zeitraum, immer ab null. Antippen zeigt den genauen Wert. */
export function Saeulen({ punkte, titel, zeige, bezug, legende, enden, an: fest, waehle, hoch = 170 }: { punkte: Saeule[]; titel: string; zeige: (n: number) => string; bezug?: { y: number; name: string }; legende?: [gut: string, schlecht: string]; enden?: [string, string]; an?: number | null; waehle?: (n: number | null) => void; hoch?: number }) {
  const [eigen, setzeEigen] = useState<number | null>(null), r = useRef<SVGSVGElement>(null), B = useBreite(r, punkte.length > 0), an = fest !== undefined ? fest : eigen, setze = waehle ?? setzeEigen;
  if (!punkte.length) return <p class="leise">Dafür gibt es noch zu wenige Werte.</p>;
  const ys = [0, ...punkte.map((p) => p.y), ...(bezug ? [bezug.y] : [])], lo = Math.min(...ys), hi = Math.max(...ys), marken = [...new Set([hi, 0, lo])], L = 12 + Math.max(...marken.map((t) => zeige(t).length)) * 6.5, R = 4, O = 12, U = 22, H = hoch;
  const Y = (v: number) => O + ((hi - v) / (hi - lo || 1)) * (H - O - U), platz = (B - L - R) / punkte.length, breit = Math.max(3, Math.min(28, platz - 2)), X = (i: number) => L + platz * (i + 0.5);
  const sichtbar = marken.filter((t, i) => marken.findIndex((u) => Math.abs(Y(u) - Y(t)) < 14) === i);
  const saeule = (i: number, y: number) => { const x = X(i) - breit / 2, a = Y(0), b = Y(y), rund = Math.min(4, breit / 2, Math.abs(b - a)), v = y >= 0 ? 1 : -1; return `M${x} ${a}V${b + v * rund}Q${x} ${b} ${x + rund} ${b}H${x + breit - rund}Q${x + breit} ${b} ${x + breit} ${b + v * rund}V${a}Z`; };
  const finde = (e: { clientX: number }) => { const b = r.current!.getBoundingClientRect(); return Math.max(0, Math.min(punkte.length - 1, Math.floor((((e.clientX - b.left) / b.width) * B - L) / platz))); };
  const taste = (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); setze(Math.max(0, Math.min(punkte.length - 1, (an ?? (d > 0 ? -1 : punkte.length)) + d))); } else if (e.key === 'Escape') setze(null); };
  const p = an == null ? null : punkte[an];
  return <figure class="diagramm saeulen">
    <figcaption aria-live="polite">{p ? <><b>{p.text}</b> <span class="leise">{p.name}</span>{p.href && <a href={p.href}>Ansehen</a>}</> : <span class="leise">{titel}</span>}</figcaption>
    <svg ref={r} viewBox={`0 0 ${B} ${H}`} role="img" aria-label={`${titel.replace(/\.$/, '')}. ${punkte.map((q) => `${q.name}: ${q.text}`).join('. ')}`} tabIndex={0} onKeyDown={taste} onClick={(e) => { const n = finde(e); setze(an === n && !matchMedia('(hover: hover)').matches ? null : waehle && an === n ? null : n); }} onPointerMove={(e) => e.pointerType === 'mouse' && !waehle && setze(finde(e))} onPointerLeave={(e) => e.pointerType === 'mouse' && !waehle && !punkte[0].href && setze(null)}>
      {sichtbar.map((t) => <g key={t}><line class={t === 0 ? 'null' : 'gitter'} x1={L} x2={B - R} y1={Y(t)} y2={Y(t)} /><text x={L - 6} y={Y(t) + 4} text-anchor="end">{zeige(t)}</text></g>)}
      {punkte.map((q, i) => q.y !== 0 && <path key={i} class={`saeule ${q.gut == null ? '' : q.gut ? 'gut' : 'schlecht'} ${an != null && an !== i ? 'matt' : ''}`} d={saeule(i, q.y)} />)}
      {bezug && <line class="bezug" x1={L} x2={B - R} y1={Y(bezug.y)} y2={Y(bezug.y)} />}
      {punkte.map((q, i) => q.unten && <text key={i} x={X(i)} y={H - 5} text-anchor="middle">{q.unten}</text>)}
      {enden && <><text x={L} y={H - 5}>{enden[0]}</text><text x={B - R} y={H - 5} text-anchor="end">{enden[1]}</text></>}
    </svg>
    {(bezug || legende) && <p class="legende leise">{legende && <><span><i class="feldchen gut" />{legende[0]}</span><span><i class="feldchen schlecht" />{legende[1]}</span></>}{bezug && <span><i class="strich" />{bezug.name}</span>}</p>}
  </figure>;
}

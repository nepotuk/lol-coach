import { useEffect, useId, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { Gebiet, Tod } from '../kern/typen.ts';
import { GEBIET_NAME, KARTE, ortVon } from '../kern/spiel.ts';
import { BRUECKE } from '../kern/aram.ts';
import { GANZ, klemme, NAH, rahmenUm, zoomeUm, type Sicht } from '../kern/sicht.ts';
import { haeufigstesGebiet, type TodImSpiel } from '../kern/orte.ts';
import { datum, mehrzahl, minute, prozent, zahl as schreibe } from '../kern/format.ts';
import { champDaten, champName } from './zustand.ts';
import { Icon, Wahl } from './teile.tsx';
import { Reihen, Saeulen, useBreite } from './balken.tsx';

export interface Punkt { x: number; y: number; name: string; text: string }
/** Eine Linie, eine Achse. Finger oder Maus zeigt den genauen Wert, die Tabelle darunter alle. */
export function Linie({ punkte, titel, zeige, null0 = false, seiten, bezug, marken = [], achse, rand: L = 46 }: { /** Platz links für die Beschriftung */ rand?: number; /** Wer über und wer unter null vorn liegt */ seiten?: [string, string]; punkte: Punkt[]; titel: string; zeige: (n: number) => string; null0?: boolean; bezug?: { y: number; name: string }; marken?: number[]; achse: (x: number) => string }) {
  const [an, setze] = useState<number | null>(null), r = useRef<SVGSVGElement>(null), B = useBreite(r, punkte.length >= 2), nr = useId();
  if (punkte.length < 2) return <p class="leise">Dafür gibt es noch zu wenige Werte.</p>;
  const H = B > 520 ? 240 : 180, R = 12, O = 12, U = 24;
  const xs = punkte.map((p) => p.x), ys = [...punkte.map((p) => p.y), ...(bezug ? [bezug.y] : []), ...(null0 ? [0] : [])];
  let min = Math.min(...ys), max = Math.max(...ys); const luft = (max - min || Math.abs(max) || 1) * 0.12; min -= luft; max += luft;
  const x0 = Math.min(...xs), x1 = Math.max(...xs), X = (v: number) => L + ((v - x0) / (x1 - x0 || 1)) * (B - L - R), Y = (v: number) => O + ((max - v) / (max - min)) * (H - O - U);
  const d = punkte.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join('');
  // Dieselbe Kurve bis zur Nulllinie gefüllt, einmal nur der Teil darüber, einmal nur der darunter.
  const satt = null0 && seiten ? `${d}L${X(x1).toFixed(1)} ${Y(0).toFixed(1)}L${X(x0).toFixed(1)} ${Y(0).toFixed(1)}Z` : null;
  const ticks = null0 ? [...new Set([Math.max(...ys), 0, Math.min(...ys)])] : [Math.max(...ys), Math.min(...ys)];
  const sichtbar = ticks.filter((t, i) => ticks.findIndex((u) => Math.abs(Y(u) - Y(t)) < 14) === i);
  const finde = (e: PointerEvent) => { const b = r.current!.getBoundingClientRect(), px = ((e.clientX - b.left) / b.width) * B; let n = 0; punkte.forEach((p, i) => { if (Math.abs(X(p.x) - px) < Math.abs(X(punkte[n].x) - px)) n = i; }); setze(n); };
  const taste = (e: KeyboardEvent) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); setze((n) => Math.max(0, Math.min(punkte.length - 1, (n ?? punkte.length - 1) + (e.key === 'ArrowRight' ? 1 : -1)))); } };
  const p = an == null ? null : punkte[an];
  return <figure class="diagramm">
    <figcaption aria-live="polite">{p ? <><b>{p.text}</b> <span class="leise">{p.name}</span></> : <span class="leise">{titel}</span>}</figcaption>
    <svg ref={r} viewBox={`0 0 ${B} ${H}`} role="img" aria-label={`${titel}. Von ${punkte[0].text} bis ${punkte.at(-1)!.text}.`} tabIndex={0} onKeyDown={taste} onPointerMove={finde} onPointerDown={finde} onPointerLeave={(e) => e.pointerType === 'mouse' && setze(null)}>
      {sichtbar.map((t) => <g key={t}><line class={null0 && t === 0 ? 'null' : 'gitter'} x1={L} x2={B - R} y1={Y(t)} y2={Y(t)} /><text x={L - 6} y={Y(t) + 4} text-anchor="end">{zeige(t)}</text></g>)}
      {bezug && <line class="bezug" x1={L} x2={B - R} y1={Y(bezug.y)} y2={Y(bezug.y)} />}
      <text x={L} y={H - 6}>{achse(x0)}</text><text x={B - R} y={H - 6} text-anchor="end">{achse(x1)}</text>
      {satt && <><clipPath id={`${nr}o`}><rect x={L} y={0} width={B - L - R} height={Y(0)} /></clipPath><clipPath id={`${nr}u`}><rect x={L} y={Y(0)} width={B - L - R} height={H - Y(0)} /></clipPath><path class="flaeche-gut" clip-path={`url(#${nr}o)`} d={satt} /><path class="flaeche-schlecht" clip-path={`url(#${nr}u)`} d={satt} /></>}
      <path class="linie" d={d} />
      {marken.map((m) => { const q = punkte.reduce((a, b) => (Math.abs(b.x - m) < Math.abs(a.x - m) ? b : a)); return <circle key={m} class="marke" cx={X(q.x)} cy={Y(q.y)} r="4.500" />; })}
      {p && <><line class="kreuz" x1={X(p.x)} x2={X(p.x)} y1={O} y2={H - U} /><circle class="punkt" cx={X(p.x)} cy={Y(p.y)} r="5" /></>}
    </svg>
    {(bezug || seiten || marken.length > 0) && <p class="legende leise">{seiten && <><span><i class="feldchen gut" />{seiten[0]}</span><span><i class="feldchen schlecht" />{seiten[1]}</span></>}{bezug && <span><i class="strich" />{bezug.name}</span>}{marken.length > 0 && <span><i class="kreis" />Deine Tode</span>}</p>}
    <details class="tabelle"><summary>Als Tabelle</summary><table><tbody>{punkte.map((q) => <tr key={q.x}><th scope="row">{q.name}</th><td>{q.text}</td></tr>)}</tbody></table></details>
  </figure>;
}
/** Karte der Tode. Orte stammen aus den Todes-Ereignissen der Riot-Daten und sind genau. */
const todText = (t: Tod) => `${ortVon(t)}${t.gegnerHaelfte && !['basis', 'eigen', 'mitte', 'gegen'].includes(t.gebiet) ? ', beim Gegner' : ''}${t.goldVorher != null && t.goldVorher >= 500 ? `, rund ${schreibe(Math.round(t.goldVorher / 100) * 100)} Gold übrig` : ''}`;
/** Welche Karte unter den Punkten liegt. Die Brücke ist ARAM. */
export type KartenArt = 'kluft' | 'bruecke';
const LAGE: Record<KartenArt, { x: number; y: number; b: number; h: number; bild: number }> = { kluft: { x: 0, y: 0, b: KARTE, h: KARTE, bild: 11 }, bruecke: { ...BRUECKE, bild: 12 } };
type Karteneintrag = { tod: Tod; name: string; zahl?: number };
/** Karte mit Punkten. Zwei Finger, Doppeltipp oder die Knöpfe vergrößern, gezogen wird mit einem Finger. `ziel` holt diese Tode ins Bild. */
function Feld({ punkte, an, setze, hervor, karte = 'kluft', fest = false, hitze = false, ziel, neben }: { karte?: KartenArt; punkte: Karteneintrag[]; an: number | null; setze: (n: number | null) => void; hervor?: number[] | null; /** Ohne Zoom, nur Schmuck */ fest?: boolean; /** Zeigt statt der Punkte, wo sich die Tode häufen */ hitze?: boolean; ziel?: Tod[] | null; neben?: ComponentChildren }) {
  const v = champDaten.value?.version ?? '16.24.1', L = LAGE[karte], links = (t: Tod) => (t.x - L.x) / L.b, oben = (t: Tod) => 1 - (t.y - L.y) / L.h;
  const [s, setzeS] = useState<Sicht>(GANZ), [sanft, setzeSanft] = useState(true), feld = useRef<HTMLDivElement>(null), finger = useRef(new Map<number, { x: number; y: number }>()), zug = useRef(false), tipp = useRef({ zeit: 0, x: 0, y: 0 }), jetzt = useRef(s); jetzt.current = s;
  const ruhig = (n: Sicht) => { setzeSanft(true); setzeS(n); }, direkt = (n: Sicht) => { setzeSanft(false); setzeS(n); };
  const stelle = (e: { clientX: number; clientY: number }) => { const b = feld.current!.getBoundingClientRect(); return { x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.height }; };
  const zielId = ziel ? ziel.map((t) => `${t.sek}.${t.x}`).join() : '', erst = useRef(true);
  useEffect(() => { if (erst.current) { erst.current = false; if (!ziel) return; } ruhig(ziel ? rahmenUm(ziel.map((t) => ({ x: links(t), y: oben(t) }))) : GANZ); }, [zielId]);
  // Zwei Finger gehören der Karte, ein Finger nur, wenn sie vergrößert ist. Sonst scrollt die Seite wie immer.
  useEffect(() => { const e = feld.current; if (!e || fest) return; const halt = (t: TouchEvent) => { if (t.touches.length > 1 || jetzt.current.z > 1) t.preventDefault(); }, rad = (w: WheelEvent) => { if (!w.ctrlKey) return; w.preventDefault(); const p = stelle(w); direkt(zoomeUm(jetzt.current, Math.exp(-w.deltaY / 100), p.x, p.y)); }; e.addEventListener('touchmove', halt, { passive: false }); e.addEventListener('wheel', rad, { passive: false }); return () => { e.removeEventListener('touchmove', halt); e.removeEventListener('wheel', rad); }; }, [fest]);
  const runter = (e: PointerEvent) => { if (!finger.current.size) zug.current = false; finger.current.set(e.pointerId, stelle(e)); };
  const zieh = (e: PointerEvent) => {
    const f = finger.current, alt = f.get(e.pointerId); if (!alt) return; const neu = stelle(e), S = jetzt.current;
    if (f.size === 1) { if (S.z === 1) return; if (!zug.current) { if (Math.hypot(neu.x - alt.x, neu.y - alt.y) < 0.02) return; zug.current = true; feld.current!.setPointerCapture(e.pointerId); } f.set(e.pointerId, neu); direkt(jetzt.current = klemme({ z: S.z, x: S.x - (neu.x - alt.x) / S.z, y: S.y - (neu.y - alt.y) / S.z })); return; }
    const [a, b] = [...f.keys()], andere = f.get(e.pointerId === a ? b : a)!, vorher = Math.hypot(alt.x - andere.x, alt.y - andere.y), nachher = Math.hypot(neu.x - andere.x, neu.y - andere.y); zug.current = true; f.set(e.pointerId, neu); if (vorher < 0.01) return;
    const m0 = { x: (alt.x + andere.x) / 2, y: (alt.y + andere.y) / 2 }, m1 = { x: (neu.x + andere.x) / 2, y: (neu.y + andere.y) / 2 }, n = zoomeUm(S, nachher / vorher, m0.x, m0.y); direkt(jetzt.current = klemme({ z: n.z, x: n.x - (m1.x - m0.x) / n.z, y: n.y - (m1.y - m0.y) / n.z }));
  };
  const hoch = (e: PointerEvent) => { finger.current.delete(e.pointerId); };
  /** Doppeltipp auf eine freie Stelle: näher heran, ganz nah wieder zurück. */
  const klick = (e: MouseEvent) => { if ((e.target as HTMLElement).closest('.tod')) return; const p = stelle(e), t = tipp.current, doppelt = e.timeStamp - t.zeit < 350 && Math.hypot(p.x - t.x, p.y - t.y) < 0.1; tipp.current = doppelt ? { zeit: 0, x: 0, y: 0 } : { zeit: e.timeStamp, ...p }; if (doppelt) ruhig(s.z >= NAH - 0.01 ? GANZ : zoomeUm(s, 2, p.x, p.y)); };
  // Liegen Punkte dicht beieinander, zählt der nächste zum Finger.
  const X = (t: Tod) => (links(t) - s.x) * s.z, Y = (t: Tod) => (oben(t) - s.y) * s.z;
  const tippe = (e: MouseEvent, i: number) => { let n = i; if (e.detail) { const p = stelle(e), ab = (t: Tod) => Math.hypot(X(t) - p.x, Y(t) - p.y); punkte.forEach((q, k) => { if (ab(q.tod) < ab(punkte[n].tod)) n = k; }); } setze(an === n ? null : n); };
  /** Die Knöpfe vergrößern um den gewählten Tod, sonst um die Mitte. */
  const knopf = (f: number) => { const t = an == null ? null : punkte[an]?.tod, da = t && X(t) >= 0 && X(t) <= 1 && Y(t) >= 0 && Y(t) <= 1; ruhig(f > 1 && t && !hitze ? klemme({ z: Math.min(NAH, s.z * f), x: links(t) - 0.5 / Math.min(NAH, s.z * f), y: oben(t) - 0.5 / Math.min(NAH, s.z * f) }) : zoomeUm(s, f, da ? X(t!) : 0.5, da ? Y(t!) : 0.5)); };
  const ort = (t: Tod) => ({ left: `${X(t) * 100}%`, top: `${Y(t) * 100}%` }), weit = (t: Tod) => X(t) < -0.02 || X(t) > 1.02 || Y(t) < -0.02 || Y(t) > 1.02;
  const bild = <div ref={feld} class={`feld ${punkte[0]?.zahl == null ? 'viele' : ''} ${s.z > 1 ? 'nah' : ''} ${sanft ? 'sanft' : ''}`} {...(!fest && { onPointerDown: runter, onPointerMove: zieh, onPointerUp: hoch, onPointerCancel: hoch, onLostPointerCapture: hoch, onClickCapture: (e: MouseEvent) => { if (zug.current) { zug.current = false; e.stopPropagation(); e.preventDefault(); } }, onClick: klick })}>
    <img src={`https://ddragon.leagueoflegends.com/cdn/${v}/img/map/map${L.bild}.png`} alt="" width="512" height="512" draggable={false} style={{ transform: `translate(${-s.x * s.z * 100}%, ${-s.y * s.z * 100}%) scale(${s.z})` }} />
    {hitze ? punkte.map(({ tod: t }, i) => <i key={i} class="hitze" style={{ ...ort(t), '--gr': 0.13 * s.z } as any} />)
      : punkte.map(({ tod: x, name, zahl }, i) => <button type="button" key={i} class={`tod ${an === i ? 'an' : ''} ${hervor && !hervor.includes(i) ? 'matt' : ''} ${weit(x) ? 'weit' : ''}`} style={ort(x)} aria-label={name} aria-pressed={an === i} onClick={(e) => tippe(e, i)}><i>{zahl}</i></button>)}</div>;
  return fest ? bild : <div class="kartenplatte">{bild}<div class="kartenwerkzeug"><button type="button" class="rund" aria-label="Verkleinern" disabled={s.z <= 1} onClick={() => knopf(1 / 1.6)}><Icon n="minus" /></button><span class="zahlen" aria-live="polite">{`${schreibe(s.z, 1)}×`}</span><button type="button" class="rund" aria-label="Vergrößern" disabled={s.z >= NAH - 0.01} onClick={() => knopf(1.6)}><Icon n="plus" /></button>{s.z > 1 && <button type="button" class="knopf sanft" onClick={() => ruhig(GANZ)}>Ganze Karte</button>}{neben}</div></div>;
}
/** Nur die Karte mit einem hervorgehobenen Tod. Ein Tipp auf einen anderen springt dorthin. */
export const TodesFeld = ({ tode, an, setze, karte }: { karte?: KartenArt; tode: Tod[]; an: number; setze: (n: number) => void }) => <figure class="todeskarte todesfeld"><Feld karte={karte} punkte={tode.map((tod, i) => ({ tod, zahl: i + 1, name: `Tod ${i + 1} bei ${minute(tod.sek)}, ${todText(tod)}` }))} an={an} setze={(n) => n != null && setze(n)} hervor={[an]} /></figure>;
/** Wann im Spiel die Tode lagen. Ein Tipp wählt den nächsten Tod, die Punkte auf der Karte sind dieselben. */
function Zeitleiste({ tode, dauer, an, setze, hervor }: { tode: Tod[]; dauer: number; an: number | null; setze: (n: number | null) => void; hervor: number[] | null }) {
  const r = useRef<SVGSVGElement>(null), B = useBreite(r, true), R = 11, X = (sek: number) => R + 1 + (Math.min(sek, dauer) / dauer) * (B - 2 * R - 2);
  // Liegen Tode dicht beieinander, rücken sie in die nächste Reihe.
  const reihe: number[] = [], enden: number[] = []; for (const t of tode) { let n = enden.findIndex((x) => X(t.sek) - x >= 2 * R); if (n < 0) n = enden.length < 3 ? enden.length : 2; enden[n] = X(t.sek); reihe.push(n); }
  const H = Math.max(1, enden.length) * (2 * R + 3) + 20, boden = H - 18, min = dauer / 60, schritt = min > 24 ? 10 : 5;
  const waehle = (e: MouseEvent) => { const b = r.current!.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * B, y = ((e.clientY - b.top) / b.height) * H; let n = 0; const ab = (i: number) => Math.hypot(X(tode[i].sek) - x, boden - R - 2 - reihe[i] * (2 * R + 3) - y); tode.forEach((_, i) => { if (ab(i) < ab(n)) n = i; }); setze(an === n ? null : n); };
  return <div><h3>Wann im Spiel</h3><svg ref={r} class="zeitleiste" viewBox={`0 0 ${B} ${H}`} role="img" aria-label={`Tode bei ${tode.map((t) => minute(t.sek)).join(', ')}`} onClick={waehle}>
    <line class="null" x1={0} x2={B} y1={boden} y2={boden} />{[...Array(Math.floor(min / schritt) + 1)].map((_, i) => <g key={i}><line class="null" x1={X(i * schritt * 60)} x2={X(i * schritt * 60)} y1={boden} y2={boden + 4} /><text x={X(i * schritt * 60)} y={H - 2} text-anchor={i ? 'middle' : 'start'}>{i ? i * schritt : 'Min. 0'}</text></g>)}
    {tode.map((t, i) => <g key={i} class={an === i ? 'an' : (an != null || (hervor && !hervor.includes(i))) ? 'matt' : ''}><circle cx={X(t.sek)} cy={boden - R - 2 - reihe[i] * (2 * R + 3)} r={R} /><text class="nr" x={X(t.sek)} y={boden - R + 2 - reihe[i] * (2 * R + 3)} text-anchor="middle">{i + 1}</text></g>)}</svg></div>;
}
/** Ein Spiel: nummerierte Punkte, darunter Zeit und Ort. `hervor` hebt die Tode zu einem Fehler heraus. */
export function SpielKarte({ tode, hervor = null, titel, zurueck, karte, dauer }: { karte?: KartenArt; dauer?: number; tode: Tod[]; hervor?: number[] | null; titel?: string; zurueck?: () => void }) {
  const [an, setze] = useState<number | null>(null), t = an == null ? null : tode[an], h = haeufigstesGebiet(tode, 3);
  return <figure class="todeskarte"><Feld karte={karte} punkte={tode.map((tod, i) => ({ tod, zahl: i + 1, name: `Tod ${i + 1} bei ${minute(tod.sek)}, ${todText(tod)}` }))} an={an} setze={setze} hervor={hervor} />
    <figcaption aria-live="polite">{t ? <><b>Tod {an! + 1} · Minute {minute(t.sek)}</b><span class="leise">{todText(t)}</span></> : hervor ? <><b>{titel}</b><span class="leise">{hervor.length === tode.length && tode.length > 1 ? `Alle ${tode.length} Tode gehören` : hervor.length === 1 ? `Tod ${hervor[0] + 1} gehört` : `Tod ${hervor.slice(0, -1).map((i) => i + 1).join(', ')} und ${hervor.at(-1)! + 1} gehören`} zu diesem Fehler.</span></> : !tode.length ? <b>Kein einziger Tod. Stark!</b> : <><b>{h ? `${h.anzahl} von ${h.von} Toden ${GEBIET_NAME[h.gebiet]}` : mehrzahl(tode.length, 'Tod', 'Tode')}</b><span class="leise">Tippe auf einen Punkt.</span></>}</figcaption>
    {dauer && tode.length > 0 && <div class="kartenextra"><Zeitleiste tode={tode} dauer={dauer} an={an} setze={setze} hervor={hervor} /></div>}
    {hervor && zurueck && <button type="button" class="knopf sanft" onClick={() => { setze(null); zurueck(); }}>Alle Tode zeigen</button>}</figure>;
}
const GEBIET_KURZ: Record<Gebiet, string> = { top: 'Toplane', mid: 'Midlane', bot: 'Botlane', fluss: 'Fluss', jungle: 'Dschungel', basis: 'Basis', eigen: 'Eigene Seite', mitte: 'Mitte', gegen: 'Seite des Gegners' };
/** Mehrere Spiele übereinander. Ort und Zeit darunter sind zugleich Filter: Ein Tipp holt genau diese Tode groß ins Bild. */
export function SammelKarte({ liste: alle, spiele }: { liste: TodImSpiel[]; spiele: number }) {
  const [an, setze] = useState<TodImSpiel | null>(null), [ort, setzeOrt] = useState<Gebiet | null>(null), [zeit, setzeZeit] = useState<number | null>(null), [art, setzeArt] = useState<'punkte' | 'hitze'>('punkte'), fach = (t: Tod) => Math.floor(t.sek / 300);
  const liste = alle.filter((x) => (!ort || x.tod.gebiet === ort) && (zeit == null || fach(x.tod) === zeit)), i = an ? liste.findIndex((x) => x.spiel.id === an.spiel.id && x.nr === an.nr) : -1, x = liste[i], h = haeufigstesGebiet(liste.map((y) => y.tod)), aus = `Aus deinen letzten ${spiele} Spielen.`;
  // Jede Übersicht zählt, was der andere Filter übrig lässt.
  const orte = [...alle.filter((y) => zeit == null || fach(y.tod) === zeit).reduce((m, y) => m.set(y.tod.gebiet, (m.get(y.tod.gebiet) ?? 0) + 1), new Map<Gebiet, number>())].sort((a, b) => b[1] - a[1]), summe = orte.reduce((n, [, z]) => n + z, 0), zeiten = Array(Math.max(0, ...alle.map((y) => fach(y.tod) + 1))).fill(0) as number[]; alle.forEach((y) => { if (!ort || y.tod.gebiet === ort) zeiten[fach(y.tod)]++; });
  const wo = ort ? GEBIET_NAME[ort] : null, wann = zeit == null ? null : `Minute ${zeit * 5} bis ${zeit * 5 + 5}`;
  return <figure class="todeskarte"><Feld hitze={art === 'hitze'} ziel={ort ? liste.map((y) => y.tod) : null} punkte={liste.map((y) => ({ tod: y.tod, name: `${champName(y.spiel.ich.champ)}, ${datum(y.spiel.start)}, Tod bei ${minute(y.tod.sek)}, ${todText(y.tod)}` }))} an={i < 0 ? null : i} setze={(n) => setze(n == null ? null : liste[n])}
      neben={alle.length > 0 && <Wahl name="Darstellung" wert={art} setze={(a) => { setzeArt(a); setze(null); }} werte={[['punkte', 'Punkte'], ['hitze', 'Hotspots']]} />} />
    <figcaption aria-live="polite">{x ? <><b>{champName(x.spiel.ich.champ)}{x.spiel.gegner ? ` gegen ${champName(x.spiel.gegner.champ)}` : ''} · Minute {minute(x.tod.sek)}</b><span class="leise">{datum(x.spiel.start)}, {todText(x.tod)}</span></> : !alle.length ? <b>Kein solcher Tod in {spiele === 1 ? 'diesem Spiel' : `den letzten ${spiele} Spielen`}.</b> : wo || wann ? <><b>{wo ? `${liste.length} von ${alle.length} Toden ${wo}` : `${liste.length} von ${alle.length} Toden`}</b><span class="leise">{wann ?? (spiele === 1 ? 'Aus 1 Spiel.' : aus)}</span></> : <><b>{h ? `Am häufigsten ${GEBIET_NAME[h.gebiet]}: ${h.anzahl} von ${h.von}` : `${mehrzahl(liste.length, 'Tod', 'Tode')}, kein klarer Schwerpunkt`}</b><span class="leise">{spiele === 1 ? 'Aus 1 Spiel.' : aus} {art === 'hitze' ? 'Je heller, desto mehr Tode.' : 'Tippe auf einen Punkt.'}</span></>}</figcaption>
    {alle.length > 0 && <div class="kartenextra"><div><h3>Wo</h3><Reihen name="Tode nach Ort" an={ort} waehle={(o) => { setzeOrt(ort === o ? null : (o as Gebiet)); setze(null); }} l={orte.map(([o, n]) => ({ id: o, name: GEBIET_KURZ[o], wert: n, text: String(n), neben: prozent(n / summe), ton: 'schlecht' }))} /></div>
      <div><h3>Wann</h3><Saeulen titel="Tode nach Spielminute, in Schritten von 5 Minuten" zeige={(n) => String(n)} hoch={130} an={zeit} waehle={(n) => { setzeZeit(n); setze(null); }} punkte={zeiten.map((n, k) => ({ y: n, gut: false, name: `Minute ${k * 5} bis ${k * 5 + 5}`, text: mehrzahl(n, 'Tod', 'Tode'), unten: String(k * 5) }))} /></div>
      {(ort || zeit != null) && <button type="button" class="knopf sanft" onClick={() => { setzeOrt(null); setzeZeit(null); setze(null); }}>Alle Tode zeigen</button>}</div>}
    {x && <a class="knopf sanft" href={`#/spiele/${x.spiel.id}`}>Dieses Spiel ansehen</a>}</figure>;
}
/** Nur Schmuck hinter dem Design „Taktikkarte“. */
export const BuehnenKarte = ({ tode }: { tode: Tod[] }) => <figure class="todeskarte gross"><Feld fest punkte={tode.map((tod) => ({ tod, name: '' }))} an={null} setze={() => {}} /></figure>;

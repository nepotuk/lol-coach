// Die Karte im Lernbereich: selbst gezeichnet, mit Figuren, die sich nach der Antwort bewegen. Türme und Gruben stehen dort, wo sie laut Riots Daten sind.
import { useEffect, useId, useState } from 'preact/hooks';
import type { Rolle } from '../kern/typen.ts';
import type { FigurId, Ort } from '../kern/schulfragen.ts';
import { gespiegelt, type Gestellt } from '../kern/schule.ts';
import { ORTE } from '../kern/schulfragen.ts';
import { PFADE, type IconName } from './teile.tsx';

export const ROLLEN_ICON: Record<Rolle, IconName> = { TOP: 'oben', JUNGLE: 'baum', MIDDLE: 'mitte', BOTTOM: 'unten', UTILITY: 'herz' };
export const ROLLEN_KURZ: Record<Rolle, string> = { TOP: 'Top', JUNGLE: 'Jungle', MIDDLE: 'Mid', BOTTOM: 'ADC', UTILITY: 'Support' };
/** Felsen im Dschungel: Mitte, Breite, Höhe, Drehung. Die andere Seite ist gespiegelt. */
const FELS: [number, number, number, number, number][] = [[20, 34, 5, 9, 20], [18, 51, 4.500, 8, -8], [27, 44, 7, 4.500, 35], [30, 55, 5, 8, 48], [22, 65, 8, 4.500, 8], [38, 47, 4, 7, 50], [33, 67, 6, 4, -40], [46, 65, 5, 8, 44], [41, 76, 8, 4.500, 12], [54, 73, 4.500, 7, -20], [52, 83, 9, 4, 4], [66, 82, 8, 4.500, -10], [58, 66, 3.500, 5, 40], [76, 80, 4, 6, 30], [30, 36, 4, 5, 40]];
const TUERME: Ort[] = [[6.6, 29.8], [10.2, 55], [7.8, 71.3], [39.3, 57], [33.9, 67.6], [24.6, 75.1], [70.6, 93.1], [46.5, 90], [28.8, 91.6], [11.8, 84.9], [14.6, 87.8]];
const ZIEL: Record<string, { ort: Ort; bild: string; name: string }> = {
  drache: { ort: ORTE.drache, name: 'Drache', bild: 'M12 3c2 3 6 5 6 10a6 6 0 0 1-12 0c0-2 1-3.500 2-4.500 0 2 1 3 2 3C9.500 8.500 11 6 12 3Z' },
  baron: { ort: ORTE.baron, name: 'Baron', bild: 'M4 18 3 7l5 4 4-6 4 6 5-4-1 11H4Z' }, herold: { ort: ORTE.baron, name: 'Herold', bild: 'M2.500 12C5 7.500 8.500 5.500 12 5.500s7 2 9.500 6.500c-2.500 4.500-6 6.500-9.500 6.500S5 16.500 2.500 12ZM12 8.800a3.200 3.200 0 1 0 0 6.400 3.200 3.200 0 0 0 0-6.400Z' },
  larven: { ort: ORTE.baron, name: 'Larven', bild: 'M8 4.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7ZM16.500 7.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM10.500 13.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z' }, atakhan: { ort: ORTE.baron, name: 'Atakhan', bild: 'M12 4l3 6 6 2-6 2-3 6-3-6-6-2 6-2Z' },
};

/** Kartenausschnitt, der alles Wichtige zeigt. Seitenverhältnis 4:3. */
export function ausschnitt(orte: Ort[], ganz: boolean): [number, number, number, number] {
  if (ganz || !orte.length) return [-19, -1.5, 138, 103];
  const xs = orte.map((o) => o[0]), ys = orte.map((o) => o[1]), rand = 11;
  let b = Math.max(...xs) - Math.min(...xs) + rand * 2, h = Math.max(...ys) - Math.min(...ys) + rand * 2; const mx = (Math.max(...xs) + Math.min(...xs)) / 2, my = (Math.max(...ys) + Math.min(...ys)) / 2;
  b = Math.max(b, 56, (h * 4) / 3); h = (b * 3) / 4; if (b >= 104) return [-19, -1.5, 138, 103];
  const halte = (m: number, g: number) => Math.max(-1, Math.min(101 - g, m - g / 2)); return [halte(mx, b), halte(my, h), b, h];
}

function Gelaende({ id }: { id: string }) {
  const lanes = 'M8 86 8 17Q8 8 17 8L86 8M14 92 83 92Q92 92 92 83L92 14M16 84 84 16', fels = (l: typeof FELS) => l.map(([x, y, b, h, w], i) => <rect key={i} x={x - b / 2} y={y - h / 2} width={b} height={h} rx={Math.min(b, h) / 2.2} transform={`rotate(${w} ${x} ${y})`} />);
  return <>
    <defs><linearGradient id={`${id}g`} x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#1a3b37" /><stop offset=".5" stop-color="#1b3026" /><stop offset="1" stop-color="#3a2a2a" /></linearGradient>
      <radialGradient id={`${id}b`}><stop offset="0" stop-color="#3f8fd8" stop-opacity=".75" /><stop offset="1" stop-color="#3f8fd8" stop-opacity="0" /></radialGradient><radialGradient id={`${id}r`}><stop offset="0" stop-color="#e2574c" stop-opacity=".7" /><stop offset="1" stop-color="#e2574c" stop-opacity="0" /></radialGradient>
      <clipPath id={`${id}c`}><rect width="100" height="100" rx="5" /></clipPath></defs>
    <rect x="-60" y="-60" width="220" height="220" fill="#0b1210" />
    <g clip-path={`url(#${id}c)`}><rect width="100" height="100" fill={`url(#${id}g)`} />
      <path d="M10 15C22 19 27 27 36 35S46 47 50 50 59 59 65 65 80 80 90 85" fill="none" stroke="#2b6f78" stroke-width="8.500" stroke-linecap="round" /><path d="M10 15C22 19 27 27 36 35S46 47 50 50 59 59 65 65 80 80 90 85" fill="none" stroke="#3a8d95" stroke-width="3" stroke-linecap="round" stroke-dasharray="5 7" opacity=".45" />
      <g class="fels">{fels(FELS)}<g transform="matrix(0 1 1 0 0 0)">{fels(FELS)}</g></g>
      <path d={lanes} fill="none" stroke="#0f1c17" stroke-width="8.200" stroke-linecap="round" opacity=".55" /><path d={lanes} fill="none" stroke="#5b6b52" stroke-width="5.600" stroke-linecap="round" />
      <circle cx="9" cy="91" r="24" fill={`url(#${id}b)`} /><circle cx="91" cy="9" r="24" fill={`url(#${id}r)`} />
      {[ORTE.drache, ORTE.baron].map(([x, y]) => <circle key={x} cx={x} cy={y} r="5.200" fill="#17393d" stroke="#4aa0a6" stroke-width=".7" />)}
      {TUERME.map((t) => <path key={t[0]} class="turm wir" d={`M${t[0]} ${t[1] - 1.7}l1.700 1.700-1.700 1.700-1.700-1.700Z`} />)}{TUERME.map(gespiegelt).map((t) => <path key={t[0]} class="turm sie" d={`M${t[0]} ${t[1] - 1.7}l1.700 1.700-1.700 1.700-1.700-1.700Z`} />)}
      <path class="nexus wir" d="M8 88.500 11 91.500 8 94.500 5 91.500Z" /><path class="nexus sie" d="M92 5.500 95 8.500 92 11.500 89 8.500Z" /></g></>;
}
const an = (o: Ort) => ({ transform: `translate(${o[0]}px, ${o[1]}px)` });
const Zeichen = ({ d, s }: { d: string; s: number }) => <path class="zeichen" d={d} transform={`scale(${s}) translate(-12 -12)`} />;

export interface Marke { ort: Ort; text: string; zustand?: 'richtig' | 'falsch' | 'blass' | '' }
/** `fertig` startet die Bewegung. `marken` macht aus der Karte eine Frage zum Antippen. */
export function TaktikKarte({ szene, ich, fertig = false, marken, tippe, k = '', ruhig = false, ganz = ruhig }: { szene: Gestellt; ich: Rolle; fertig?: boolean; marken?: Marke[]; tippe?: (i: number) => void; k?: string; ruhig?: boolean; ganz?: boolean }) {
  const id = useId().replace(/\W/g, ''), s = szene, [los, setze] = useState(fertig);
  // Erst nach dem Zeichnen losschicken, damit die Bewegung vom alten Platz aus beginnt.
  useEffect(() => { if (!fertig) { setze(false); return; } const t = setTimeout(() => setze(true), 60); return () => clearTimeout(t); }, [fertig, szene]);
  const { figuren, danach } = s;
  // Gegner, die erst durch die Auflösung sichtbar werden
  const ids = [...new Set([...Object.keys(figuren), ...Object.keys(danach)])] as FigurId[], z = s.ziel && ZIEL[s.ziel];
  const orte: Ort[] = [...Object.values(figuren), ...Object.values(danach), ...(z ? [z.ort] : []), ...(s.ping ? [s.ping] : []), ...(s.wards ?? []), ...(s.wardsDanach ?? []), ...(s.wellen ?? []).flatMap((w) => [w.ort, ...(w.nach ? [w.nach] : [])]), ...(s.tod ? [s.tod] : []), ...(marken ?? []).map((m) => m.ort)] as Ort[];
  const box = ausschnitt(orte, ganz), dicke = box[2] / 100, nah = Math.min(1, Math.max(0.62, dicke * 0.86));
  return <svg class={`taktik ${los ? 'los' : ''} ${ruhig ? 'ruhig' : ''} ${k}`} viewBox={box.map((n) => n.toFixed(1)).join(' ')} role={marken ? 'group' : 'img'} aria-label={marken ? 'Karte zum Antippen' : 'Karte mit der Situation'} preserveAspectRatio={`xMidYMid ${ruhig && !ganz ? 'slice' : 'meet'}`}>
    <Gelaende id={id} />
    {s.busch && <g style={an(s.busch)}><path class="busch" d="M-5 2.500C-7-1-3-4 0-3.500 3-5 7-1.500 5 2.500 3 4.500-3 4.500-5 2.500Z" /></g>}
    {z && <g style={an(z.ort)}><circle class="zielring" r="5.200" /><circle class="ziel" r="4.200" /><Zeichen d={z.bild} s={0.24} /></g>}
    {(s.wellen ?? []).map((w, i) => <g key={i} class={`welle ${w.wir ? 'wir' : 'sie'}`} style={an(los && w.nach ? w.nach : w.ort)}>{[[-1.900, 1.900], [0, 0], [1.900, -1.900], [-2.300, -0.300], [0.300, 2.300]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1" />)}</g>)}
    {(s.wards ?? []).map((o, i) => <g key={i} style={an(o)}><circle class="sicht" r="8" /><path class="ward" d="M0-2.600 1.700 0 0 2.600-1.700 0Z" /></g>)}
    {los && (s.wardsDanach ?? []).map((o, i) => <g key={i} style={an(o)}><g class="kommt" style={{ animationDelay: `${0.35 + i * 0.18}s` }}><circle class="sicht" r="8" /><path class="ward" d="M0-2.600 1.700 0 0 2.600-1.700 0Z" /></g></g>)}
    {ids.map((f) => { const wir = !f.startsWith('g'), r = f.replace(/^g/, '') as Rolle, von = figuren[f], ort = (los && danach[f]) || von || danach[f]!, bin = f === ich;
      return <g key={f} class={`figur ${wir ? 'wir' : 'sie'} ${bin ? 'ich' : ''} ${!von && !los ? 'versteckt' : ''}`} style={an(ort)}><g transform={`scale(${nah * (bin ? 1.18 : 1)})`}>{bin && <circle class="ring" r="5.600" />}{wir ? <circle class="koerper" r="4" /> : <rect class="koerper" x="-3.500" y="-3.500" width="7" height="7" rx="1.600" transform="rotate(45)" />}<Zeichen d={PFADE[ROLLEN_ICON[r]]} s={0.2} />{bin && <><rect class="schild" x="-4" y="-11.200" width="8" height="4.600" rx="1.500" /><text class="du" y="-7.800">Du</text></>}</g></g>; }).sort((a, b) => Number(a.key === ich) - Number(b.key === ich))}
    {s.ping && !los && <g style={an(s.ping)}><circle class="ping" r="4" /><circle class="ping zwei" r="4" /></g>}
    {s.tod && <g style={an(s.tod)}><circle class="ping rot" r="4" /><circle class="todpunkt" r="3.600" /><path class="todkreuz" d="M-1.400-1.400 1.400 1.400M1.400-1.400-1.400 1.400" /></g>}
    {marken?.map((m, i) => <g key={i} class={`tipp ${m.zustand ?? ''}`} style={an(m.ort)} role="button" tabIndex={tippe && !m.zustand ? 0 : -1} aria-label={m.text} aria-disabled={!!m.zustand} onClick={() => tippe?.(i)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tippe?.(i); } }}><circle class="flaeche" r="8" /><g transform={`scale(${nah})`}><circle class="kreis" r="5.200" />{m.zustand === 'richtig' ? <Zeichen d={PFADE.haken} s={0.28} /> : m.zustand === 'falsch' ? <Zeichen d={PFADE.kreuz} s={0.28} /> : <text y="2.100">{i + 1}</text>}</g></g>)}
  </svg>;
}

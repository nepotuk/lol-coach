// Die Karte im Lernbereich: selbst gezeichnet, mit Figuren, die sich nach der Antwort bewegen. Türme und Gruben stehen dort, wo sie laut Riots Daten sind.
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import type { FigurId, Ort } from '../kern/schulfragen.ts';
import { gespiegelt, type Gestellt } from '../kern/schule.ts';
import { ELEMENTE, GRUBEN_INFO, type GrubenId } from '../kern/gruben.ts';
import { imKampf, nahAn, TUERME, type Fokus } from '../kern/quizbild.ts';
import { MotivBild } from './motive.tsx';
import { ORTE, ROLLENHILFE } from '../kern/schulfragen.ts';
import { ROLLEN, ROLLEN_NAME, type Rolle } from '../kern/typen.ts';
import { kenntLegende, legendeBekannt } from './zustand.ts';
import { Blatt, PFADE, T, type IconName } from './teile.tsx';

export const ROLLEN_ICON: Record<Rolle, IconName> = { TOP: 'oben', JUNGLE: 'baum', MIDDLE: 'mitte', BOTTOM: 'unten', UTILITY: 'herz' };
export const ROLLEN_KURZ: Record<Rolle, string> = { TOP: 'Top', JUNGLE: 'Jungle', MIDDLE: 'Mid', BOTTOM: 'ADC', UTILITY: 'Support' };
/** Felsen im Dschungel: Mitte, Breite, Höhe, Drehung. Die andere Seite ist gespiegelt. */
const FELS: [number, number, number, number, number][] = [[20, 34, 5, 9, 20], [18, 51, 4.500, 8, -8], [27, 44, 7, 4.500, 35], [30, 55, 5, 8, 48], [22, 65, 8, 4.500, 8], [38, 47, 4, 7, 50], [33, 67, 6, 4, -40], [46, 65, 5, 8, 44], [41, 76, 8, 4.500, 12], [54, 73, 4.500, 7, -20], [52, 83, 9, 4, 4], [66, 82, 8, 4.500, -10], [58, 66, 3.500, 5, 40], [76, 80, 4, 6, 30], [30, 36, 4, 5, 40]];
const DRACHENKOPF = 'M12 3.500 10 6.500l.5 3L2.500 5.500 4 10.500l-1.500 4 4.500-1 1.500 2.500 2-1.500L12 21l1.500-6.500 2 1.500 1.500-2.500 4.500 1-1.500-4 1.500-5-8 4 .5-3Z';
/** Ein Zeichen und eine Farbe je Drachenart und je Bewohner der oberen Grube. Karte und Legende nutzen dieselben. */
export const GRUBEN_BILD: Record<GrubenId, { bild: string; farbe: string }> = {
  drache: { bild: DRACHENKOPF, farbe: '#f5b942' }, feuer: { bild: 'M12 3c2 3 6 5 6 10a6 6 0 0 1-12 0c0-2 1-3.500 2-4.500 0 2 1 3 2 3C9.500 8.500 11 6 12 3Z', farbe: '#ff8a4a' },
  berg: { bild: 'M2.500 19 9 6.500l4 7 2.500-4 6 9.500Z', farbe: '#cfa46a' }, ozean: { bild: 'M12 3c4 4.500 6 7.500 6 11a6 6 0 0 1-12 0c0-3.500 2-6.500 6-11Z', farbe: '#45cfc0' },
  wolke: { bild: 'M3 9.500h10.500a3 3 0 1 0-3-3M3 14h14.500a3 3 0 1 1-3 3M3 18.500h6', farbe: '#c3d3ea' }, hextech: { bild: 'M13.500 3 6 13.500h5L9.500 21 18 10h-5.500Z', farbe: '#6cc3ff' },
  chemtech: { bild: 'M8.500 3h7M10 3v6l-5 9c-.7 1.400.2 3 2 3h10c1.800 0 2.700-1.600 2-3l-5-9V3M7.500 15h9', farbe: '#a4e04f' }, ahnen: { bild: DRACHENKOPF, farbe: '#e6b8ff' },
  baron: { bild: 'M4 18 3 7l5 4 4-6 4 6 5-4-1 11H4Z', farbe: '#b692ff' }, herold: { bild: 'M2.500 12C5 7.500 8.500 5.500 12 5.500s7 2 9.500 6.500c-2.500 4.500-6 6.500-9.500 6.500S5 16.500 2.500 12ZM12 8.800a3.200 3.200 0 1 0 0 6.400 3.200 3.200 0 0 0 0-6.400Z', farbe: '#b692ff' },
  larven: { bild: 'M8 4.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7ZM16.500 7.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM10.500 13.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z', farbe: '#b692ff' },
};
const istOben = (g: GrubenId) => g === 'baron' || g === 'herold' || g === 'larven';

/** Kartenausschnitt, der alles Wichtige zeigt. Seitenverhältnis 4:3, neben der Legende quadratisch. */
export function ausschnitt(orte: Ort[], ganz: boolean, quadrat = false, mindest = quadrat ? 50 : 56): [number, number, number, number] {
  const alles: [number, number, number, number] = quadrat ? [-1.5, -1.5, 103, 103] : [-19, -1.5, 138, 103], form = quadrat ? 1 : 4 / 3;
  if (ganz || !orte.length) return alles;
  const xs = orte.map((o) => o[0]), ys = orte.map((o) => o[1]), rand = 11;
  let b = Math.max(...xs) - Math.min(...xs) + rand * 2, h = Math.max(...ys) - Math.min(...ys) + rand * 2; const mx = (Math.max(...xs) + Math.min(...xs)) / 2, my = (Math.max(...ys) + Math.min(...ys)) / 2;
  b = Math.max(b, mindest, h * form); h = b / form; if (b >= (quadrat ? 92 : 104)) return alles;
  const halte = (m: number, g: number) => Math.max(-1, Math.min(101 - g, m - g / 2)); return [halte(mx, b), halte(my, h), b, h];
}

function Gelaende({ id }: { id: string }) {
  const lanes = 'M8 86 8 17Q8 8 17 8L86 8M14 92 83 92Q92 92 92 83L92 14M16 84 84 16', fels = (l: typeof FELS) => l.map(([x, y, b, h, w], i) => <rect key={i} x={x - b / 2} y={y - h / 2} width={b} height={h} rx={Math.min(b, h) / 2.2} transform={`rotate(${w} ${x} ${y})`} />);
  return <>
    <defs><linearGradient id={`${id}g`} x1="0" y1="1" x2="1" y2="0"><stop class="g1" offset="0" /><stop class="g2" offset=".5" /><stop class="g3" offset="1" /></linearGradient>
      <radialGradient id={`${id}b`}><stop offset="0" stop-color="#3f8fd8" stop-opacity=".75" /><stop offset="1" stop-color="#3f8fd8" stop-opacity="0" /></radialGradient><radialGradient id={`${id}r`}><stop offset="0" stop-color="#e2574c" stop-opacity=".7" /><stop offset="1" stop-color="#e2574c" stop-opacity="0" /></radialGradient>
      <clipPath id={`${id}c`}><rect width="100" height="100" rx="5" /></clipPath></defs>
    <rect x="-60" y="-60" width="220" height="220" fill="#0b1210" />
    <g clip-path={`url(#${id}c)`}><rect width="100" height="100" fill={`url(#${id}g)`} />
      <path d="M10 15C22 19 27 27 36 35S46 47 50 50 59 59 65 65 80 80 90 85" class="fluss" fill="none" stroke-width="8.500" stroke-linecap="round" /><path d="M10 15C22 19 27 27 36 35S46 47 50 50 59 59 65 65 80 80 90 85" class="fluss hell" fill="none" stroke-width="3" stroke-linecap="round" stroke-dasharray="5 7" opacity=".45" />
      <g class="fels">{fels(FELS)}<g transform="matrix(0 1 1 0 0 0)">{fels(FELS)}</g></g>
      <path d={lanes} fill="none" stroke="#0f1c17" stroke-width="8.200" stroke-linecap="round" opacity=".55" /><path d={lanes} class="lane" fill="none" stroke-width="5.600" stroke-linecap="round" />
      <circle cx="9" cy="91" r="24" fill={`url(#${id}b)`} /><circle cx="91" cy="9" r="24" fill={`url(#${id}r)`} />
      {[ORTE.drache, ORTE.baron].map(([x, y]) => <circle key={x} cx={x} cy={y} r="5.200" fill="#17393d" stroke="#4aa0a6" stroke-width=".7" />)}
      {TUERME.map((t) => <path key={t[0]} class="turm wir" d={`M${t[0]} ${t[1] - 1.7}l1.700 1.700-1.700 1.700-1.700-1.700Z`} />)}{TUERME.map(gespiegelt).map((t) => <path key={t[0]} class="turm sie" d={`M${t[0]} ${t[1] - 1.7}l1.700 1.700-1.700 1.700-1.700-1.700Z`} />)}
      <path class="nexus wir" d="M8 88.500 11 91.500 8 94.500 5 91.500Z" /><path class="nexus sie" d="M92 5.500 95 8.500 92 11.500 89 8.500Z" /></g></>;
}
const an = (o: Ort) => ({ transform: `translate(${o[0]}px, ${o[1]}px)` });
const Zeichen = ({ d, s }: { d: string; s: number }) => <path class="zeichen" d={d} transform={`scale(${s}) translate(-12 -12)`} />;

type Box = [number, number, number, number];
/** Fährt von einem Ausschnitt zum nächsten. Beim ersten Bild erst kurz die ganze Karte, damit man weiß, wo man ist. */
function useFahrt(ziel: Box, von: Box | null): Box {
  const [box, setze] = useState<Box>(von ?? ziel), jetzt = useRef(box), ruf = ziel.join(' ');
  useEffect(() => {
    const a = jetzt.current; if (a.join(' ') === ruf) return; const geh = (b: Box) => { jetzt.current = b; setze(b); };
    if (!von || matchMedia('(prefers-reduced-motion: reduce)').matches) { geh(ziel); return; }
    let bild = 0; const ab = performance.now() + (a === von ? 450 : 80), los = (t: number) => { const p = Math.max(0, Math.min(1, (t - ab) / 850)), e = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2; if (p) geh(a.map((x, i) => x + (ziel[i] - x) * e) as Box); if (p < 1) bild = requestAnimationFrame(los); };
    bild = requestAnimationFrame(los); return () => cancelAnimationFrame(bild);
  }, [ruf]);
  return box;
}

export interface Marke { ort: Ort; text: string; zustand?: 'richtig' | 'falsch' | 'blass' | '' }
/** `fertig` startet die Bewegung. `marken` macht aus der Karte eine Frage zum Antippen. */
export function TaktikKarte({ szene, ich, fertig = false, marken, tippe, k = '', ruhig = false, ganz = ruhig, gruben, quadrat = false, fokus = null }: { /** Hierhin zoomt die Karte */ fokus?: Fokus | null; gruben?: GrubenId[]; quadrat?: boolean; szene: Gestellt; ich: Rolle; fertig?: boolean; marken?: Marke[]; tippe?: (i: number) => void; k?: string; ruhig?: boolean; ganz?: boolean }) {
  const id = useId().replace(/\W/g, ''), s = szene, [los, setze] = useState(fertig);
  // Erst nach dem Zeichnen losschicken, damit die Bewegung vom alten Platz aus beginnt.
  useEffect(() => { if (!fertig) { setze(false); return; } const t = setTimeout(() => setze(true), 60); return () => clearTimeout(t); }, [fertig, szene]);
  const { figuren, danach } = s;
  // Gegner, die erst durch die Auflösung sichtbar werden
  const ids = [...new Set([...Object.keys(figuren), ...Object.keys(danach)])] as FigurId[], inGruben = (gruben ?? (s.ziel && s.ziel !== 'atakhan' ? [s.ziel] : [])).map((g) => ({ g, ort: istOben(g) ? ORTE.baron : ORTE.drache, haupt: !s.ziel || (s.ziel !== 'drache') === istOben(g) }));
  const orte: Ort[] = [...Object.values(figuren), ...Object.values(danach), ...inGruben.map((x) => x.ort), ...(s.ping ? [s.ping] : []), ...(s.wards ?? []), ...(s.wardsDanach ?? []), ...(s.wellen ?? []).flatMap((w) => [w.ort, ...(w.nach ? [w.nach] : [])]), ...(s.tod ? [s.tod] : []), ...(marken ?? []).map((m) => m.ort)] as Ort[];
  // Vor der Antwort nah am Thema. Danach so weit, dass jede Bewegung zu sehen ist.
  const zeigt = !!fokus && !ganz && (fertig || !fokus.danach), regt = (Object.keys(danach) as FigurId[]).flatMap((f) => [figuren[f], danach[f]]).concat(s.wardsDanach ?? [], (s.wellen ?? []).flatMap((w) => (w.nach ? [w.ort, w.nach] : []))).filter(Boolean) as Ort[];
  const ziel = !zeigt ? ausschnitt(orte, ganz, quadrat) : fertig && !fokus.danach && regt.length ? ausschnitt([fokus.ort, [fokus.ort[0], fokus.ort[1] - 8], ...regt], false, quadrat) : fokus.motiv === 'kampf' ? ausschnitt([fokus.ort, ...imKampf(s, ich).map((x) => x[1]), ...(fertig ? regt : [])], false, quadrat, 36) : nahAn(fokus.ort, (fertig && danach[ich]) || figuren[ich], quadrat);
  const box = useFahrt(ziel, fokus ? ausschnitt([], true, quadrat) : null), dicke = ziel[2] / 100, nah = Math.min(1, Math.max(0.62, dicke * 0.86));
  return <svg class={`taktik ${los ? 'los' : ''} ${ruhig ? 'ruhig' : ''} ${k}`} viewBox={box.map((n) => n.toFixed(1)).join(' ')} role={marken ? 'group' : 'img'} aria-label={marken ? 'Karte zum Antippen' : 'Karte mit der Situation'} preserveAspectRatio={`xMidYMid ${ruhig && !ganz ? 'slice' : 'meet'}`}>
    <Gelaende id={id} />
    {s.busch && <g style={an(s.busch)}><path class="busch" d="M-5 2.500C-7-1-3-4 0-3.500 3-5 7-1.500 5 2.500 3 4.500-3 4.500-5 2.500Z" /></g>}
    {inGruben.filter((x) => !zeigt || x.ort !== fokus.ort).map(({ g, ort, haupt }) => <g key={g} class="grube" style={{ ...an(ort), '--farbe': GRUBEN_BILD[g].farbe } as any}>{haupt && s.ziel && <circle class="zielring" r="5.800" />}<circle class="ziel" r="4.600" /><Zeichen d={GRUBEN_BILD[g].bild} s={0.26} /></g>)}
    {zeigt && <g style={an(fokus.ort)}><MotivBild key={fokus.motiv} m={fokus.motiv} gross={Math.max(1, ziel[2] / 46) * (Object.keys(figuren).length ? 1 : 1.25)} /></g>}
    {(s.wellen ?? []).map((w, i) => zeigt && w.ort === fokus.ort && !(los && w.nach) ? null : <g key={i} class={`welle ${w.wir ? 'wir' : 'sie'}`} style={an(los && w.nach ? w.nach : w.ort)}>{[[-1.900, 1.900], [0, 0], [1.900, -1.900], [-2.300, -0.300], [0.300, 2.300]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1" />)}</g>)}
    {(s.wards ?? []).filter((o) => !zeigt || o !== fokus.ort).map((o, i) => <g key={i} style={an(o)}><circle class="sicht" r="8" /><path class="ward" d="M0-2.600 1.700 0 0 2.600-1.700 0Z" /></g>)}
    {los && (s.wardsDanach ?? []).filter((o) => !zeigt || o !== fokus.ort).map((o, i) => <g key={i} style={an(o)}><g class="kommt" style={{ animationDelay: `${0.35 + i * 0.18}s` }}><circle class="sicht" r="8" /><path class="ward" d="M0-2.600 1.700 0 0 2.600-1.700 0Z" /></g></g>)}
    {ids.map((f) => { const wir = !f.startsWith('g'), r = f.replace(/^g/, '') as Rolle, von = figuren[f], ort = (los && danach[f]) || von || danach[f]!, bin = f === ich;
      return <g key={f} class={`figur ${wir ? 'wir' : 'sie'} ${bin ? 'ich' : ''} ${!von && !los ? 'versteckt' : ''}`} style={an(ort)}><g transform={`scale(${nah * (bin ? 1.18 : 1)})`}>{bin && <circle class="ring" r="5.600" />}{wir ? <circle class="koerper" r="4" /> : <rect class="koerper" x="-3.500" y="-3.500" width="7" height="7" rx="1.600" transform="rotate(45)" />}<Zeichen d={PFADE[ROLLEN_ICON[r]]} s={0.2} />{bin && <><rect class="schild" x="-4" y="-11.200" width="8" height="4.600" rx="1.500" /><text class="du" y="-7.800">Du</text></>}</g></g>; }).sort((a, b) => Number(a.key === ich) - Number(b.key === ich))}
    {s.ping && !los && <g style={an(s.ping)}><circle class="ping" r="4" /><circle class="ping zwei" r="4" /></g>}
    {s.tod && <g style={an(s.tod)}><circle class="ping rot" r="4" /><circle class="todpunkt" r="3.600" /><path class="todkreuz" d="M-1.400-1.400 1.400 1.400M1.400-1.400-1.400 1.400" /></g>}
    {marken?.map((m, i) => <g key={i} class={`tipp ${m.zustand ?? ''}`} style={an(m.ort)} role="button" tabIndex={tippe && !m.zustand ? 0 : -1} aria-label={m.text} aria-disabled={!!m.zustand} onClick={() => tippe?.(i)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tippe?.(i); } }}><circle class="flaeche" r="8" /><g transform={`scale(${nah})`}><circle class="kreis" r="5.200" />{m.zustand === 'richtig' ? <Zeichen d={PFADE.haken} s={0.28} /> : m.zustand === 'falsch' ? <Zeichen d={PFADE.kreuz} s={0.28} /> : <text y="2.100">{i + 1}</text>}</g></g>)}
  </svg>;
}

type Eintrag = { art: 'rolle'; r: Rolle } | { art: 'grube'; g: GrubenId } | { art: 'ward' };
export const Muster = ({ e, ich, k = '' }: { e: Eintrag; ich: Rolle | null; k?: string }) => <svg class={`legendenzeichen ${k}`} viewBox="-6 -6 12 12" aria-hidden="true">{e.art === 'rolle' ? <><circle r="5.200" fill={e.r === ich ? 'var(--du)' : '#5db4ff'} /><Zeichen d={PFADE[ROLLEN_ICON[e.r]]} s={0.27} /></> : e.art === 'grube' ? <><circle r="5.200" fill={GRUBEN_BILD[e.g].farbe} /><Zeichen d={GRUBEN_BILD[e.g].bild} s={0.29} /></> : <path d="M0-5 3.300 0 0 5-3.300 0Z" fill="#d8f06a" />}</svg>;
/** Legende rechts neben der Karte: nur, was gerade zu sehen ist. Ein Tipp öffnet ein kleines Fenster mit dem Wichtigsten. */
export function Legende({ szene, gruben, ich, fertig = false }: { szene: Gestellt; gruben: GrubenId[]; ich: Rolle; fertig?: boolean }) {
  const [offen, setze] = useState<Eintrag | null>(null), da = new Set([...Object.keys(szene.figuren), ...(fertig ? Object.keys(szene.danach) : [])]), du = da.has(ich) ? ich : null;
  const l: Eintrag[] = [...ROLLEN.filter((r) => da.has(r) || da.has(`g${r}`)).map((r) => ({ art: 'rolle' as const, r })), ...gruben.map((g) => ({ art: 'grube' as const, g })), ...(szene.wards?.length || (fertig && szene.wardsDanach?.length) ? [{ art: 'ward' as const }] : [])];
  if (!l.length) return null;
  const gegner = [...da].some((f) => f.startsWith('g')), wir = [...da].some((f) => !f.startsWith('g')), i = offen?.art === 'grube' ? GRUBEN_INFO[offen.g] : null, h = offen?.art === 'rolle' ? ROLLENHILFE[offen.r] : null;
  return <><div class="kartenlegende"><ul aria-label="Legende">{l.map((e) => { const g = e.art === 'grube' ? GRUBEN_INFO[e.g] : null; return <li key={e.art === 'rolle' ? e.r : e.art === 'grube' ? e.g : 'ward'}><button type="button" onClick={() => { setze(e); void kenntLegende(); }}><Muster e={e} ich={du} /><span>{e.art === 'rolle' ? <><b>{ROLLEN_KURZ[e.r]}</b>{e.r === du && <small>Du</small>}</> : g ? <><b>{g.art ? 'Drache' : e.art === 'grube' && e.g === 'baron' ? 'Baron' : g.name}</b>{g.art && <small>{g.art}</small>}</> : <b>Ward</b>}</span></button></li>; })}</ul>
    {(wir || gegner) && <p class="seiten">{wir && <span class="wir">Team</span>}{gegner && <span class="sie">Gegner</span>}</p>}{!legendeBekannt.value && <p class="tippe">Tippe ein Symbol an.</p>}</div>
    <Blatt offen={!!offen} zu={() => setze(null)} titel={h && offen?.art === 'rolle' ? ROLLEN_NAME[offen.r] : i ? i.name : 'Ward'}>
      {offen && <div class="legendeninfo"><div class="infokopf"><Muster e={offen} ich={null} k="gross" /><p>{h ? h.satz : i ? (i.art ? 'Bonus für dein ganzes Team, wenn ihr ihn besiegt' : 'Das bringt es deinem Team') : 'Ein Ward zeigt deinem Team, was in seiner Nähe passiert.'}</p></div>
        {h && <ol class="aufgaben">{h.aufgaben.map((a, n) => <li key={a}><i>{n + 1}</i><span><T t={a} /></span></li>)}</ol>}
        {i && <><p class="bringt"><T t={i.bringt} /></p>
          {offen.art === 'grube' && offen.g === 'drache' && <ul class="arten">{ELEMENTE.map((x) => <li key={x}><Muster e={{ art: 'grube', g: x }} ich={null} /><div><b>{GRUBEN_INFO[x].name}</b><p><T t={GRUBEN_INFO[x].bringt} /></p></div></li>)}</ul>}
          {i.mehr && <div><b>{i.art ? 'Drachenseele nach vier Drachen' : 'Gut zu wissen'}</b><p><T t={i.mehr} /></p></div>}
          <div><b>Wann?</b><p>{i.wann}</p></div></>}</div>}</Blatt></>;
}

// Startseite: Symbole wie auf dem iPhone. Antippen lässt das Symbol zum farbigen Fenster aufwachsen.
import { useRef, useState } from 'preact/hooks';
import { STUFE } from '../../kern/rang.ts';
import { englisch } from '../uebersetzen.ts';
import { nurModi, alleSpiele, cockpit, durchgegangen, gesehen, konto, lage, meinRang, ordnung, setzeOrdnung, testmodus, rolle, setzeSprache, spiele, sprache, wartetAufLaden, zugang } from '../zustand.ts';
import { Symbol, type SymbolName } from '../symbole.tsx';
import { NurModi, Block, Leer, Seite, Zeile } from '../teile.tsx';
import { serie } from '../belohnungen.tsx';
import { Anmeldung, Begruessung, anmeldungOffen } from './anmeldung.tsx';
import { FehlerListe } from './fortschritt.tsx';
import { RollenBalken, ZielKarte } from './heute.tsx';

export type Gruppe = 'statistik' | 'coach' | 'mehr';
export interface Fenster { id: string; /** Von welcher Seite aus man es öffnet. Ohne Angabe liegt es auf der Startseite */ gruppe?: Gruppe; de: string; en: string; icon: SymbolName; farbe: string; mit: string[]; /** Kein eigenes Symbol auf der Startseite, nur das Zahnrad oben */ oben?: true; /** Ein Satz dazu, was man hier findet */ text?: string }
export const FENSTER: Fenster[] = [
  { id: 'meta', gruppe: 'statistik', de: 'Meta', en: 'Meta', icon: 'meta', farbe: '#5fd9e8', mit: ['champs'], text: 'Starke Champions und wie du sie baust und spielst' },
  { id: 'champions', gruppe: 'statistik', de: 'Konter', en: 'Counters', icon: 'champions', farbe: '#ff8f7a', mit: ['trainer'], text: 'Wer wen schlägt' },
  { id: 'items', gruppe: 'statistik', de: 'Items', en: 'Items', icon: 'tasche', farbe: '#ffb84d', mit: [], text: 'Was sie können und kosten' },
  { id: 'spiele', gruppe: 'coach', de: 'Letzte Spiele', en: 'Recent games', icon: 'spiele', farbe: '#c8f04a', mit: ['heute', 'neu', 'mayhem', 'augments'], text: 'Jede Partie ausgewertet' },
  { id: 'lernen', gruppe: 'coach', de: 'Spiel verstehen', en: 'Learn the game', icon: 'schule', farbe: '#8fb6ff', mit: [], text: 'Rollen, Drache, Quiz' },
  { id: 'training', gruppe: 'coach', de: 'Training', en: 'Training', icon: 'hantel', farbe: '#cda8ff', mit: ['fehler'], text: 'Fehler, Ziele, Konter' },
  { id: 'fortschritt', gruppe: 'coach', de: 'Fortschritt', en: 'Progress', icon: 'fortschritt', farbe: '#6fe0b0', mit: ['woche'], text: 'Wirst du besser?' },
  { id: 'vorspiel', de: 'Vor dem Spiel', en: 'Before the game', icon: 'blitz', farbe: '#ffe45c', mit: [], text: 'Banns, Teams, Items' },
  { id: 'nachspiel', de: 'Nach dem Spiel', en: 'After the game', icon: 'flagge', farbe: '#ffa3d1', mit: [], text: 'Schritt für Schritt' },
  { id: 'mehr', de: 'Einstellungen', en: 'Settings', icon: 'regler', oben: true, farbe: '#c3cec8', mit: ['einrichtung', 'iphone', 'hilfe', 'glossar', 'feedback'], text: 'Hilfe, Konto, Design' },
];
/** Die beiden großen Bereiche auf der Startseite */
export const BEREICHE: Fenster[] = [
  { id: 'statistik', de: 'Mein Guide', en: 'My guide', icon: 'buch', farbe: '#5fd9e8', mit: ['infos'], text: 'Meta, Builds, Items, Konter' },
  { id: 'coach', de: 'Mein Coach', en: 'My coach', icon: 'ziel', farbe: '#c8f04a', mit: [] },
];
const ZENTRALE: Fenster = { id: 'zentrale', gruppe: 'mehr', de: 'Zentrale', en: 'Control room', icon: 'zentrale', farbe: '#f2a6d0', mit: ['einrichtung'] };
export const alleFenster = () => [...BEREICHE, ...FENSTER, ...(cockpit.value ? [ZENTRALE] : [])];
export const fensterVon = (t: string) => { const l = alleFenster(); return [...l].reverse().find((f) => f.id === t || f.mit.includes(t)); };
export const name = (f: Fenster) => f[sprache.value];

const neueSpiele = () => (gesehen.value ? alleSpiele.value.filter((s) => s.start > gesehen.value!).length : 0);
/** Symbole eines Bereichs. Lange drücken schaltet das Verschieben ein, wie auf dem iPhone. */
export function Kacheln({ gruppe }: { gruppe: Gruppe }) {
  const en = sprache.value === 'en', [ordnen, setze] = useState(false), [zieht, setzeZieht] = useState<string | null>(null), uhr = useRef<number | undefined>(undefined), sperre = useRef(false), spalten = 2;
  const rang = (id: string) => { const i = ordnung.value.indexOf(id); return i < 0 ? 99 : i; }, l = FENSTER.filter((f) => f.gruppe === gruppe).sort((a, b) => rang(a.id) - rang(b.id)), ids = l.map((f) => f.id);
  const neue = neueSpiele();
  const nach = (id: string, ziel: number) => { if (ziel < 0 || ziel >= ids.length || ids[ziel] === id) return; const o = ids.filter((x) => x !== id); o.splice(ziel, 0, id); void setzeOrdnung([...o, ...ordnung.value.filter((x) => !o.includes(x))]); };
  const los = () => { clearTimeout(uhr.current); setzeZieht(null); };
  return <div class={`kachelfeld${ordnen ? ' ordnen' : ''}`}>
    <nav class={`kacheln k${spalten}`} aria-label={en ? 'Areas' : 'Bereiche'} onContextMenu={(e) => e.preventDefault()} onDragStart={(e) => e.preventDefault()}
      onPointerMove={(e) => { if (!zieht) { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 6) clearTimeout(uhr.current); return; } const k = (document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-kachel]') as HTMLElement | null)?.dataset.kachel; if (k && k !== zieht) nach(zieht, ids.indexOf(k)); }}
      onPointerUp={los} onPointerCancel={los}>
      {l.map((f, i) => <a key={f.id} href={`#/${f.id}`} data-kachel={f.id} style={{ '--farbe': f.farbe } as any} class={zieht === f.id ? 'zieht' : ''} draggable={false} aria-label={ordnen ? `${name(f)}, ${en ? 'position' : 'Platz'} ${i + 1}` : undefined}
        onPointerDown={(e) => { sperre.current = ordnen; if (ordnen) { (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId); setzeZieht(f.id); } else uhr.current = window.setTimeout(() => { sperre.current = true; setze(true); setzeZieht(f.id); }, 500); }}
        onClick={(e) => { clearTimeout(uhr.current); if (sperre.current || ordnen) e.preventDefault(); }}
        onKeyDown={(e) => { const d = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -spalten, ArrowDown: spalten } as Record<string, number>)[e.key]; if (ordnen && d) { e.preventDefault(); nach(f.id, i + d); } }}>
        <i style={{ background: f.farbe }}><Symbol n={f.icon} />{f.id === 'spiele' && neue > 0 && !ordnen && <em>{neue > 99 ? '99+' : neue}<span class="nurlesen"> {en ? 'new' : 'neu'}</span></em>}</i><b>{name(f)}</b>{f.text && <span>{f.text}</span>}</a>)}</nav>
    {ordnen && <><p class="leise mitte-text">{en ? 'Drag an icon to its new place.' : 'Zieh ein Symbol an seinen neuen Platz.'}</p><button type="button" class="anordnen" onClick={() => setze(false)}>{en ? 'Done' : 'Fertig'}</button></>}
  </div>;
}
/** Was unter „Mein Coach“ steht: immer der Stand dieser einen Person */
function coachText(en: boolean) {
  const n = neueSpiele(), ich = meinRang.value;
  if (anmeldungOffen()) return en ? 'Connect once' : 'Einmal verbinden';
  if (testmodus.value && !spiele.value.length) return en ? 'Your games and goals' : 'Partien, Fehler, Training';
  // Der Code ist schon da, nur die Daten noch nicht: Dann lädt die App gerade zum ersten Mal.
  if (!testmodus.value && !konto.value) return zugang.value && !lage.value.fehler && lage.value.zustand !== 'offline' ? (en ? 'Loading …' : 'Wird geladen …') : en ? 'Connect once' : 'Einmal verbinden';
  if (wartetAufLaden.value) return en ? 'Loading …' : 'Wird geladen …';
  if (n) return en ? `${n} new` : `${n} neu`;
  // Kleiner Anstoß für jeden Tag: Läuft eine Serie und heute fehlt die Runde noch, steht das hier.
  const s = serie(); if (s.tage && !s.heute) return en ? `Quiz: ${s.tage}-day streak` : `Quiz: Serie von ${s.tage} ${s.tage === 1 ? 'Tag' : 'Tagen'}`;
  return ich ? (en ? `Set up for ${englisch(STUFE[ich])}` : `Passend zu ${STUFE[ich]}`) : en ? 'Made for you' : 'Auf dich abgestimmt';
}
/** Liegt ein Spiel bereit, das noch nicht durchgegangen wurde? Beim ersten Mal zählt nur, ob überhaupt eins da ist. */
const wartetNachspiel = () => !testmodus.value && !!alleSpiele.value[0] && alleSpiele.value[0].start > (durchgegangen.value ?? 0);
/** Oben die Begrüßung, unten die Anmeldung. Dazwischen vier Symbole: zwei große Bereiche, darunter vor und nach dem Spiel. Die Einstellungen sind das Zahnrad oben. */
export function Start() {
  const en = sprache.value === 'en', K = (f: Fenster) => <a key={f.id} href={`#/${f.id}`} data-kachel={f.id} style={{ '--farbe': f.farbe } as any}><i><Symbol n={f.icon} /></i><b>{name(f)}</b><span>{f.id === 'coach' ? coachText(en) : f.id === 'nachspiel' && wartetNachspiel() ? (en ? 'Your game is ready' : 'Dein Spiel ist bereit') : f.text}</span></a>, rad = FENSTER.find((f) => f.oben)!;
  return <div class="seite start"><header class="kopf startkopf"><h1 tabIndex={-1}>LoL Coach</h1>
    <div class="kopfrechts"><a class="zahnrad" href={`#/${rad.id}`} data-kachel={rad.id} style={{ '--farbe': rad.farbe } as any} aria-label={name(rad)}><i><Symbol n={rad.icon} /></i></a>
    <div class="wahl sprache" role="radiogroup" aria-label={en ? 'Language' : 'Sprache'}>{(['de', 'en'] as const).map((x) => <button type="button" role="radio" key={x} aria-checked={sprache.value === x} aria-label={x === 'de' ? 'Deutsch' : 'English'} onClick={() => void setzeSprache(x)}>{x.toUpperCase()}</button>)}</div></div></header>
    <Begruessung />
    <nav class="bereiche" aria-label={en ? 'Areas' : 'Bereiche'}>{BEREICHE.map(K)}<div class="kleinere">{FENSTER.filter((f) => !f.gruppe && !f.oben).map(K)}</div></nav>
    <Anmeldung />
  </div>;
}
/** Fehler, Ziel und Übungen an einem Ort: sehen, was falsch läuft, und direkt daran arbeiten. */
export function Training() {
  const r = rolle.value;
  return <Seite titel="Training">{r ? <><RollenBalken /><ZielKarte /><FehlerListe r={r} /></> : <Leer titel={nurModi.value ? 'Noch nichts zum Auswerten' : 'Noch keine Spiele'} icon="warnung">{nurModi.value ? <NurModi /> : <p>Sobald Spiele da sind, stehen hier deine häufigsten Fehler.</p>}</Leer>}
    <Block titel="Kopftraining"><div class="karte liste"><Zeile href="#/lernen" titel="Spiel verstehen" unter="Was deine Rolle wann tun muss" /><Zeile href="#/trainer/runde" titel="Schnelle Konter-Runde" unter="10 Fragen, gemischt" /><Zeile href="#/trainer/karten" titel="Karteikarten" unter="Erst überlegen, dann umdrehen" /></div></Block></Seite>;
}

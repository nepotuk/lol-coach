// Startseite: Symbole wie auf dem iPhone. Antippen lässt das Symbol zum farbigen Fenster aufwachsen.
import { useRef, useState } from 'preact/hooks';
import { ROLLEN_NAME } from '../../kern/typen.ts';
import { vorschlaege } from '../../kern/muster.ts';
import { REGEL } from '../../kern/regeln.ts';
import { STUFE } from '../../kern/rang.ts';
import { englisch } from '../uebersetzen.ts';
import { alleSpiele, bildVon, cockpit, gesehen, konto, meinRang, nimmZiel, ordnung, setzeOrdnung, testmodus, rolle, setzeSprache, spiele, sprache, wartetAufLaden, zeige, ziel } from '../zustand.ts';
import { Block, Icon, Karte, Knopf, Leer, Seite, T, Zeile, type IconName } from '../teile.tsx';
import { FehlerListe } from './fortschritt.tsx';
import { ZielKarte } from './heute.tsx';

export type Gruppe = 'infos' | 'coach';
export interface Fenster { id: string; /** In welchem der beiden Bereiche es liegt */ gruppe?: Gruppe; de: string; en: string; icon: IconName; farbe: string; mit: string[] }
export const FENSTER: Fenster[] = [
  { id: 'spiele', gruppe: 'coach', de: 'Letzte Spiele', en: 'Recent games', icon: 'spiele', farbe: '#c8f04a', mit: ['heute', 'neu'] },
  { id: 'meta', gruppe: 'infos', de: 'Meta', en: 'Meta', icon: 'krone', farbe: '#5fd9e8', mit: [] },
  { id: 'champions', gruppe: 'infos', de: 'Konter', en: 'Counters', icon: 'champions', farbe: '#ff8f7a', mit: ['trainer'] },
  { id: 'vorspiel', gruppe: 'infos', de: 'Vor dem Spiel', en: 'Before the game', icon: 'blitz', farbe: '#ffe45c', mit: [] },
  { id: 'items', gruppe: 'infos', de: 'Items', en: 'Items', icon: 'tasche', farbe: '#ffb84d', mit: [] },
  { id: 'fehler', gruppe: 'coach', de: 'Fehler', en: 'Mistakes', icon: 'warnung', farbe: '#7cc7ff', mit: [] },
  { id: 'training', gruppe: 'coach', de: 'Training', en: 'Training', icon: 'ziel', farbe: '#cda8ff', mit: [] },
  { id: 'fortschritt', gruppe: 'coach', de: 'Fortschritt', en: 'Progress', icon: 'fortschritt', farbe: '#6fe0b0', mit: ['woche'] },
  { id: 'champs', gruppe: 'infos', de: 'Champions', en: 'Champions', icon: 'helm', farbe: '#ffb3c7', mit: [] },
  { id: 'mehr', gruppe: 'infos', de: 'Einstellungen', en: 'Settings', icon: 'regler', farbe: '#c3cec8', mit: ['einrichtung', 'iphone', 'test'] },
  { id: 'hilfe', gruppe: 'infos', de: 'Hilfe', en: 'Help', icon: 'frage', farbe: '#a9b8ff', mit: ['glossar', 'feedback'] },
];
/** Die beiden Bereiche auf der Startseite */
export const BEREICHE: Fenster[] = [
  { id: 'infos', de: 'Infos', en: 'Info', icon: 'buch', farbe: '#5fd9e8', mit: [] },
  { id: 'coach', de: 'Mein Coach', en: 'My coach', icon: 'ziel', farbe: '#c8f04a', mit: [] },
];
const ZENTRALE: Fenster = { id: 'zentrale', gruppe: 'infos', de: 'Zentrale', en: 'Control room', icon: 'zentrale', farbe: '#f2a6d0', mit: ['einrichtung'] };
export const alleFenster = () => [...BEREICHE, ...FENSTER, ...(cockpit.value ? [ZENTRALE] : [])];
export const fensterVon = (t: string) => { const l = alleFenster(); return [...l].reverse().find((f) => f.id === t || f.mit.includes(t)); };
export const name = (f: Fenster) => f[sprache.value];

const neueSpiele = () => (gesehen.value ? alleSpiele.value.filter((s) => s.start > gesehen.value!).length : 0);
/** Symbole. Lange drücken oder „Anordnen“ schaltet das Verschieben ein, dann ziehen oder mit den Pfeiltasten bewegen. */
export function Kacheln({ gruppe }: { gruppe: Gruppe }) {
  const en = sprache.value === 'en', [ordnen, setze] = useState(false), [zieht, setzeZieht] = useState<string | null>(null), uhr = useRef<number | undefined>(undefined), sperre = useRef(false);
  const rang = (id: string) => { const o = ordnung.value, i = o.indexOf(id === 'champs' && !o.includes(id) ? 'woche' : id); return i >= 0 ? i : id === 'meta' && o.length ? -1 : 99; }, l = alleFenster().filter((f) => f.gruppe === gruppe).sort((a, b) => rang(a.id) - rang(b.id)), ids = l.map((f) => f.id);
  const neue = neueSpiele();
  const nach = (id: string, ziel: number) => { if (ziel < 0 || ziel >= ids.length || ids[ziel] === id) return; const o = ids.filter((x) => x !== id); o.splice(ziel, 0, id); void setzeOrdnung([...o, ...ordnung.value.filter((x) => !o.includes(x))]); };
  const los = () => { clearTimeout(uhr.current); setzeZieht(null); };
  return <div class={`kachelfeld${ordnen ? ' ordnen' : ''}`}>
    <nav class="kacheln" aria-label={en ? 'Areas' : 'Bereiche'} onContextMenu={(e) => e.preventDefault()} onDragStart={(e) => e.preventDefault()}
      onPointerMove={(e) => { if (!zieht) { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 6) clearTimeout(uhr.current); return; } const k = (document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-kachel]') as HTMLElement | null)?.dataset.kachel; if (k && k !== zieht) nach(zieht, ids.indexOf(k)); }}
      onPointerUp={los} onPointerCancel={los}>
      {l.map((f, i) => <a key={f.id} href={`#/${f.id}`} data-kachel={f.id} class={zieht === f.id ? 'zieht' : ''} draggable={false} aria-label={ordnen ? `${name(f)}, ${en ? 'position' : 'Platz'} ${i + 1}` : undefined}
        onPointerDown={(e) => { sperre.current = ordnen; if (ordnen) { (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId); setzeZieht(f.id); } else uhr.current = window.setTimeout(() => { sperre.current = true; setze(true); setzeZieht(f.id); }, 500); }}
        onClick={(e) => { clearTimeout(uhr.current); if (sperre.current || ordnen) e.preventDefault(); }}
        onKeyDown={(e) => { const d = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 } as Record<string, number>)[e.key]; if (ordnen && d) { e.preventDefault(); nach(f.id, i + d); } }}>
        <i style={{ background: f.farbe }}><Icon n={f.icon} />{f.id === 'spiele' && neue > 0 && !ordnen && <em>{neue > 99 ? '99+' : neue}<span class="nurlesen"> {en ? 'new' : 'neu'}</span></em>}</i><span>{name(f)}</span></a>)}</nav>
    <button type="button" class="anordnen" onClick={() => setze(!ordnen)}>{ordnen ? (en ? 'Done' : 'Fertig') : (en ? 'Rearrange' : 'Anordnen')}</button>
    {ordnen && <p class="leise mitte-text">{en ? 'Drag an icon to its new place.' : 'Zieh ein Symbol an seinen neuen Platz.'}</p>}
  </div>;
}
/** Was unter „Mein Coach“ steht: immer der Stand dieser einen Person */
function coachText(en: boolean) {
  const n = neueSpiele(), ich = meinRang.value;
  if (testmodus.value && !spiele.value.length) return en ? 'Your games and goals' : 'Partien, Fehler, Training';
  if (!testmodus.value && !konto.value) return en ? 'Connect once' : 'Einmal verbinden';
  if (wartetAufLaden.value) return en ? 'Loading your games …' : 'Wird geladen …';
  if (n) return en ? `${n} new` : `${n} neu`;
  return ich ? (en ? `Set up for ${englisch(STUFE[ich])}` : `Passend zu ${STUFE[ich]}`) : en ? 'Made for you' : 'Auf dich abgestimmt';
}
/** Zwei Symbole: Nachschlagen für alle, Mein Coach nur für die Person selbst. */
export function Start() {
  const en = sprache.value === 'en', v = FENSTER.find((f) => f.id === 'vorspiel')!;
  return <div class="seite start"><header class="kopf startkopf"><h1 tabIndex={-1}>LoL Coach</h1>
    <div class="wahl sprache" role="radiogroup" aria-label={en ? 'Language' : 'Sprache'}>{(['de', 'en'] as const).map((x) => <button type="button" role="radio" key={x} aria-checked={sprache.value === x} aria-label={x === 'de' ? 'Deutsch' : 'English'} onClick={() => void setzeSprache(x)}>{x.toUpperCase()}</button>)}</div></header>
    <nav class="bereiche" aria-label={en ? 'Areas' : 'Bereiche'}>{BEREICHE.map((f) => <a key={f.id} href={`#/${f.id}`} data-kachel={f.id} style={{ '--farbe': f.farbe } as any}><i><Icon n={f.icon} /></i><b>{name(f)}</b><span>{f.id === 'infos' ? (en ? 'Meta, champions, items, help' : 'Meta, Champions, Items, Hilfe') : coachText(en)}</span></a>)}</nav>
    <a class="schnell" href="#/vorspiel" data-kachel="vorspiel" style={{ '--farbe': v.farbe } as any}><i><Icon n={v.icon} /></i><span><b>{name(v)}</b><span>{en ? 'Bans, lane and items' : 'Banns, Lane, Items'}</span></span><Icon n="vor" /></a>
  </div>;
}
export function Fehler() {
  const r = rolle.value; if (!r) return <Seite titel="Fehler beheben"><Leer titel="Noch keine Spiele" icon="warnung"><p>Sobald Spiele da sind, stehen hier deine häufigsten Fehler.</p></Leer></Seite>;
  return <Seite titel="Fehler beheben" unter={`Aus deinen letzten Spielen als ${ROLLEN_NAME[r]}. Tippe auf einen Fehler.`}><FehlerListe r={r} /></Seite>;
}
export function Training() {
  const r = rolle.value, v = r ? vorschlaege(bildVon(r), spiele.value).slice(0, 4) : [];
  return <Seite titel="Trainingsideen"><ZielKarte />
    {v.length > 0 && <Block titel="Das kannst du üben">{v.map((x) => <Karte key={x.ziel.regel}><h3>{REGEL[x.ziel.regel].titel}</h3><p><T t={REGEL[x.ziel.regel].naechstes} /></p><p class="leise">Kam in {x.anzahl} von {x.von} Spielen vor.</p>{ziel.value?.regel !== x.ziel.regel && <Knopf art="sanft" onClick={async () => { await nimmZiel(x.ziel); zeige('Dein neues Ziel steht'); }}>Als Ziel nehmen</Knopf>}</Karte>)}</Block>}
    <Block titel="Kopftraining"><div class="karte liste"><Zeile href="#/trainer/runde" titel="Schnelle Konter-Runde" unter="10 Fragen, gemischt" /><Zeile href="#/trainer/karten" titel="Karteikarten" unter="Erst überlegen, dann umdrehen" /></div></Block></Seite>;
}

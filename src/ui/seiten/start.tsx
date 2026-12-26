// Startseite: Symbole wie auf dem iPhone. Antippen lässt das Symbol zum farbigen Fenster aufwachsen.
import { useRef, useState } from 'preact/hooks';
import { ROLLEN_NAME } from '../../kern/typen.ts';
import { brauchtPause, vorschlaege, zielText } from '../../kern/muster.ts';
import { REGEL } from '../../kern/regeln.ts';
import { alleSpiele, bildVon, cockpit, gesehen, konto, nimmZiel, ordnung, setzeOrdnung, testmodus, rolle, setzeSprache, spiele, sprache, zeige, ziel } from '../zustand.ts';
import { Block, Icon, Karte, Knopf, Leer, Seite, T, Zeile, gehe, type IconName } from '../teile.tsx';
import { FehlerListe } from './fortschritt.tsx';
import { Letztes, ZielKarte } from './heute.tsx';
import { LadeKnopf } from './laden.tsx';

export interface Fenster { id: string; de: string; en: string; icon: IconName; farbe: string; mit: string[] }
export const FENSTER: Fenster[] = [
  { id: 'spiele', de: 'Letzte Spiele', en: 'Recent games', icon: 'spiele', farbe: '#c8f04a', mit: ['heute', 'neu'] },
  { id: 'meta', de: 'Meta', en: 'Meta', icon: 'krone', farbe: '#5fd9e8', mit: [] },
  { id: 'champions', de: 'Konter', en: 'Counters', icon: 'champions', farbe: '#ff8f7a', mit: ['trainer'] },
  { id: 'vorspiel', de: 'Vor dem Spiel', en: 'Before the game', icon: 'blitz', farbe: '#ffe45c', mit: [] },
  { id: 'items', de: 'Items', en: 'Items', icon: 'tasche', farbe: '#ffb84d', mit: [] },
  { id: 'fehler', de: 'Fehler beheben', en: 'Fix mistakes', icon: 'warnung', farbe: '#7cc7ff', mit: [] },
  { id: 'training', de: 'Training', en: 'Training', icon: 'ziel', farbe: '#cda8ff', mit: [] },
  { id: 'fortschritt', de: 'Fortschritt', en: 'Progress', icon: 'fortschritt', farbe: '#6fe0b0', mit: ['woche'] },
  { id: 'champs', de: 'Champions', en: 'Champions', icon: 'helm', farbe: '#ffb3c7', mit: [] },
  { id: 'mehr', de: 'Einstellungen', en: 'Settings', icon: 'regler', farbe: '#c3cec8', mit: ['glossar', 'einrichtung', 'iphone', 'feedback', 'test'] },
];
const ZENTRALE: Fenster = { id: 'zentrale', de: 'Zentrale', en: 'Control room', icon: 'zentrale', farbe: '#f2a6d0', mit: ['einrichtung'] };
export const alleFenster = () => (cockpit.value ? [...FENSTER, ZENTRALE] : FENSTER);
export const fensterVon = (t: string) => { const l = alleFenster(); return [...l].reverse().find((f) => f.id === t || f.mit.includes(t)); };
export const name = (f: Fenster) => f[sprache.value];

/** Symbole. Lange drücken oder „Anordnen“ schaltet das Verschieben ein, dann ziehen oder mit den Pfeiltasten bewegen. */
function Kacheln() {
  const en = sprache.value === 'en', [ordnen, setze] = useState(false), [zieht, setzeZieht] = useState<string | null>(null), uhr = useRef<number | undefined>(undefined), sperre = useRef(false);
  const rang = (id: string) => { const o = ordnung.value, i = o.indexOf(id === 'champs' && !o.includes(id) ? 'woche' : id); return i >= 0 ? i : id === 'meta' && o.length ? 0.5 : 99; }, l = [...alleFenster()].sort((a, b) => rang(a.id) - rang(b.id)), ids = l.map((f) => f.id);
  const neue = gesehen.value ? alleSpiele.value.filter((s) => s.start > gesehen.value!).length : 0;
  const nach = (id: string, ziel: number) => { if (ziel < 0 || ziel >= ids.length || ids[ziel] === id) return; const o = ids.filter((x) => x !== id); o.splice(ziel, 0, id); void setzeOrdnung(o); };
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
export function Start() {
  const en = sprache.value === 'en', s = spiele.value[0], z = ziel.value;
  return <div class="seite start"><header class="kopf startkopf"><h1 tabIndex={-1}>LoL Coach</h1>
    <div class="wahl sprache" role="radiogroup" aria-label={en ? 'Language' : 'Sprache'}>{(['de', 'en'] as const).map((x) => <button type="button" role="radio" key={x} aria-checked={sprache.value === x} aria-label={x === 'de' ? 'Deutsch' : 'English'} onClick={() => void setzeSprache(x)}>{x.toUpperCase()}</button>)}</div></header>
    <Kacheln />
    {!s && <Leer titel={en ? 'No games yet' : 'Noch keine Spiele'} icon="spiele"><p>{konto.value ? (en ? 'Load your last 50 games. The first time takes a few minutes.' : 'Lade deine letzten 50 Spiele. Beim ersten Mal dauert das ein paar Minuten.') : (en ? 'Connect the app once, then your games arrive on their own.' : 'Verbinde die App einmal, dann kommen deine Spiele von selbst.')}</p>{konto.value ? <LadeKnopf gross /> : <Knopf onClick={() => gehe('einrichtung')}>{en ? 'Set up the app' : 'App einrichten'}</Knopf>}</Leer>}
    {s && brauchtPause(spiele.value) && <Karte k="pause"><Icon n="pause" /><div><b>{en ? 'Three losses in a row. Time for a break?' : 'Drei Niederlagen in Folge. Zeit für eine Pause?'}</b><p>{en ? 'Get up and drink something. You usually play clearer afterwards.' : 'Steh kurz auf und trink etwas. Danach spielst du meist wieder klarer.'}</p></div></Karte>}
    {s && <Block titel={en ? 'Last game' : 'Letztes Spiel'} neben={!testmodus.value && <LadeKnopf />}><Letztes s={s} /></Block>}
    {z && <Block titel={en ? 'Your goal' : 'Dein Ziel'}><a class="karte" href="#/training"><p class="ziel">{zielText(z)}</p></a></Block>}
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

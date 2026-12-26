// Startseite: Symbole wie auf dem iPhone. Antippen lässt das Symbol zum farbigen Fenster aufwachsen.
import { useEffect, useState } from 'preact/hooks';
import { ROLLEN_NAME } from '../../kern/typen.ts';
import { brauchtPause, vorschlaege, zielText } from '../../kern/muster.ts';
import { REGEL } from '../../kern/regeln.ts';
import { meineChampions } from '../../kern/konter.ts';
import { minute as dauer, mehrzahl, prozent } from '../../kern/format.ts';
import { bildVon, champName, cockpit, konto, nimmZiel, testmodus, rolle, setzeSprache, spiele, sprache, zeige, ziel } from '../zustand.ts';
import { Block, Icon, Karte, Knopf, Leer, Portrait, Seite, T, Zeile, gehe, type IconName } from '../teile.tsx';
import { FehlerListe } from './fortschritt.tsx';
import { Letztes, ZielKarte } from './heute.tsx';
import { LadeKnopf } from './laden.tsx';

export interface Fenster { id: string; de: string; en: string; icon: IconName; farbe: string; mit: string[] }
export const FENSTER: Fenster[] = [
  { id: 'spiele', de: 'Letzte Spiele', en: 'Recent games', icon: 'spiele', farbe: '#c8f04a', mit: ['heute', 'neu'] },
  { id: 'champions', de: 'Konter', en: 'Counters', icon: 'champions', farbe: '#ff8f7a', mit: ['trainer'] },
  { id: 'items', de: 'Items', en: 'Items', icon: 'tasche', farbe: '#ffb84d', mit: [] },
  { id: 'fehler', de: 'Fehler beheben', en: 'Fix mistakes', icon: 'warnung', farbe: '#7cc7ff', mit: [] },
  { id: 'training', de: 'Training', en: 'Training', icon: 'ziel', farbe: '#cda8ff', mit: [] },
  { id: 'fortschritt', de: 'Fortschritt', en: 'Progress', icon: 'fortschritt', farbe: '#6fe0b0', mit: [] },
  { id: 'mehr', de: 'Einstellungen', en: 'Settings', icon: 'regler', farbe: '#c3cec8', mit: ['glossar', 'einrichtung', 'iphone', 'feedback', 'test'] },
];
const ZENTRALE: Fenster = { id: 'zentrale', de: 'Zentrale', en: 'Control room', icon: 'zentrale', farbe: '#f2a6d0', mit: ['einrichtung'] };
export const alleFenster = () => (cockpit.value ? [...FENSTER, ZENTRALE] : FENSTER);
export const fensterVon = (t: string) => { const l = alleFenster(); return [...l].reverse().find((f) => f.id === t || f.mit.includes(t)); };
export const name = (f: Fenster) => f[sprache.value];

export function Start() {
  const en = sprache.value === 'en', s = spiele.value[0], z = ziel.value;
  return <div class="seite start"><header class="kopf startkopf"><h1 tabIndex={-1}>LoL Coach</h1>
    <div class="wahl sprache" role="radiogroup" aria-label={en ? 'Language' : 'Sprache'}>{(['de', 'en'] as const).map((x) => <button type="button" role="radio" key={x} aria-checked={sprache.value === x} aria-label={x === 'de' ? 'Deutsch' : 'English'} onClick={() => void setzeSprache(x)}>{x.toUpperCase()}</button>)}</div></header>
    <nav class="kacheln" aria-label={en ? 'Areas' : 'Bereiche'}>{alleFenster().map((f) => <a key={f.id} href={`#/${f.id}`} data-kachel={f.id}><i style={{ background: f.farbe }}><Icon n={f.icon} /></i><span>{name(f)}</span></a>)}</nav>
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
type ItemDaten = { version: string; items: Record<string, [string, number]> };
export function Items() {
  const [d, setze] = useState<ItemDaten | null>(null); useEffect(() => { fetch('./daten/items.json').then((a) => a.json()).then(setze, () => {}); }, []);
  const mit = spiele.value.filter((s) => s.ich.erstesItemId && s.ich.erstesItem), min = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
  if (!d || !mit.length) return <Seite titel="Items"><Leer titel="Noch keine Items" icon="tasche"><p>Sobald Spiele da sind, siehst du hier dein erstes großes Item.</p></Leer></Seite>;
  return <Seite titel="Items" unter="Dein erstes großes Item: was du kaufst, wann es fertig ist und wie oft du damit gewinnst.">
    {meineChampions(mit).filter((c) => c.spiele >= 2).map((c) => { const l = mit.filter((s) => s.ich.champ === c.id), ids = [...new Set(l.map((s) => s.ich.erstesItemId!))].map((id) => l.filter((s) => s.ich.erstesItemId === id)).sort((a, b) => b.length - a.length), g = l.flatMap((s) => (s.gegner?.erstesItem ? [s.gegner.erstesItem] : []));
      return <Block key={c.id} titel={champName(c.id)}><Karte k="itemkopf"><Portrait id={c.id} /><p>Fertig nach <b>{dauer(min(l.map((s) => s.ich.erstesItem!)))}</b> im Schnitt.{g.length > 0 && <> Deine Gegner: <b>{dauer(min(g))}</b>.</>}</p></Karte>
        <div class="karte liste">{ids.slice(0, 5).map((x) => { const id = String(x[0].ich.erstesItemId), siege = x.filter((s) => s.sieg).length; return <Zeile key={id} vorn={<img class="portrait" src={`https://ddragon.leagueoflegends.com/cdn/${d.version}/img/item/${id}.png`} alt="" width="48" height="48" />} titel={d.items[id]?.[0] ?? `Item ${id}`} unter={`${mehrzahl(x.length, 'Spiel', 'Spiele')}, fertig nach ${dauer(min(x.map((s) => s.ich.erstesItem!)))}`} hinten={<b class="zahlen">{x.length >= 5 ? prozent(siege / x.length) : `${siege} S / ${x.length - siege} N`}</b>} />; })}</div></Block>; })}
  </Seite>;
}

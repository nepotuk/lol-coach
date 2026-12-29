// Coach Score auf der Spielseite. Eigenes Modul zum Testen: Geht darin etwas schief, verschwindet nur diese Karte, der Rest der Seite bleibt.
import { Component, type ComponentChildren } from 'preact';
import { ROLLEN_NAME, type Spiel } from '../kern/typen.ts';
import { GROESSE_NAME, werteSpieler, type Note } from '../kern/wertung.ts';
import { zahl } from '../kern/format.ts';
import { champName, wertungDaten } from './zustand.ts';
import { Karte, Portrait } from './teile.tsx';

class Grenze extends Component<{ children: ComponentChildren }, { kaputt: boolean }> {
  state = { kaputt: false };
  static getDerivedStateFromError() { return { kaputt: true }; }
  componentDidCatch(e: unknown) { console.warn(e); }
  render() { return this.state.kaputt ? null : this.props.children; }
}
const Team = ({ titel, k, l }: { titel: string; k: string; l: Note[] }) => <div class="noten"><h3 class={k}>{titel}</h3><ul>{l.map((n) => <li key={n.rolle} class={n.ich ? 'ich' : ''}><Portrait id={n.champ} /><span><b>{champName(n.champ)}{n.ich && <em>(du)</em>}</b><small class="leise">{ROLLEN_NAME[n.rolle]}</small><i class={`rbalken ${n.wir ? 'wir' : 'sie'}`} aria-hidden="true"><i style={{ '--breit': n.note / 10 } as any} /></i></span>{n.auszeichnung && <i class="auszeichnung">{n.auszeichnung}</i>}<b class="zahlen">{zahl(n.note, 1)}</b></li>)}</ul></div>;
function Innen({ s }: { s: Spiel }) {
  const w = werteSpieler(s, wertungDaten.value); if (!w) return null;
  const rang = wertungDaten.value?.herkunft?.rang; const nach = (wir: boolean) => w.alle.filter((n) => n.wir === wir).sort((a, b) => b.note - a.note);
  return <Karte k="wertung"><div class="wertungkopf"><b class="zahlen">{zahl(w.ich.note, 1)}</b><span><b>Coach Score</b><small class="leise">{`Platz ${w.platz} von 10 in diesem Spiel`}</small></span>{w.ich.auszeichnung && <i class="auszeichnung">{w.ich.auszeichnung}</i>}</div>
    {w.gut.length + w.schlecht.length > 0 && <ul class="gruende">{w.gut.map((g) => <li key={g} class="gut">{GROESSE_NAME[g][0]}</li>)}{w.schlecht.map((g) => <li key={g} class="schlecht">{GROESSE_NAME[g][1]}</li>)}</ul>}
    <details><summary>Alle 10 Spieler</summary><Team titel="Siegerteam" k="gut" l={nach(s.sieg)} /><Team titel="Verliererteam" k="schlecht" l={nach(!s.sieg)} /><p class="leise">{rang ? `7,0 heißt: besser als 70 % der Spieler auf dieser Rolle. Verglichen mit Ranked-Spielen in ${rang}.` : '7,0 heißt: besser als 70 % der Spieler auf dieser Rolle.'}</p></details></Karte>;
}
export const CoachScore = ({ s }: { s: Spiel }) => <Grenze key={s.id}><Innen s={s} /></Grenze>;

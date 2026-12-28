// Schnellstart: alles, was man in den ersten Minuten wissen muss, in einem Block. Startkauf, Fähigkeiten, Combos, die nächsten Items.
// Riot verlangt mehrere Möglichkeiten mit Grund: Deshalb steht beim Start dabei, wie oft etwas gekauft wird, und eine zweite Wahl, wenn es eine gibt.
import type { Champion, Rolle } from '../../kern/typen.ts';
import type { StartKauf, Woher } from '../../kern/weg.ts';
import { prozent } from '../../kern/format.ts';
import { wissen } from '../../kern/wissen.ts';
import { bauFuer, wegFuer } from '../zustand.ts';
import { Block, Icon } from '../teile.tsx';
import { BauLeiste, BauSatz } from './bau.tsx';
import { ItemBild, useItems } from './items.tsx';
import { Folge, FolgeHinweis } from './zusammenspiel.tsx';

const WOHER: Record<Woher, string> = { rang: 'Gezählt, was Spieler in diesem Rang am häufigsten machen. Andere Items stehen weiter unten.', hoch: 'Gezählt, was Spieler am häufigsten machen, auch in höheren Rängen. Andere Items stehen weiter unten.', eigen: 'Aus deinen eigenen Spielen. Andere Items stehen weiter unten.' };
const Fehlt = () => <p class="leise">Dazu gibt es noch nicht genug gezählte Spiele.</p>;
export function Schnellstart({ c, r }: { c: Champion; r: Rolle }) {
  const d = useItems(), { b } = bauFuer(c.id, r), weg = wegFuer(c.id, r, b), w = wissen(c.id); if (!d) return null;
  const starts = (weg?.starts ?? []).filter((s) => s.ids.every((i) => d.items[i])), danach = (weg?.schritte ?? []).filter((s) => s.art === 'schuhe' || s.art === 'item').flatMap((s) => s.ids).filter((i) => d.items[i]);
  const kauf = (s: StartKauf, i: number) => { const l = [...new Set(s.ids)].map((id): [number, number] => [id, s.ids.filter((x) => x === id).length]); return <div class={`startkauf${i ? ' zweite' : ''}`} key={s.ids.join()}>
    <span class="startbilder">{l.map(([id, n]) => <span key={id}><ItemBild id={id} />{n > 1 && <em aria-hidden="true">{n}</em>}</span>)}</span>
    <span class="zeilentext">{i > 0 && <span class="kaufplatz">Oder</span>}<b>{l.map(([id, n], j) => <>{j > 0 && ' + '}{n > 1 && `${n} × `}{d.items[id].name}</>)}</b><span class="leise">{`In ${prozent(s.anteil, 0)} der Spiele`}</span></span></div>; };
  return <Block titel="Schnellstart"><BauLeiste c={c} r={r} kurz />
    <ol class="karte schnellstart">
      <li><h3>Das kaufst du zuerst</h3>{starts.length ? starts.map(kauf) : <Fehlt />}</li>
      <li><h3>Diese Fähigkeiten nimmst du</h3>{weg?.erste || weg?.voll ? <div class="tastenplan">
        {weg.erste && <div><span class="leise">Level 1, 2, 3</span><Folge f={[...weg.erste].join(' ')} /></div>}
        {weg.voll && <div><span class="leise">Zuerst ausbauen</span><Folge f={[...weg.voll].join(' ')} /></div>}</div> : <Fehlt />}</li>
      {w && <li><h3>So kombinierst du sie</h3><div class="folgen"><div><span class="leise">Kurz rein und wieder raus</span><Folge f={w.kurz} /></div><div><span class="leise">Wenn du alles bereit hast</span><Folge f={w.voll} /></div></div><FolgeHinweis id={c.id} f={`${w.kurz} ${w.voll}`} /></li>}
      {danach.length > 0 && <li><h3>Das kaufst du danach</h3><ol class="danach">{danach.map((id, i) => <li key={id}><ItemBild id={id} />{i > 0 && <Icon n="vor" />}<span>{d.items[id].name}</span></li>)}</ol></li>}
    </ol>
    {weg && <p class="leise">{WOHER[weg.woher]}</p>}<BauSatz c={c} r={r} /></Block>;
}

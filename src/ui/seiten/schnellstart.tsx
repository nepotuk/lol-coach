// Schnellstart: alles, was man in den ersten Minuten wissen muss, in einem Block. Build, Fähigkeiten, Combos.
import type { Champion, Rolle } from '../../kern/typen.ts';
import type { Woher } from '../../kern/weg.ts';
import { wissen } from '../../kern/wissen.ts';
import { bauFuer, wegFuer, zeigtHerkunft } from '../zustand.ts';
import { Block } from '../teile.tsx';
import { BauItems, BauLeiste, BauSatz } from './bau.tsx';
import { Anders, Kaufschritte, useEmpfehlung, Varianten } from './build.tsx';
import { Folge, FolgeHinweis } from './zusammenspiel.tsx';

const WOHER: Record<Woher, string> = { rang: 'Gezählt, was Spieler in diesem Rang am häufigsten machen.', hoch: 'Gezählt, was Spieler am häufigsten machen, auch in höheren Rängen.', eigen: 'Aus deinen eigenen Spielen.' };
const Fehlt = () => <p class="leise">Dazu gibt es noch nicht genug gezählte Spiele.</p>;
export function Schnellstart({ c, r }: { c: Champion; r: Rolle }) {
  const { b } = bauFuer(c.id, r), weg = wegFuer(c.id, r, b), w = wissen(c.id), e = useEmpfehlung(c.id, r, []), leer = !weg && (!e || e.quelle === 'ohne');
  return <><Block titel="Schnellstart"><BauLeiste c={c} r={r} kurz />
    {leer ? <BauItems c={c} r={r} titel="Dein Build" /> : <>{e && <Varianten id={c.id} r={r} e={e} />}<Kaufschritte c={c} r={r} e={e} /><Anders c={c} r={r} e={e} /></>}
    <ol class="karte schnellstart">
      <li><h3>Diese Fähigkeiten nimmst du</h3>{weg?.erste || weg?.voll ? <div class="tastenplan">
        {weg.erste && <div><span class="leise">Level 1, 2, 3</span><Folge f={[...weg.erste].join(' ')} /></div>}
        {weg.voll && <div><span class="leise">Zuerst ausbauen</span><Folge f={[...weg.voll].join(' ')} /></div>}</div> : <Fehlt />}</li>
      {w && <li><h3>So kombinierst du sie</h3><div class="folgen"><div><span class="leise">Kurz rein und wieder raus</span><Folge f={w.kurz} /></div><div><span class="leise">Wenn du alles bereit hast</span><Folge f={w.voll} /></div></div><FolgeHinweis id={c.id} f={`${w.kurz} ${w.voll}`} /></li>}
    </ol>
    {weg && zeigtHerkunft.value && <p class="leise">{WOHER[weg.woher]}</p>}<BauSatz c={c} r={r} /></Block></>;
}

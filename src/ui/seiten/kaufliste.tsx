// Matchplan, Reiter „Build“: erst die Gegner, dann die Wahl des Builds, die Kaufliste in Schritten und die Fähigkeiten.
import type { Champion, Rolle } from '../../kern/typen.ts';
import type { Empfehlung } from '../../kern/empfehlung.ts';
import { bauFuer, wegFuer } from '../zustand.ts';
import { Block, Karte } from '../teile.tsx';
import { BauItems, BauLeiste, BauSatz } from './bau.tsx';
import { GegnerCheck, Kaufschritte, Varianten } from './build.tsx';

export function Kaufliste({ c, r, e, lane }: { c: Champion; r: Rolle; e: Empfehlung | null; lane?: string }) {
  const { b } = bauFuer(c.id, r), weg = wegFuer(c.id, r, b), leer = !weg && (!e || e.quelle === 'ohne');
  return <>
    {e && <GegnerCheck check={e.check} lane={lane} />}
    {leer ? <><BauLeiste c={c} r={r} kurz /><BauItems c={c} r={r} titel="Dein Build" /></> : <Block titel="Dein Build"><BauLeiste c={c} r={r} kurz />{e && <Varianten id={c.id} r={r} e={e} />}<Kaufschritte c={c} r={r} e={e} /><BauSatz c={c} r={r} /></Block>}
    {weg?.voll && <Karte k="tastenweg"><b>Diese Fähigkeiten zuerst erhöhen</b><div class="tastenreihe">{[...weg.voll].map((x, i) => <span key={x}>{i > 0 && <i aria-hidden="true">›</i>}<span class="taste">{x}</span></span>)}</div></Karte>}</>;
}

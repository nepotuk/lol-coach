// Nach dem Spiel: Was stand im Plan, und was ist daraus geworden?
import type { Spiel } from '../../kern/typen.ts';
import { planZu, vergleiche } from '../../kern/plan.ts';
import { zielStand, zielText } from '../../kern/muster.ts';
import { liste, mehrzahl, minute, prozent, zahl } from '../../kern/format.ts';
import { champName, plaene, ziele } from '../zustand.ts';
import { Block, Icon, Liste, Portrait, T, Zeile } from '../teile.tsx';
import { ItemBild, useItems } from './items.tsx';

/** Der Plan merkt sich die Gründe als Satz über die Gegner. Hier stehen sie kurz hinter „Hilft gegen“. */
const GEGEN: Record<string, string> = { 'Viel physischer Schaden': 'physischen Schaden', 'Viel magischer Schaden': 'magischen Schaden', 'Heilt sich oder andere stark': 'Heilung', 'Halten viel aus': 'Tanks', 'Nutzen Schilde': 'Schilde', 'Können dich sehr schnell töten': 'Assassinen', 'Viele Betäubungen und Stopps': 'Betäubungen' };
const Zeichen = ({ gut }: { gut: boolean }) => <span class={`ampel ${gut ? 'gut' : ''}`} aria-hidden="true"><Icon n={gut ? 'haken' : 'kreuz'} /></span>;
export function PlanRueckblick({ s, ohneTitel }: { s: Spiel; ohneTitel?: boolean }) {
  const d = useItems(), p = planZu(s, plaene.value); if (!p) return null;
  const e = vergleiche(p, s), z = ziele.value.filter((x) => x.rolle === s.rolle && s.start >= x.ab && (!x.beendet || s.start < x.beendet)).sort((a, b) => b.ab - a.ab)[0], ziel = z && zielStand(z, [s]).spiele[0]?.geschafft, name = (id: number) => d?.items[id]?.name;
  const gold = e.gold15 == null ? null : e.gold15 > 0 ? `Bei Minute 15 hattest du ${zahl(e.gold15)} Gold mehr.` : e.gold15 < 0 ? `Bei Minute 15 hattest du ${zahl(-e.gold15)} Gold weniger.` : 'Bei Minute 15 wart ihr gleich auf.';
  const erwartet = p.duell && !e.gegnerAnders ? `Vorher: ${champName(p.champ)} gewinnt ${prozent(p.duell.quote, 0)} von ${mehrzahl(p.duell.spiele, 'Spiel', 'Spielen')}.` : null;
  return <Block titel={ohneTitel ? undefined : 'Dein Plan und was daraus wurde'}><Liste>
    {s.gegner && (gold || erwartet || e.gegnerAnders) && <Zeile vorn={<Portrait id={s.gegner.champ} />} titel={`Duell gegen ${champName(s.gegner.champ)}`} unter={<>{e.gegnerAnders && p.gegner && <span>{`Dein Plan war gegen ${champName(p.gegner)}, gespielt hast du gegen ${champName(e.gegnerAnders)}.`} </span>}{erwartet && <span>{erwartet} </span>}{gold && <span>{gold}</span>}</>} />}
    {z && ziel != null && <Zeile vorn={<Zeichen gut={ziel} />} titel={ziel ? 'Ziel geschafft' : 'Ziel nicht geschafft'} unter={<T t={zielText(z)} />} />}
    {e.gekauft.map((i) => name(i.id) && <Zeile key={i.id} vorn={<ItemBild id={i.id} />} titel={name(i.id)} unter={i.gruende.length ? `Gekauft bei ${minute(i.sek)}. Hilft gegen ${liste(i.gruende.map((g) => GEGEN[g] ?? g))}` : `Gekauft bei ${minute(i.sek)}`} hinten={<Icon n="haken" />} />)}
    {e.offen?.map((i) => name(i.id) && <Zeile key={i.id} vorn={<ItemBild id={i.id} />} titel={name(i.id)} unter={i.gruende.length ? `Nicht gekauft. Hilft gegen ${liste(i.gruende.map((g) => GEGEN[g] ?? g))}` : 'Nicht gekauft'} />)}
  </Liste>{!!e.offen?.length && <p class="leise">Du musst nicht alles kaufen. Die Vorschläge zeigen nur, was gegen dieses Team gepasst hätte.</p>}</Block>;
}

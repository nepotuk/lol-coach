// Der Build als Kaufliste: Start, erstes Zurückgehen, Schuhe, drei feste Items, danach Auswahl mit Grund.
// Riot verlangt mehrere Möglichkeiten mit Begründung. Die festen Schritte sind deshalb nur, was am häufigsten gekauft wird, mit Alternativen dahinter.
import type { ComponentChildren } from 'preact';
import type { Champion, Rolle } from '../../kern/typen.ts';
import { BAU } from '../../kern/bau.ts';
import type { Schritt } from '../../kern/weg.ts';
import type { Vorschlag } from '../../kern/vorspiel.ts';
import { liste, zahl } from '../../kern/format.ts';
import { bauFuer, champName, itemArt, wegFuer } from '../zustand.ts';
import { Block, Karte, Klapp } from '../teile.tsx';
import { BauItems, BauLeiste, BauSatz } from './bau.tsx';
import { ItemBild, ItemText, useItems } from './items.tsx';

const TITEL: Record<Schritt['art'], string> = { start: 'Am Anfang', rueck: 'Beim ersten Zurückgehen', schuhe: 'Schuhe', item: 'Item' };
export function Kaufliste({ c, r, v }: { c: Champion; r: Rolle; v: Vorschlag[] }) {
  const d = useItems(), { b } = bauFuer(c.id, r), weg = wegFuer(c.id, r, b); if (!d) return null;
  const schritte = (weg?.schritte ?? []).map((s) => ({ ...s, ids: s.ids.filter((i) => d.items[i]) })).filter((s) => s.ids.length), fest = new Set(schritte.filter((s) => s.art !== 'rueck').flatMap((s) => s.ids)), schuh = (i: number) => itemArt(i) === 'B';
  const grund = (x: Vorschlag) => liste(x.gruende.map((g) => g.text)), wer = (x: Vorschlag) => <ul class="punkte">{x.gruende.map((g) => <li key={g.bedarf}>{g.text}: {liste(g.wer.map(champName))}</li>)}</ul>;
  const andere = v.filter((x) => schuh(x.id) && !fest.has(x.id)).slice(0, 1), passend = v.filter((x) => !schuh(x.id) && !fest.has(x.id)).slice(0, 3), oft = (weg?.danach ?? []).filter((i) => d.items[i] && !passend.some((x) => x.id === i)).slice(0, 3 - passend.length);
  const zeile = (id: number, unter: ComponentChildren, mehr?: ComponentChildren, schritt?: ComponentChildren) => d.items[id] && <Klapp key={id} kopf={<><ItemBild id={id} /><span class="zeilentext">{schritt && <span class="kaufplatz">{schritt}</span>}<span class="zeilentitel">{d.items[id].name}</span><span class="leise">{unter}</span></span></>}>{mehr}<ItemText i={d.items[id]} /></Klapp>;
  const gold = (id: number) => <>{zahl(d.items[id].gold)} Gold</>, mal = (ids: number[]) => [...new Set(ids)].map((i): [number, number] => [i, ids.filter((x) => x === i).length]);
  const kopf = (s: Schritt) => <>{TITEL[s.art]}{s.nr && ` ${s.nr}`}{s.sek && s.art === 'item' && <span class="leise">etwa Minute {Math.round(s.sek / 60)}</span>}</>;
  /** Was man zusammen kauft, steht in einer Zeile */
  const paket = (s: Schritt) => { const l = mal(s.ids); return l.length < 2 ? zeile(l[0][0], gold(l[0][0]), undefined, kopf(s)) : <Klapp key={s.art} kopf={<><span class="kaufbilder">{l.map(([id]) => <ItemBild key={id} id={id} />)}</span><span class="zeilentext"><span class="kaufplatz">{kopf(s)}</span><span class="zeilentitel">{l.map(([id, n], i) => <>{i > 0 && ' + '}{n > 1 && `${n} × `}{d.items[id].name}</>)}</span><span class="leise">{zahl(s.ids.reduce((a, id) => a + d.items[id].gold, 0))} Gold</span></span></>}>{l.map(([id]) => <div key={id}><b>{d.items[id].name}</b><ItemText i={d.items[id]} /></div>)}</Klapp>; };
  return <><BauLeiste c={c} r={r} kurz />
    {weg?.voll && <Karte k="tastenweg"><b>Diese Fähigkeiten zuerst erhöhen</b><div class="tastenreihe">{[...weg.voll].map((x, i) => <span key={x}>{i > 0 && <i aria-hidden="true">›</i>}<span class="taste">{x}</span></span>)}</div></Karte>}
    {schritte.length ? <Block titel="Deine Kaufliste"><div class="karte liste kaufliste">{schritte.flatMap((s) => [paket(s), ...(s.art === 'schuhe' ? andere.map((x) => zeile(x.id, grund(x), wer(x), 'Oder diese Schuhe')) : [])])}</div>
      <p class="leise">{weg!.woher === 'eigen' ? 'So hast du ihn selbst bisher gebaut.' : weg!.woher === 'hoch' ? 'In deinem Rang wird das selten gespielt. Hier zählen auch höhere Ränge mit.' : 'So kaufen Spieler in deinem Rang am häufigsten ein.'}</p></Block>
      : <BauItems c={c} r={r} titel={`Oft gebaut mit ${BAU[b].name}`} />}
    {(passend.length > 0 || oft.length > 0) && <Block titel={schritte.length ? 'Danach passt eins davon' : 'Gegen dieses Team'}><div class="karte liste">{passend.map((x) => zeile(x.id, grund(x), wer(x)))}{oft.map((i) => zeile(i, weg!.woher === 'eigen' ? 'Hast du schon öfter gebaut' : <>Oft gebaut mit {BAU[b].name}</>))}</div></Block>}
    {!schritte.length && andere.length > 0 && <Block titel="Passende Schuhe"><div class="karte liste">{andere.map((x) => zeile(x.id, grund(x), wer(x)))}</div></Block>}
    <BauSatz c={c} r={r} /></>;
}

// AP, AD oder Tank: Hier wählt man, wie man den Champion baut. Items, Duell und Spielweise richten sich danach.
import { BAU, type Bau } from '../../kern/bau.ts';
import type { Champion, Rolle } from '../../kern/typen.ts';
import { mehrzahl, prozent } from '../../kern/format.ts';
import { neueWege, bauFuer, setzeBau } from '../zustand.ts';
import { Block, Karte, Klapp, Unsicher, Wahl } from '../teile.tsx';
import { ItemBild, ItemText, useItems } from './items.tsx';

/** `kurz` lässt den Satz zum Build weg. Er steht dann an anderer Stelle als `BauSatz`. */
export function BauLeiste({ c, r, kurz = false }: { c: Champion; r: Rolle; kurz?: boolean }) {
  const { liste, b, ueblich } = bauFuer(c.id, r); if (liste.length < 2) return null;
  return <div class="bauwahl"><b>Wie baust du {c.name}?</b><Wahl name="Build" wert={b} setze={(x: Bau) => void setzeBau(c.id, r, x)} werte={liste.map((x): [Bau, string] => [x.b, BAU[x.b].name])} />{neueWege.value && <p class="leise">{b === ueblich ? 'Nicht sicher? Lass es so. Das ist der übliche Weg.' : `Nicht sicher? Üblich ist ${BAU[ueblich].name}.`}</p>}{!kurz && <BauSatz c={c} r={r} />}</div>;
}
export function BauSatz({ c, r }: { c: Champion; r: Rolle }) {
  const { b, eigener, anteil, selten } = bauFuer(c.id, r);
  return <p class="leise">{BAU[b].was}{anteil != null && (anteil > 0.95 ? ' Fast alle spielen ihn so.' : ` ${prozent(anteil, 0)} spielen ihn so.`)}{selten && ' Das wird gerade kaum gespielt.'}{eigener === b && ' So hast du ihn zuletzt gebaut.'}{anteil != null && anteil < 0.5 && ' Siegquote und Konter sind über alle Bauweisen gezählt.'}</p>;
}
/** Die häufigsten Items dieses Builds aus gezählten Spielen. Bewusst nur Häufigkeit, keine Siegquote je Item. */
export function BauItems({ c, r, titel }: { c: Champion; r: Rolle; titel: string }) {
  const { b, zahl, gezaehlt, rang, gebaut, eigene } = bauFuer(c.id, r), d = useItems(); if (!d) return null;
  if (!zahl) return <Block titel={titel}><Karte><p>{gezaehlt ? `${c.name} mit ${BAU[b].name} wird zu selten gespielt. Dafür gibt es noch keine gezählten Items.` : 'Die App zählt gerade, welche Items am häufigsten gebaut werden. Sie stehen nach der nächsten Zählung hier.'}</p></Karte>
    {gebaut.length > 0 && <><h3>Das hast du damit gebaut</h3><div class="karte liste">{gebaut.filter(([i]) => d.items[i]).map(([id, n]) => <Klapp key={id} kopf={<><ItemBild id={id} /><span class="zeilentext"><span class="zeilentitel">{d.items[id].name}</span><span class="leise">In {n} von {mehrzahl(eigene, 'Spiel', 'Spielen')}</span></span></>}><ItemText i={d.items[id]} /></Klapp>)}</div></>}</Block>;
  const l = [...zahl.items.slice(0, 5), ...zahl.schuhe.slice(0, 1)].filter(([i]) => d.items[i]);
  return <Block titel={titel}><div class="karte liste">{l.map(([id, n]) => <Klapp key={id} kopf={<><ItemBild id={id} /><span class="zeilentext"><span class="zeilentitel">{d.items[id].name}</span><span class="leise">In {prozent(n / zahl.spiele, 0)} der Spiele</span></span></>}><ItemText i={d.items[id]} /></Klapp>)}</div>
    <p class="leise">Gezählt am Ende von {mehrzahl(zahl.spiele, 'Spiel', 'Spielen')} mit {BAU[b].name}{rang ? ` (${rang})` : ''}, ab zwei fertigen Items. Davon gewonnen: {prozent(zahl.siege / zahl.spiele, 0)}{zahl.spiele < 100 && <Unsicher />}</p></Block>;
}

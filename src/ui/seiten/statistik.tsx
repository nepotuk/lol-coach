// Statistiken: Nachschlagen für alle. Funktioniert sofort, auch ohne eigene Spiele. Nur die Champion-Zahlen richten sich nach dem Rang.
import { ROLLEN_NAME } from '../../kern/typen.ts';
import { killerBild } from '../../kern/nachspiel.ts';
import { mehrzahl, prozent } from '../../kern/format.ts';
import { champName, rolle, spiele } from '../zustand.ts';
import { ROLLEN_ICON, ROLLEN_KURZ } from '../taktik.tsx';
import { Block, Icon, Karte, Portrait, Seite } from '../teile.tsx';
import { RangZeile } from './wissen.tsx';
import { metaRolle } from './champions.tsx';
import { womitName } from './nachspiel.tsx';
import { Kacheln } from './start.tsx';

/** Aus den eigenen Spielen: wer vor den Toden den meisten Schaden gemacht hat. Erscheint, sobald es Schadenslisten gibt. */
function WerDichBesiegt() {
  const r = rolle.value, b = r && killerBild(spiele.value.filter((s) => s.rolle === r)); if (!r || !b) return null;
  const [erste] = b.rollen, meiste = b.rollen[0].n;
  return <Block titel="Wer dich besiegt"><Karte k="killer"><p class="aussage">{`${erste.n} von ${b.tode} Toden durch ${{ TOP: 'den Toplaner', JUNGLE: 'den Jungler', MIDDLE: 'den Midlaner', BOTTOM: 'den ADC', UTILITY: 'den Support' }[erste.rolle]}`}</p>
    <ul class="killerrollen">{b.rollen.map((x) => <li key={x.rolle}><Icon n={ROLLEN_ICON[x.rolle]} /><span>{ROLLEN_KURZ[x.rolle]}</span><i aria-hidden="true"><i style={{ '--anteil': x.n / meiste } as any} /></i><b class="zahlen">{prozent(x.n / b.tode)}</b></li>)}</ul>
    <ul class="duoliste">{b.champs.slice(0, 3).map((c) => { const w = womitName(c); return <li key={c.champ}><Portrait id={c.champ} /><span class="zeilentext"><b>{champName(c.champ)}</b>{w && <span class="leise">{`Vor allem ${w}`}</span>}</span><b class="zahlen">{`${c.n}-mal`}</b></li>; })}</ul>
    <p class="leise">{`Wer dir vor deinem Tod am meisten Schaden gemacht hat, aus ${mehrzahl(b.spiele, 'Spiel', 'Spielen')} als ${ROLLEN_NAME[r]}.`}</p></Karte></Block>;
}
export const Statistik = () => <Seite titel="Statistiken"><RangZeile r={metaRolle.value} /><Kacheln gruppe="statistik" /><WerDichBesiegt /></Seite>;

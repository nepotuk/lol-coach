import { ROLLEN_NAME } from '../../kern/typen.ts';
import { KENNZAHLEN } from '../../kern/kennzahlen.ts';
import { woche, type Wechsel } from '../../kern/woche.ts';
import { datum, mehrzahl } from '../../kern/format.ts';
import { spiele } from '../zustand.ts';
import { Block, Icon, Karte, Leer, Liste, Seite, Zeile } from '../teile.tsx';
import { ZielKarte } from './heute.tsx';

const Wert = ({ w, gut }: { w: Wechsel; gut: boolean }) => { const k = KENNZAHLEN[w.id]; return <Karte k={gut ? 'lob' : 'lob mies'}><Icon n={gut ? 'haken' : 'warnung'} /><div><b>{k.name}</b><p>Diese Woche {k.zeige(w.jetzt)}, davor {k.zeige(w.vorher)}.</p></div></Karte>; };
export function WochenSeite() {
  const w = woche(spiele.value), letztes = spiele.value[0];
  if (!w.spiele.length) return <Seite titel="Woche"><Leer titel="Diese Woche noch kein Spiel" icon="kalender"><p>{letztes ? `Dein letztes Spiel war am ${datum(letztes.start)}. Der Rückblick füllt sich, sobald du wieder spielst.` : 'Sobald Spiele da sind, siehst du hier, was besser und was schlechter wurde.'}</p></Leer></Seite>;
  return <Seite titel="Woche" unter="Die letzten 7 Tage, verglichen mit den 7 Tagen davor.">
    <Block titel="Spiele"><Liste><Zeile titel="Diese Woche" unter={mehrzahl(w.spiele.length, 'Spiel', 'Spiele')} hinten={<b class="zahlen">{w.siege} S / {w.spiele.length - w.siege} N</b>} /><Zeile titel="Woche davor" unter={mehrzahl(w.davor, 'Spiel', 'Spiele')} hinten={<b class="zahlen">{w.davor ? `${w.davorSiege} S / ${w.davor - w.davorSiege} N` : '–'}</b>} /></Liste></Block>
    {w.zuWenig ? <Block titel="Vergleich"><Karte><p>Für einen Vergleich als {ROLLEN_NAME[w.rolle!]} braucht es in beiden Wochen mindestens 3 Spiele auf dieser Lane.</p></Karte></Block>
      : <><Block titel="Das wurde besser">{w.besser ? <Wert w={w.besser} gut /> : <Karte><p>Nichts ist deutlich besser geworden.</p></Karte>}</Block><Block titel="Das wurde schlechter">{w.schlechter ? <Wert w={w.schlechter} gut={false} /> : <Karte><p>Nichts ist deutlich schlechter geworden. Gut so!</p></Karte>}</Block><p class="leise">Verglichen als {ROLLEN_NAME[w.rolle!]}, deiner häufigsten Lane in dieser Woche.</p></>}
    <ZielKarte />
  </Seite>;
}

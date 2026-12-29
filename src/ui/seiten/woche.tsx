import { ROLLEN_NAME } from '../../kern/typen.ts';
import { KENNZAHLEN, sag } from '../../kern/kennzahlen.ts';
import { woche, type Wechsel } from '../../kern/woche.ts';
import { datum } from '../../kern/format.ts';
import { spiele } from '../zustand.ts';
import { Bilanz, Block, Icon, Karte, Leer, Liste, Seite, Zeile } from '../teile.tsx';
import { Siege, SiegeLegende, Vergleich } from '../balken.tsx';
import { ZielKarte } from './heute.tsx';

const Wert = ({ w, gut }: { w: Wechsel; gut: boolean }) => { const k = KENNZAHLEN[w.id]; return <Karte k={gut ? 'lob' : 'lob mies'}><Icon n={gut ? 'haken' : 'warnung'} /><div><Vergleich ich="Diese Woche" andere="Woche davor" reihen={[{ name: k.name, ich: w.jetzt, andere: w.vorher, zeige: (n) => sag(k, n), besser: k.besser }]} /></div></Karte>; };
export function WochenSeite() {
  const w = woche(spiele.value), letztes = spiele.value[0];
  if (!w.spiele.length) return <Seite titel="Woche" zurueck={['fortschritt', 'Fortschritt']}><Leer titel="Diese Woche noch kein Spiel" icon="kalender"><p>{letztes ? `Dein letztes Spiel war am ${datum(letztes.start)}. Der Rückblick füllt sich, sobald du wieder spielst.` : 'Sobald Spiele da sind, siehst du hier, was besser und was schlechter wurde.'}</p></Leer></Seite>;
  return <Seite titel="Woche" zurueck={['fortschritt', 'Fortschritt']} unter="Die letzten 7 Tage, verglichen mit den 7 Tagen davor.">
    <Block titel="Spiele"><SiegeLegende laenge /><Liste><Zeile titel="Diese Woche" unter={<Siege siege={w.siege} spiele={w.spiele.length} max={Math.max(w.spiele.length, w.davor)} />} hinten={<Bilanz siege={w.siege} spiele={w.spiele.length} />} /><Zeile titel="Woche davor" unter={w.davor > 0 && <Siege siege={w.davorSiege} spiele={w.davor} max={Math.max(w.spiele.length, w.davor)} />} hinten={w.davor ? <Bilanz siege={w.davorSiege} spiele={w.davor} /> : <span class="leise">Kein Spiel</span>} /></Liste></Block>
    {w.zuWenig ? <Block titel="Vergleich"><Karte><p>Für einen Vergleich als {ROLLEN_NAME[w.rolle!]} braucht es in beiden Wochen mindestens 3 Spiele auf dieser Lane.</p></Karte></Block>
      : <><Block titel="Das wurde besser"><p class="leise">Hier zählen nur deine Spiele als {ROLLEN_NAME[w.rolle!]}, deiner häufigsten Rolle in dieser Woche.</p>{w.besser ? <Wert w={w.besser} gut /> : <Karte><p>Nichts ist deutlich besser geworden.</p></Karte>}</Block><Block titel="Das wurde schlechter">{w.schlechter ? <Wert w={w.schlechter} gut={false} /> : <Karte><p>Nichts ist deutlich schlechter geworden. Gut so!</p></Karte>}</Block></>}
    <ZielKarte />
  </Seite>;
}

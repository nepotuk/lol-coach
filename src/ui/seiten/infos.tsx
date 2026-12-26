// Infos: Nachschlagen und Hilfe. Funktioniert sofort, auch ohne eigene Spiele. Nur die Champion-Zahlen richten sich nach dem Rang.
import { Block, Icon, Liste, Seite, Zeile } from '../teile.tsx';
import { RangZeile } from './wissen.tsx';
import { metaRolle } from './champions.tsx';
import { Kacheln } from './start.tsx';

export const Infos = () => <Seite titel="Infos"><RangZeile r={metaRolle.value} /><Kacheln gruppe="infos" /></Seite>;

const Bild = ({ n }: { n: Parameters<typeof Icon>[0]['n'] }) => <span class="symbol"><Icon n={n} /></span>;
export const Hilfe = () => <Seite titel="Hilfe">
  <Block titel="Verstehen"><Liste><Zeile href="#/glossar" vorn={<Bild n="karten" />} titel="Glossar" unter="Alle Begriffe einfach erklärt" /></Liste></Block>
  <Block titel="Etwas klappt nicht"><Liste>
    <Zeile href="#/feedback" vorn={<Bild n="stift" />} titel="Rückmeldung" unter="Fehler melden oder etwas wünschen" />
    <Zeile href="#/einrichtung" vorn={<Bild n="regler" />} titel="Einrichtung" unter="Verbindung prüfen oder neu verbinden" />
    <Zeile href="#/iphone" vorn={<Bild n="blitz" />} titel="iPhone mit Scriptable" unter="App im Vollbild, Widget und Kamera" /></Liste></Block>
</Seite>;

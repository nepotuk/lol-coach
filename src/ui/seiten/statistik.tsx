// Statistiken: Nachschlagen für alle. Funktioniert sofort, auch ohne eigene Spiele. Nur die Champion-Zahlen richten sich nach dem Rang.
import { Seite } from '../teile.tsx';
import { RangZeile } from './wissen.tsx';
import { metaRolle } from './champions.tsx';
import { Kacheln } from './start.tsx';

export const Statistik = () => <Seite titel="Statistiken"><RangZeile r={metaRolle.value} /><Kacheln gruppe="statistik" /></Seite>;

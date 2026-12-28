// Die großen Symbole der Bereiche. Aufbau wie bei Apples App-Symbolen: gefüllte Formen in zwei Ebenen, hinten durchscheinend, vorn satt mit einer Lichtkante.
import type { ComponentChildren } from 'preact';

const H = ({ d }: { d: string }) => <path class="s-hinten" d={d} />, V = ({ d }: { d: string }) => <path class="s-vorn" d={d} />, L = ({ d }: { d: string }) => <path class="s-licht" d={d} />, S = ({ d, b = 5.5 }: { d: string; b?: number }) => <path class="s-strich" d={d} stroke-width={b} />, A = ({ d, b = 4.5 }: { d: string; b?: number }) => <path class="s-ausschnitt" d={d} stroke-width={b} />;
const stab = (x: number, y: number, w: number, h: number, r = Math.min(w, h) / 2) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1-${r} ${r}h-${w - 2 * r}a${r} ${r} 0 0 1-${r}-${r}v-${h - 2 * r}a${r} ${r} 0 0 1 ${r}-${r}Z`;
const kreis = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0-${2 * r} 0Z`;
/** Zahnrad mit acht runden Zähnen */
const RAD = (() => { const p: string[] = []; for (let i = 0; i < 8; i++) for (const [w, r] of [[-15, 21], [-9.5, 28], [9.5, 28], [15, 21]]) { const a = ((i * 45 + w) * Math.PI) / 180; p.push(`${(32 + r * Math.cos(a)).toFixed(1)} ${(32 + r * Math.sin(a)).toFixed(1)}`); } return `M${p.join('L')}Z`; })();

const BILDER = {
  buch: <><H d="M35 15c6-5 14-6.500 23-5.500 1.500.2 2.500 1.200 2.500 2.700v34.300c0 1.700-1.300 2.700-3 2.600-8.500-.6-16 1-22.500 6.400Z" /><V d="M29 15C23 10 15 8.500 6 9.500c-1.500.2-2.500 1.200-2.500 2.700v34.300c0 1.700 1.300 2.700 3 2.600 8.500-.6 16 1 22.500 6.400Z" /><V d="M43 7h9.500v21l-4.750-4.500L43 28Z" /><L d="M8 15.500c5-.3 9.500.6 13.500 2.800v2.700c-4-2.200-8.500-3.100-13.500-2.800Z" /></>,
  meta: <><H d="M10 9l9.500 7L32 3l12.500 13L54 9l-4 19H14Z" /><path class="s-vorn" fill-rule="evenodd" d="M32 21C18 21 11 29 11 40v11c0 4 2.500 6.500 6 7.300l9 2V47l-6.500-4.500v-5L32 41l12.500-3.500v5L38 47v13.300l9-2c3.500-.8 6-3.300 6-7.300V40c0-11-7-19-21-19Z" /><L d="M15 39c.5-7.500 5-12.500 12.500-13.500l.4 2.300C22 29 18 33 17.500 39Z" /></>,
  ziel: <><H d={kreis(28, 36, 23)} /><path class="s-vorn" fill-rule="evenodd" d={kreis(28, 36, 15.5) + kreis(28, 36, 8.5)} /><S d="M28 36 48 16" b={5} /><V d="M44.500 19.500V11.500L53 4v7h7l-7.500 8.500Z" /><L d="M16.500 32a12.500 12.500 0 0 1 6-7.500l1 1.700a10.500 10.500 0 0 0-5 6.300Z" /></>,
  blitz: <><H d={kreis(32, 32, 26)} /><V d="M37 7 15.500 35.500H29L26 57l22.500-30H34.500Z" /><L d="M33.500 14.500 22 30h3l10-13.500Z" /></>,
  flagge: <><H d="M17 10c9-5 16 4 24 2 5-1 9-3 15-3l-6 14 6 14c-7 0-9 2-14 3-9 2-16-5-25-1Z" /><V d={stab(10, 5, 7, 54)} /><S d="M26 24.500l7 7L47 17.500" b={6} /><L d={stab(12, 8, 2, 16)} /></>,
  krone: <><H d="M9 21l12 10L32 11l11 20 12-10-5 23H14Z" /><V d={stab(11, 45, 42, 11, 5.5)} /><V d={kreis(9, 18, 5) + kreis(32, 9.5, 5.5) + kreis(55, 18, 5)} /><L d={stab(17, 47.5, 18, 2.4)} /></>,
  helm: <><H d="M27 14C27 7 34 3 47 4c7 .5 11 5 11 12v16c0 4-5 4-5 0-1-9-8-14-18-14Z" /><path class="s-vorn" fill-rule="evenodd" d="M31 14C17 14 8 23 8 36v13c0 4 3 7 7 8l10 2v-15l-7-5v-6l13 4 13-4v6l-7 5v15l10-2c4-1 7-4 7-8V36c0-13-9-22-23-22Z" /><L d="M12 35c.5-9 6-16 15-17l.5 2.500C20 22 15.500 27 14.800 35Z" /></>,
  champions: <><H d="M32 5 9 13v17c0 14 9 23 23 29 14-6 23-15 23-29V13Z" /><V d="M52 7l-3 13-19.500 19.500-6-6L43 14Z" /><S d="M18.500 30.500 33 45" b={5} /><S d="M23 41l-9 9" b={7} /><L d="M46.500 13.500 28 32l-1.200-1.200L45 13Z" /></>,
  tasche: <><H d="M7 30C7 17 13 10 23 10h18c10 0 16 7 16 20Z" /><V d={stab(7, 32, 50, 25, 7)} /><path class="s-ausschnitt s-voll" d={stab(26.5, 26, 11, 15, 4)} /><V d={kreis(32, 33.5, 2)} /><L d="M13.500 26c1-7 4.500-11 10-11.500h6v2.500h-6c-4 .5-6.500 3.500-7.500 9Z" /></>,
  spiele: <><H d={stab(15, 6, 34, 22, 7)} /><V d={stab(8, 17, 48, 41, 9)} /><A d="M17.500 37.500l6 6 10.500-12" /><A d="M41 37.500h6.500" /><L d={stab(16, 20, 20, 2.2)} /></>,
  schule: <><H d="M14 30v15c0 6 8 11 18 11s18-5 18-11V30L32 39Z" /><V d="M32 9 3.500 23.500 32 38l28.500-14.500Z" /><S d="M55 27v14" b={4} /><V d={kreis(55, 44, 4)} /><L d="M32 12.500 11.500 23l3 1.400L32 15.500Z" /></>,
  hantel: <><H d={stab(2.5, 21, 10, 22, 5)} /><H d={stab(51.5, 21, 10, 22, 5)} /><V d={stab(22, 28, 20, 8, 1)} /><V d={stab(11.5, 11, 13, 42, 5.5)} /><V d={stab(39.5, 11, 13, 42, 5.5)} /><L d={stab(14.5, 15, 2.6, 15)} /><L d={stab(42.5, 15, 2.6, 15)} /></>,
  fortschritt: <><H d="M7 45 22 31l11 9 24-25v35c0 5-3 8-8 8H15c-5 0-8-3-8-8Z" /><S d="M8 41 22 27.500l11 9 21-22.500" b={6.5} /><S d="M41 10.500h15.500V26" b={6.5} /></>,
  regler: <><path class="s-vorn s-rund" fill-rule="evenodd" d={RAD + kreis(32, 32, 10)} /><path class="s-hinten" d={kreis(32, 32, 10)} /></>,
  zentrale: <><H d={stab(7, 7, 23, 29, 6)} /><H d={stab(34, 28, 23, 29, 6)} /><V d={stab(34, 7, 23, 17, 6)} /><V d={stab(7, 40, 23, 17, 6)} /></>,
} satisfies Record<string, ComponentChildren>;
export type SymbolName = keyof typeof BILDER;
export const Symbol = ({ n }: { n: SymbolName }) => <svg class="symbolbild" viewBox="0 0 64 64" aria-hidden="true">{BILDER[n]}</svg>;
/** Der Verlauf der vorderen Ebene, einmal für die ganze App */
export const SymbolFarben = () => <svg class="symbolfarben" width="0" height="0" aria-hidden="true"><defs><linearGradient id="tinte" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="64"><stop offset="0" stop-color="#33433b" /><stop offset=".45" stop-color="#141c17" /><stop offset="1" stop-color="#070b09" /></linearGradient></defs></svg>;

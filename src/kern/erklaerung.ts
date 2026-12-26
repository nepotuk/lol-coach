// Begründung und Tipp zu einem Matchup. Immer als Erklärung der App gekennzeichnet, nie als Messwert.
import type { Champion, Merkmal } from './typen.ts';

const f = (c: Champion, m: Merkmal) => c.faehigkeiten.find((x) => x.taste === c.merkmale[m]);
const nenne = (c: Champion, m: Merkmal) => { const x = f(c, m)!; return `„${x.name}“ (${x.taste === 'P' ? 'Passiv' : x.taste})`; };
const cd = (c: Champion, m: Merkmal) => { const a = f(c, m)?.abklingzeit[0]; return a && a > 1 ? Math.round(a) : null; };
const fern = (c: Champion) => c.reichweite >= 400;
const tank = (c: Champion) => c.klassen[0] === 'Tank';
const burst = (c: Champion) => c.klassen[0] === 'Assassin';

/** Warum hat `vorne` gegen `hinten` Vorteile? null, wenn die Fähigkeiten es nicht hergeben. */
export function begruende(vorne: Champion, hinten: Champion): string | null {
  const v = vorne.merkmale, h = hinten.merkmale, V = vorne.name, H = hinten.name;
  if (v.unverwundbar && (h.kontrolle || burst(hinten)) && f(vorne, 'unverwundbar')) return `${V} wird mit ${nenne(vorne, 'unverwundbar')} kurz unangreifbar und kann so ${h.kontrolle ? nenne(hinten, 'kontrolle') : 'den entscheidenden Angriffen'} von ${H} entgehen.`;
  if (v.zauberschild && h.kontrolle) return `${V} kann mit ${nenne(vorne, 'zauberschild')} wichtige Fähigkeiten von ${H} abwehren.`;
  if (v.sprung && !h.sprung && !fern(vorne) && fern(hinten)) return `${V} überbrückt mit ${nenne(vorne, 'sprung')} schnell den Abstand, und ${H} hat keine eigene Fähigkeit zum Wegspringen.`;
  if (fern(vorne) && !fern(hinten) && !h.sprung) return `${V} greift aus ${vorne.reichweite} Reichweite an, ${H} nur aus ${hinten.reichweite} und ohne eigenen Sprung. Das macht das Farmen für ${H} teuer.`;
  if (v.kontrolle && h.sprung) return `${V} kann ${H} mit ${nenne(vorne, 'kontrolle')} festhalten, sobald ${H} mit ${nenne(hinten, 'sprung')} heranspringt oder gesprungen ist.`;
  if (vorne.reichweite - hinten.reichweite >= 50 && fern(hinten)) return `${V} hat mit ${vorne.reichweite} mehr Reichweite als ${H} (${hinten.reichweite}) und kann zuerst angreifen.`;
  if (fern(vorne) && !fern(hinten)) return `${V} kann ${H} beim Farmen aus der Entfernung treffen (Reichweite ${vorne.reichweite} gegen ${hinten.reichweite}).`;
  if (v.sprung && !h.sprung) return `${V} ist mit ${nenne(vorne, 'sprung')} beweglicher und kann Fähigkeiten von ${H} leichter ausweichen.`;
  if (v.heilung && !tank(vorne)) return `${V} heilt sich mit ${nenne(vorne, 'heilung')} und hält längere Kämpfe gegen ${H} besser aus.`;
  if (tank(vorne) && burst(hinten)) return `${V} ist als Tank schwer schnell zu besiegen, und genau darauf ist ${H} angewiesen.`;
  if (v.schild && burst(hinten)) return `${V} kann mit ${nenne(vorne, 'schild')} einen Teil des schnellen Schadens von ${H} abfangen.`;
  if (v.kontrolle && !h.kontrolle) return `${V} hat mit ${nenne(vorne, 'kontrolle')} eine Fähigkeit zum Festhalten, ${H} nicht.`;
  return null;
}
export const OHNE_GRUND = 'Aus den Fähigkeiten allein lässt sich der Vorteil nicht eindeutig erklären. Verlass dich hier auf die gemessene Siegquote.';

/** Ein Tipp für mich (ich) gegen gegner */
export function tipp(ich: Champion, gegner: Champion): string {
  const g = gegner.merkmale, G = gegner.name;
  const warte = (m: Merkmal) => { const z = cd(gegner, m); return z ? ` (anfangs ${z} Sekunden Abklingzeit)` : ''; };
  if (g.sprung && !fern(gegner) && fern(ich)) return `Halte Abstand, bis ${nenne(gegner, 'sprung')} von ${G} verbraucht ist${warte('sprung')}. Danach kannst du sicher angreifen.`;
  if (g.kontrolle && f(gegner, 'kontrolle')!.taste !== 'P') return `Warte, bis ${nenne(gegner, 'kontrolle')} von ${G} verfehlt hat oder verbraucht ist${warte('kontrolle')}. Das ist dein Moment zum Angreifen.`;
  if (g.zauberschild || g.unverwundbar) { const m = g.zauberschild ? 'zauberschild' : 'unverwundbar'; return `Lock zuerst ${nenne(gegner, m)} von ${G} heraus${warte(m)}, bevor du deine wichtigste Fähigkeit einsetzt.`; }
  if (g.heilung) return `Kämpfe kurz und geh wieder. In langen Kämpfen heilt sich ${G} mit ${nenne(gegner, 'heilung')}.`;
  if (!fern(ich) && fern(gegner)) return `Lass dich früh nicht aus der Lane schießen: Nimm lieber wenige sichere Vasallen und warte auf dein Level 6.`;
  if (g.sprung) return `Achte auf ${nenne(gegner, 'sprung')} von ${G}${warte('sprung')}. Direkt danach ist ${G} verwundbar.`;
  return `Lass die Vasallenwelle nah an deinem Turm stehen, dann ist ${G} leichter für deinen Jungler zu erreichen.`;
}

// Was die App heute kann, mit der Adresse zum Ansehen. Das Cockpit zeigt die Liste unter „Neues“. Kommt eine Funktion dazu, gehört sie hier hinein.
import type { VersuchId, Versuche } from '../src/kern/wertung.ts';

export interface Funktion { titel: string; text: string; ziel: string; gruppe: 'lernen' | 'vorbereiten' | 'auswerten'; /** Tag, an dem sie dazukam. Zwei Wochen lang steht sie oben unter „Frisch eingebaut“. */ seit?: string }
export const GRUPPEN: [Funktion['gruppe'], string][] = [['lernen', 'Lernen'], ['vorbereiten', 'Vor dem Spiel'], ['auswerten', 'Nach dem Spiel']];
/** Neue Funktionen zum Testen. Sie lassen sich im Cockpit ausschalten und wieder einschalten. */
export const COACH_SCORE = { titel: 'Coach Score', text: 'Eine Note von 0 bis 10 für alle zehn Spieler, in Ranked und Normal. Du findest sie unter „Letzte Spiele“, wenn du ein Spiel öffnest.', ziel: 'spiele' };
/** Lässt sich im Cockpit mit einem Tipp zurücknehmen und wieder einschalten, am Mac und am Handy. `sonst` gilt, solange niemand geschaltet hat. */
export const VERSUCHE: { id: VersuchId; titel: string; text: string; ziel: string; sonst: boolean; an: string; aus: string }[] = [
  { id: 'neueWege', titel: 'Neue Wege und Namen', text: 'Der Quizbereich heißt „Quiz“, „Training“ heißt „Fehler & Ziele“. Das Kreuz führt dahin zurück, wo du warst, und zu jedem Fehler gibt es passende Fragen. „Spiel holen“ steht ganz oben, und viele Stellen erklären sich selbst. Rückgängig stellt alles wieder so, wie es davor war, nur der neue Matchplan bleibt.', ziel: 'start', sonst: true, an: 'Wieder eingeschaltet. In der App gilt es gleich.', aus: 'Zurückgenommen. In der App ist gleich alles wie vorher.' },
  { id: 'coachScore', ...COACH_SCORE, sonst: false, an: 'Wieder eingeschaltet. In der App erscheint er gleich.', aus: 'Ausgeschaltet. In der App verschwindet er gleich.' },
];
export const versuchAn = (v: Versuche | null | undefined, id: VersuchId) => v?.[id]?.an ?? VERSUCHE.find((x) => x.id === id)!.sonst;
export const FUNKTIONEN: Funktion[] = [
  { titel: 'Levelkarte im Quiz', text: 'Neun Kapitel mit Sternen und Bossen, danach geht es endlos weiter. Mit XP und Spielerlevel.', ziel: 'lernen/karte', gruppe: 'lernen', seit: '2026-12-29' },
  { titel: 'Jeden Tag eine Truhe', text: 'Drei kleine Aufgaben am Tag, eine Serie mit Schild und Coins als Belohnung.', ziel: 'lernen/quiz/heute', gruppe: 'lernen', seit: '2026-12-29' },
  { titel: 'Laden für Coins', text: 'Farben für deine Figur, andere Karten und Feiern. Nur zum Freischalten, nie für echtes Geld.', ziel: 'lernen/laden', gruppe: 'lernen', seit: '2026-12-29' },
  { titel: 'Quiz mit bewegter Karte', text: 'Acht kurze Fragen, auch aus deinen eigenen Spielen. Danach siehst du, was sitzt.', ziel: 'lernen/quiz', gruppe: 'lernen', seit: '2026-12-27' },
  { titel: 'Spiel verstehen', text: 'Alle Themen von „So gewinnst du“ bis „Teamkampf“ mit deinem Fortschritt.', ziel: 'lernen', gruppe: 'lernen', seit: '2026-12-27' },
  { titel: 'Deine Rolle erklärt', text: 'Drei Aufgaben, drei Spielphasen und was du bei Drache, Larven, Herold und Baron machst.', ziel: 'lernen/rolle/MIDDLE', gruppe: 'lernen', seit: '2026-12-27' },
  { titel: 'Konter-Trainer', text: 'Üben, welcher Champion gegen welchen gut ist.', ziel: 'trainer/runde', gruppe: 'lernen' },
  { titel: 'Glossar', text: 'Alle Fachbegriffe in einfachen Worten.', ziel: 'glossar', gruppe: 'lernen' },
  { titel: 'Drache und Baron im Quiz', text: 'Karte links, Legende rechts. Ein Tipp zeigt, was Rolle, Drache, Larven, Herold oder Baron bringen.', ziel: 'lernen/quiz/ziele', gruppe: 'lernen', seit: '2026-12-27' },
  { titel: 'Matchplan', text: 'Mit dem Spiel verbinden, Banns ansehen und den Plan gegen beide Teams lesen.', ziel: 'vorspiel', gruppe: 'vorbereiten' },
  { titel: 'Meta', text: 'Wer in deinem Rang gerade am meisten gewinnt.', ziel: 'meta', gruppe: 'vorbereiten' },
  { titel: 'Champions', text: 'Wie man sie spielt und welche Items passen.', ziel: 'champs', gruppe: 'vorbereiten' },
  { titel: 'Konter', text: 'Wer wen schlägt, je Rolle.', ziel: 'champions', gruppe: 'vorbereiten' },
  { titel: 'Items', text: 'Was sie kosten und können.', ziel: 'items', gruppe: 'vorbereiten' },
  { titel: 'Letzte Spiele', text: 'Jede Partie mit Fehlern, Toden auf der Karte und dem nächsten Schritt. Neu: 22 Werte für alle Spieler, zum Beispiel AP-Schaden, eingesteckter Schaden und Heilung.', ziel: 'spiele', gruppe: 'auswerten', seit: '2026-12-29' },
  { titel: 'Fehler & Ziele', text: 'Dein Ziel und deine häufigsten Fehler.', ziel: 'training', gruppe: 'auswerten' },
  { titel: 'Fortschritt', text: 'Wo du stirbst und ob du besser wirst.', ziel: 'fortschritt', gruppe: 'auswerten' },
  { titel: 'Wochenrückblick', text: 'Deine Woche in Kürze.', ziel: 'woche', gruppe: 'auswerten' },
  { titel: 'Nach dem Spiel', text: 'Dein letztes Spiel Schritt für Schritt: was gut war, jeder Tod, dein wichtigster Punkt und ein Ziel.', ziel: 'nachspiel', gruppe: 'auswerten', seit: '2026-12-27' },
  { titel: 'Wer dich besiegt', text: 'Welche Rolle und welche Champions dir vor deinen Toden am meisten Schaden machen.', ziel: 'statistik', gruppe: 'auswerten', seit: '2026-12-27' },
];
export const istFrisch = (f: Funktion, jetzt = Date.now()) => { if (!f.seit) return false; const alter = jetzt - new Date(`${f.seit}T00:00`).getTime(); return alter >= 0 && alter < 14 * 864e5; };

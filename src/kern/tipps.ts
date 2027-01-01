// Derselbe Fehler, drei Ratschläge: Wer schon lange spielt, braucht keinen Satz darüber, was ein Ward kostet. Die Grundlagen stehen in regeln.ts und team.ts, hier kommen die beiden Stufen darüber dazu.
// Allgemeines Spielwissen, nicht gemessen. Gemessen ist nur, dass der Fehler vorkam.
import type { Koennen } from './koennen.ts';
import { REGEL, type RegelId } from './regeln.ts';
import { LANE_TIPPS } from './team.ts';
import type { Rolle } from './typen.ts';

export interface Tipp { warum: string; naechstes: string }
/** `warum` gilt für beide höheren Stufen. Dann der Rat für Fortgeschrittene und der für Profis. */
const MEHR: Record<RegelId, [string, string, string]> = {
  farm10: ['So früh entscheidet Farm vor allem, wann du deinen ersten Rückruf mit einem fertigen Teil machst. Kommt dein Gegner eher dran, verlierst du auch die nächste Welle.',
    'Plan deine Schläge um die Kanonenwelle herum: erst die Kanone sichern, dann tauschen. Schieb die Welle davor in den Turm, damit du beim Rückruf nichts verlierst.',
    'Sieh dir im Replay deinen ersten Rückruf an. Kam die Welle danach zu dir, oder ist sie in deinem Turm gestorben? Der Fehler liegt meist eine Welle früher, als er sich anfühlt.'],
  farm15: ['Zwischen Minute 10 und 15 gehen Vasallen selten beim letzten Schlag verloren, sondern auf Wegen: ein Besuch zu viel, ein Rückruf zur falschen Zeit.',
    'Verlass die Lane nur, wenn deine Welle gerade in den Gegner-Turm läuft. Sonst kostet jeder Besuch woanders ein bis zwei Wellen.',
    'Rechne bei jedem Besuch gegen: Bringt er weniger als ein Kill, Turm oder Ziel, war die Welle mehr wert. Brich ab, sobald dein Gegner dich auf dem Weg gesehen hat.'],
  farmGesamt: ['Ein Rückstand über das ganze Spiel kommt meist aus Zeit, in der du mit dem Team in der Mitte stehst, ohne dass etwas passiert.',
    'Nimm vor jedem Ziel noch die Seitenlane mit, die am weitesten bei euch steht. Sei danach pünktlich, nicht vorher, beim Team.',
    'Teil dir mit deinem Team auf, wer welche Welle holt. Steht ihr zu dritt auf Mid und niemand nimmt die Seiten, sag es an oder geh selbst.'],
  farmEinbruch: ['Nach den ersten Türmen liegt das sichere Gold auf den Seiten. Wer dort schiebt, zwingt die Gegner außerdem, jemanden zu schicken.',
    'Schieb die Seitenlane bis kurz hinter den Fluss, dann verschwinde aus der Sicht. So muss der Gegner raten, und du bist für das nächste Ziel frei.',
    'Leg fest, welche Seite vor dem nächsten Ziel drücken muss: die gegenüber. Schieb sie gut eine Minute vorher an, dann arbeitet die Welle, während ihr kämpft.'],
  laneGold: ['Ein Rückstand bei Minute 15 entsteht oft in einer einzigen Welle: falscher Rückruf, verlorene Kanone oder ein Tausch mitten in den Gegner-Vasallen.',
    'Halt die Welle vor deinem Turm, statt sie zu schieben. Dein Gegner muss weit vor, und du kannst ohne Risiko farmen, bis dein nächstes Item fertig ist.',
    'Verzichte bewusst auf einzelne Vasallen, um die Welle in die richtige Lage zu bringen. Zwei Vasallen weniger sind billiger als eine ganze Welle im falschen Moment.'],
  laneXp: ['Ein Level Rückstand zählt am meisten kurz vor 6, 11 und 16. In diesem Fenster gewinnt dein Gegner fast jeden gleichen Kampf.',
    'Merk dir, wer das nächste Level zuerst erreicht. Ist es dein Gegner, geh eine halbe Welle vorher auf Abstand und komm erst mit deinem Level zurück.',
    'Nutz das Fenster auch umgekehrt: Erreichst du 6 zuerst, schieb vorher an, damit dein Gegner am Turm steht und sein Jungler nicht rechtzeitig kommt.'],
  todeFrueh: ['Der Tod selbst kostet weniger als das danach: eine verlorene Welle, ein später Rückruf und ein Jungler, der dich als leichtes Ziel sieht.',
    'Verfolg den gegnerischen Jungler: Wo hat er angefangen, wo kommt er also gegen 3:00 heraus? Steh in dieser Zeit auf der anderen Seite deiner Lane.',
    'Prüf vor jedem Tausch drei Dinge: Lage der Welle, letzter Ort des Junglers, Abklingzeit der wichtigsten Fähigkeit. Stimmt eins davon nicht, tausch kürzer.'],
  todeSerie: ['Zwei Tode kurz hintereinander geben dem Gegner genug Zeit für einen Turm oder ein Ziel. Oft ist der zweite der teurere.',
    'Frag dich nach dem Wiederbeleben, was der Gegner als Nächstes will, und geh dorthin, wo dein Team steht. Lauf nicht dieselbe Strecke noch einmal.',
    'Behandle die Minute nach einem Tod wie Unterzahl: Gib ab, was du nicht verteidigen kannst, und hol dafür die Welle auf der anderen Seite.'],
  todeObjekt: ['Ein Tod kurz vorher kostet euch mehr als das Ziel: Die Gegner bauen in Ruhe Sicht auf, und ihr lauft beim nächsten Mal ins Dunkle.',
    'Plan rückwärts: Rückruf gut 90 Sekunden vorher, Welle auf der anderen Seite schieben, dann gemeinsam Sicht holen. Danach geht niemand mehr allein.',
    'Ist jemand von euch tot, entscheide sofort: abgeben und tauschen oder verzögern. Der schlechteste Plan ist, zu viert ohne Sicht hinzulaufen.'],
  todeTief: ['Weit vorn zu stehen ist richtig, wenn du weißt, wer dich erreichen kann. Ohne diese Information ist es nur Glück.',
    'Zähl vor dem Schritt über den Fluss, wer dich in den nächsten 5 Sekunden erreichen könnte. Siehst du zwei davon nicht, dreh um.',
    'Geh tief hinein, wenn du dafür etwas bekommst: Sicht, ein Lager oder Druck auf einen Turm. Leg vorher fest, wann du wieder gehst, und bleib dabei.'],
  killBeteiligung: ['Entscheidend ist weniger, wie oft du hinläufst, als ob du frei bist, wenn es losgeht. Das bestimmt deine Welle eine halbe Minute vorher.',
    'Schieb deine Welle, bevor dein Jungler auf deiner Seite auftaucht, nicht erst, wenn er pingt. Dann bist du vor deinem Gegner da.',
    'Such dir die Kämpfe aus, die du vor deinem direkten Gegner erreichst. Kommst du später an als er, nimm stattdessen seine Welle oder einen Turm.'],
  schaden: ['Wenig Schaden liegt selten an den Items. Meist fehlen ein paar Sekunden im Kampf: zu spät da, zu weit weg oder zu früh tot.',
    'Merk dir vor dem Kampf die eine Fähigkeit, die dich besiegt. Ist sie benutzt, geh einen Schritt vor und triff durchgehend.',
    'Sieh dir im Replay nur deine ersten 5 Sekunden im Kampf an. Zähl, wie viele Angriffe du hättest machen können. Dort steckt fast immer der fehlende Schaden.'],
  objekte: ['Ziele werden in der Minute davor gewonnen: Wer zuerst Wellen und Sicht hat, darf bestimmen, ob gekämpft wird.',
    'Fang eine Minute vorher an: Welle schieben, einkaufen, dann mit dem Team hinlaufen. Kommst du erst mit dem Ziel, bist du zu spät.',
    'Entscheide früh, ob das Ziel den Kampf wert ist. Den zweiten Drachen kann man gegen einen Turm tauschen, den vierten nicht.'],
  vision: ['Nicht die Zahl der Wards hilft, sondern der Zeitpunkt. Einer, der 30 Sekunden vor dem Angriff steht, ist mehr wert als drei danach.',
    'Stell Wards dorthin, wo du in der nächsten Minute hinwillst, nicht dorthin, wo du gerade stehst. Vor einem Ziel sind das die Eingänge, über die die Gegner kommen.',
    'Nutz Zeiten, in denen deine Welle im Gegner-Turm stirbt, für tiefe Wards an seinen Lagern. So weißt du, auf welcher Seite der Jungler als Nächstes ist.'],
  wardPause: ['Sind beide Ward-Ladungen voll, lädt nichts mehr nach. In dieser Zeit spielst du mit weniger Sicht, als du haben könntest.',
    'Verbinde den Ward mit etwas, das du ohnehin tust: jedes Mal, wenn deine Welle am Gegner-Turm ankommt. Dann hast du Zeit und die Lage passt.',
    'Halte immer eine Ladung für das nächste Ziel zurück und setz die andere, sobald sie da ist. Zwei volle Ladungen sind ein Fehler.'],
  controlWards: ['Ein Control Ward nimmt dem Gegner Sicht und zwingt ihn, blind zu laufen. Steht er gut, bindet er sogar jemanden, der ihn zerstören will.',
    'Stell ihn dorthin, wo ihr ihn verteidigen könnt, und stell ihn um, sobald sich das Spiel auf die andere Seite verlagert.',
    'Kauf ihn für ein Ziel, nicht aus Gewohnheit: einen für den Eingang, über den die Gegner kommen müssen. Räum dort zuerst mit der Linse auf.'],
  goldTod: ['Du hast einen Kampf ohne ein Item geführt, das du schon bezahlen konntest. Das ist ein Nachteil, den der Gegner nicht einmal verdienen musste.',
    'Setz dir vor jeder Welle eine Grenze: Reicht das Gold für das nächste Teil, ist das die letzte Welle vor dem Rückruf.',
    'Richte den Rückruf am nächsten Ziel aus: Ihr wollt alle mit ausgegebenem Gold dort stehen. Lieber eine Welle früher gehen als mit vollem Geldbeutel kämpfen.'],
  itemSpaet: ['Dein erstes fertiges Item ist das Fenster, in dem dein Champion mehr kann als erwartet. Kommt es später als beim Gegner, gehört das Fenster ihm.',
    'Plan zwei Rückrufe bis zum ersten Item und achte darauf, dass du jedes Mal ein ganzes Teil kaufst. Ein dritter Rückruf verzögert es fast immer.',
    'Vergleich die Zeit deines ersten Items mit der des Gegners. Ist seins zuerst fertig, spiel bis zu deinem Einkauf auf Welle und Sicht, nicht auf Kampf.'],
};
export const tippFuer = (id: RegelId, k: Koennen): Tipp => (k === 1 ? { warum: REGEL[id].warum, naechstes: REGEL[id].naechstes } : { warum: MEHR[id][0], naechstes: MEHR[id][k === 2 ? 1 : 2] });

const LANE_MEHR: Record<Rolle, string[]> = {
  TOP: ['Schieb die Welle in den Turm, bevor du Teleport benutzt. Dann arbeitet sie für dich, während du unten kämpfst.', 'Achte auf die Seite eures Junglers. Spielt er unten, halte die Welle bei dir, statt deinen Vorteil zu erzwingen.', 'Gewinnst du die Lane, geh mit der Welle mit: Sicht im Dschungel des Gegners, dann zurück, bevor er da ist.'],
  JUNGLE: ['Entscheide vor dem ersten Lager, welche Lane du gewinnen willst, und leg deinen Weg so, dass du dort ankommst.', 'Zeigt sich der andere Jungler, nimm sofort etwas auf der Gegenseite: Lager, Sicht oder einen Angriff.', 'Schau vor jedem Ziel auf die Wellen von Mid und der nahen Seite. Sind sie nicht vorn, warte oder tausche.'],
  MIDDLE: ['Deine Welle entscheidet, wer sich zuerst bewegen darf. Schieb sie, kurz bevor dein Jungler etwas vorhat.', 'Verlass die Lane nicht jedes Mal sichtbar. Auch ein kurzer Schritt in den Nebel zwingt die Seiten, zurückzugehen.', 'Hast du Level 6 oder dein Item zuerst, nutz die nächste Minute. Danach gleicht dein Gegner es wieder aus.'],
  BOTTOM: ['Schau, welcher Support sein Level 2 und seine wichtigste Fähigkeit zuerst hat. Davon hängt ab, wer angreifen darf.', 'Stimm deinen Rückruf mit deinem Support ab, am besten nach einer Kanonenwelle, die in den Turm läuft.', 'Merk dir im Kampf die eine Fähigkeit, die dich besiegt. Solange sie bereit ist, bleib einen Schritt weiter hinten.'],
  UTILITY: ['Nutz die Zeit, in der eure Welle in den Gegner-Turm läuft: Sicht im Fluss oder ein kurzer Besuch auf Mid.', 'Achte auf die Abklingzeiten der Gegner, nicht nur auf deine. Der beste Angriff kommt direkt nach ihrer verpassten Fähigkeit.', 'Bau die Sicht für ein Ziel eine Minute vorher auf und räum zuerst die Wards der Gegner weg.'],
};
export const laneTipps = (r: Rolle, k: Koennen) => (k === 1 ? LANE_TIPPS : LANE_MEHR)[r];

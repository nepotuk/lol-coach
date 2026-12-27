// ARAM: eigene Auswertung, denn auf der Brücke gelten andere Regeln als auf der Kluft.
// Die Fehler sind gezählt, nicht geraten (27.12.2026, 62 Spiele, 620 Spieler, Patch 26.24): Verlierer starben dreimal so oft gleich nach dem Wiederbeleben
// (10 statt 3 Prozent der Tode) und öfter, ohne dass ihr Team dafür einen Kill bekam (34 statt 26 Prozent). Bei gleich vielen Toden blieb der Unterschied.
// Tode weit vorn oder am gegnerischen Turm sind hier kein Fehler: Sieger sterben dort sogar öfter, weil sie Druck machen. Alles Zusammenhänge, keine Beweise.
import type { Gebiet, Tod } from './typen.ts';
import type { ModusSpiel } from './modus.ts';
import { todesDetails, todeVon } from './tod.ts';
import { mehrzahl, minute, prozent, zahl } from './format.ts';

/** Größe der Brücke in Riots Koordinaten: links, unten, Breite, Höhe */
export const BRUECKE = { x: -28, y: -19, b: 12877, h: 12877 };
const LAENGE = 12850;
/** Wie weit vorn, von der eigenen Basis (0) bis zu der des Gegners */
const vorn = (x: number, y: number, blau: boolean) => { const a = (x + y) / 2; return blau ? a : LAENGE - a; };
/** Der innere Turm steht bei rund 3.800, der äußere bei rund 4.900. */
export function brueckeVon(x: number, y: number, blau: boolean): Gebiet { const a = vorn(x, y, blau); return a < 3800 || a > LAENGE - 3800 ? 'basis' : a < 5700 ? 'eigen' : a > LAENGE - 5700 ? 'gegen' : 'mitte'; }

/** So nah liegt ein Kill des eigenen Teams am Tod, damit er als Gegenwert zählt. */
const GEGENWERT = 10;
export function aramTode(frames: any[], p: any[], ich: any, name: (q: any) => string): Tod[] {
  const seite = new Map<number, number>(p.map((q) => [q.participantId, q.teamId])), blau = ich.teamId === 100;
  const unsere = frames.flatMap((f) => f.events ?? []).filter((e: any) => e.type === 'CHAMPION_KILL' && seite.get(e.killerId) === ich.teamId).map((e: any) => e.timestamp / 1000);
  const wer = (nr: number) => { const q = p.find((x) => x.participantId === nr); return q && q.teamId !== ich.teamId ? { champ: name(q), rolle: '' } : null; };
  return todeVon(frames, ich.participantId).map(({ e, level }): Tod => ({
    sek: Math.round(e.timestamp / 1000), x: e.position.x, y: e.position.y, gebiet: brueckeVon(e.position.x, e.position.y, blau), gegnerHaelfte: vorn(e.position.x, e.position.y, blau) > LAENGE / 2,
    goldVorher: null, goldStandSek: null, beteiligte: (e.killerId ? 1 : 0) + (e.assistingParticipantIds?.length ?? 0),
    ...todesDetails(e, level, wer, 'aram'), dafuer: unsere.filter((t) => Math.abs(t - e.timestamp / 1000) <= GEGENWERT).length,
  }));
}

/** Bis dahin zählt ein Tod auf der Brücke als „gleich wieder“. */
export const ARAM_GLEICH = 20;
export const aramGleich = (tode: Tod[]) => tode.slice(1).flatMap((x, i) => { const v = tode[i], nach = v.tot == null ? null : Math.max(0, x.sek - v.sek - v.tot); return nach != null && nach <= ARAM_GLEICH ? [{ tod: x, nach }] : []; });

export type AramRegelId = 'aGleich' | 'aOhne' | 'aTode' | 'aDabei';
export interface AramRegel { titel: string; warum: string; naechstes: string }
export const ARAM_REGEL: Record<AramRegelId, AramRegel> = {
  aGleich: { titel: 'Gleich nach dem Wiederbeleben gestorben', warum: 'Wer allein nach vorn läuft, kämpft gegen fünf. Danach fehlst du deinem Team gleich noch einmal.', naechstes: 'Warte nach dem Wiederbeleben kurz auf dein Team. Geht dann zusammen nach vorn.' },
  aOhne: { titel: 'Tode ohne Gegen-Kill', warum: 'Stirbst du, ohne dass dein Team jemanden erwischt, kämpfen die anderen in Unterzahl weiter.', naechstes: 'Greif erst an, wenn dein Team neben dir steht. Bist du vorn allein, geh einen Schritt zurück.' },
  aTode: { titel: 'Mehr Tode als sonst', warum: 'Jeder Tod gibt dem Gegner Gold und Zeit, eure Türme anzugreifen.', naechstes: 'Hast du wenig Leben, geh zurück und nimm eine Heilung vom Boden, statt weiterzukämpfen.' },
  aDabei: { titel: 'Selten bei Kills dabei', warum: 'In ARAM kämpfen fast immer alle zusammen. Fehlst du dabei, ist dein Team zu viert.', naechstes: 'Bleib so nah am Team, dass du jeden Kampf mit einer Fähigkeit erreichst.' },
};
export interface AramBefund { regel: AramRegelId; was: string; tode: number[] }
export interface AramAuswertung { befunde: AramBefund[]; gutes: string[] }
const jeMin = (s: ModusSpiel) => (s.d == null ? null : s.d / (s.dauer / 60));
const mittel = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;

/** Verglichen wird mit dem eigenen Team im selben Spiel, damit schon ein einziges Spiel reicht, und mit den eigenen Spielen im selben Modus. */
export function aramAuswertung(s: ModusSpiel, alle: ModusSpiel[]): AramAuswertung {
  const befunde: AramBefund[] = [], t = s.tode ?? [], nr = (l: Tod[]) => l.map((x) => t.indexOf(x)), gleich = aramGleich(t), ohne = t.filter((x) => x.dafuer === 0);
  const andere = alle.filter((x) => x.modus === s.modus && x.id !== s.id).map(jeMin).filter((n): n is number => n != null), rate = jeMin(s), sonst = andere.length >= 3 ? mittel(andere) : null;
  if (gleich.length) befunde.push({ regel: 'aGleich', tode: nr(gleich.map((x) => x.tod)), was: gleich.length > 1 ? `${gleich.length}-mal bist du höchstens ${ARAM_GLEICH} Sekunden nach dem Wiederbeleben wieder gestorben.` : `Bei ${minute(gleich[0].tod.sek)} bist du gestorben, nur ${mehrzahl(gleich[0].nach, 'Sekunde', 'Sekunden')} nach dem Wiederbeleben.` });
  // In den gezählten Spielen waren es im Schnitt 31 Prozent. Erst deutlich darüber ist es auffällig.
  if (ohne.length >= 3 && ohne.length / t.length >= 0.4) befunde.push({ regel: 'aOhne', tode: nr(ohne), was: `Bei ${ohne.length} deiner ${t.length} Tode bekam dein Team keinen Kill dafür.` });
  if (rate != null && sonst != null && rate > sonst * 1.25 && s.d! >= 5) befunde.push({ regel: 'aTode', tode: [], was: `Du bist ${s.d}-mal gestorben. In deinen anderen Spielen wären es bei dieser Länge rund ${zahl(sonst * (s.dauer / 60))} gewesen.` });
  // Unter der Hälfte lag nur jeder zehnte Spieler.
  if (s.killBeteiligung != null && s.killBeteiligung < 0.5) befunde.push({ regel: 'aDabei', tode: [], was: `Du warst an ${prozent(s.killBeteiligung)} der Kills deines Teams beteiligt.` });
  return { befunde, gutes: gutes(s, new Set(befunde.map((b) => b.regel)), sonst) };
}
function gutes(s: ModusSpiel, fehler: Set<AramRegelId>, sonst: number | null): string[] {
  const l: string[] = [], wir = s.team.filter((x) => x.wir), rate = jeMin(s), ich = wir.findIndex((x) => x.champ === s.champ), rest = wir.filter((_, i) => i !== ich);
  const m = wir[ich]; if (m && rest.length) {
    if (m.schaden > Math.max(...rest.map((x) => x.schaden))) l.push(`Du hast in deinem Team am meisten Schaden gemacht: ${zahl(m.schaden)}.`);
    if (m.d < Math.min(...rest.map((x) => x.d)) && !fehler.has('aTode')) l.push(`Du bist in deinem Team am seltensten gestorben: ${m.d}-mal.`);
  }
  if (s.killBeteiligung != null && s.killBeteiligung >= 0.73) l.push(`Du warst an ${prozent(s.killBeteiligung)} der Kills deines Teams beteiligt.`);
  if (s.tode && s.tode.length >= 3 && !aramGleich(s.tode).length) l.push('Du bist nie gleich nach dem Wiederbeleben gestorben.');
  if (rate != null && sonst != null && rate < sonst * 0.8 && s.d! > 0 && l.length < 3) l.push(`Nur ${mehrzahl(s.d!, 'Tod', 'Tode')}, weniger als sonst.`);
  return l.slice(0, 3);
}

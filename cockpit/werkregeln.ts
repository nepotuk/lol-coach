// Was Claude in der Werkstatt darf, was er gesagt bekommt und wie seine Schritte auf Deutsch heißen. Ohne Zugriff auf Dateien, damit es sich testen lässt.
export type Art = 'bauen' | 'fragen' | 'vorschlaege';
export type Wahl = 'ja' | 'nein' | 'spaeter' | null;
export interface Punkt { id: string; titel: string; text: string; beleg?: string; aufwand?: string; bereich?: string; geprueft?: string; status: string; tipp?: boolean; reihe?: number }
export interface Freigabe { werkzeug: string; eingabe: Record<string, unknown>; text: string }
export const istWahl = (x: unknown): x is Wahl => x === null || x === 'ja' || x === 'nein' || x === 'spaeter';

export const WERKZEUGE: Record<Art, string[]> = { bauen: ['Read', 'Edit', 'Write', 'Glob', 'Grep', 'Bash'], fragen: ['Read', 'Glob', 'Grep', 'WebSearch', 'WebFetch'], vorschlaege: ['Read', 'Glob', 'Grep', 'WebSearch', 'WebFetch'] };
/** Nur Seiten, auf denen Riot, Apple und GitHub selbst schreiben */
const SEITEN = ['developer.riotgames.com', 'support-developer.riotgames.com', 'www.riotgames.com', 'www.leagueoflegends.com', 'ddragon.leagueoflegends.com', 'developer.apple.com', 'docs.github.com'];
export function erlaubteWerkzeuge(art: Art, daten: string, bilder?: string): string[] {
  // Der App-Ordner ist ohnehin lesbar. Dazu kommen nur die eigenen Spieldaten, sonst nichts auf diesem Mac.
  const lesen = [`Read(/${daten}/**)`, ...(bilder ? [`Read(/${bilder}/**)`] : [])];
  if (art !== 'bauen') return [...lesen, 'WebSearch', ...SEITEN.map((s) => `WebFetch(domain:${s})`)];
  // Wer Code ändert, kommt nicht ins Netz. So kann eine fremde Seite keinen Einfluss auf den Code nehmen.
  return [...lesen, 'Bash(npm test:*)', 'Bash(npx vitest run:*)', 'Bash(npx tsc --noEmit:*)', 'Bash(npm run build)', 'Bash(node cockpit/schau.mjs:*)', 'Bash(git status:*)', 'Bash(git diff:*)', 'Bash(git log:*)', 'Bash(ls:*)'];
}
/** Auch im App-Ordner tabu: die eigenen Sperren, die Veröffentlichung und alles, was hochlädt. */
export const verboteneWerkzeuge = (app: string) => [`Edit(/${app}/cockpit/**)`, `Edit(/${app}/.github/**)`, `Edit(/${app}/vorlage-daten/.github/**)`, 'Bash(git push:*)', 'Bash(git commit:*)', 'Bash(gh:*)'];
/** Das App-Repo ist öffentlich. Findet Namen und Schlüssel in neuen Zeilen, bevor sie dort landen. */
export function verraet(diff: string, namen: string[]): string | null {
  const neu = diff.split('\n').filter((z) => z.startsWith('+') && !z.startsWith('+++')).join('\n');
  if (/RGAPI-[0-9a-f]{8}-|gh[pousr]_[A-Za-z0-9]{20}|github_pat_[A-Za-z0-9]{20}|sk-ant-[A-Za-z0-9]/i.test(neu)) return 'ein Schlüssel';
  const n = namen.find((x) => x.trim().length > 2 && new RegExp(`(?<![\\p{L}\\d])${x.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d])`, 'iu').test(neu));
  return n ? 'ein persönlicher Name' : null;
}
/** Ändert sich hier etwas, muss auch die Automatik bei GitHub neu bestückt werden. */
export const brauchtPaket = (dateien: string[]) => dateien.some((d) => /^(aktion|vorlage-daten|src\/kern)\//.test(d));
/** Diese Befehle bietet das Cockpit nie zur Freigabe an, egal wie sie verpackt sind. */
// Auch nichts, das ins Netz geht: Wer Code ändert, soll dort nichts hinschicken können.
const NIE = /\bgit\b.*\b(push|commit|reset|clean|checkout|switch|rebase|remote|config)\b|\bgh\b|\bsudo\b|\brm\b|\bsecurity\b|\bosascript\b|\blaunchctl\b|\bchmod\b|\beval\b|\b(curl|wget|nc|ncat|ssh|scp|sftp|rsync|ftp|telnet|open)\b|https?:\/\/|\|\s*(ba|z)?sh\b|RGAPI|\.ssh|\.claude|Keychain/i;
export function darfFragen(f: Freigabe): boolean {
  if (f.werkzeug === 'WebFetch') return /^https:\/\/[a-z0-9.-]+(\/|$)/i.test(String(f.eingabe.url ?? ''));
  return f.werkzeug === 'Bash' && typeof f.eingabe.command === 'string' && f.eingabe.command.length < 600 && !/[\n)]/.test(f.eingabe.command) && !NIE.test(f.eingabe.command);
}
/** Gibt genau diesen einen Befehl oder diese eine Internetseite frei, nichts Ähnliches. */
export const freigabeRegel = (f: Freigabe) => (f.werkzeug === 'WebFetch' ? `WebFetch(domain:${new URL(String(f.eingabe.url)).hostname})` : `Bash(${f.eingabe.command})`);

export const REGELN = (art: Art, daten: string) => `Du arbeitest im „Gankmaster Cockpit“ für einen Nutzer ohne Technikwissen. Antworte immer auf Deutsch, kurz und Schritt für Schritt, ohne Code und ohne Dateinamen.
Projekt: dieser Ordner ist die App, private Daten liegen in ${daten} (nur lesen). Lies zuerst oben in ${daten}/doku/NAECHSTES.md und halte dich an ${daten}/doku/BAUSTAND.md.
Wahrheit: Behaupte nur, was du im Code, in den Daten oder auf einer offiziellen Seite gesehen hast. Schätze nichts. Was du nicht prüfen konntest, nennst du ausdrücklich „nicht geprüft“. Fehlt dir ein Zugang oder eine Schnittstelle, sag genau welche und wofür, und erfinde keinen Ersatz. Rückfragen stellst du nur am Ende deiner Antwort, der Nutzer kann danach weiterschreiben.
Privat: Namen, Riot-ID und Spieldaten nie in eine Suche oder Adresse im Internet schreiben.
Riots Regeln: keine Hilfe im laufenden Spiel, keine eigene MMR, keine Siegquoten für Augments oder Arena-Items, keine fremden Spielernamen, bei Empfehlungen immer mehrere Möglichkeiten mit Grund. Das App-Repo ist öffentlich: nie Namen, Spieldaten oder Schlüssel in Code, Tests oder Texte.
${art === 'bauen' ? 'Ändere so wenig wie nötig. Neue Texte auch in src/ui/en.ts auf Englisch. Für jede geänderte Rechenregel gehört ein Test dazu. Lass am Ende die Tests laufen. Sieh dir sichtbare Änderungen an: Nach „npm run build“ macht „node cockpit/schau.mjs start vorspiel“ Bilder dieser Seiten (Testdaten) und nennt dir die Dateien, öffne sie und bessere nach, was nicht gut aussieht. Seiten heißen wie im Verteiler in src/main.tsx. Nicht committen, nicht hochladen, das macht das Cockpit. Schließ mit höchstens fünf Sätzen: Was ist jetzt anders, wo sieht man es, was ist nicht geprüft. Darunter als allerletzte Zeile die geänderten Seiten, höchstens zwei, zum Beispiel „Seiten: vorspiel, meta/BOTTOM/Twitch“. Ist nichts zu sehen, schreib „Seiten: keine“.' : 'Du änderst nichts, du liest nur.'}`;

/** Bereiche, die im Cockpit unter „Neues“ stehen statt unter „Vorschläge“ */
export const NEUES = ['neu', 'werkzeug'];
export const istNeues = (p: { bereich?: string }) => NEUES.includes(p.bereich ?? '');
/** Wartet auf die Entscheidung des Nutzers. Steht unter „Freigeben“, nie unter den Bauaufträgen. */
export const istFreigabe = (p: { bereich?: string }) => p.bereich === 'freigabe';
/** Was auf der Startseite des Cockpits steht. Kommt aus werkstatt/weiter.json, das am Ende jeder Sitzung neu geschrieben wird. */
export interface Weiter { stand: number; zuletzt: string[]; weiter: { titel: string; text: string; knopf: string; /** Fenster, das der Knopf öffnet */ tab?: string; /** oder eine Frage, die schon ausgefüllt wird */ frage?: string }[] }
/** Der Weg in den App Store, Fenster „Publishing“. Kommt aus werkstatt/fahrplan.json. Abgehakt wird wie bei den Punkten in entscheidungen.json. */
export interface Quelle { t: string; url?: string }
export interface Schritt { id: string; t: string; wer: 'du' | 'claude' | 'beide'; text: string; quelle: Quelle; /** Damit kann Claude sofort anfangen */ frage?: string }
export interface Fahrplan { stand: string; urteil: { titel: string; text: string }; rat: string; lage: { t: string; stufe: 'steht' | 'teilweise' | 'fehlt'; text: string }[]; prognose: { t: string; wert: string; text: string; quelle: Quelle }[]; phasen: { t: string; text: string; aufwand?: string; schritte: Schritt[] }[]; erfahrungen: { t: string; text: string; url: string }[]; hinweis: string }
/** Der Weg zur App ohne KI, Fenster „Publishing“, Reiter „KI abbauen“. Kommt aus werkstatt/ohneki.json. */
export interface Notiz { t: string; text: string; marke?: string; farbe?: 'gut' | 'warn' | 'schlecht'; quelle?: Quelle; /** Englischer Originalsatz */ zitat?: string; /** Woher die Aussage stammt, etwa „Offizielle Regel“ */ art?: string }
export interface OhneKi extends Pick<Fahrplan, 'stand' | 'urteil' | 'rat' | 'phasen'> { stellen: Notiz[]; bausteine: Fahrplan['lage']; mehr: { t: string; punkte: Notiz[] }[] }
/** Alles für den Antrag bei Riot, Fenster „Publishing“, Reiter „Riot-Schlüssel“. Kommt aus werkstatt/riot.json. Gleiche Schritte haben dieselbe id wie im Fahrplan, ein Haken gilt also in beiden. */
export interface RiotPlan extends Pick<Fahrplan, 'stand' | 'urteil' | 'rat' | 'phasen' | 'hinweis'> { pruefung?: Notiz[]; stolpern: Notiz[]; texte: { t: string; text: string; inhalt: string }[] }
/** Was Riot für die Freigabe verlangt, Fenster „Publishing“, Reiter „Riot-Regeln“. Kommt aus werkstatt/riotregeln.json. */
export interface RiotRegelwerk { stand: string; urteil: Fahrplan['urteil']; spiel: { titel: string; text: string; marke: string; farbe: 'gut' | 'warn' | 'schlecht'; ablauf: Notiz[]; grenzen: Notiz[] }; gruppen: { t: string; text?: string; punkte: Notiz[] }[]; offen: Notiz[]; hinweis: string }
/** Wie weit der Fahrplan ist. `dran` ist der erste Schritt ohne Haken, `phase` die Phase dazu. */
export function wegStand(f: Pick<Fahrplan, 'phasen'>, wahl: Record<string, { wahl: Wahl }>) {
  const fertig = (s: Schritt) => wahl[s.id]?.wahl === 'ja', alle = f.phasen.flatMap((p) => p.schritte), phase = f.phasen.findIndex((p) => !p.schritte.every(fertig));
  return { von: alle.length, fertig: alle.filter(fertig).length, phase, dran: phase < 0 ? null : f.phasen[phase].schritte.find((s) => !fertig(s))! };
}
/** Aufgaben für den Nutzer selbst, zum Beispiel etwas verschicken. Dort heißt es „Erledigt“ statt „Ja“. */
export const istAufgabe = (p: { id: string }) => p.id.startsWith('m-');
/** Die Liste des Nutzers auf der Startseite: alles, was nur er erledigen kann. Was hakt, bleibt stehen, bis es geklärt ist. */
export const deineListe = <P extends Punkt>(punkte: P[], wahl: Record<string, { wahl: Wahl }>): P[] => punkte.filter((p) => p.status === 'offen' && istFreigabe(p) && istAufgabe(p) && wahl[p.id]?.wahl !== 'ja').sort((a, b) => (a.reihe ?? 0) - (b.reihe ?? 0));
export const gruss = (stunde: number) => (stunde >= 4 && stunde < 11 ? 'Guten Morgen' : stunde >= 18 || stunde < 4 ? 'Guten Abend' : 'Hallo');
/** Vorschläge, zu denen es noch keine Antwort gibt. Empfohlene zuerst. */
export const geplant = (punkte: Punkt[], wahl: Record<string, { wahl: Wahl }>, anzahl = 3) => punkte.filter((p) => p.status === 'offen' && !istFreigabe(p) && !wahl[p.id]?.wahl).sort((a, b) => Number(!!b.tipp) - Number(!!a.tipp) || (a.reihe ?? 0) - (b.reihe ?? 0)).slice(0, anzahl);
/** Ein Testerplatz in einem Satz. gut null: wartet noch auf die Person. */
export function platzText(l: { ok?: boolean; fehler?: string | null } | null, rang: string | null, wann: string): { gut: boolean | null; text: string } {
  if (!l) return { gut: null, text: 'Stand nicht lesbar.' };
  if (l.fehler === 'konto-fehlt') return { gut: null, text: 'Die Riot-ID ist noch nicht eingetragen.' };
  if (!l.ok) return { gut: false, text: `Laden klappt nicht: ${l.fehler ?? 'unbekannter Grund'}.` };
  return { gut: true, text: `Spiele sind da, zuletzt geladen ${wann}. Champion-Zahlen für ${rang ?? 'einen unbekannten Rang'}.` };
}
/** Auftrag für den Knopf „Neue Ideen suchen“ im Fenster „Neues“ */
export const IDEEN_SUCHE = 'Ganz neue Funktionen (Bereich „neu“) und kleine Werkzeuge zum Ausprobieren (Bereich „werkzeug“), vor allem für jemanden, der League noch lernt';
export function auftragsText(art: Art, text: string, punkte: Punkt[], alle: Punkt[]): string {
  const p = punkte.map((x) => `- ${x.titel}: ${x.text}${x.beleg ? ` (Beleg: ${x.beleg})` : ''}`).join('\n');
  if (art === 'vorschlaege') return `Such in der App nach höchstens 6 neuen Verbesserungen, die dem Nutzer beim Besserwerden oder bei der Bedienung am meisten helfen. ${text ? `Schwerpunkt: ${text}. ` : ''}Jeder Vorschlag braucht einen Beleg aus Code, Daten oder einer offiziellen Seite. „sicher“ ist nur wahr, wenn du es selbst nachgesehen hast. Diese Punkte gibt es schon, wiederhole sie nicht:\n${alle.map((x) => `- ${x.titel}`).join('\n')}`;
  return [p && `Setz diese vom Nutzer ausgewählten Punkte um. Prüf den Beleg vorher am Code. Stimmt er nicht, bau nichts und sag es:\n${p}`, text].filter(Boolean).join('\n\n');
}
const str = { type: 'string' };
export const VORSCHLAG_SCHEMA = { type: 'object', additionalProperties: false, required: ['vorschlaege'], properties: { vorschlaege: { type: 'array', maxItems: 6, items: { type: 'object', additionalProperties: false, required: ['titel', 'text', 'beleg', 'aufwand', 'bereich', 'sicher'], properties: { titel: { ...str, description: 'Höchstens 7 Wörter' }, text: { ...str, description: 'Höchstens zwei kurze Sätze, was der Nutzer davon hat' }, beleg: { ...str, description: 'Wo genau gesehen' }, aufwand: { enum: ['klein', 'mittel', 'groß'] }, bereich: { enum: ['fehler', 'bedienung', 'daten', 'regeln', 'neu', 'werkzeug'], description: 'neu: eine Funktion, die es noch gar nicht gibt. werkzeug: ein kleiner Helfer, den man antippt und ausprobiert' }, sicher: { type: 'boolean' } } } } } };

/** Übersetzt einen Arbeitsschritt in einen Satz, den man ohne Technikwissen versteht. */
export function lesbar(name: string, e: Record<string, unknown>, ordner: string[] = []): string {
  const kurz = (p: unknown) => { let s = String(p ?? ''); for (const o of ordner) s = s.replace(`${o}/`, ''); return s.split('/').slice(-2).join('/'); };
  switch (name) {
    case 'Read': return `Liest ${kurz(e.file_path)}`; case 'Edit': return `Ändert ${kurz(e.file_path)}`; case 'Write': return `Schreibt ${kurz(e.file_path)}`;
    case 'Glob': case 'Grep': return `Sucht nach „${String(e.pattern ?? '').slice(0, 40)}“`; case 'WebSearch': return `Sucht im Netz: ${String(e.query ?? '').slice(0, 80)}`;
    case 'WebFetch': try { return `Liest ${new URL(String(e.url)).hostname}`; } catch { return 'Liest eine Internetseite'; }
    case 'Bash': { const c = String(e.command ?? ''); return /vitest|npm test/.test(c) ? 'Lässt die Tests laufen' : /npm run build|tsc/.test(c) ? 'Baut die App zur Probe' : /^git (status|diff|log)/.test(c) ? 'Sieht sich die Änderungen an' : String(e.description ?? 'Führt einen Befehl aus').slice(0, 90); }
    case 'StructuredOutput': return 'Schreibt die Vorschläge auf'; default: return '';
  }
}
/** Der Bauauftrag, zu dem ungesicherte Änderungen gehören. Eine Frage danach darf ihn nicht verdecken. */
export const offenerBau = <T extends { art: Art; stand: string }>(l: T[]): T | undefined => { const a = l.find((x) => x.art === 'bauen'); return a && ['rot', 'gestoppt', 'fehler'].includes(a.stand) ? a : undefined; };
/** Holt die geänderten Seiten aus der letzten Zeile der Antwort. */
export function seitenAus(antwort: string): { antwort: string; seiten: string[] } {
  const m = /\n?[^\S\n]*\**Seiten:\**[^\S\n]*([^\n]*)\s*$/i.exec(antwort); if (!m) return { antwort, seiten: [] };
  return { antwort: antwort.slice(0, m.index).trimEnd(), seiten: m[1].split(',').map((x) => x.trim().replace(/^[#/`„"]+|[`“".]+$/g, '')).filter((x) => x !== 'keine' && /^[a-z]+(\/[A-Za-z0-9]+){0,2}$/.test(x)).slice(0, 2) };
}
/** Bilder kommen als Daten-Adresse aus der Oberfläche. Nur echte Bilder, höchstens vier. */
export function bilderAus(x: unknown): { endung: 'png' | 'jpg'; daten: string }[] {
  return (Array.isArray(x) ? x : []).flatMap((b) => { const m = typeof b === 'string' && b.length < 12e6 ? /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(b) : null; return m ? [{ endung: m[1] === 'png' ? 'png' as const : 'jpg' as const, daten: m[2] }] : []; }).slice(0, 4);
}
/** Ein Auftrag, der wartet, bis der laufende fertig ist */
export interface Wartend { id: string; text: string; art: Art; punkte: string[]; weiter?: string; bilder: string[] }
/** Warum gerade nichts Neues gebaut werden kann. null: frei. Zwei Aufträge im selben Ordner würden sich gegenseitig überschreiben. */
export function sperrGrund(geaendert: string[], letzter?: { stand: string; text: string }): string | null {
  if (!geaendert.length) return null;
  if (letzter && ['rot', 'gestoppt', 'fehler'].includes(letzter.stand)) return `Dein Auftrag „${letzter.text.length > 60 ? `${letzter.text.slice(0, 60).trimEnd()} …` : letzter.text}“ ist noch nicht abgeschlossen. Mach ihn weiter oder leg ihn weg.`;
  return 'Gerade wird außerhalb des Cockpits an der App gebaut, zum Beispiel im Terminal. Sobald das gesichert ist, geht es hier weiter. Deine Auswahl bleibt erhalten.';
}

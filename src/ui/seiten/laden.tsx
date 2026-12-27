import { vorWieLange } from '../../kern/format.ts';
import { beispiel, cockpit, istGast, jetztLaden, konto, ladeStatus, lage, testmodus, wartetAufLaden, zugang } from '../zustand.ts';
import { anmeldungOffen } from './anmeldung.tsx';
import { Icon, Knopf, gehe, weg } from '../teile.tsx';

export const LADE_FEHLER: Record<string, [string, string]> = {
  'schluessel-fehlt': ['Der Riot-Schlüssel fehlt noch', 'Trag RIOT_API_KEY bei GitHub ein. Die Schritte stehen unter „Einrichtung“.'],
  'schluessel-abgelaufen': ['Dein Riot-Schlüssel ist abgelaufen', 'Hol dir auf developer.riotgames.com einen neuen und ersetze RIOT_API_KEY bei GitHub.'],
  'konto-fehlt': ['Deine Riot-ID fehlt noch', 'Trag sie unter „Einstellungen“ ein, zum Beispiel Name#EUW.'],
  'konto-unbekannt': ['Riot kennt diese Riot-ID nicht', 'Nach dem # steht nicht immer EUW. Schreib Name und Kürzel genau so ab, wie sie im LoL-Client stehen.'],
  'riot-stoerung': ['Riot antwortet gerade nicht', 'Das liegt nicht an dir. Die App versucht es später von selbst wieder.'],
  unbekannt: ['Beim Laden ist etwas schiefgegangen', 'Die App versucht es später von selbst noch einmal.'],
};
export const GH_FEHLER: Record<string, [string, string]> = {
  token: ['Dein GitHub-Token gilt nicht mehr', 'Erstelle einen neuen und trag ihn unter „Einrichtung“ ein. Deine Änderungen bleiben gespeichert.'],
  rechte: ['Der Token darf hier nicht schreiben', 'Er braucht „Contents: Read and write“ für lol-coach-daten.'],
  'nicht-gefunden': ['Dein Daten-Repo ist nicht zu finden', 'Prüf den Namen und ob der Token für dieses Repo gilt.'],
  limit: ['GitHub bremst gerade', 'Zu viele Anfragen in kurzer Zeit. In spätestens einer Stunde geht es weiter.'],
  stoerung: ['GitHub antwortet gerade nicht richtig', 'Die App versucht es gleich noch einmal.'], konflikt: ['Zwei Geräte haben gleichzeitig gespeichert', 'Die App führt beides gleich zusammen.'],
};
/** Dieselben Fehler für eingeladene Personen: ohne Token, Schlüssel und Repo, denn das können sie nicht selbst beheben. */
const SAG = 'Sag der Person Bescheid, die dich eingeladen hat.', NEU = 'Lass dir einen neuen schicken und trag ihn unter „Einrichtung“ ein.';
export const GAST_FEHLER: Record<string, [string, string]> = {
  'schluessel-fehlt': ['Neue Spiele laden gerade nicht', SAG], 'schluessel-abgelaufen': ['Neue Spiele laden gerade nicht', SAG],
  token: ['Dein Code gilt nicht mehr', NEU], rechte: ['Dein Code gilt nicht mehr', NEU], 'nicht-gefunden': ['Dein Code gilt nicht mehr', NEU],
  limit: ['Gerade geht es nicht weiter', 'Du musst nichts tun. In spätestens einer Stunde klappt es wieder.'], stoerung: ['Die Verbindung klappt gerade nicht', 'Die App versucht es gleich noch einmal.'],
};
/** Kurzer Titel zu einem Ladefehler, passend zur Person. */
export const ladeFehler = (f: string) => ((istGast.value && GAST_FEHLER[f]) || (LADE_FEHLER[f] ?? LADE_FEHLER.unbekannt));
export function LadeKnopf({ gross = false }: { gross?: boolean }) {
  const l = !!wartetAufLaden.value;
  if (!zugang.value) return gross ? <Knopf onClick={() => gehe('einrichtung')}>App einrichten</Knopf> : null;
  return gross ? <Knopf disabled={l} onClick={() => void jetztLaden()}>{l ? 'Lädt …' : 'Jetzt laden'}</Knopf>
    : <button type="button" class={`rund ${l ? 'dreht' : ''}`} disabled={l} aria-label={l ? 'Spiele werden geladen' : 'Jetzt laden'} title="Jetzt laden" onClick={() => void jetztLaden()}><Icon n="laden" /></button>;
}
/** Eine Zeile oben, nur wenn etwas nicht stimmt. */
export function Hinweise() {
  if (cockpit.value && /^(zentrale|einrichtung)/.test(weg.value)) return null;
  if (testmodus.value && cockpit.value) return <aside class="hinweis test"><p><b>Beispiel.</b> Alle Spiele und Zahlen hier sind erfunden, bis deine echten Spiele da sind.</p><button type="button" onClick={() => (beispiel.value = false)}>Ausblenden</button></aside>;
  // Beim ersten Einrichten führt die Seite selbst durch, eine Warnung würde nur erschrecken.
  if (weg.value === 'test' && (!zugang.value || !konto.value)) return null;
  // Auf der Startseite steht die Anmeldung selbst, erfundene Zahlen gibt es dort keine.
  if (weg.value === 'start' && !cockpit.value && testmodus.value) return null;
  if (testmodus.value) return <aside class="hinweis test"><p><b>Testdaten.</b> Alle Spiele und Zahlen hier sind erfunden.</p><a href="#/einrichtung">Einrichten</a></aside>;
  if (!zugang.value) return null;
  // Die letzte Meldung über das Konto ist überholt, sobald eine Riot-ID eingetragen ist und neu geladen wird.
  const g = lage.value, alt = ladeStatus.value, s = alt?.fehler?.startsWith('konto') && konto.value && (alt.fehler === 'konto-fehlt' || wartetAufLaden.value) || (weg.value === 'start' && alt?.fehler?.startsWith('konto') && anmeldungOffen()) ? null : alt;
  if (g.zustand === 'offline') return <aside class="hinweis"><p><b>Kein Internet.</b> Du siehst den letzten Stand{g.zuletzt ? ` (${vorWieLange(g.zuletzt)})` : ''}.{g.offen ? ` ${g.offen === 1 ? 'Eine Änderung wird' : `${g.offen} Änderungen werden`} später übertragen.` : ''}</p></aside>;
  const f = g.zustand === 'fehler' && g.fehler ? (istGast.value && GAST_FEHLER[g.fehler]) || GH_FEHLER[g.fehler] : s && !s.ok && s.fehler ? ladeFehler(s.fehler) : null;
  return f && <aside class="hinweis warn"><Icon n="warnung" /><p><b>{f[0]}.</b> {f[1]}</p><button type="button" onClick={() => gehe(s?.fehler?.startsWith('konto') && g.zustand !== 'fehler' ? 'mehr' : 'einrichtung')}>Beheben</button></aside>;
}
export function LadeStand() {
  const s = ladeStatus.value; if (testmodus.value || !s) return null;
  return <p class="leise stand">Zuletzt geladen: {s.letzterErfolg ? vorWieLange(s.letzterErfolg) : 'noch nie'}</p>;
}

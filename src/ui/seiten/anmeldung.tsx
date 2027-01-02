// Begrüßung und Anmeldung auf der Startseite. Ohne Riot-ID allgemein, danach persönlich mit dem Spielernamen.
import { useState } from 'preact/hooks';
import { liesRiotId } from '../../kern/riotid.ts';
import { zeigeBeispiel, neueWege, alleSpiele, champName, cockpit, imScriptable, konto, ladeStatus, lage, setzeKonto, verbinde, wartetAufLaden, zugang } from '../zustand.ts';
import { Gruss } from '../belohnungen.tsx';
import { Auswahl, Icon, Knopf, gehe } from '../teile.tsx';
import { REGIONEN } from './mehr.tsx';

const besitzer = location.hostname.match(/^([\w-]+)\.github\.io$/)?.[1];
/** Jede eingeladene Person hat ihren eigenen privaten Platz. Der Code passt nur zu einem davon, daran erkennt die App, wer es ist. */
export const GAESTE = ['lol-coach-gast', ...Array.from({ length: 11 }, (_, i) => `lol-coach-gast-${i + 2}`)];
export const gastRepos = () => GAESTE.map((g) => `${besitzer ?? 'nutzer'}/${g}`);
/** Sucht den Platz, zu dem der Code passt. null, wenn es geklappt hat, sonst der Satz für die Person. */
export async function verbindeMitCode(code: string): Promise<string | null> {
  for (const repo of [...gastRepos(), `${besitzer ?? 'nutzer'}/lol-coach-daten`]) {
    const x = await verbinde({ token: code, repo }); if (!x) return null;
    if (/Internet/.test(x)) return 'Keine Verbindung. Prüf dein Internet.';
  }
  return 'Der Code passt nicht. Ist er vollständig kopiert und noch gültig?';
}

const unbekannt = () => ladeStatus.value?.fehler === 'konto-unbekannt' && !wartetAufLaden.value;
/** Steht gerade das Anmeldefeld auf der Startseite? Dann braucht es oben keine Warnung dazu. */
export function anmeldungOffen(): boolean {
  if (!zugang.value) return !cockpit.value && !imScriptable.value;
  // Auf einem neuen Gerät kommt die Riot-ID erst mit dem ersten Abgleich.
  return konto.value ? unbekannt() : !!lage.value.zuletzt;
}

export function Begruessung() {
  const k = zugang.value ? konto.value : null, letztes = k ? alleSpiele.value[0] : undefined;
  const neu = !zugang.value && anmeldungOffen();
  return <><Gruss champ={letztes?.champ ?? 'Jinx'} vorn={k ? (alleSpiele.value.length ? 'Willkommen zurück,' : 'Willkommen,') : undefined} name={k ? k.name : 'Herzlich willkommen'}
    unter={letztes && neueWege.value ? undefined : letztes ? `Zuletzt gespielt: ${champName(letztes.champ)}` : k ? 'Deine Spiele kommen gleich.' : neu ? 'Dein Coach für League of Legends. Vor dem Spiel dein Plan, danach deine Fehler erklärt.' : anmeldungOffen() ? 'Trag unten deine Riot-ID ein.' : 'Dein Coach für League of Legends'} />
    {neu && <Knopf onClick={() => { zeigeBeispiel(); gehe('vorspiel'); }}>Ohne Code ansehen<Icon n="vor" /></Knopf>}</>;
}

export function Anmeldung() {
  const k = zugang.value ? konto.value : null;
  if (anmeldungOffen()) return <Formular key={k ? 'alt' : 'neu'} />;
  if (!k) return null;
  const laedt = !alleSpiele.value.length && (!!wartetAufLaden.value || !ladeStatus.value?.letzterErfolg);
  return <a class="angemeldet" href="#/mehr"><Icon n={laedt ? 'laden' : 'haken'} /><span><b translate={false}>{k.name}#{k.tag}</b><span>{laedt ? 'Deine Spiele werden geladen. Das dauert ungefähr fünf Minuten.' : 'Riot-ID ändern'}</span></span><Icon n="vor" /></a>;
}
function Formular() {
  const k = konto.value, ohneCode = !!zugang.value, falsch = !!k && unbekannt();
  const [id, setzeId] = useState(k ? `${k.name}#${k.tag}` : ''), [code, setzeCode] = useState(''), [region, setzeR] = useState(k?.region ?? 'EUW'), [f, setzeF] = useState<{ id?: string; code?: string }>(falsch ? { id: 'Diese Riot-ID gibt es bei Riot nicht. Dein Anmeldename ist etwas anderes, und nach dem # steht nicht immer EUW. Geh im LoL-Client mit der Maus über deinen Namen und schreib beides genau so ab.' } : {}), [l, setzeL] = useState(false);
  const los = async (e: Event) => {
    e.preventDefault(); if (l) return; const r = liesRiotId(id), c = code.trim();
    const neu = { id: r ? undefined : id.trim() ? 'Schreib sie mit Kürzel, zum Beispiel Name#EUW.' : 'Trag deine Riot-ID ein, zum Beispiel Name#EUW.', code: ohneCode || c ? undefined : 'Füg den Code ein, den du bekommen hast.' };
    setzeF(neu); if (!r || neu.code) { document.getElementById(r ? 'zcode' : 'startid')?.focus(); return; }
    setzeL(true); const x = ohneCode ? null : await verbindeMitCode(c); if (x) { setzeL(false); setzeF({ code: x }); return; }
    await setzeKonto({ ...r, region });
  };
  return <form class="karte formular anmeldung" onSubmit={los} noValidate>
    <div><h2>Verbinde dein Spiel</h2><p class="leise">Mit deiner Riot-ID holt die App deine letzten Spiele. Dein Passwort brauchst du nicht.</p></div>
    <div class="feld-eins"><label for="startid">Riot-ID</label><input id="startid" value={id} onInput={(e) => setzeId(e.currentTarget.value)} placeholder="Name#EUW" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck={false} enterkeyhint={ohneCode ? 'go' : 'next'} aria-describedby="startidf" aria-invalid={!!f.id} /><p id="startidf" class={f.id ? 'fehlertext' : 'leise'} role={f.id ? 'alert' : undefined}>{f.id || 'Du findest sie im Spiel, wenn du mit der Maus über deinen Namen gehst.'}</p></div>
    <div class="feld-eins"><span class="feldname" aria-hidden="true">Region</span><Auswahl name="Region" wert={region} setze={setzeR} werte={REGIONEN} /></div>
    {!ohneCode && <div class="feld-eins"><label for="zcode">Dein Zugangscode</label><input id="zcode" type="password" placeholder="Hier einfügen" value={code} onInput={(e) => setzeCode(e.currentTarget.value)} autocomplete="off" autocapitalize="none" spellcheck={false} enterkeyhint="go" aria-describedby="zcodef" aria-invalid={!!f.code} /><p id="zcodef" class={f.code ? 'fehlertext' : 'leise'} role={f.code ? 'alert' : undefined}>{f.code || 'Du hast ihn mit der Einladung bekommen. Wer dich eingeladen hat, kann deine Spiele, Ziele und Notizen sehen.'}</p></div>}
    <Knopf type="submit" disabled={l}>{l ? 'Verbindet …' : 'Los geht’s'}</Knopf></form>;
}

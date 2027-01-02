// Testzugang für Freunde und Rückmeldungen an den Besitzer der App.
import { useState } from 'preact/hooks';
import { vorWieLange } from '../../kern/format.ts';
import { neueWege, feedback, konto, schickeFeedback, zeige, zugang, type Feedback } from '../zustand.ts';
import { Block, Icon, Karte, Knopf, Seite, Wahl, gehe } from '../teile.tsx';
import { gastRepos, verbindeMitCode } from './anmeldung.tsx';
import { KontoFeld } from './mehr.tsx';

const ARTEN: [Feedback['art'], string][] = [['fehler', 'Fehler'], ['wunsch', 'Wunsch'], ['unklar', 'Unklar']];

export function Rueckmeldung() {
  const [art, setzeA] = useState<Feedback['art']>('fehler'), [text, setzeT] = useState(''), alt = [...feedback.value].sort((a, b) => b.zeit - a.zeit);
  return <Seite titel="Rückmeldung" zurueck={['mehr', 'Einstellungen']} unter="Was stört dich, was fehlt dir? Ein Satz reicht.">
    {!zugang.value ? <Karte><p>Rückmeldungen gehen erst, wenn die App verbunden ist.</p><Knopf onClick={() => gehe('start')}>Jetzt verbinden</Knopf></Karte> : <form class="karte formular" onSubmit={async (e) => { e.preventDefault(); if (!text.trim()) return; await schickeFeedback(art, text.trim()); setzeT(''); zeige('Danke, ist angekommen'); }}>
      <Wahl name="Art" wert={art} setze={setzeA} werte={ARTEN} />
      <label for="fb">{art === 'fehler' ? 'Was ist passiert, und auf welcher Seite?' : art === 'wunsch' ? 'Was hättest du gern?' : 'Was hast du nicht verstanden?'}</label><textarea id="fb" rows={4} maxLength={2000} value={text} onInput={(e) => setzeT(e.currentTarget.value)} />
      <Knopf type="submit" disabled={!text.trim()}>Abschicken</Knopf></form>}
    {alt.length > 0 && <Block titel="Schon geschickt"><div class="karte liste">{alt.map((f) => <div class="zeile" key={f.id}><span class="zeilentext"><span class="zeilentitel" translate={false}>{f.text}</span><span class="leise">{ARTEN.find(([a]) => a === f.art)?.[1]}, {vorWieLange(f.zeit)}</span></span></div>)}</div></Block>}
  </Seite>;
}

/** Einstieg für einen Freund: Code einfügen, Riot-ID eintragen, fertig. */
export function Testzugang() {
  const [code, setze] = useState(''), [f, setzeF] = useState(''), [l, setzeL] = useState(false), repos = gastRepos(), z = zugang.value;
  if (z && !repos.includes(z.repo)) return <Seite titel="Testzugang"><Karte><p>Dieses Gerät ist schon mit eigenen Daten verbunden. Der Testzugang ist für das Handy oder den Rechner deines Freundes.</p></Karte></Seite>;
  return <Seite titel="Willkommen beim Test" zurueck={neueWege.value ? ['start', 'Startseite'] : undefined} unter="Gankmaster zeigt dir nach dem Spiel, was dich Spiele kostet.">
    {!z ? <Block titel="1. Code einfügen"><form class="karte formular" onSubmit={async (e) => { e.preventDefault(); if (!code.trim()) { setzeF('Füg zuerst den Code ein, den du bekommen hast.'); return; } setzeL(true); const x = await verbindeMitCode(code.trim()); setzeL(false); setzeF(x ?? ''); if (!x) setze(''); }}>
      <label for="code">Dein Zugangscode</label><input id="code" type="password" value={code} onInput={(e) => setze(e.currentTarget.value)} autocomplete="off" autocapitalize="none" spellcheck={false} aria-describedby="cf" aria-invalid={!!f} />
      <p id="cf" class={f ? 'fehlertext' : 'leise'} role={f ? 'alert' : undefined}>{f || 'Er bleibt nur auf diesem Gerät.'}</p><Knopf type="submit" disabled={l}>{l ? 'Prüft …' : 'Weiter'}</Knopf></form></Block>
      : !konto.value ? <Block titel="2. Deine Riot-ID"><KontoFeld /><p class="leise">Dein Riot-Passwort braucht hier niemand. Gib es nirgends in dieser App ein.</p></Block>
      : <Block titel="Fertig"><Karte><p><Icon n="haken" /> Deine letzten Spiele werden geladen. Beim ersten Mal dauert das ungefähr fünf Minuten.</p><div class="knoepfe"><Knopf onClick={() => gehe('start')}>Zur App</Knopf><Knopf art="sanft" onClick={() => gehe('feedback')}>Rückmeldung geben</Knopf></div></Karte></Block>}
    <Block titel="Gut zu wissen"><Karte><ul class="punkte"><li>Wer dich eingeladen hat, kann deine geladenen Spiele, Ziele, Notizen und Rückmeldungen sehen.</li><li>Willst du aufhören, sag Bescheid. Dann werden deine Daten gelöscht.</li></ul></Karte></Block>
  </Seite>;
}

// Testzugang für Freunde und Rückmeldungen an den Besitzer der App.
import { useState } from 'preact/hooks';
import { vorWieLange } from '../../kern/format.ts';
import { feedback, konto, schickeFeedback, verbinde, zeige, zugang, type Feedback } from '../zustand.ts';
import { Block, Icon, Karte, Knopf, Seite, Wahl, gehe } from '../teile.tsx';
import { KontoFeld } from './mehr.tsx';

const besitzer = location.hostname.match(/^([\w-]+)\.github\.io$/)?.[1];
/** Jede eingeladene Person hat ihren eigenen privaten Platz. Der Code passt nur zu einem davon, daran erkennt die App, wer es ist. */
export const GAESTE = ['lol-coach-gast', ...Array.from({ length: 11 }, (_, i) => `lol-coach-gast-${i + 2}`)];
const ARTEN: [Feedback['art'], string][] = [['fehler', 'Fehler'], ['wunsch', 'Wunsch'], ['unklar', 'Unklar']];

export function Rueckmeldung() {
  const [art, setzeA] = useState<Feedback['art']>('fehler'), [text, setzeT] = useState(''), alt = [...feedback.value].sort((a, b) => b.zeit - a.zeit);
  return <Seite titel="Rückmeldung" zurueck={['mehr', 'Einstellungen']} unter="Was stört dich, was fehlt dir? Ein Satz reicht.">
    {!zugang.value ? <Karte><p>Rückmeldungen gehen erst, wenn die App verbunden ist.</p></Karte> : <form class="karte formular" onSubmit={async (e) => { e.preventDefault(); if (!text.trim()) return; await schickeFeedback(art, text.trim()); setzeT(''); zeige('Danke, ist angekommen'); }}>
      <Wahl name="Art" wert={art} setze={setzeA} werte={ARTEN} />
      <label for="fb">{art === 'fehler' ? 'Was ist passiert, und auf welcher Seite?' : art === 'wunsch' ? 'Was hättest du gern?' : 'Was hast du nicht verstanden?'}</label><textarea id="fb" rows={4} maxLength={2000} value={text} onInput={(e) => setzeT(e.currentTarget.value)} />
      <Knopf type="submit" disabled={!text.trim()}>Abschicken</Knopf></form>}
    {alt.length > 0 && <Block titel="Schon geschickt"><div class="karte liste">{alt.map((f) => <div class="zeile" key={f.id}><span class="zeilentext"><span class="zeilentitel" translate={false}>{f.text}</span><span class="leise">{ARTEN.find(([a]) => a === f.art)?.[1]}, {vorWieLange(f.zeit)}</span></span></div>)}</div></Block>}
  </Seite>;
}

/** Einstieg für einen Freund: Code einfügen, Riot-ID eintragen, fertig. */
export function Testzugang() {
  const [code, setze] = useState(''), [f, setzeF] = useState(''), [l, setzeL] = useState(false), repos = GAESTE.map((g) => `${besitzer ?? 'nutzer'}/${g}`), z = zugang.value;
  if (z && !repos.includes(z.repo)) return <Seite titel="Testzugang"><Karte><p>Dieses Gerät ist schon mit eigenen Daten verbunden. Der Testzugang ist für das Handy oder den Rechner deines Freundes.</p></Karte></Seite>;
  return <Seite titel="Willkommen beim Test" unter="LoL Coach zeigt dir nach dem Spiel, was dich Spiele kostet.">
    {!z ? <Block titel="1. Code einfügen"><form class="karte formular" onSubmit={async (e) => { e.preventDefault(); if (!code.trim()) { setzeF('Füg zuerst den Code ein, den du bekommen hast.'); return; } setzeL(true); let x: string | null = ''; for (const repo of repos) { x = await verbinde({ token: code.trim(), repo }); if (!x) break; } setzeL(false); setzeF(x ? 'Der Code passt nicht. Ist er vollständig kopiert und noch gültig?' : ''); if (!x) setze(''); }}>
      <label for="code">Dein Zugangscode</label><input id="code" type="password" value={code} onInput={(e) => setze(e.currentTarget.value)} autocomplete="off" autocapitalize="none" spellcheck={false} aria-describedby="cf" aria-invalid={!!f} />
      <p id="cf" class={f ? 'fehlertext' : 'leise'} role={f ? 'alert' : undefined}>{f || 'Er bleibt nur auf diesem Gerät.'}</p><Knopf type="submit" disabled={l}>{l ? 'Prüft …' : 'Weiter'}</Knopf></form></Block>
      : !konto.value ? <Block titel="2. Deine Riot-ID"><KontoFeld /><p class="leise">Dein Riot-Passwort braucht hier niemand. Gib es nirgends in dieser App ein.</p></Block>
      : <Block titel="Fertig"><Karte><p><Icon n="haken" /> Deine letzten Spiele werden geladen. Beim ersten Mal dauert das ungefähr fünf Minuten.</p><div class="knoepfe"><Knopf onClick={() => gehe('coach')}>Zur App</Knopf><Knopf art="sanft" onClick={() => gehe('feedback')}>Rückmeldung geben</Knopf></div></Karte></Block>}
    <Block titel="Gut zu wissen"><Karte><ul class="punkte"><li>Wer dich eingeladen hat, kann deine geladenen Spiele, Ziele, Notizen und Rückmeldungen sehen.</li><li>Willst du aufhören, sag Bescheid. Dann werden deine Daten gelöscht.</li></ul></Karte></Block>
  </Seite>;
}

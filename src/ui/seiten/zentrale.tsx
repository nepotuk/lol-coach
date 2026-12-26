// Startseite im Mac-Cockpit: Was ist angeschlossen, was fehlt noch, und wie kommen die Spiele herein?
import { useState } from 'preact/hooks';
import { vorWieLange, zahl } from '../../kern/format.ts';
import { cockpit, echteSpiele, frischeCockpit, jetztLaden, konto, ladeStatus, lage, metaStatus, sammleMeta, setzeSchluessel, wartetAufLaden, zeige, zugang } from '../zustand.ts';
import { Block, Icon, Karte, Klapp, Knopf, Seite, gehe } from '../teile.tsx';
import { KontoFeld } from './mehr.tsx';
import { LADE_FEHLER } from './laden.tsx';

const ANTRAG = `LoL Coach is a private, non-commercial learning tool. I use it myself, and one friend will test it and tell me what is missing. Everyone enters only their own Riot ID. It is not advertised, there are no accounts, ads or payments.

What it does: after a game has ended, it loads the player's own match history and shows what they can improve: CS and gold compared to my lane opponent, where and when they died, objective participation, vision and item timings. The player sets one goal at a time and sees the progress over the last games. It also counts pick and win rates per champion and role from ranked games, as aggregate statistics only, to learn matchups before a game. Before a game the player can type in the champions of both teams by hand; the tool then lists several fitting items with reasons, based on fixed rules and Data Dragon only. The player decides. For some matchups it shows a second figure from the public API of MetaBot.GG, with a link to the source. No websites are scraped.

What it does not do: no help, overlay or information during a running game, no automation, no reading of game memory or files, no own ranking or MMR system, no data about other players shown by name.

APIs used: ACCOUNT-V1 (PUUID from the Riot ID), MATCH-V5 including timelines, LEAGUE-V4 (the player's own rank and ladder entries for the aggregate statistics), LOL-STATUS-V4, Data Dragon.

Technical: a scheduled job runs about once per hour, respects the rate limit headers and stores results in private repositories. The API key is stored as an encrypted secret and never reaches the client.`;
async function kopiere(t: string) {
  try { await navigator.clipboard.writeText(t); } catch { const f = document.createElement('textarea'); f.value = t; document.body.append(f); f.select(); document.execCommand('copy'); f.remove(); }
  zeige('Kopiert');
}
const Aussen = ({ href, children, art = 'sanft' }: { href: string; children: string; art?: string }) => <a class={`knopf ${art}`} href={href} target="_blank" rel="noopener noreferrer">{children}</a>;

function SchluesselFeld() {
  const [s, setze] = useState(''), [f, setzeF] = useState(''), [l, setzeL] = useState(false);
  return <form class="formular" onSubmit={async (e) => { e.preventDefault(); if (l) return; setzeL(true); setzeF(''); const a = await setzeSchluessel(s); setzeL(false); if (a.ok) { setze(''); zeige(a.text); } else setzeF(a.text); }}>
    <label for="schluessel">Riot-Schlüssel</label><input id="schluessel" type="password" value={s} onInput={(e) => setze(e.currentTarget.value)} placeholder="RGAPI-…" autocomplete="off" spellcheck={false} aria-describedby="sf" aria-invalid={!!f} />
    <p id="sf" class={f ? 'fehlertext' : 'leise'} role={f ? 'alert' : undefined}>{f || (l && 'Einen Moment. Bei einem ganz neuen Schlüssel kann das eine halbe Minute dauern.') || 'Das Cockpit prüft ihn bei Riot und legt ihn verschlüsselt bei GitHub ab. Auf dem Mac bleibt nichts.'}</p>
    <Knopf type="submit" disabled={l || !s.trim()}>{l ? 'Prüft …' : 'Prüfen und speichern'}</Knopf></form>;
}
type Ampel = 'gut' | 'offen' | 'fehler' | 'frei' | 'laeuft';
const WORT: Record<Ampel, string> = { gut: 'Bereit', offen: 'Fehlt noch', fehler: 'Problem', frei: 'Wartet', laeuft: 'Läuft' };
function useStand() {
  const c = cockpit.value, s = ladeStatus.value, k = konto.value, m = metaStatus.value;
  // Eine alte Fehlermeldung zählt nicht mehr, wenn der Schlüssel danach neu gesetzt wurde.
  const frisch = !!(c?.riot && s && c.riot > s.zeit), f = s && !s.ok && !frisch ? s.fehler : null;
  const github: Ampel = c?.ok && zugang.value && lage.value.zustand !== 'fehler' ? 'gut' : 'fehler';
  const riot: Ampel = !c?.riot ? 'offen' : f === 'schluessel-abgelaufen' ? 'fehler' : 'gut';
  const id: Ampel = !k ? 'offen' : f === 'konto-unbekannt' ? 'fehler' : 'gut';
  const schritt = github !== 'gut' ? 'github' : id !== 'gut' ? 'id' : riot !== 'gut' ? 'schluessel' : !echteSpiele.value ? 'laden' : 'fertig';
  return { c, s, k, m, f, github, riot, id, schritt } as const;
}
function Schritt({ x }: { x: ReturnType<typeof useStand> }) {
  const laedt = !!wartetAufLaden.value;
  if (x.schritt === 'github') return <><h3>GitHub antwortet nicht</h3><p>Dort liegen deine Spiele. Prüf dein Internet und versuch es noch einmal.</p><Knopf onClick={async () => { await frischeCockpit(); location.reload(); }}>Noch einmal versuchen</Knopf></>;
  if (x.schritt === 'id') return <><h3>{x.id === 'fehler' ? 'Riot kennt diese Riot-ID nicht' : 'Wie heißt du im Spiel?'}</h3><KontoFeld key={x.k ? 'alt' : 'neu'} /></>;
  if (x.schritt === 'schluessel') return <><h3>{x.riot === 'fehler' ? 'Dein Riot-Schlüssel ist abgelaufen' : 'Riot-Schlüssel holen'}</h3><ol class="schritte"><li>Öffne Riot und melde dich dort mit deinem Riot-Konto an.</li><li>Kopiere den „Development API Key“ von der Startseite.</li><li>Füg ihn hier ein.</li></ol><Aussen href="https://developer.riotgames.com/">Riot öffnen</Aussen><SchluesselFeld /></>;
  if (x.schritt === 'laden') return <><h3>Alles angeschlossen</h3><p>{x.f ? `${(LADE_FEHLER[x.f] ?? LADE_FEHLER.unbekannt)[0]}. ${(LADE_FEHLER[x.f] ?? LADE_FEHLER.unbekannt)[1]}` : 'Jetzt holt das Cockpit deine letzten Spiele. Das dauert ein paar Minuten.'}</p><Knopf disabled={laedt} onClick={() => void jetztLaden()}>{laedt ? 'Lädt …' : 'Spiele laden'}</Knopf></>;
  return <><h3>Alles läuft</h3><p>Neue Spiele kommen jede Stunde von selbst. {x.s?.letzterErfolg ? `Zuletzt ${vorWieLange(x.s.letzterErfolg).replace(/\.$/, '')}.` : ''}</p><div class="knoepfe"><Knopf onClick={() => gehe('heute')}>Letztes Spiel ansehen</Knopf><Knopf art="sanft" disabled={laedt} onClick={() => void jetztLaden()}>{laedt ? 'Lädt …' : 'Jetzt laden'}</Knopf></div></>;
}
const Anschluss = ({ a, titel, children }: { a: Ampel; titel: string; children: preact.ComponentChildren }) => <li class="zeile"><span class={`ampel ${a}`} aria-hidden="true"><Icon n={a === 'gut' ? 'haken' : a === 'fehler' ? 'warnung' : a === 'frei' ? 'pause' : a === 'laeuft' ? 'laden' : 'plus'} /></span><span class="zeilentext"><span class="zeilentitel">{titel}</span><span class="leise">{children}</span></span><b class={`ampelwort ${a}`}>{WORT[a]}</b></li>;
const Weg = ({ icon, titel, marke, art, children }: { icon: 'laden' | 'kamera' | 'pause' | 'spiele'; titel: string; marke: string; art: string; children: preact.ComponentChildren }) => <article class={`karte weg ${art}`}><div class="wegkopf"><Icon n={icon} /><span>{marke}</span></div><h3>{titel}</h3>{children}</article>;

export function Zentrale() {
  const x = useStand(), m = x.m, [sammelt, setze] = useState(false), offen = [x.github, x.id, x.riot].filter((a) => a !== 'gut').length;
  return <Seite titel="Zentrale" unter={offen ? `Noch ${offen === 1 ? 'ein Schritt' : `${offen} Schritte`}, dann laden deine Spiele von selbst.` : 'Alles angeschlossen.'}>
    <div class="zentrale">
      <Block titel={x.schritt === 'fertig' ? 'Stand' : 'Dein nächster Schritt'}><Karte k="schritt"><Schritt x={x} /></Karte></Block>
      <Block titel="Anschlüsse"><ul class="karte liste">
        <Anschluss a={x.github} titel="GitHub">{x.github === 'gut' ? 'Dein privater Speicher, schon verbunden' : 'Gerade nicht erreichbar'}</Anschluss>
        <Anschluss a={x.id} titel="Riot-ID">{x.k ? `${x.k.name}#${x.k.tag}` : 'Dein Name im Spiel, zum Beispiel Name#EUW'}</Anschluss>
        <Anschluss a={x.riot} titel="Riot-Schlüssel">{x.c?.riot ? `Eingetragen ${vorWieLange(x.c.riot)}` : 'Kostenlos, damit Riot deine Spiele herausgibt'}</Anschluss>
        <Anschluss a={x.c?.claude ? 'gut' : 'offen'} titel="Claude">{x.c?.claude ? 'Liest Fotos und erklärt Spiele über dein Abo' : 'Claude Code fehlt auf diesem Mac'}</Anschluss>
        <Anschluss a={m?.gezeigterPatch ? 'gut' : x.c?.sammelt ? 'laeuft' : 'frei'} titel="Meta und Konter">{m?.gezeigterPatch ? `Patch ${m.gezeigterPatch}, ${zahl(m.gesammelt)} Spiele gezählt` : x.c?.sammelt ? 'Wird gerade gezählt, dauert etwa zwei Stunden' : x.riot === 'gut' ? 'Die Sammlung kann starten' : 'Braucht zuerst den Riot-Schlüssel'}</Anschluss>
      </ul>{x.riot === 'gut' && !m?.gezeigterPatch && !x.c?.sammelt && <Knopf art="sanft" disabled={sammelt} onClick={async () => { setze(true); if (!(await sammleMeta())) setze(false); }}>{sammelt ? 'Sammlung gestartet' : 'Meta jetzt sammeln'}</Knopf>}
        <p class="leise">Dein Riot-Passwort brauche ich nie. Gib es nur auf der Seite von Riot ein.</p></Block>
    </div>
    <Block titel="So kommen deine Spiele herein"><div class="wege">
      <Weg icon="laden" titel="Automatisch über Riot" marke="Hauptweg" art="haupt"><p>Jedes Spiel kommt von selbst: Zahlen, Gold pro Minute und wo du gestorben bist. Du musst nichts tun.</p></Weg>
      <Weg icon="kamera" titel="Foto vom Endbildschirm" marke="Nur Reserve" art="reserve"><p>Für Spiele, die Riot nicht liefert. Claude liest die Zahlen ab, du prüfst sie.</p><Knopf art="sanft" onClick={() => gehe('neu')}>Foto hinzufügen</Knopf></Weg>
      <Weg icon="spiele" titel="Video ansehen" marke="Später möglich" art="spaeter"><p>Claude könnte Bilder rund um deine Tode ansehen. Du müsstest dafür am PC aufnehmen.</p></Weg>
      <Weg icon="pause" titel="Hilfe während des Spiels" marke="Verboten" art="nein"><p>Riot verbietet Programme, die dir im Spiel Entscheidungen abnehmen. Das baue ich nicht.</p></Weg>
    </div></Block>
    <Block titel="Schlüssel, der nicht jeden Tag abläuft"><div class="karte liste"><Klapp kopf={<span class="zeilentext"><span class="zeilentitel">Dauerhaften Schlüssel beantragen</span><span class="leise">Der erste Schlüssel gilt 24 Stunden. Dieser Antrag ersetzt ihn.</span></span>}>
      <ol class="schritte"><li>Öffne die Antragsseite und wähle <b>Personal API Key</b>.</li><li>Als Name: <b>LoL Coach</b>.</li><li>Kopiere den fertigen Text und füg ihn als Beschreibung ein. Er ist auf Englisch, weil Riot ihn liest.</li><li>Riot prüft den Antrag. Wie lange das dauert, sagt Riot nicht.</li></ol>
      <div class="knoepfe"><Knopf onClick={() => void kopiere(ANTRAG)}>Text kopieren</Knopf><Aussen href="https://developer.riotgames.com/app-type">Antragsseite öffnen</Aussen></div>{x.riot === 'gut' && <><hr /><p><b>Neuen Schlüssel bekommen?</b> Füg ihn hier ein, er ersetzt den alten.</p><SchluesselFeld /></>}
    </Klapp></div></Block>
  </Seite>;
}

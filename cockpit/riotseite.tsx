// Reiter „Riot-Schlüssel“ unter „Publishing“, am Mac und am Handy gleich: Regelprüfung, Texte zum Kopieren und woran Anträge scheitern. Die Schritte zum Abhaken zeichnet die jeweilige Seite selbst.
import { useState } from 'preact/hooks';
import type { Notiz, RiotPlan } from './werkregeln.ts';

async function kopiere(t: string) { try { await navigator.clipboard.writeText(t); return true; } catch { const f = document.createElement('textarea'); f.value = t; document.body.append(f); f.select(); const ok = document.execCommand('copy'); f.remove(); return ok; } }
function Text({ x }: { x: RiotPlan['texte'][number] }) {
  const [da, setze] = useState<boolean | null>(null);
  return <li class="karte"><h3>{x.t}</h3><p class="leise">{x.text}</p><div class="reihe"><button type="button" class="knopf haupt" onClick={() => void kopiere(x.inhalt).then((ok) => { setze(ok); setTimeout(() => setze(null), 2500); })}>{da ? 'Kopiert' : 'Kopieren'}</button></div>{da === false && <p class="schlecht klein">Das Kopieren hat nicht geklappt. Markier den Text unten von Hand.</p>}<details><summary>Text ansehen</summary><p class="klein" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', userSelect: 'text', WebkitUserSelect: 'text' }}>{x.inhalt}</p></details></li>;
}
const Punkt = ({ x }: { x: Notiz }) => <li><div class="zeile"><div><h3>{x.t}</h3><p class="leise">{x.text}</p>{x.quelle && <p class="klein leise">Quelle: {x.quelle.url ? <a href={x.quelle.url}>{x.quelle.t}</a> : x.quelle.t}</p>}</div>{x.marke && <span class={`marke ${x.farbe ?? ''}`}>{x.marke}</span>}</div></li>;
export const RiotTexte = ({ p }: { p: RiotPlan }) => <section class="teil"><div><h2>Zum Kopieren</h2><p class="leise">Beides funktioniert auch am Handy.</p></div><ul class="liste">{p.texte.map((x) => <Text key={x.t} x={x} />)}</ul></section>;
export const RiotRegeln = ({ p }: { p: RiotPlan }) => <><section class="teil"><div><h2>Passt die App zu Riots Regeln?</h2><p class="leise">Geprüft am Code der App, nicht geschätzt.</p></div><ul class="liste">{p.pruefung.map((x) => <Punkt key={x.t} x={x} />)}</ul></section>
  <section class="teil"><h2>Daran scheitern Anträge</h2><ul class="liste">{p.stolpern.map((x) => <Punkt key={x.t} x={x} />)}</ul></section>
  <p class="leise klein">Nachgesehen am {new Date(p.stand).toLocaleDateString('de-DE')}. {p.hinweis}</p></>;
/** Öffnet den Reiter aus dem Fahrplan heraus */
export const RiotTuer = ({ von, fertig, los }: { von: number; fertig: number; los: () => void }) => <section class="karte"><div class="zeile"><div><h3>Riot-Schlüssel holen</h3><p class="leise">Checkliste, Antragstext und was vorher noch an der App geändert werden muss. {fertig} von {von} erledigt.</p></div><button type="button" class="knopf haupt" onClick={los}>Öffnen</button></div></section>;

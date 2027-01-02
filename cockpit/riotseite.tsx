// Die Riot-Reiter unter „Publishing“, am Mac und am Handy gleich: Texte zum Kopieren (Riot-Schlüssel) und die Regeln samt Antragsfallen (Riot-Regeln). Die Schritte zum Abhaken zeichnet die jeweilige Seite selbst.
import { useState } from 'preact/hooks';
import type { Notiz, RiotPlan, RiotRegelwerk } from './werkregeln.ts';

async function kopiere(t: string) { try { await navigator.clipboard.writeText(t); return true; } catch { const f = document.createElement('textarea'); f.value = t; document.body.append(f); f.select(); const ok = document.execCommand('copy'); f.remove(); return ok; } }
function Text({ x }: { x: RiotPlan['texte'][number] }) {
  const [da, setze] = useState<boolean | null>(null);
  return <li class="karte"><h3>{x.t}</h3><p class="leise">{x.text}</p><div class="reihe"><button type="button" class="knopf haupt" onClick={() => void kopiere(x.inhalt).then((ok) => { setze(ok); setTimeout(() => setze(null), 2500); })}>{da ? 'Kopiert' : 'Kopieren'}</button></div>{da === false && <p class="schlecht klein">Das Kopieren hat nicht geklappt. Markier den Text unten von Hand.</p>}<details><summary>Text ansehen</summary><p class="klein" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', userSelect: 'text', WebkitUserSelect: 'text' }}>{x.inhalt}</p></details></li>;
}
export const RiotTexte = ({ p }: { p: RiotPlan }) => <section class="teil"><div><h2>Zum Kopieren</h2><p class="leise">Beides funktioniert auch am Handy.</p></div><ul class="liste">{p.texte.map((x) => <Text key={x.t} x={x} />)}</ul></section>;
export const RiotStand = ({ p }: { p: RiotPlan }) => <p class="leise klein">Nachgesehen am {datum(p.stand)}. {p.hinweis}</p>;
const datum = (t: string) => new Date(t).toLocaleDateString('de-DE');
function Punkt({ x }: { x: Notiz }) {
  const q = x.quelle, fremd = !!x.art && !/^offiziell/i.test(x.art);
  return <li><div class="zeile"><h3>{x.t}</h3>{x.marke && <span class={`marke ${x.farbe ?? ''}`}>{x.marke}</span>}</div><p class="leise">{x.text}</p>
    {(q || x.art) && <p class="klein leise">{x.art}{x.art && q && ' · '}{q && <>Quelle: {q.url ? <a href={q.url}>{q.t}</a> : q.t}</>}</p>}
    {x.zitat && <details><summary>{fremd ? 'Originalsatz' : 'Originalsatz von Riot'}</summary><p class="klein" lang="en">{x.zitat}</p></details>}</li>;
}
const Punkte = ({ l }: { l: Notiz[] }) => <ul class="punkte">{l.map((x) => <Punkt key={x.t} x={x} />)}</ul>;
const Teil = ({ titel, l }: { titel: string; l: Notiz[] }) => l.length ? <section class="teil"><h2>{titel}</h2><ul class="liste punkte">{l.map((x) => <Punkt key={x.t} x={x} />)}</ul></section> : null;
/** Wie viele Punkte einer Gruppe noch Arbeit brauchen */
function Arbeit({ l }: { l: Notiz[] }) {
  const n = l.filter((x) => x.farbe === 'warn' || x.farbe === 'schlecht').length;
  return <span class={`marke ${!n ? 'gut' : l.some((x) => x.farbe === 'schlecht') ? 'schlecht' : 'warn'}`}>{!n ? 'Nichts zu tun' : n === 1 ? '1 braucht Arbeit' : `${n} brauchen Arbeit`}</span>;
}
/** Der Reiter „Riot-Regeln“. `stolpern` kommt aus riot.json. */
export function RiotRegelSeite({ r, stolpern }: { r: RiotRegelwerk | null; stolpern?: Notiz[] }) {
  const scheitern = <Teil titel="Daran scheitern Anträge" l={stolpern ?? []} />;
  if (!r) return <div class="regelwerk"><p class="leise">Noch keine Regeln da.</p>{scheitern}</div>;
  const s = r.spiel;
  return <div class="regelwerk"><section class="karte urteil"><h2>{r.urteil.titel}</h2><p>{r.urteil.text}</p></section>
    <section class="karte"><div class="zeile"><h2>{s.titel}</h2><span class={`marke ${s.farbe}`}>{s.marke}</span></div><p>{s.text}</p>
      {s.ablauf.length > 0 && <><h3 class="zwischen">Was wann passiert</h3><Punkte l={s.ablauf} /></>}
      {s.grenzen.length > 0 && <><h3 class="zwischen">Was nicht dazukommen darf</h3><Punkte l={s.grenzen} /></>}</section>
    {r.gruppen.length > 0 && <section class="teil"><h2>Die Regeln im Einzelnen</h2>{r.gruppen.map((g) => <details class="karte phase" key={g.t}><summary><b>{g.t}</b><Arbeit l={g.punkte} /></summary>{g.text && <p class="leise">{g.text}</p>}<Punkte l={g.punkte} /></details>)}</section>}
    {scheitern}<Teil titel="Noch offen" l={r.offen} />
    <p class="leise klein">Stand {datum(r.stand)}. {r.hinweis}</p></div>;
}
/** Verweis vom Reiter „Riot-Schlüssel“ auf die Regeln */
export const RegelTuer = ({ los }: { los: () => void }) => <section class="karte"><div class="zeile"><div><h3>Was Riot verlangt</h3><p class="leise">Die Regeln für die Freigabe und ob „Mit Spiel verbinden“ erlaubt ist.</p></div><button type="button" class="knopf haupt" onClick={los}>Öffnen</button></div></section>;
/** Öffnet den Reiter aus dem Fahrplan heraus */
export const RiotTuer = ({ von, fertig, los }: { von: number; fertig: number; los: () => void }) => <section class="karte"><div class="zeile"><div><h3>Riot-Schlüssel holen</h3><p class="leise">Checkliste, Antragstext und was vorher noch an der App geändert werden muss. {fertig} von {von} erledigt.</p></div><button type="button" class="knopf haupt" onClick={los}>Öffnen</button></div></section>;

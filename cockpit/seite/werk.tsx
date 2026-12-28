// Oberfläche der Werkstatt. Läuft nur im Mac-Cockpit und ist kein Teil der App, die am iPhone landet.
import { render, type ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { signal } from '@preact/signals';
import { darfFragen, geplant, gruss, IDEEN_SUCHE, istFreigabe, istNeues, type Art, type Punkt, type Wahl, type Weiter } from '../werkregeln.ts';
import { FUNKTIONEN, GRUPPEN, istFrisch, type Funktion } from '../funktionen.ts';
import type { Auftrag, Probe } from '../werkstatt.ts';
import { Datenstand, NutzerSeite } from './uebersicht.tsx';

interface Schnitt { id: string; titel: string; stand: string; text: string; beleg: string; punkt?: string }
interface Stand { weiter: Weiter | null; name: string | null; gesperrt?: string | null; punkte: Punkt[]; wahl: Record<string, { wahl: Wahl }>; schnittstellen: Schnitt[]; fahrplan: { kurz: string; stand: string; schritte: { t: string; wer: string; text: string; quelle: string }[] } | null; auftrag: Auftrag | null; verlauf: Auftrag[]; git: { zweig: string; geaendert: string[]; unveroeffentlicht: number; nurBeiDir: number }; vorschauDa: boolean; claudeDa: boolean }
const TABS = { start: 'Start', freigeben: 'Freigeben', neues: 'Neues', vorschlaege: 'Vorschläge', pruefen: 'Prüfen', daten: 'Riot-Daten', store: 'App Store', nutzer: 'Nutzer' }; type Tab = keyof typeof TABS;
const ausAdresse = (): Tab => (location.hash.slice(1) in TABS ? (location.hash.slice(1) as Tab) : 'start');
const stand = signal<Stand | null>(null), tab = signal<Tab>(ausAdresse()), meldung = signal(''), weg = signal(false), gewaehlt = signal<string[]>([]), art = signal<Art>('bauen'), text = signal(''), bild = signal(0), /** Seite der App, die rechts gezeigt werden soll */ zeig = signal<{ ziel: string } | null>(null), beschaeftigt = signal('');
addEventListener('hashchange', () => { tab.value = ausAdresse(); });
const gehe = (t: Tab) => { location.hash = t; document.querySelector('.links')?.scrollTo(0, 0); };
let uhr = 0; const sage = (t: string) => { meldung.value = t; clearTimeout(uhr); uhr = window.setTimeout(() => (meldung.value = ''), 6000); };
async function hole() { try { const a = await fetch('/w/stand'); if (!a.ok) throw 0; const n = (await a.json()) as Stand; if (stand.value?.auftrag && !n.auftrag) bild.value++; stand.value = n; weg.value = false; } catch { weg.value = true; } }
async function sende(pfad: string, x: unknown = {}): Promise<boolean> {
  beschaeftigt.value = pfad;
  try { const a = await (await fetch(`/w/${pfad}`, { method: 'POST', body: JSON.stringify(x) })).json(); if (a.text) sage(a.text); await hole(); return !!a.ok; } catch { sage('Das Cockpit antwortet nicht. Schließ das Fenster und öffne es neu.'); return false; } finally { beschaeftigt.value = ''; }
}
const zeit = (t: number) => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const tag = (t: number) => (new Date(t).toDateString() === new Date().toDateString() ? `Heute, ${zeit(t)}` : `${new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}, ${zeit(t)}`);
const wartend = (s: Stand) => s.punkte.filter((p) => istFreigabe(p) && p.status === 'offen' && !['ja', 'nein'].includes(s.wahl[p.id]?.wahl ?? ''));
const offeneJa = (s: Stand) => s.punkte.filter((p) => !istFreigabe(p) && p.status === 'offen' && s.wahl[p.id]?.wahl === 'ja');
const Knopf = ({ haupt, ...x }: { haupt?: boolean; onClick: () => void; disabled?: boolean; children: ComponentChildren }) => <button type="button" class={`knopf${haupt ? ' haupt' : ''}`} {...x} />;
function Auswahl<T extends string>({ name, wert, werte, setze }: { name: string; wert: T | null; werte: [T, string][]; setze: (x: T) => void }) { return <div class="wahl" role="group" aria-label={name}>{werte.map(([k, t]) => <button type="button" key={k} class={k} aria-pressed={wert === k} onClick={() => setze(k)}>{t}</button>)}</div>; }

const ART: [Art, string][] = [['bauen', 'Etwas bauen'], ['fragen', 'Etwas fragen'], ['vorschlaege', 'Neue Ideen suchen']];
const ERKLAERT: Record<Art, string> = { bauen: 'Claude ändert die App. Danach laufen Tests. Nur wenn alles grün ist, wird es gesichert.', fragen: 'Claude liest nur und ändert nichts.', vorschlaege: 'Claude sucht bis zu sechs Ideen. Neue Funktionen landen unter „Neues“, alles andere unter „Vorschläge“.' };
const PLATZ: Record<Art, string> = { bauen: 'Zum Beispiel: Zeig nach dem Spiel zuerst meinen wichtigsten Fehler.', fragen: 'Zum Beispiel: Woher kommt die Zahl bei „Mehrere Tode“?', vorschlaege: 'Schwerpunkt, wenn du einen hast. Sonst leer lassen.' };
function Eingabe({ s }: { s: Stand }) {
  const ja = offeneJa(s), a = art.value, dabei = a === 'bauen' ? gewaehlt.value.filter((i) => ja.some((p) => p.id === i)) : [];
  const los = async () => { if (await sende('starte', { art: a, text: text.value, punkte: dabei })) { text.value = ''; gewaehlt.value = []; } };
  return <section class="teil"><h2>Was machen wir heute?</h2><div class="karte eingabe">
    <Auswahl name="Art des Auftrags" wert={a} werte={ART} setze={(x) => (art.value = x)} />
    <textarea aria-label="Auftrag" value={text.value} placeholder={PLATZ[a]} onInput={(e) => (text.value = e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && e.metaKey) void los(); }} />
    {a === 'bauen' && (ja.length ? <div class="teil"><p class="klein"><b>Von dir mit Ja markiert.</b> <span class="leise">Am besten nur einen oder zwei auf einmal.</span></p>{ja.map((p) => <label class="haken" key={p.id}><input type="checkbox" checked={dabei.includes(p.id)} onChange={(e) => (gewaehlt.value = e.currentTarget.checked ? [...dabei, p.id] : dabei.filter((i) => i !== p.id))} /><span>{p.titel}</span></label>)}</div> : null)}
    {a === 'bauen' && s.gesperrt && <p class="warn klein" role="status">{s.gesperrt}</p>}
    <div class="fuss"><p class="leise klein">{ERKLAERT[a]}</p><Knopf haupt disabled={!s.claudeDa || (a === 'bauen' && !!s.gesperrt) || !!beschaeftigt.value || (a !== 'vorschlaege' && !text.value.trim() && !dabei.length)} onClick={() => void los()}>Los</Knopf>{!s.claudeDa && <span class="schlecht klein">Claude Code fehlt auf diesem Mac.</span>}</div>
  </div></section>;
}
function Laeuft({ a }: { a: Auftrag }) {
  const [, tick] = useState(0); useEffect(() => { const i = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(i); }, []);
  const s = Math.max(0, Math.round((Date.now() - a.start) / 1000));
  return <section class="teil"><h2 class="reihe"><span class="laeuft" />{a.stand === 'prueft' ? 'Wird geprüft' : 'Claude arbeitet'}</h2><div class="karte">
    <div class="reihe aus"><b>{a.text}</b><span class="leise klein" style={{ fontVariantNumeric: 'tabular-nums' }}>{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</span></div>
    <ol class="schritte" aria-live="polite">{a.schritte.slice(-8).map((x) => <li key={`${x.zeit}${x.text}`}><time>{zeit(x.zeit)}</time><span>{x.text}</span></li>)}</ol>
    <div class="reihe"><Knopf disabled={a.stand === 'prueft'} onClick={() => void sende('stopp')}>Stopp</Knopf></div></div></section>;
}
const STAND: Record<Auftrag['stand'], [string, string]> = { laeuft: ['Läuft', 'neu'], prueft: ['Wird geprüft', 'neu'], fertig: ['Fertig', 'gut'], rot: ['Nicht gesichert', 'schlecht'], fehler: ['Hat nicht geklappt', 'schlecht'], gestoppt: ['Angehalten', 'warn'], verworfen: ['Weggelegt', ''], zurueck: ['Zurückgenommen', ''] };
/** Claude schreibt mit Sternchen und Strichen. Hier werden daraus fette Wörter und Listen. */
const fett = (t: string) => t.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((x, i) => (x.startsWith('**') ? <b key={i}>{x.slice(2, -2)}</b> : x.startsWith('`') && x.length > 2 ? <span key={i}>{x.slice(1, -1)}</span> : x));
const Antwort = ({ t }: { t: string }) => <div class="antwort">{t.split('\n').filter((z) => z.trim() && !/^\s*(-{3,}|\*{3,})\s*$/.test(z)).map((z, i) => { const p = /^\s*(?:[-*•]|(\d+)[.)])\s+(.*)$/.exec(z), h = /^#+\s+(.*)$/.exec(z); return h ? <h3 key={i}>{fett(h[1])}</h3> : p ? <p key={i} class="punkt"><i>{p[1] ? `${p[1]}.` : '•'}</i><span>{fett(p[2])}</span></p> : <p key={i}>{fett(z)}</p>; })}</div>;
function Ergebnis({ a, s, neueste }: { a: Auftrag; s: Stand; neueste: boolean }) {
  const [mehr, setze] = useState(''), offen = ['rot', 'gestoppt', 'fehler'].includes(a.stand), ruht = !!beschaeftigt.value || !!s.auftrag;
  return <div class="teil"><Antwort t={a.antwort} />
    {a.pruefung && <p class={`klein ${a.pruefung.tests && a.pruefung.bau ? 'gut' : 'schlecht'}`}>{a.pruefung.text}</p>}
    {a.stand === 'fertig' && a.art === 'bauen' && !a.dateien.length && <p class="klein warn">An der App wurde nichts geändert.</p>}
    {neueste && !(a.stand === 'fertig' && a.dateien.length) && a.freigaben.map((f, i) => <div class="karte" style={{ background: 'var(--hoch)' }} key={f.text}><p><b>Dafür fehlte Claude die Erlaubnis:</b> {f.text}</p><code>{String(f.eingabe.command ?? f.eingabe.url ?? f.eingabe.file_path ?? f.werkzeug)}</code>{darfFragen(f) ? <div class="reihe"><Knopf disabled={ruht} onClick={() => void sende('starte', { weiter: a.id, freigabe: i })}>Einmal erlauben</Knopf><span class="leise klein">Wenn du unsicher bist, erlaub es nicht.</span></div> : <p class="leise klein">Das bleibt gesperrt.</p>}</div>)}
    {neueste && a.sitzung && !['verworfen', 'zurueck'].includes(a.stand) && <><textarea style={{ minHeight: '64px' }} aria-label="Antwort an Claude" placeholder="Antworten oder nachbessern lassen" value={mehr} onInput={(e) => setze(e.currentTarget.value)} />
      <div class="reihe"><Knopf disabled={ruht || (!mehr.trim() && !offen)} onClick={async () => { if (await sende('starte', { weiter: a.id, text: mehr.trim() || 'Mach dort weiter, wo du aufgehört hast, und behebe, was noch fehlt.' })) setze(''); }}>{offen && !mehr.trim() ? 'Weitermachen' : 'Senden'}</Knopf>
        {offen && a.art === 'bauen' && <Knopf disabled={ruht} onClick={() => void sende('weglegen')}>Änderungen weglegen</Knopf>}
        {a.stand === 'fertig' && a.nachher && !a.veroeffentlicht && <Knopf disabled={ruht} onClick={() => void sende('zurueck', { id: a.id })}>Rückgängig</Knopf>}</div></>}
    {neueste && !a.sitzung && offen && a.art === 'bauen' && <><p class="klein">Dieser Auftrag lässt sich nicht fortsetzen. Leg ihn weg, dann kannst du ihn neu starten.</p><div class="reihe"><Knopf disabled={ruht} onClick={() => void sende('weglegen')}>Änderungen weglegen</Knopf></div></>}</div>;
}
const Davor = ({ l, s }: { l: Auftrag[]; s: Stand }) => <section class="teil"><h2>Frühere Aufträge</h2><ul class="liste">{l.map((a) => <li key={a.id}><div class="zeile"><div><h3>{a.text}</h3><p class="leise klein">{tag(a.start)}</p></div><span class={`marke ${STAND[a.stand][1]}`}>{STAND[a.stand][0]}</span></div>{a.antwort && <details><summary>Antwort lesen</summary><Ergebnis a={a} s={s} neueste={false} /></details>}</li>)}</ul></section>;
const BEREICH: [string, string, string][] = [['fehler', 'Fehler beheben', 'Das macht die App heute falsch oder unzuverlässig.'], ['bedienung', 'Einfacher bedienen', 'Weniger suchen, weniger lesen.'], ['daten', 'Mehr aus Riots Daten machen', 'Kommt von Riot, wird aber noch nicht genutzt.'], ['regeln', 'Riot-Regeln und Sicherheit', 'Damit dein Schlüssel und die App sicher bleiben.'], ['wunsch', 'Größere Wünsche', 'Dauert länger oder braucht etwas von dir.']];
const GEPRUEFT: Record<string, [string, string]> = { selbst: ['Nachgesehen', 'gut'], claude: ['Nachgesehen', 'gut'], pruefer: ['Vor dem Bau noch bestätigen', 'warn'], unsicher: ['Unsicher', 'warn'] };
const WAHL: ['ja' | 'nein' | 'spaeter', string][] = [['ja', 'Ja'], ['nein', 'Nein'], ['spaeter', 'Später']];
function PunktKarte({ p, s }: { p: Punkt; s: Stand }) {
  const w = s.wahl[p.id]?.wahl ?? null;
  return <li><div class="zeile"><h3>{p.titel}</h3>{p.status === 'gebaut' ? <span class="marke gut">Gebaut</span> : p.tipp ? <span class="marke neu">Empfohlen</span> : null}</div><p>{p.text}</p>
      <div class="reihe aus">{p.status === 'offen' ? <Auswahl name={p.titel} wert={w} werte={WAHL} setze={(x) => void sende('waehle', { id: p.id, wahl: w === x ? null : x })} /> : <span />}<span class="klein leise">{p.aufwand ? `Aufwand ${p.aufwand}` : ''}</span></div>
      {p.beleg && <details><summary>Woher weiß ich das?</summary><p class="klein">{p.beleg}</p>{GEPRUEFT[p.geprueft ?? ''] && <p class={`klein ${GEPRUEFT[p.geprueft!][1]}`}>{GEPRUEFT[p.geprueft!][0]}</p>}</details>}</li>;
}
const Ansehen = ({ f }: { f: Funktion }) => <button type="button" class="knopf ansehen" aria-label={`${f.titel} ansehen`} onClick={() => (zeig.value = { ziel: f.ziel })}>Ansehen</button>;
const IDEEN: [string, string, string][] = [['neu', 'Neue Funktionen', 'Das gibt es in deiner App noch gar nicht.'], ['werkzeug', 'Kleine Werkzeuge', 'Zum Antippen und Ausprobieren.']];
/** Alles Neue an einem Ort: was gerade dazukam, was dazukommen könnte und was die App schon kann */
function Neues({ s }: { s: Stand }) {
  const frisch = FUNKTIONEN.filter((f) => istFrisch(f)), ideen = s.punkte.filter((p) => istNeues(p) && p.status === 'offen'), offen = ideen.filter((p) => !s.wahl[p.id]?.wahl).length, ja = offeneJa(s).filter(istNeues).length, sucht = s.auftrag?.art === 'vorschlaege';
  return <>{frisch.length > 0 && <section class="teil"><div><h2>Frisch eingebaut</h2><p class="leise">Tippe auf „Ansehen“, dann öffnet es sich rechts in deiner App.</p></div><ul class="kacheln">{frisch.map((f) => <li key={f.ziel}><h3>{f.titel}</h3><p class="leise klein">{f.text}</p><Ansehen f={f} /></li>)}</ul></section>}
    <section class="teil"><div class="reihe aus"><div><h2>{offen ? `${offen} ${offen === 1 ? 'Idee wartet' : 'Ideen warten'} auf dich` : 'Neue Ideen'}</h2><p class="leise">Ja heißt: Die Idee steht unter „Start“ zum Bauen bereit. Es startet nichts von selbst.</p></div>
      <div class="reihe">{ja > 0 && <Knopf haupt onClick={() => { art.value = 'bauen'; gehe('start'); }}>{`Zum Bauen (${ja})`}</Knopf>}<Knopf disabled={!s.claudeDa || !!s.auftrag || !!beschaeftigt.value} onClick={() => void sende('starte', { art: 'vorschlaege', text: IDEEN_SUCHE })}>Neue Ideen suchen</Knopf></div></div>
      {sucht && <p class="reihe leise"><span class="laeuft" />Claude sucht gerade. Neue Ideen erscheinen von selbst hier.</p>}
      {!ideen.length && !sucht && <p class="leise">Gerade ist keine Idee offen. Mit „Neue Ideen suchen“ schaut Claude nach.</p>}</section>
    {IDEEN.map(([b, t, u]) => { const l = ideen.filter((p) => p.bereich === b).sort((x, y) => Number(!!y.tipp) - Number(!!x.tipp) || (x.reihe ?? 0) - (y.reihe ?? 0)); return l.length ? <section class="teil" key={b}><div><h2>{t}</h2><p class="leise klein">{u}</p></div><ul class="liste">{l.map((p) => <PunktKarte key={p.id} p={p} s={s} />)}</ul></section> : null; })}
    <section class="teil"><div><h2>Das kann deine App schon</h2><p class="leise">Vielleicht ist etwas dabei, das du noch nie geöffnet hast.</p></div>{GRUPPEN.map(([g, t]) => <div class="teil" key={g}><h3>{t}</h3><ul class="liste">{FUNKTIONEN.filter((f) => f.gruppe === g).map((f) => <li key={f.ziel}><div class="zeile"><div><b>{f.titel}</b><p class="leise klein">{f.text}</p></div><Ansehen f={f} /></div></li>)}</ul></div>)}</section></>;
}
/** Alles, was ohne ein Ja des Nutzers stehen bleibt */
function Freigeben({ s }: { s: Stand }) {
  const alle = s.punkte.filter((p) => istFreigabe(p)), offen = wartend(s), fest = alle.filter((p) => p.status === 'offen' && !offen.includes(p)), fertig = alle.filter((p) => p.status !== 'offen');
  return <><section class="teil"><h2>{offen.length ? `${offen.length} ${offen.length === 1 ? 'Freigabe fehlt' : 'Freigaben fehlen'} noch` : 'Alles entschieden'}</h2><p class="leise">Das hier pausiert, bis du dich entscheidest. Dein Klick startet nichts sofort. Claude liest ihn, sobald du im Terminal weiterarbeitest.</p></section>
    {offen.length > 0 && <ul class="liste">{offen.map((p) => <PunktKarte key={p.id} p={p} s={s} />)}</ul>}
    {fest.length > 0 && <section class="teil"><div><h2>Von dir entschieden</h2><p class="leise klein">Noch nicht erledigt. Bis dahin kannst du es ändern.</p></div><ul class="liste">{fest.map((p) => <PunktKarte key={p.id} p={p} s={s} />)}</ul></section>}
    {fertig.length > 0 && <section class="teil"><h2>Erledigt</h2><ul class="liste">{fertig.map((p) => <li key={p.id}><div class="zeile"><h3>{p.titel}</h3><span class="marke gut">Erledigt</span></div></li>)}</ul></section>}</>;
}
function Vorschlaege({ s }: { s: Stand }) {
  const [f, setze] = useState<'offen' | 'ja' | 'alle'>('offen'), wahl = (p: Punkt) => s.wahl[p.id]?.wahl ?? null, hier = s.punkte.filter((p) => !istNeues(p) && !istFreigabe(p)), frei = hier.filter((p) => p.status === 'offen'), da = f === 'alle' ? hier : frei.filter((p) => (f === 'ja' ? wahl(p) === 'ja' : wahl(p) === null)), n = frei.filter((p) => wahl(p) === null).length, ja = offeneJa(s).filter((p) => !istNeues(p)).length;
  return <><section class="teil"><h2>{n ? `${n} Vorschläge warten auf dich` : 'Alles entschieden'}</h2><p class="leise">Ja heißt: Der Punkt steht unter „Start“ zum Bauen bereit. Es startet nichts von selbst.</p>
    <div class="reihe aus"><Auswahl name="Filter" wert={f} werte={[['offen', 'Offen'], ['ja', `Mit Ja (${ja})`], ['alle', 'Alle']]} setze={setze} />{ja > 0 && <Knopf onClick={() => { art.value = 'bauen'; gehe('start'); }}>Zum Bauen</Knopf>}</div></section>
    {BEREICH.map(([b, t, u]) => { const l = da.filter((p) => (BEREICH.some((x) => x[0] === p.bereich) ? p.bereich : 'wunsch') === b).sort((x, y) => Number(!!y.tipp) - Number(!!x.tipp) || (x.reihe ?? 0) - (y.reihe ?? 0)); return l.length ? <section class="teil" key={b}><div><h2>{t}</h2><p class="leise klein">{u}</p></div><ul class="liste">{l.map((p) => <PunktKarte key={p.id} p={p} s={s} />)}</ul></section> : null; })}
    {!da.length && <p class="leise">Hier ist gerade nichts.</p>}</>;
}
const proben = signal<Probe[] | null>(null), prueft = signal(false);
async function pruefe() { if (prueft.value) return; prueft.value = true; try { proben.value = await (await fetch('/w/pruefstand')).json(); bild.value++; } catch { sage('Die Prüfung ist abgebrochen.'); } prueft.value = false; }
function Pruefen({ s }: { s: Stand }) {
  useEffect(() => { if (!proben.value && !s.auftrag) void pruefe(); }, []);
  const l = proben.value, schlecht = l?.filter((p) => p.gut === false).length ?? 0;
  return <section class="teil"><div class="reihe aus"><h2>{prueft.value ? 'Wird geprüft' : !l ? 'Läuft die App?' : schlecht ? `${schlecht === 1 ? 'Ein Punkt braucht' : `${schlecht} Punkte brauchen`} Arbeit` : 'Alles in Ordnung'}</h2><Knopf disabled={prueft.value || !!s.auftrag} onClick={() => void pruefe()}>Neu prüfen</Knopf></div>
    {prueft.value && !l && <p class="reihe leise"><span class="laeuft" />Tests, Bau und Automatik werden wirklich ausgeführt.</p>}
    {l && <ul class="liste">{l.map((p) => <li key={p.id}><div class="zeile"><div><h3>{p.titel}</h3><p class="leise klein">{p.text}</p></div><span class={`marke ${p.gut == null ? '' : p.gut ? 'gut' : 'schlecht'}`}>{p.gut == null ? 'Nur Info' : p.gut ? 'In Ordnung' : 'Problem'}</span></div></li>)}</ul>}</section>;
}
const GRUPPE: [string[], string, string, string][] = [[['genutzt', 'teilweise'], 'Schon in der App', 'gut', 'Genutzt'], [['frei'], 'Verfügbar, aber ungenutzt', 'neu', 'Frei'], [['gesperrt', 'pc', 'passt nicht'], 'Geht heute nicht', 'warn', 'Nicht möglich'], [['verboten'], 'Von Riot verboten', 'schlecht', 'Verboten']];
const EXTRA: Record<string, string> = { teilweise: 'Teilweise', pc: 'Nur am PC', 'passt nicht': 'Passt nicht', gesperrt: 'Gesperrt' };
const zaehlt = signal(false);
/** Startet die Zählung bei GitHub. Sie läuft dort zwei Stunden, auch wenn der Mac aus ist. */
async function zaehle() { zaehlt.value = true; try { const a = await (await fetch('/meta', { method: 'POST', body: '{}' })).json(); sage(a.ok ? 'Die Zählung läuft jetzt zwei Stunden im Netz. Der Mac kann aus.' : 'Die Zählung ließ sich nicht starten.'); if (!a.ok) zaehlt.value = false; } catch { sage('Das Cockpit antwortet nicht.'); zaehlt.value = false; } }
const Daten = ({ s }: { s: Stand }) => { useEffect(() => { void fetch('/lage').then((a) => a.json()).then((l) => { zaehlt.value = !!l.sammelt; }, () => {}); }, []); return <><Datenstand zaehle={() => void zaehle()} zaehlt={zaehlt.value} /><section class="teil"><h2>Was Riot hergibt</h2><p class="leise">Jede Schnittstelle aus Riots Doku, die zu League gehört. Bei jeder steht, ob ich sie wirklich getestet habe.</p></section>
  {GRUPPE.map(([k, t, f, w]) => <section class="teil" key={t}><h2>{t}</h2><ul class="liste">{s.schnittstellen.filter((x) => k.includes(x.stand)).map((x) => <li key={x.id}><div class="zeile"><h3>{x.titel}</h3><span class={`marke ${f}`}>{EXTRA[x.stand] ?? w}</span></div><p>{x.text}</p><p class="klein leise">{x.beleg}{x.punkt && s.punkte.some((p) => p.id === x.punkt) ? '. Steht auch bei den Vorschlägen.' : ''}</p></li>)}</ul></section>)}</>; };
const Store = ({ s }: { s: Stand }) => !s.fahrplan ? <p class="leise">Noch kein Fahrplan da.</p> : <><section class="teil"><h2>Kostenlos in den App Store, mit Werbung</h2><p>{s.fahrplan.kurz}</p></section><ol class="liste nummer">{s.fahrplan.schritte.map((x) => <li key={x.t}><div><div class="zeile"><h3>{x.t}</h3><span class="marke">{x.wer === 'du' ? 'Du' : x.wer === 'beide' ? 'Zusammen' : 'Claude'}</span></div><p>{x.text}</p><p class="klein leise">Quelle: {x.quelle}</p></div></li>)}</ol><p class="leise klein">Stand {new Date(s.fahrplan.stand).toLocaleDateString('de-DE')}. Regeln können sich ändern, vor dem Antrag noch einmal prüfen.</p></>;

/** Das erste Fenster: Begrüßung, die Frage nach dem nächsten Schritt und was noch geplant ist */
function Anfang({ s }: { s: Stand }) {
  const w = s.weiter, frei = wartend(s).length, ja = offeneJa(s), plan = geplant(s.punkte, s.wahl), seit = s.verlauf.filter((a) => a.stand === 'fertig' && a.start > (w?.stand ?? 0)).slice(0, 3);
  const frage = (t: string, a: Art = 'fragen') => { art.value = a; text.value = t; gehe('start'); };
  // Ein Klick heißt Ja und legt den Punkt zum Bauen bereit. Gebaut wird erst mit „Los“.
  const nimm = async (p: Punkt) => { if (await sende('waehle', { id: p.id, wahl: 'ja' })) { art.value = 'bauen'; gewaehlt.value = [p.id]; gehe('start'); } };
  const Weg = ({ titel, was, knopf, los, haupt }: { titel: string; was: string; knopf: string; los: () => void; haupt?: boolean }) => <li><div class="zeile"><div><h3>{titel}</h3><p class="leise">{was}</p></div><Knopf haupt={haupt} onClick={los}>{knopf}</Knopf></div></li>;
  // Der letzte Auftrag steht nur groß oben, solange er noch etwas von dir braucht oder von heute ist.
  const fertige = s.verlauf.filter((a) => a.id !== s.auftrag?.id), erst = fertige[0], frisch = !!erst && (['rot', 'gestoppt', 'fehler'].includes(erst.stand) || new Date(erst.start).toDateString() === new Date().toDateString()), rest = frisch ? fertige.slice(1) : fertige;
  const lage = s.auftrag ? 'Claude arbeitet gerade an deinem Auftrag.' : s.gesperrt ? 'Gerade wird im Terminal an der App gebaut. Danach geht es hier weiter.' : [frei && (frei === 1 ? 'Eine Sache wartet auf dich' : `${frei} Sachen warten auf dich`), ja.length && (ja.length === 1 ? 'ein Punkt ist bereit zum Bauen' : `${ja.length} Punkte sind bereit zum Bauen`)].filter(Boolean).join(', ').replace(/$/, '.').replace(/^\.$/, 'Alles erledigt. Such dir aus, womit wir loslegen.').replace(/^e/, 'E');
  return <><section class="teil begruessung"><h1>{gruss(new Date().getHours())}{s.name ? `, ${s.name}` : ''}</h1><p class="leise">{lage}</p></section>
    {s.auftrag ? <Laeuft a={s.auftrag} /> : <Eingabe s={s} />}
    {!s.auftrag && s.git.unveroeffentlicht > 0 && <section class="karte"><h3>Neues ist fertig, aber noch nicht auf deinem iPhone</h3><p class="leise">Rechts kannst du es schon ausprobieren. Deine Tester sehen davon nichts.</p><div class="reihe"><Knopf haupt disabled={!!beschaeftigt.value} onClick={() => void sende('vorschau')}>{beschaeftigt.value === 'vorschau' ? 'Wird hochgeladen …' : 'Auf mein iPhone'}</Knopf></div></section>}
    {!s.auftrag && frisch && <section class="teil"><h2>Letzter Auftrag</h2><div class="karte"><div class="zeile"><div><h3>{erst.text}</h3><p class="leise klein">{tag(erst.start)}</p></div><span class={`marke ${STAND[erst.stand][1]}`}>{STAND[erst.stand][0]}</span></div><Ergebnis key={erst.id} a={erst} s={s} neueste /></div></section>}
    <section class="teil"><h2>Als Nächstes</h2><ul class="liste">
      {w?.weiter.map((x) => <Weg key={x.titel} titel={x.titel} was={x.text} knopf={x.knopf} los={() => (x.frage ? frage(x.frage) : gehe((x.tab && x.tab in TABS ? x.tab : 'start') as Tab))} />)}
      {frei > 0 && <Weg titel={frei === 1 ? 'Eine Sache wartet auf dich' : `${frei} Sachen warten auf dich`} was="Das kann Claude nicht ohne dich erledigen." knopf="Ansehen" los={() => gehe('freigeben')} />}
      {ja.length > 0 && <Weg titel={ja.length === 1 ? 'Einen Punkt mit deinem Ja bauen' : `${ja.length} Punkte mit deinem Ja bauen`} was={ja.slice(0, 3).map((p) => p.titel).join(', ')} knopf="Zum Bauen" los={() => { art.value = 'bauen'; gehe('start'); }} />}
</ul></section>
    {plan.length > 0 && <section class="teil"><div class="reihe aus"><div><h2>Noch geplant</h2><p class="leise">„Das nehmen wir“ legt es zum Bauen bereit. Los geht es erst, wenn du dort auf „Los“ drückst.</p></div><Knopf onClick={() => gehe('vorschlaege')}>Alle Vorschläge</Knopf></div><ul class="liste">{plan.map((p) => <Weg key={p.id} titel={p.titel} was={p.text} knopf="Das nehmen wir" los={() => void nimm(p)} />)}</ul></section>}
    {(seit.length > 0 || !!w?.zuletzt.length) && <section class="teil"><div><h2>Zuletzt fertig geworden</h2>{w && <p class="leise klein">{tag(w.stand)}</p>}</div><ul class="karte haken-liste">{seit.map((a) => <li key={a.id}>{a.text}</li>)}{w?.zuletzt.map((x) => <li key={x}>{x}</li>)}</ul></section>}
    {rest.length > 0 && <Davor l={rest} s={s} />}</>;
}
function Vorschau({ s }: { s: Stand }) {
  const [neu, setze] = useState(true), r = useRef<HTMLIFrameElement>(null), da = neu && s.vorschauDa, [laedt, setzeLaedt] = useState(true), k = `${da}${bild.value}`;
  useEffect(() => { setzeLaedt(true); const i = setInterval(() => { if (r.current?.contentDocument?.querySelector('main')?.textContent) { setzeLaedt(false); clearInterval(i); } }, 300); return () => clearInterval(i); }, [k]);
  useEffect(() => { if (zeig.value && r.current?.contentWindow) r.current.contentWindow.location.hash = `#/${zeig.value.ziel}`; }, [zeig.value]);
  return <aside class="rechts"><div class="reihe aus"><Auswahl name="Fassung" wert={neu ? 'neu' : 'fest'} werte={[['neu', 'Neueste'], ['fest', 'Eingebaute']]} setze={(x) => setze(x === 'neu')} /><Knopf onClick={() => { r.current!.contentWindow!.location.hash = '#/zentrale'; }}>Anschlüsse</Knopf></div><div class="buehne"><iframe ref={r} key={k} title="Deine App" src={da ? '/neu/?cockpit=1' : '/?cockpit=1'} />{laedt && <p class="reihe leise"><span class="laeuft" />Deine App lädt</p>}</div></aside>;
}
function Werk() {
  const s = stand.value, laeuft = !!s?.auftrag;
  useEffect(() => { void hole(); const i = setInterval(() => void hole(), laeuft ? 1500 : 15000); return () => clearInterval(i); }, [laeuft]);
  return <div class="rahmen"><div class="links"><header class="kopf"><nav class="tabs" role="tablist" aria-label="Bereiche">{(Object.keys(TABS) as Tab[]).map((t) => <button type="button" role="tab" key={t} aria-selected={tab.value === t} onClick={() => gehe(t)}>{TABS[t]}{t === 'start' && laeuft && <span class="punktan" title="Claude arbeitet" />}{t === 'freigeben' && s && wartend(s).length > 0 && <span class="zahl">{wartend(s).length}</span>}</button>)}</nav></header>
    <main class="inhalt">{weg.value && <p class="schlecht">Das Cockpit antwortet nicht. Schließ das Fenster und öffne es neu.</p>}{!s ? !weg.value && <p class="reihe leise"><span class="laeuft" />Wird geladen</p> : tab.value === 'start' ? <Anfang s={s} /> : tab.value === 'freigeben' ? <Freigeben s={s} /> : tab.value === 'neues' ? <Neues s={s} /> : tab.value === 'vorschlaege' ? <Vorschlaege s={s} /> : tab.value === 'pruefen' ? <Pruefen s={s} /> : tab.value === 'daten' ? <Daten s={s} /> : tab.value === 'nutzer' ? <NutzerSeite /> : <Store s={s} />}</main></div>
    {s && <Vorschau s={s} />}{meldung.value && <div class="meldung" role="status">{meldung.value}</div>}</div>;
}
render(<Werk />, document.getElementById('werk')!);

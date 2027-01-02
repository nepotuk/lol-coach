// Oberfläche der Werkstatt. Läuft nur im Mac-Cockpit und ist kein Teil der App, die am iPhone landet.
import { render, type ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { signal } from '@preact/signals';
import { deineListe, istAufgabe, darfFragen, geplant, gruss, IDEEN_SUCHE, istFreigabe, istNeues, type Art, type Punkt, type Wahl, type Wartend, type Weiter, wegStand, type Fahrplan, type Notiz, type OhneKi, type RiotPlan, type RiotRegelwerk, type Quelle, type Schritt } from '../werkregeln.ts';
import { VERSUCHE, versuchAn, FUNKTIONEN, GRUPPEN, istFrisch, type Funktion } from '../funktionen.ts';
import type { Auftrag, Probe, Vergleich } from '../werkstatt.ts';
import { RegelTuer, RiotRegelSeite, RiotStand, RiotTexte, RiotTuer } from '../riotseite.tsx';
import { ChampionStand, SammlerSeite } from './sammler.tsx';
import { NutzerSeite, ladeStart, startZahlen } from './uebersicht.tsx';
import type { Ablauf, Freigabestand, Neuerung } from '../freigabe.ts';

interface Schnitt { id: string; titel: string; stand: string; text: string; beleg: string; punkt?: string }
import type { Versuche } from '../../src/kern/wertung.ts';
interface Stand { versuche: Versuche; weiter: Weiter | null; name: string | null; gesperrt?: string | null; punkte: Punkt[]; wahl: Record<string, { wahl: Wahl }>; schnittstellen: Schnitt[]; fahrplan: Fahrplan | null; ohneki: OhneKi | null; riot: RiotPlan | null; riotregeln: RiotRegelwerk | null; auftrag: Auftrag | null; verlauf: Auftrag[]; git: { zweig: string; geaendert: string[]; unveroeffentlicht: number; nurBeiDir: number; kopf: string }; offen: string | null; schlange: Wartend[]; halt: string; champ: string | null; vorschauDa: boolean; claudeDa: boolean }
const TABS = { start: 'Start', sammler: 'Sammler', freigeben: 'Freigeben', neues: 'Neues', vorschlaege: 'Vorschläge', pruefen: 'Prüfen', daten: 'Riot-Daten', publishing: 'Publishing', nutzer: 'Nutzer' }; type Tab = keyof typeof TABS;
const ausAdresse = (): Tab => (location.hash.slice(1) in TABS ? (location.hash.slice(1) as Tab) : 'start');
const stand = signal<Stand | null>(null), tab = signal<Tab>(ausAdresse()), meldung = signal(''), weg = signal(false), gewaehlt = signal<string[]>([]), art = signal<Art>('bauen'), text = signal(localStorage.getItem('entwurf') ?? ''), bilder = signal<string[]>([]), gross = signal<string | null>(null), entwuerfe = signal<Record<string, string>>({}), bild = signal(0), /** Seite der App, die rechts gezeigt werden soll */ zeig = signal<{ ziel: string } | null>(null), beschaeftigt = signal('');
// Getipptes übersteht „Neu laden“ und einen Tabwechsel.
text.subscribe((t) => { try { localStorage.setItem('entwurf', t); } catch { /* voll */ } });
addEventListener('hashchange', () => { tab.value = ausAdresse(); });
const gehe = (t: Tab) => { location.hash = t; document.querySelector('.links')?.scrollTo(0, 0); };
let uhr = 0; const sage = (t: string) => { meldung.value = t; clearTimeout(uhr); uhr = window.setTimeout(() => (meldung.value = ''), 6000); };
async function hole() { try { const a = await fetch('/w/stand'); if (!a.ok) throw 0; const n = (await a.json()) as Stand; if (stand.value?.auftrag && !n.auftrag) bild.value++; stand.value = n; weg.value = false; } catch { weg.value = true; } }
async function sende(pfad: string, x: unknown = {}): Promise<boolean> {
  beschaeftigt.value = pfad;
  try { const a = await (await fetch(`/w/${pfad}`, { method: 'POST', body: JSON.stringify(x) })).json(); if (a.text) sage(a.text); await hole(); if (a.ok && ['zurueck', 'weglegen', 'wieder'].includes(pfad)) bild.value++; return !!a.ok; } catch { sage('Das Cockpit antwortet nicht. Schließ das Fenster und öffne es neu.'); return false; } finally { beschaeftigt.value = ''; }
}
const zeit = (t: number) => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const tag = (t: number) => (new Date(t).toDateString() === new Date().toDateString() ? `Heute, ${zeit(t)}` : `${new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}, ${zeit(t)}`);
const wartend = (s: Stand) => s.punkte.filter((p) => istFreigabe(p) && p.status === 'offen' && !['ja', 'nein'].includes(s.wahl[p.id]?.wahl ?? ''));
const offeneJa = (s: Stand) => s.punkte.filter((p) => !istFreigabe(p) && p.status === 'offen' && s.wahl[p.id]?.wahl === 'ja');
const Knopf = ({ haupt, ...x }: { haupt?: boolean; onClick: () => void; disabled?: boolean; children: ComponentChildren }) => <button type="button" class={`knopf${haupt ? ' haupt' : ''}`} {...x} />;
function Auswahl<T extends string>({ name, wert, werte, setze }: { name: string; wert: T | null; werte: [T, string][]; setze: (x: T) => void }) { return <div class="wahl" role="group" aria-label={name}>{werte.map(([k, t]) => <button type="button" key={k} class={k} aria-pressed={wert === k} onClick={() => setze(k)}>{t}</button>)}</div>; }

const ART: [Art, string][] = [['bauen', 'Bauen'], ['fragen', 'Fragen'], ['vorschlaege', 'Ideen suchen']];
const ERKLAERT: Record<Art, string> = { bauen: 'Claude ändert die App und testet sie. Nur du siehst das Ergebnis, bis du es freigibst.', fragen: 'Claude liest nur und ändert nichts.', vorschlaege: 'Claude sucht bis zu sechs Ideen. Neue Funktionen landen unter „Neues“, alles andere unter „Vorschläge“.' };
const PLATZ: Record<Art, string> = { bauen: 'Was machen wir heute? Zum Beispiel: Zeig nach dem Spiel zuerst meinen wichtigsten Fehler.', fragen: 'Zum Beispiel: Woher kommt die Zahl bei „Mehrere Tode“?', vorschlaege: 'Schwerpunkt, wenn du einen hast. Sonst leer lassen.' };
/** Macht aus einer Bilddatei eine handliche Kopie, damit auch große Screenshots schnell ankommen. */
async function nimmBild(d: Blob) {
  if (bilder.value.length >= 4) return sage('Höchstens vier Bilder auf einmal.');
  try { const b = await createImageBitmap(d), f = Math.min(1, 2000 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * f); c.height = Math.round(b.height * f); c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height); bilder.value = [...bilder.value, c.toDataURL('image/jpeg', 0.92)]; } catch { sage('Das ist kein Bild, das ich lesen kann.'); }
}
const nimmAlle = (l: Iterable<File> | null | undefined) => { const b = [...(l ?? [])].filter((f) => f.type.startsWith('image/')); b.forEach((f) => void nimmBild(f)); return b.length > 0; };
function Eingabe({ s }: { s: Stand }) {
  const [zieht, setzeZieht] = useState(false), wahl = useRef<HTMLInputElement>(null), arbeitet = !!s.auftrag, ja = offeneJa(s), a = art.value, dabei = a === 'bauen' ? gewaehlt.value.filter((i) => ja.some((p) => p.id === i)) : [], zu = !!beschaeftigt.value || !s.claudeDa || (a === 'bauen' && !!s.gesperrt && !arbeitet) || (a !== 'vorschlaege' && !text.value.trim() && !dabei.length);
  const feld = useRef<HTMLTextAreaElement>(null); useEffect(() => { feld.current?.focus({ preventScroll: true }); }, []);
  const los = async (weiter?: string) => { if (zu) return; if (await sende('starte', { art: a, text: text.value, punkte: dabei, bilder: bilder.value, ...(weiter && { weiter }) })) { text.value = ''; gewaehlt.value = []; bilder.value = []; } };
  return <section class={`karte eingabe${zieht ? ' zieht' : ''}`} onDragOver={(e) => { e.preventDefault(); setzeZieht(true); }} onDragLeave={() => setzeZieht(false)} onDrop={(e) => { e.preventDefault(); setzeZieht(false); nimmAlle(e.dataTransfer?.files); }}>
    <textarea ref={feld} aria-label="Auftrag" value={text.value} placeholder={arbeitet ? 'Schreib ruhig weiter, während Claude arbeitet.' : PLATZ[a]} onInput={(e) => (text.value = e.currentTarget.value)} onPaste={(e) => { if (nimmAlle(e.clipboardData?.files)) e.preventDefault(); }} onKeyDown={(e) => { if (e.key === 'Enter' && e.metaKey) void los(); }} />
    {bilder.value.length > 0 && <div class="reihe">{bilder.value.map((b, i) => <span class="mini" key={i}><img src={b} alt={`Bild ${i + 1}`} /><button type="button" aria-label={`Bild ${i + 1} entfernen`} onClick={() => (bilder.value = bilder.value.filter((_, k) => k !== i))}>×</button></span>)}</div>}
    {a === 'bauen' && ja.length > 0 && <div class="teil"><p class="klein"><b>Von dir mit Ja markiert.</b> <span class="leise">Am besten nur einen oder zwei auf einmal.</span></p>{ja.map((p) => <label class="haken" key={p.id}><input type="checkbox" checked={dabei.includes(p.id)} onChange={(e) => (gewaehlt.value = e.currentTarget.checked ? [...dabei, p.id] : dabei.filter((i) => i !== p.id))} /><span>{p.titel}</span></label>)}</div>}
    {a === 'bauen' && s.gesperrt && !arbeitet && <p class="warn klein" role="status">{s.gesperrt}</p>}
    <div class="fuss"><div class="reihe"><button type="button" class="knopf rund" aria-label="Bild anhängen" title="Bild anhängen. Einfügen und Reinziehen geht auch." onClick={() => wahl.current?.click()}>+</button><input ref={wahl} type="file" accept="image/*" multiple hidden onChange={(e) => { nimmAlle(e.currentTarget.files); e.currentTarget.value = ''; }} /><Auswahl name="Art des Auftrags" wert={a} werte={ART} setze={(x) => (art.value = x)} /></div>
      {arbeitet ? <div class="reihe"><Knopf disabled={zu} onClick={() => void los()}>Danach machen</Knopf><Knopf haupt disabled={zu} onClick={() => void los(s.auftrag!.id)}>Gehört dazu</Knopf></div> : <Knopf haupt disabled={zu} onClick={() => void los()}>Los</Knopf>}</div>
    <p class="leise klein">{s.claudeDa ? arbeitet ? 'Beides startet von selbst, sobald Claude fertig ist.' : ERKLAERT[a] : <span class="schlecht">Claude Code fehlt auf diesem Mac.</span>}</p></section>;
}
/** Was noch wartet. Hält die Schlange an, steht der Grund dabei. */
const Schlange = ({ s }: { s: Stand }) => !s.schlange.length ? null : <section class="teil"><div class="reihe aus"><h2>{s.schlange.length === 1 ? 'Ein Auftrag wartet' : `${s.schlange.length} Aufträge warten`}</h2>{!s.auftrag && <Knopf disabled={!!beschaeftigt.value} onClick={() => void sende('schlange')}>Weiter damit</Knopf>}</div>{!s.auftrag && s.halt && <p class="warn klein">{s.halt}</p>}
  <ul class="liste">{s.schlange.map((w) => <li key={w.id}><div class="zeile"><div><b>{w.text || 'Markierte Punkte bauen'}</b>{w.bilder.length > 0 && <p class="leise klein">{w.bilder.length === 1 ? 'Mit einem Bild' : `Mit ${w.bilder.length} Bildern`}</p>}</div><Knopf onClick={() => void sende('streiche', { id: w.id })}>Streichen</Knopf></div></li>)}</ul></section>;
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
const Zeilen = ({ t }: { t: string }) => <div class="antwort">{t.split('\n').filter((z) => z.trim() && !/^\s*(-{3,}|\*{3,})\s*$/.test(z)).map((z, i) => { const p = /^\s*(?:[-*•]|(\d+)[.)])\s+(.*)$/.exec(z), h = /^#+\s+(.*)$/.exec(z); return h ? <h3 key={i}>{fett(h[1])}</h3> : p ? <p key={i} class="punkt"><i>{p[1] ? `${p[1]}.` : '•'}</i><span>{fett(p[2])}</span></p> : <p key={i}>{fett(z)}</p>; })}</div>;
const ladeBild = (b: string) => new Promise<HTMLImageElement>((ja, nein) => { const i = new Image(); i.onload = () => ja(i); i.onerror = nein; i.src = `/w/bild/${b}`; });
/** Sucht die erste Zeile, in der sich zwei Bilder unterscheiden, als Anteil der Breite. Verglichen wird verkleinert. */
async function ersterUnterschied(a: string, b: string): Promise<number> {
  const [x, y] = await Promise.all([ladeBild(a), ladeBild(b)]), w = 196, h = Math.floor((Math.min(x.height / x.width, y.height / y.width)) * w);
  const [p, q] = [x, y].map((i) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const k = c.getContext('2d')!; k.drawImage(i, 0, 0, w, (i.height / i.width) * w); return k.getImageData(0, 0, w, h).data; });
  // Weiche Verläufe weichen von Bild zu Bild leicht ab. Erst deutliche Unterschiede suchen, nur sonst feine.
  for (const ab of [180, 60]) for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > ab) return Math.floor(i / 4 / w) / w;
  return 0;
}
/** Vorher und Nachher nebeneinander. Beide Bilder springen zur Stelle, an der sich etwas geändert hat. */
function Vergleichsbild({ v }: { v: Vergleich }) {
  const kasten = useRef<HTMLDivElement>(null);
  useEffect(() => { if (v.vorher) void ersterUnterschied(v.vorher, v.nachher).then((t) => kasten.current?.querySelectorAll('i').forEach((i) => (i.scrollTop = t * i.clientWidth - 120)), () => {}); }, [v.nachher]);
  return <div class={`vergleich${v.vorher ? '' : ' eins'}`} ref={kasten}>{([['Vorher', v.vorher], ['Nachher', v.nachher]] as const).map(([t, b]) => b && <button type="button" key={t} onClick={() => (gross.value = `/w/bild/${b}`)}><span>{v.vorher ? t : 'So sieht es jetzt aus'}</span><i><img src={`/w/bild/${b}`} alt={`${t}: ${v.seite}`} /></i></button>)}</div>;
}
/** Lange Antworten zeigen erst den Anfang. */
function Antwort({ t }: { t: string }) {
  const [auf, setze] = useState(false), lang = t.length > 900;
  return <><div class={lang && !auf ? 'kurzform' : ''}><Zeilen t={t} /></div>{lang && <div><button type="button" class="textknopf" onClick={() => setze(!auf)}>{auf ? 'Weniger zeigen' : 'Ganz lesen'}</button></div>}</>;
}
function Ergebnis({ a, s, neueste }: { a: Auftrag; s: Stand; neueste: boolean }) {
  const mehr = entwuerfe.value[a.id] ?? '', setze = (t: string) => { entwuerfe.value = { ...entwuerfe.value, [a.id]: t }; }, offen = ['rot', 'gestoppt', 'fehler'].includes(a.stand), ruht = !!beschaeftigt.value || !!s.auftrag;
  return <div class="teil">{a.bilder?.length ? <div class="reihe">{a.bilder.map((b) => <button type="button" class="mini" key={b} aria-label="Dein Bild groß ansehen" onClick={() => (gross.value = `/w/bild/${b}`)}><img src={`/w/bild/${b}`} alt="" /></button>)}</div> : null}
    {a.vergleich?.map((v) => <Vergleichsbild v={v} key={v.nachher} />)}{a.vergleich?.length ? <p class="klein leise">Mit Testdaten fotografiert. Antippen zeigt es groß, rechts läuft es mit deinen Daten.</p> : null}
    <Antwort t={a.antwort} />
    {a.pruefung && <p class={`klein ${a.pruefung.tests && a.pruefung.bau ? 'gut' : 'schlecht'}`}>{a.pruefung.text}</p>}
    {a.stand === 'fertig' && a.art === 'bauen' && !a.dateien.length && <p class="klein warn">An der App wurde nichts geändert.</p>}
    {neueste && !(a.stand === 'fertig' && a.dateien.length) && a.freigaben.map((f, i) => <div class="karte" style={{ background: 'var(--hoch)' }} key={f.text}><p><b>Dafür fehlte Claude die Erlaubnis:</b> {f.text}</p><details><summary>Genauer Befehl</summary><code>{String(f.eingabe.command ?? f.eingabe.url ?? f.eingabe.file_path ?? f.werkzeug)}</code></details>{darfFragen(f) ? <div class="reihe"><Knopf disabled={ruht} onClick={() => void sende('starte', { weiter: a.id, freigabe: i })}>Einmal erlauben</Knopf><span class="leise klein">Wenn du unsicher bist, erlaub es nicht.</span></div> : <p class="leise klein">Das bleibt gesperrt.</p>}</div>)}
    {neueste && a.sitzung && !['verworfen', 'zurueck'].includes(a.stand) && <><textarea style={{ minHeight: '64px' }} aria-label="Antwort an Claude" placeholder="Antworten oder nachbessern lassen" value={mehr} onInput={(e) => setze(e.currentTarget.value)} />
      <div class="reihe"><Knopf disabled={ruht || (!mehr.trim() && !offen)} onClick={async () => { if (await sende('starte', { weiter: a.id, text: mehr.trim() || 'Mach dort weiter, wo du aufgehört hast, und behebe, was noch fehlt.' })) setze(''); }}>{offen && !mehr.trim() ? 'Weitermachen' : 'Senden'}</Knopf>
        {a.art === 'fragen' && a.stand === 'fertig' && <Knopf haupt disabled={ruht || !!s.gesperrt} onClick={async () => { if (await sende('starte', { weiter: a.id, art: 'bauen', text: mehr.trim() || 'Setz das jetzt so um, wie du es vorgeschlagen hast.' })) setze(''); }}>Jetzt so bauen</Knopf>}
        {offen && a.art === 'bauen' && <Knopf disabled={ruht} onClick={() => void sende('weglegen')}>Änderungen weglegen</Knopf>}
        {a.stand === 'fertig' && a.nachher && a.nachher === s.git.kopf && !s.gesperrt && !a.veroeffentlicht && <Knopf disabled={ruht} onClick={() => void sende('zurueck', { id: a.id })}>Rückgängig</Knopf>}</div></>}
    {neueste && !a.sitzung && offen && a.art === 'bauen' && <><p class="klein">Dieser Auftrag lässt sich nicht fortsetzen. Leg ihn weg, dann kannst du ihn neu starten.</p><div class="reihe"><Knopf disabled={ruht} onClick={() => void sende('weglegen')}>Änderungen weglegen</Knopf></div></>}</div>;
}
const Davor = ({ l, s }: { l: Auftrag[]; s: Stand }) => <section class="teil"><h2>Frühere Aufträge</h2><ul class="liste">{l.map((a) => <li key={a.id}><div class="zeile"><div><h3>{a.text}</h3><p class="leise klein">{tag(a.start)}</p></div><span class={`marke ${STAND[a.stand][1]}`}>{STAND[a.stand][0]}</span></div>{a.stand === 'verworfen' && <div class="reihe"><Knopf disabled={!!beschaeftigt.value || !!s.auftrag || !!s.gesperrt} onClick={() => void sende('wieder', { id: a.id })}>Wieder holen</Knopf></div>}{a.antwort && <details><summary>Antwort lesen</summary><Ergebnis a={a} s={s} neueste={false} /></details>}</li>)}</ul></section>;
const BEREICH: [string, string, string][] = [['name', 'Name wählen', 'So könnte die App heißen. Sag bei deinem Favoriten Ja.'], ['fehler', 'Fehler beheben', 'Das macht die App heute falsch oder unzuverlässig.'], ['bedienung', 'Einfacher bedienen', 'Weniger suchen, weniger lesen.'], ['daten', 'Mehr aus Riots Daten machen', 'Kommt von Riot, wird aber noch nicht genutzt.'], ['regeln', 'Riot-Regeln und Sicherheit', 'Damit dein Schlüssel und die App sicher bleiben.'], ['wunsch', 'Größere Wünsche', 'Dauert länger oder braucht etwas von dir.']];
const GEPRUEFT: Record<string, [string, string]> = { selbst: ['Nachgesehen', 'gut'], claude: ['Nachgesehen', 'gut'], pruefer: ['Vor dem Bau noch bestätigen', 'warn'], unsicher: ['Unsicher', 'warn'] };
const WAHL: ['ja' | 'nein' | 'spaeter', string][] = [['ja', 'Ja'], ['nein', 'Nein'], ['spaeter', 'Später']];
function PunktKarte({ p, s }: { p: Punkt; s: Stand }) {
  const w = s.wahl[p.id]?.wahl ?? null;
  return <li><div class="zeile"><h3>{p.titel}</h3>{p.status === 'gebaut' ? <span class="marke gut">Gebaut</span> : p.tipp ? <span class="marke neu">Empfohlen</span> : null}</div><p>{p.text}</p>
      <div class="reihe aus">{p.status === 'offen' ? <Auswahl name={p.titel} wert={w} werte={istAufgabe(p) ? [['ja', 'Erledigt'], ['nein', 'Hakt'], ['spaeter', 'Später']] : WAHL} setze={(x) => void sende('waehle', { id: p.id, wahl: w === x ? null : x })} /> : <span />}<span class="klein leise">{p.aufwand ? `Aufwand ${p.aufwand}` : ''}</span></div>
      {p.beleg && <details><summary>Woher weiß ich das?</summary><p class="klein">{p.beleg}</p>{GEPRUEFT[p.geprueft ?? ''] && <p class={`klein ${GEPRUEFT[p.geprueft!][1]}`}>{GEPRUEFT[p.geprueft!][0]}</p>}</details>}</li>;
}
const Ansehen = ({ f }: { f: Funktion }) => <button type="button" class="knopf ansehen" aria-label={`${f.titel} ansehen`} onClick={() => (zeig.value = { ziel: f.ziel })}>Ansehen</button>;
const IDEEN: [string, string, string][] = [['neu', 'Neue Funktionen', 'Das gibt es in deiner App noch gar nicht.'], ['werkzeug', 'Kleine Werkzeuge', 'Zum Antippen und Ausprobieren.']];
/** Alles Neue an einem Ort: was gerade dazukam, was dazukommen könnte und was die App schon kann */
function Neues({ s }: { s: Stand }) {
  const frisch = FUNKTIONEN.filter((f) => istFrisch(f)), ideen = s.punkte.filter((p) => istNeues(p) && p.status === 'offen'), offen = ideen.filter((p) => !s.wahl[p.id]?.wahl).length, ja = offeneJa(s).filter(istNeues).length, sucht = s.auftrag?.art === 'vorschlaege';
  return <><section class="teil"><h2>Neu hinzugefügt (Test)</h2><ul class="liste">{VERSUCHE.map((v) => { const an = versuchAn(s.versuche, v.id); return <li key={v.id}><div class="zeile"><div><h3>{v.titel}</h3><p class="leise">{v.text}</p></div><span class={`marke ${an ? 'gut' : ''}`}>{an ? 'An' : 'Aus'}</span></div><div class="reihe">{an && <Knopf onClick={() => (zeig.value = { ziel: v.ziel })}>Ansehen</Knopf>}<Knopf haupt={!an} disabled={!!beschaeftigt.value} onClick={() => void sende('schalte', { id: v.id, an: !an })}>{an ? 'Rückgängig' : 'Wieder einschalten'}</Knopf></div></li>; })}</ul></section>
    {frisch.length > 0 && <section class="teil"><div><h2>Frisch eingebaut</h2><p class="leise">Tippe auf „Ansehen“, dann öffnet es sich rechts in deiner App.</p></div><ul class="kacheln">{frisch.map((f) => <li key={f.ziel}><h3>{f.titel}</h3><p class="leise klein">{f.text}</p><Ansehen f={f} /></li>)}</ul></section>}
    <section class="teil"><div class="reihe aus"><div><h2>{offen ? `${offen} ${offen === 1 ? 'Idee wartet' : 'Ideen warten'} auf dich` : 'Neue Ideen'}</h2><p class="leise">Ja heißt: Die Idee steht unter „Start“ zum Bauen bereit. Es startet nichts von selbst.</p></div>
      <div class="reihe">{ja > 0 && <Knopf haupt onClick={() => { art.value = 'bauen'; gehe('start'); }}>{`Zum Bauen (${ja})`}</Knopf>}<Knopf disabled={!s.claudeDa || !!s.auftrag || !!beschaeftigt.value} onClick={() => void sende('starte', { art: 'vorschlaege', text: IDEEN_SUCHE })}>Neue Ideen suchen</Knopf></div></div>
      {sucht && <p class="reihe leise"><span class="laeuft" />Claude sucht gerade. Neue Ideen erscheinen von selbst hier.</p>}
      {!ideen.length && !sucht && <p class="leise">Gerade ist keine Idee offen. Mit „Neue Ideen suchen“ schaut Claude nach.</p>}</section>
    {IDEEN.map(([b, t, u]) => { const l = ideen.filter((p) => p.bereich === b).sort((x, y) => Number(!!y.tipp) - Number(!!x.tipp) || (x.reihe ?? 0) - (y.reihe ?? 0)); return l.length ? <section class="teil" key={b}><div><h2>{t}</h2><p class="leise klein">{u}</p></div><ul class="liste">{l.map((p) => <PunktKarte key={p.id} p={p} s={s} />)}</ul></section> : null; })}
    <section class="teil"><div><h2>Das kann deine App schon</h2><p class="leise">Vielleicht ist etwas dabei, das du noch nie geöffnet hast.</p></div>{GRUPPEN.map(([g, t]) => <div class="teil" key={g}><h3>{t}</h3><ul class="liste">{FUNKTIONEN.filter((f) => f.gruppe === g).map((f) => <li key={f.ziel}><div class="zeile"><div><b>{f.titel}</b><p class="leise klein">{f.text}</p></div><Ansehen f={f} /></div></li>)}</ul></div>)}</section></>;
}
interface Frei { ablauf: Ablauf | null; neu: Neuerung[]; letzte: Freigabestand | null; zurueckGeht: boolean; namen: string[] }
const freiStand = signal<Frei | null>(null);
async function holeFrei() { try { const a = await fetch('/w/freigabe'); if (a.ok) freiStand.value = await a.json(); } catch { /* der alte Stand bleibt */ } }
const und = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} und ${l.at(-1)}`);
type Ort = 'gebaut' | 'dir' | 'allen';
/** Der Weg einer Neuerung: gebaut, bei dir, bei allen. Jeder Schritt ist ein Reiter. */
function FuerAlle({ s }: { s: Stand }) {
  const [gewaehlt, setzeOrt] = useState<Ort | null>(null), f = freiStand.value, lauf = f?.ablauf, geht = !!lauf?.laeuft;
  useEffect(() => { void holeFrei(); const i = setInterval(() => void holeFrei(), geht ? 1200 : 20000); return () => clearInterval(i); }, [geht, s.git.kopf]);
  if (!f) return <p class="reihe leise"><span class="laeuft" />Wird nachgesehen</p>;
  const n = f.neu.length, wer = und(f.namen), bilder = s.verlauf.filter((a) => a.vergleich?.length && f.neu.some((x) => x.auftrag === a.id)).flatMap((a) => a.vergleich!).slice(0, 2), ort = gewaehlt ?? (n ? 'gebaut' : 'allen');
  const los = async () => { if (confirm(`Bekommen jetzt ${wer} deine neue Fassung?`)) { await sende('freigeben'); void holeFrei(); } }, zurueck = async () => { if (confirm(`Sollen ${wer} wieder die Fassung davor bekommen? Bei dir bleibt die neue.`)) { await sende('zuruecknehmen'); void holeFrei(); } };
  return <section class="teil"><h2>{n ? `${n === 1 ? 'Eine Neuerung hast' : `${n} Neuerungen hast`} bisher nur du` : 'Alle haben deine neueste Fassung'}</h2>
    {/* Ein Abbruch steht oben und groß. Unter dem Knopf wurde er übersehen. */}
    {lauf && !geht && !lauf.ok && <div class="karte abbruch" role="alert"><h3>{lauf.art === 'frei' ? 'Das Freigeben hat nicht geklappt' : 'Das Zurücknehmen hat nicht geklappt'}</h3><p>{lauf.text}</p></div>}
    <div class="weg" role="tablist" aria-label="Weg einer Neuerung">{([['gebaut', 'Gebaut', n ? 'Was neu ist' : 'Nichts Neues'], ['dir', 'Bei dir', 'Rechts ausprobieren'], ['allen', 'Bei allen', wer]] as [Ort, string, string][]).map(([k, t, u], i) => <button type="button" role="tab" id={`weg-${k}`} aria-controls="weg-inhalt" aria-selected={ort === k} key={k} onClick={() => setzeOrt(k)}><small>{i + 1}</small><b>{t}</b><span>{u}</span></button>)}</div>
    <div class="karte" role="tabpanel" id="weg-inhalt" aria-labelledby={`weg-${ort}`}>
      {ort === 'gebaut' ? n ? <><ul class="haken-liste">{f.neu.slice(0, 8).map((x) => <li key={x.id} title={x.titel}>{x.titel.length > 90 ? `${x.titel.slice(0, 90).replace(/\s+\S*$/, '')} …` : x.titel}</li>)}</ul>{n > 8 && <p class="leise klein">und {n - 8} weitere</p>}</> : <p>Seit der letzten Freigabe ist nichts dazugekommen.</p>
        : ort === 'dir' ? <><p>{n ? 'Rechts läuft deine neue Fassung. Probier sie in Ruhe aus, bevor du sie freigibst.' : 'Du hast dieselbe Fassung wie deine Tester.'}</p>{bilder.map((v) => <Vergleichsbild v={v} key={v.nachher} />)}<div class="reihe"><Knopf onClick={() => (zeig.value = { ziel: 'start' })}>Startseite rechts zeigen</Knopf><Knopf onClick={() => gehe('neues')}>Neue Funktionen ansehen</Knopf></div></>
        : <><ul class="wer-hat">{f.namen.map((x) => <li key={x}><b>{x}</b><span class={`marke ${n ? '' : 'gut'}`}>{n ? 'Fassung davor' : 'Neueste Fassung'}</span></li>)}</ul><div class="reihe"><Knopf onClick={() => gehe('nutzer')}>Wer nutzt die App?</Knopf></div></>}
      {n > 0 && <div class="fuss frei"><p class="leise klein">Vorher laufen alle Tests. Danach kannst du es zurücknehmen.</p><Knopf haupt disabled={geht || !!s.auftrag || !!s.gesperrt || !!beschaeftigt.value} onClick={() => void los()}>{geht && lauf!.art === 'frei' ? 'Läuft …' : 'Für alle freigeben'}</Knopf></div>}</div>
    {geht ? <p class="reihe" role="status"><span class="laeuft" />{lauf!.schritt}</p> : lauf?.ok && <p class="gut" role="status">{lauf.text}</p>}
    {f.letzte && !geht && <div class="reihe aus"><p class="leise klein">{f.letzte.zurueck ? `Zurückgenommen: ${tag(f.letzte.zurueck)}` : `Zuletzt freigegeben: ${tag(f.letzte.zeit)}`}</p>{f.zurueckGeht && <Knopf disabled={!!s.auftrag || !!beschaeftigt.value} onClick={() => void zurueck()}>Zurück zur Fassung davor</Knopf>}</div>}</section>;
}
/** Was andere bekommen und was ohne ein Ja des Nutzers stehen bleibt */
function Freigeben({ s }: { s: Stand }) {
  const alle = s.punkte.filter((p) => istFreigabe(p)), offen = wartend(s), fest = alle.filter((p) => p.status === 'offen' && !offen.includes(p)), fertig = alle.filter((p) => p.status !== 'offen');
  return <><FuerAlle s={s} />
    {offen.length > 0 && <section class="teil"><h2>{offen.length === 1 ? 'Eine Sache wartet auf dich' : `${offen.length} Sachen warten auf dich`}</h2><ul class="liste">{offen.map((p) => <PunktKarte key={p.id} p={p} s={s} />)}</ul></section>}
    {fest.length > 0 && <section class="teil"><div><h2>Von dir beantwortet</h2><p class="leise klein">Claude liest das beim nächsten Auftrag.</p></div><ul class="liste">{fest.map((p) => <PunktKarte key={p.id} p={p} s={s} />)}</ul></section>}
    {fertig.length > 0 && <details class="teil"><summary>Erledigt ({fertig.length})</summary><ul class="liste">{fertig.map((p) => <li key={p.id}><div class="zeile"><h3>{p.titel}</h3><span class="marke gut">Erledigt</span></div></li>)}</ul></details>}</>;
}
function Vorschlaege({ s }: { s: Stand }) {
  const [f, setze] = useState<'offen' | 'ja' | 'alle'>('offen'), wahl = (p: Punkt) => s.wahl[p.id]?.wahl ?? null, hier = s.punkte.filter((p) => !istNeues(p) && !istFreigabe(p)), frei = hier.filter((p) => p.status === 'offen'), da = f === 'alle' ? hier : frei.filter((p) => (f === 'ja' ? wahl(p) === 'ja' : wahl(p) === null)), n = frei.filter((p) => wahl(p) === null).length, ja = offeneJa(s).filter((p) => !istNeues(p)).length;
  return <><section class="teil"><h2>{n ? `${n} Vorschläge warten auf dich` : 'Alles entschieden'}</h2><p class="leise">Ja heißt: Der Punkt steht unter „Start“ zum Bauen bereit. Es startet nichts von selbst.</p>
    <div class="reihe aus"><Auswahl name="Filter" wert={f} werte={[['offen', 'Offen'], ['ja', `Mit Ja (${ja})`], ['alle', 'Alle']]} setze={setze} />{ja > 0 && <Knopf onClick={() => { art.value = 'bauen'; gehe('start'); }}>Zum Bauen</Knopf>}</div></section>
    {BEREICH.map(([b, t, u]) => { const l = da.filter((p) => (BEREICH.some((x) => x[0] === p.bereich) ? p.bereich : 'wunsch') === b).sort((x, y) => Number(!!y.tipp) - Number(!!x.tipp) || (x.reihe ?? 0) - (y.reihe ?? 0)); return l.length ? <section class="teil" key={b}><div><h2>{t}</h2><p class="leise klein">{u}</p></div><ul class="liste">{l.map((p) => <PunktKarte key={p.id} p={p} s={s} />)}</ul></section> : null; })}
    {!da.length && <p class="leise">Hier ist gerade nichts.</p>}</>;
}
const proben = signal<Probe[] | null>(null), prueft = signal(false);
async function pruefe() { if (prueft.value) return; prueft.value = true; try { const a = await fetch('/w/pruefstand'); if (!a.ok) throw 0; proben.value = await a.json(); bild.value++; } catch { sage('Die Prüfung ist abgebrochen. Vielleicht ist GitHub gerade nicht erreichbar.'); } prueft.value = false; }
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
const Sammler = () => { useEffect(() => { void fetch('/lage').then((a) => a.json()).then((l) => { zaehlt.value = !!l.sammelt; }, () => {}); }, []); return <SammlerSeite sage={sage} netz={() => void zaehle()} imNetz={zaehlt.value} />; };
const Daten = ({ s }: { s: Stand }) => { return <><ChampionStand /><section class="teil"><h2>Was Riot hergibt</h2><p class="leise">Jede Schnittstelle aus Riots Doku, die zu League gehört. Bei jeder steht, ob ich sie wirklich getestet habe.</p></section>
  {GRUPPE.map(([k, t, f, w]) => <section class="teil" key={t}><h2>{t}</h2><ul class="liste">{s.schnittstellen.filter((x) => k.includes(x.stand)).map((x) => <li key={x.id}><div class="zeile"><h3>{x.titel}</h3><span class={`marke ${f}`}>{EXTRA[x.stand] ?? w}</span></div><p>{x.text}</p><p class="klein leise">{x.beleg}{x.punkt && s.punkte.some((p) => p.id === x.punkt) ? '. Steht auch bei den Vorschlägen.' : ''}</p></li>)}</ul></section>)}</>; };
const WER = { du: 'Du', claude: 'Claude', beide: 'Zusammen' }, LAGE = { steht: ['Steht', 'gut'], teilweise: ['Zum Teil', 'warn'], fehlt: ['Fehlt noch', 'schlecht'] } as const;
const Woher = ({ q }: { q: Quelle }) => <p class="klein leise">Quelle: {q.url ? <a href={q.url}>{q.t}</a> : q.t}</p>;
type Anfangen = (t: string) => void;
const hake = (x: Schritt, an: boolean) => void sende('waehle', { id: x.id, wahl: an ? 'ja' : null });
/** Schreibt den Auftrag nur ins Eingabefeld. Los geht es erst mit dem Knopf dort. */
const fange = (a: Art): Anfangen => (t) => { art.value = a; text.value = t; gehe('start'); };
type Plan = Pick<Fahrplan, 'urteil' | 'rat' | 'phasen'>;
/** Kopf mit Fortschritt und dem nächsten Schritt */
function PlanKopf({ f, s, ziel, knopf, fang }: { f: Plan; s: Stand; ziel: string; knopf: string; fang: Anfangen }) {
  const w = wegStand(f, s.wahl), d = w.dran;
  return <><section class="karte urteil"><h2>{f.urteil.titel}</h2><p>{f.urteil.text}</p><div class="fortschritt" role="progressbar" aria-label={ziel} aria-valuemin={0} aria-valuemax={w.von} aria-valuenow={w.fertig}><i style={{ transform: `scaleX(${w.fertig / w.von})` }} /></div><p class="klein leise">{w.fertig} von {w.von} Schritten erledigt</p></section>
    {d ? <section class="teil"><h2>Dein nächster Schritt</h2><div class="karte dran"><div class="zeile"><h3>{d.t}</h3><span class="marke">{WER[d.wer]}</span></div><p>{d.text}</p><div class="reihe">{d.frage && <Knopf haupt onClick={() => fang(d.frage!)}>{knopf}</Knopf>}<Knopf haupt={!d.frage} onClick={() => hake(d, true)}>Erledigt</Knopf></div></div><p class="leise">{f.rat}</p></section> : <p class="gut">Alle Schritte sind erledigt.</p>}</>;
}
/** Alle Phasen zum Aufklappen und Abhaken */
function PlanWeg({ f, s, knopf, fang }: { f: Plan; s: Stand; knopf: string; fang: Anfangen }) {
  const w = wegStand(f, s.wahl);
  return <section class="teil"><h2>Der ganze Weg</h2>{f.phasen.map((p, i) => { const n = p.schritte.filter((x) => s.wahl[x.id]?.wahl === 'ja').length; return <details class="karte phase" key={p.t} open={i === w.phase}><summary><b>{i + 1}. {p.t}{p.aufwand && <small>{p.aufwand}</small>}</b><span class={`marke${n === p.schritte.length ? ' gut' : ''}`}>{n} von {p.schritte.length}</span></summary><p class="leise">{p.text}</p><ul>{p.schritte.map((x) => { const an = s.wahl[x.id]?.wahl === 'ja'; return <li key={x.id} class={an ? 'zu' : ''}><label class="haken"><input type="checkbox" checked={an} onChange={() => hake(x, !an)} /><h3>{x.t}</h3></label><span class="marke">{WER[x.wer]}</span>{!an && <div><p>{x.text}</p><Woher q={x.quelle} />{x.frage && x.id !== w.dran?.id && <button type="button" class="textknopf" onClick={() => fang(x.frage!)}>{knopf}</button>}</div>}</li>; })}</ul></details>; })}</section>;
}
const Lage = ({ titel, l }: { titel: string; l: Fahrplan['lage'] }) => <section class="teil"><h2>{titel}</h2><ul class="liste">{l.map((x) => <li key={x.t}><div class="zeile"><div><h3>{x.t}</h3><p class="leise">{x.text}</p></div><span class={`marke ${LAGE[x.stufe][1]}`}>{LAGE[x.stufe][0]}</span></div></li>)}</ul></section>;
const NotizZeile = ({ x }: { x: Notiz }) => <li><div class="zeile"><div><h3>{x.t}</h3><p class="leise">{x.text}</p>{x.quelle && <Woher q={x.quelle} />}</div>{x.marke && <span class={`marke ${x.farbe ?? ''}`}>{x.marke}</span>}</div></li>;
const nachgesehen = (t: string) => new Date(t).toLocaleDateString('de-DE');

type Reiter = 'store' | 'riot' | 'ki' | 'regeln';
const reiter = signal<Reiter>('store');
/** Drei Wege (App Store, Riot-Schlüssel, App ohne KI) und die Regeln von Riot */
const Publishing = ({ s }: { s: Stand }) => <><Auswahl<Reiter> name="Welcher Weg" wert={reiter.value} setze={(x) => (reiter.value = x)} werte={[['store', 'App Store'], ['riot', 'Riot-Schlüssel'], ['ki', 'KI abbauen'], ['regeln', 'Riot-Regeln']]} />{reiter.value === 'ki' ? <OhneKiSeite s={s} /> : reiter.value === 'riot' ? <RiotSeite s={s} /> : reiter.value === 'regeln' ? <RiotRegelSeite r={s.riotregeln} stolpern={s.riot?.stolpern} /> : <AppStore s={s} />}</>;
/** Alles für den Antrag bei Riot: Checkliste und Texte zum Kopieren */
function RiotSeite({ s }: { s: Stand }) {
  const f = s.riot; if (!f) return <p class="leise">Noch keine Checkliste da.</p>;
  const knopf = 'Mit Claude anfangen', fang = fange('fragen');
  return <><PlanKopf f={f} s={s} ziel="Schritte bis zum Riot-Schlüssel" knopf={knopf} fang={fang} /><RegelTuer los={() => { reiter.value = 'regeln'; document.querySelector('.links')?.scrollTo(0, 0); }} /><PlanWeg f={f} s={s} knopf={knopf} fang={fang} /><RiotTexte p={f} /><RiotStand p={f} /></>;
}
/** Der Plan für die App ohne KI: wo noch KI steckt, die fünf Bausteine und der Weg zum Abhaken */
function OhneKiSeite({ s }: { s: Stand }) {
  const f = s.ohneki; if (!f) return <p class="leise">Noch kein Plan da.</p>;
  const knopf = 'Damit anfangen', fang = fange('bauen');
  return <><PlanKopf f={f} s={s} ziel="Schritte bis zur App ohne KI" knopf={knopf} fang={fang} />
    <section class="teil"><h2>Wo heute noch KI steckt</h2><ul class="liste">{f.stellen.map((x) => <NotizZeile key={x.t} x={x} />)}</ul></section>
    <Lage titel="Deine fünf Bausteine" l={f.bausteine} />
    <PlanWeg f={f} s={s} knopf={knopf} fang={fang} />
    <section class="teil"><h2>Gut zu wissen</h2>{f.mehr.map((m) => <details class="karte phase" key={m.t}><summary><b>{m.t}</b></summary><ul class="notizen">{m.punkte.map((x) => <NotizZeile key={x.t} x={x} />)}</ul></details>)}</section>
    <p class="leise klein">Nachgesehen am {nachgesehen(f.stand)}, Regeln können sich ändern.</p></>;
}
/** Alles, was bis zum App Store fehlt: Stand, nächster Schritt, Weg zum Abhaken, Prognose und Erfahrungen anderer */
function AppStore({ s }: { s: Stand }) {
  const f = s.fahrplan; if (!f) return <p class="leise">Noch kein Fahrplan da.</p>;
  const knopf = 'Mit Claude anfangen', fang = fange('fragen');
  return <><PlanKopf f={f} s={s} ziel="Schritte bis zum App Store" knopf={knopf} fang={fang} />
    {s.riot && <RiotTuer {...wegStand(s.riot, s.wahl)} los={() => (reiter.value = 'riot')} />}
    <PlanWeg f={f} s={s} knopf={knopf} fang={fang} />
    <Lage titel="Wo die App heute steht" l={f.lage} />
    <section class="teil"><div><h2>Womit du rechnen kannst</h2><p class="leise">Claudes Einschätzung, gestützt auf offizielle Angaben und Berichte anderer.</p></div><ul class="prognose">{f.prognose.map((x) => <li class="karte" key={x.t}><small class="leise">{x.t}</small><b>{x.wert}</b><p class="klein">{x.text}</p><Woher q={x.quelle} /></li>)}</ul></section>
    <section class="teil"><h2>So ging es anderen</h2><ul class="liste">{f.erfahrungen.map((x) => <li key={x.t}><h3>{x.t}</h3><p class="leise">{x.text}</p><p class="klein"><a href={x.url}>Bericht öffnen</a></p></li>)}</ul></section>
    <p class="leise klein">{f.hinweis} Nachgesehen am {nachgesehen(f.stand)}, Regeln können sich ändern.</p></>;
}

/** Das erste Fenster: Begrüßung, die Frage nach dem nächsten Schritt und was noch geplant ist */
function Anfang({ s }: { s: Stand }) {
  const w = s.weiter, liste = deineListe(s.punkte, s.wahl), frei = wartend(s).filter((p) => !istAufgabe(p)).length, ja = offeneJa(s), plan = geplant(s.punkte, s.wahl), seit = s.verlauf.filter((a) => a.stand === 'fertig' && a.start > (w?.stand ?? 0)).slice(0, 3);
  const frage = (t: string, a: Art = 'fragen') => { art.value = a; text.value = t; gehe('start'); };
  // Ein Klick heißt Ja und legt den Punkt zum Bauen bereit. Gebaut wird erst mit „Los“.
  const nimm = async (p: Punkt) => { if (await sende('waehle', { id: p.id, wahl: 'ja' })) { art.value = 'bauen'; gewaehlt.value = [p.id]; gehe('start'); } };
  const Weg = ({ titel, was, knopf, los, haupt }: { titel: string; was: string; knopf: string; los: () => void; haupt?: boolean }) => <li><div class="zeile"><div><h3>{titel}</h3><p class="leise">{was}</p></div><Knopf haupt={haupt} onClick={los}>{knopf}</Knopf></div></li>;
  // Der letzte Auftrag steht nur groß oben, solange er noch etwas von dir braucht oder von heute ist.
  const fertige = s.verlauf.filter((a) => a.id !== s.auftrag?.id), erst = fertige[0], frisch = !!erst && (['rot', 'gestoppt', 'fehler'].includes(erst.stand) || new Date(erst.start).toDateString() === new Date().toDateString()), vorn = [...new Set([fertige.find((a) => a.id === s.offen), frisch ? erst : undefined])].filter((a): a is Auftrag => !!a), rest = fertige.filter((a) => !vorn.includes(a));
  const lage = s.auftrag ? 'Claude arbeitet gerade an deinem Auftrag.' : s.offen ? 'Ein Auftrag ist noch offen. Mach dort weiter oder leg ihn weg.' : s.gesperrt ? 'Gerade wird im Terminal an der App gebaut. Danach geht es hier weiter.' : frei ? `${frei === 1 ? 'Eine Sache wartet' : `${frei} Sachen warten`} auf dich. Danach können wir loslegen.` : ja.length ? `${ja.length === 1 ? 'Ein Punkt ist' : `${ja.length} Punkte sind`} bereit zum Bauen. Womit fangen wir an?` : 'Alles erledigt. Such dir aus, womit wir loslegen.';
  useEffect(() => { ladeStart(); void holeFrei(); }, []);
  const neu = freiStand.value?.neu.length, z = startZahlen.value, held = s.champ ? { backgroundImage: `url(https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${s.champ}_0.jpg)` } : {};
  return <><section class="held"><i style={held} aria-hidden="true" /><p>{gruss(new Date().getHours())}{s.name ? ',' : ''}</p>{s.name && <h1>{s.name}</h1>}<p class="leise">{lage}</p></section>
    {s.auftrag && <Laeuft a={s.auftrag} />}<Eingabe s={s} /><Schlange s={s} />
    {liste.length > 0 && <section class="teil"><div><h2>Deine Liste</h2><p class="leise">Das kannst nur du erledigen. Ein Klick auf „Erledigt“ hakt es ab.</p></div><ul class="liste">{liste.map((p) => { const hakt = s.wahl[p.id]?.wahl === 'nein'; return <li key={p.id}><div class="zeile"><div><h3>{p.titel}</h3><p class="leise">{hakt ? 'Du hast gesagt, es hakt. Claude schaut es sich beim nächsten Auftrag an.' : p.text.split(' Erledigt:')[0]}</p></div><div class="reihe"><Knopf haupt onClick={() => void sende('waehle', { id: p.id, wahl: 'ja' })}>Erledigt</Knopf><Knopf onClick={() => void sende('waehle', { id: p.id, wahl: hakt ? null : 'nein' })}>{hakt ? 'Geht wieder' : 'Hakt'}</Knopf></div></div></li>; })}</ul></section>}
    <div class="drei"><button type="button" onClick={() => gehe('sammler')}><b>{z.champs ? `${z.champs[0]} / ${z.champs[1]}` : '…'}</b><small>Champions haben genug Daten</small></button><button type="button" onClick={() => gehe('nutzer')}><b>{z.tester ? `${z.tester[0]} von ${z.tester[1]}` : z.weg ? '–' : '…'}</b><small>{z.weg && !z.tester ? 'GitHub antwortet gerade nicht' : z.tester?.[0] === 1 ? 'Testern war schon aktiv' : 'Testern waren schon aktiv'}</small></button><button type="button" onClick={() => gehe('freigeben')}><b>{neu ?? '…'}</b><small>{neu === 1 ? 'Neuerung nur bei dir' : 'Neuerungen nur bei dir'}</small></button></div>
    {!s.auftrag && s.git.unveroeffentlicht > 0 && <section class="karte"><h3>Neues ist fertig, aber noch nicht auf deinem iPhone</h3><p class="leise">Rechts kannst du es schon ausprobieren. Deine Tester sehen davon nichts.</p><div class="reihe"><Knopf haupt disabled={!!beschaeftigt.value} onClick={() => void sende('vorschau')}>{beschaeftigt.value === 'vorschau' ? 'Wird hochgeladen …' : 'Auf mein iPhone'}</Knopf></div></section>}
    {!s.auftrag && vorn.map((a) => <section class="teil" key={a.id}><h2>{a.id === s.offen ? 'Noch offen' : 'Letzter Auftrag'}</h2><div class="karte"><div class="zeile"><div><h3>{a.text}</h3><p class="leise klein">{tag(a.start)}</p></div><span class={`marke ${STAND[a.stand][1]}`}>{STAND[a.stand][0]}</span></div><Ergebnis a={a} s={s} neueste /></div></section>)}
    <section class="teil"><h2>Als Nächstes</h2><ul class="liste">
      <Weg titel="Riot-Spiele sammeln" was="Starten, stoppen und sehen, wie weit eure Champions sind." knopf="Zum Sammler" los={() => gehe('sammler')} />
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
  const kasten = useRef<HTMLDivElement>(null), kamera = (window as any).webkit?.messageHandlers?.foto as { postMessage: (x: unknown) => Promise<string> } | undefined;
  const foto = async () => { if (bilder.value.length >= 4) return sage('Höchstens vier Bilder auf einmal.'); const b = kasten.current!.getBoundingClientRect(); try { bilder.value = [...bilder.value, await kamera!.postMessage({ x: b.x, y: b.y, b: b.width, h: b.height })]; gehe('start'); setTimeout(() => (document.querySelector('.eingabe textarea') as HTMLElement | null)?.focus(), 60); } catch { sage('Das Foto hat nicht geklappt.'); } };
  return <aside class="rechts"><div class="reihe aus"><Auswahl name="Fassung" wert={neu ? 'neu' : 'fest'} werte={[['neu', 'Neueste'], ['fest', 'Eingebaute']]} setze={(x) => setze(x === 'neu')} /><div class="reihe">{kamera && <Knopf disabled={laedt} onClick={() => void foto()}>Foto davon</Knopf>}<button type="button" class="knopf rund" aria-label="Anschlüsse" title="Anschlüsse" onClick={() => { r.current!.contentWindow!.location.hash = '#/zentrale'; }}>⚙</button></div></div><div class="buehne" ref={kasten}><iframe ref={r} key={k} title="Deine App" src={da ? '/neu/?cockpit=1' : '/?cockpit=1'} />{laedt && <p class="reihe leise"><span class="laeuft" />Deine App lädt</p>}</div></aside>;
}
/** Ein Bild groß über allem. Klick oder Esc schließt es. */
function Gross({ b }: { b: string }) {
  const r = useRef<HTMLDialogElement>(null); useEffect(() => { r.current?.showModal(); }, []);
  return <dialog ref={r} class="gross" onClose={() => (gross.value = null)} onClick={() => r.current?.close()}><button type="button" aria-label="Schließen">×</button><img src={b} alt="Großes Bild" /></dialog>;
}
function Werk() {
  const s = stand.value, laeuft = !!s?.auftrag;
  useEffect(() => { void hole(); const i = setInterval(() => void hole(), laeuft ? 1500 : 15000); return () => clearInterval(i); }, [laeuft]);
  return <div class="rahmen"><div class="links"><header class="kopf"><nav class="tabs" role="tablist" aria-label="Bereiche">{(Object.keys(TABS) as Tab[]).map((t) => <button type="button" role="tab" key={t} aria-selected={tab.value === t} onClick={() => gehe(t)}>{TABS[t]}{t === 'start' && laeuft && <span class="punktan" title="Claude arbeitet" />}{t === 'freigeben' && s && wartend(s).length > 0 && <span class="zahl">{wartend(s).length}</span>}</button>)}</nav></header>
    <main class="inhalt">{weg.value && <p class="schlecht">Das Cockpit antwortet nicht. Schließ das Fenster und öffne es neu.</p>}{!s ? !weg.value && <p class="reihe leise"><span class="laeuft" />Wird geladen</p> : tab.value === 'start' ? <Anfang s={s} /> : tab.value === 'sammler' ? <Sammler /> : tab.value === 'freigeben' ? <Freigeben s={s} /> : tab.value === 'neues' ? <Neues s={s} /> : tab.value === 'vorschlaege' ? <Vorschlaege s={s} /> : tab.value === 'pruefen' ? <Pruefen s={s} /> : tab.value === 'daten' ? <Daten s={s} /> : tab.value === 'nutzer' ? <NutzerSeite /> : <Publishing s={s} />}</main></div>
    {s && <Vorschau s={s} />}{gross.value && <Gross b={gross.value} />}{meldung.value && <div class="meldung" role="status">{meldung.value}</div>}</div>;
}
render(<Werk />, document.getElementById('werk')!);

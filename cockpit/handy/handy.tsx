// Das Cockpit fürs Handy. Liest dieselben Dateien wie das Mac-Cockpit, braucht den Mac aber nicht.
import { render, type ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { computed, signal } from '@preact/signals';
import '../seite/werk.css';
import '../seite/sammler.css';
import './handy.css';
import { RegelTuer, RiotRegelSeite, RiotStand, RiotTexte, RiotTuer } from '../riotseite.tsx';
import { VERSUCHE, versuchAn, FUNKTIONEN, GRUPPEN, istFrisch, type Funktion } from '../funktionen.ts';
import { bestellt, MINUTEN } from '../handyregeln.ts';
import { deineListe, gruss, istAufgabe, istFreigabe, istNeues, wegStand, type Art, type Fahrplan, type Notiz, type Punkt, type Quelle, type Schritt } from '../werkregeln.ts';
import { regelnVeraltet } from '../../src/kern/schulfragen.ts';
import { Champions, Zuerst, Zuletzt } from '../seite/sammler.tsx';
import { Person, vor } from '../seite/uebersicht.tsx';
import * as d from './daten.ts';

const HAUPT = { start: 'Start', entscheiden: 'Entscheiden', sammeln: 'Sammeln', nutzer: 'Nutzer', mehr: 'Mehr' }, MEHR = { fassungen: 'Fassungen', verlauf: 'Aufträge', weg: 'Publishing', kann: 'Was die App kann', riot: 'Riot-Daten', stand: 'Läuft alles?' };
type Seite = keyof typeof HAUPT | keyof typeof MEHR;
const ausAdresse = (): Seite => { const h = location.hash.slice(1); return h in HAUPT || h in MEHR ? (h as Seite) : 'start'; };
const seite = signal<Seite>(ausAdresse()), meldung = signal(''), merk = (() => { try { return localStorage.getItem('cockpit-entwurf') ?? ''; } catch { return ''; } })(), text = signal(merk), art = signal<Art>('bauen'), dabei = signal<string[]>([]);
text.subscribe((t) => { try { localStorage.setItem('cockpit-entwurf', t); } catch { /* voll */ } });
addEventListener('hashchange', () => { seite.value = ausAdresse(); scrollTo(0, 0); });
const gehe = (s: Seite) => { location.hash = s; };
let uhr = 0; const sage = (t: string) => { meldung.value = t; clearTimeout(uhr); uhr = window.setTimeout(() => (meldung.value = ''), 4500); };
const zahl = (n: number) => n.toLocaleString('de-DE'), wann = (t: number) => { const s = vor(t); return s[0].toUpperCase() + s.slice(1); };
/** „Gestern, 14:21“. Bei mehreren Läufen am Tag sagt „Gestern“ allein zu wenig. */
const genau = (t: number) => { const h = new Date(t), tage = Math.round((new Date().setHours(12, 0, 0, 0) - new Date(t).setHours(12, 0, 0, 0)) / 864e5); return `${tage === 0 ? 'Heute' : tage === 1 ? 'Gestern' : h.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}, ${h.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`; };
const wahlVon = (p: { id: string }) => d.wahl.value[p.id]?.wahl ?? null;
const wartend = computed(() => d.punkte.value.filter((p) => istFreigabe(p) && !istAufgabe(p) && p.status === 'offen' && !['ja', 'nein'].includes(wahlVon(p) ?? '')));
const ideen = computed(() => d.punkte.value.filter((p) => istNeues(p) && p.status === 'offen')), vorschlaege = computed(() => d.punkte.value.filter((p) => !istNeues(p) && !istFreigabe(p) && p.status === 'offen'));
const mitJa = computed(() => [...ideen.value, ...vorschlaege.value].filter((p) => wahlVon(p) === 'ja'));

type IconName = keyof typeof PFAD;
const PFAD = { start: 'M3 11.5 12 4l9 7.5M5.5 9.8V20h13V9.8', entscheiden: 'M4 12.5l5 5L20 6.5', sammeln: 'M12 3v12m0 0 5-5m-5 5-5-5M4 20h16', nutzer: 'M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c.4-3.6 3-5.5 6.500-5.500s6.100 1.900 6.500 5.500M16 5a3.300 3.300 0 0 1 0 6.200M18 14.800c2 .7 3.200 2.500 3.500 5.200', mehr: 'M5 12h.01M12 12h.01M19 12h.01', neu: 'M20 11a8 8 0 1 0-.7 4.500M20 4.500V11h-6.500', zurueck: 'M15 5l-7 7 7 7' };
const Icon = ({ n }: { n: IconName }) => <svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><path d={PFAD[n]} /></svg>;
const Knopf = ({ haupt, ...x }: { haupt?: boolean; onClick: () => void; disabled?: boolean; children: ComponentChildren }) => <button type="button" class={`knopf${haupt ? ' haupt' : ''}`} {...x} />;
function Auswahl<T extends string>({ name, wert, werte, setze }: { name: string; wert: T | null; werte: [T, string][]; setze: (x: T) => void }) { return <div class="wahl" role="group" aria-label={name}>{werte.map(([k, t]) => <button type="button" key={k} class={k} aria-pressed={wert === k} onClick={() => setze(k)}>{t}</button>)}</div>; }
const Zeile = ({ titel, was, los, marke }: { titel: string; was?: string; los: () => void; marke?: ComponentChildren }) => <li class="tippzeile"><button type="button" onClick={los}><span><b>{titel}</b>{was && <small>{was}</small>}</span>{marke}<span class="pfeil" aria-hidden="true">›</span></button></li>;
const Laden = ({ t }: { t: string }) => <p class="reihe leise"><span class="laeuft" />{t}</p>;
async function kopiere(t: string) { try { await navigator.clipboard.writeText(t); return true; } catch { const f = document.createElement('textarea'); f.value = t; document.body.append(f); f.select(); const ok = document.execCommand('copy'); f.remove(); return ok; } }

const ART: [Art, string][] = [['bauen', 'Bauen'], ['fragen', 'Fragen'], ['vorschlaege', 'Ideen']];
const PLATZ: Record<Art, string> = { bauen: 'Was soll an der App anders werden?', fragen: 'Was willst du wissen?', vorschlaege: 'Schwerpunkt für neue Ideen, oder leer lassen' };
/** Der Auftrag so, wie man ihn auch Claude in der App geben kann */
const alsText = (a: Art, t: string, p: Punkt[]) => ['Für mein LoL-Coach-Projekt:', a === 'fragen' ? 'Nur beantworten, nichts ändern.' : a === 'vorschlaege' ? 'Such neue Verbesserungen und schlag sie mir vor.' : '', ...p.map((x) => `- ${x.titel}: ${x.text}`), t.trim()].filter(Boolean).join('\n');
const fange = (a: Art, t: string) => { art.value = a; text.value = t; gehe('start'); setTimeout(() => document.querySelector('.eingabe')?.scrollIntoView({ block: 'center' }), 80); };
function Eingabe() {
  const a = art.value, ja = a === 'bauen' ? mitJa.value : [], p = ja.filter((x) => dabei.value.includes(x.id)), leer = a !== 'vorschlaege' && !text.value.trim() && !p.length, fertig = () => { text.value = ''; dabei.value = []; };
  return <section class="karte eingabe"><h2>Neuer Auftrag</h2><Auswahl name="Art des Auftrags" wert={a} werte={ART} setze={(x) => (art.value = x)} />
    <textarea aria-label="Auftrag" value={text.value} placeholder={PLATZ[a]} onInput={(e) => (text.value = e.currentTarget.value)} />
    {ja.length > 0 && <details><summary>{p.length ? `${p.length} von ${ja.length} Punkten dabei` : `${ja.length} Punkte mit deinem Ja dazunehmen`}</summary><div class="teil">{ja.map((x) => <label class="haken" key={x.id}><input type="checkbox" checked={p.includes(x)} onChange={(e) => (dabei.value = e.currentTarget.checked ? [...dabei.value, x.id] : dabei.value.filter((i) => i !== x.id))} /><span>{x.titel}</span></label>)}</div></details>}
    <div class="zweiknopf"><Knopf haupt disabled={leer} onClick={async () => { sage((await kopiere(alsText(a, text.value, p))) ? 'Kopiert. Öffne die Claude-App und füg es ein.' : 'Das Kopieren hat nicht geklappt.'); }}>Für Claude kopieren</Knopf>
      <Knopf disabled={leer} onClick={() => { d.beauftrage(text.value || (a === 'vorschlaege' ? 'Neue Ideen suchen' : ''), a, p.map((x) => x.id)); fertig(); sage('Liegt für den Mac bereit.'); }}>Für den Mac merken</Knopf></div>
    <p class="leise klein">In der Claude-App geht es sofort los. Am Mac wartet der Auftrag im Cockpit, bis du dort auf „Weiter damit“ drückst.</p></section>;
}
const Wartet = () => { const l = d.wartet.value; return l.length ? <section class="teil"><h2>{l.length === 1 ? 'Ein Auftrag wartet' : `${l.length} Aufträge warten`}</h2><ul class="liste">{l.map((w) => <li key={w.id}><b class="kurz">{w.text || 'Markierte Punkte bauen'}</b><div class="reihe aus"><span class="leise klein">{w.handy ? 'Vom Handy' : 'Liegt am Mac'}</span>{w.handy && <Knopf onClick={() => d.streiche(w.id)}>Streichen</Knopf>}</div></li>)}</ul></section> : null; };

function Start() {
  const n = d.name.value, w = d.weiter.value, liste = deineListe(d.punkte.value, d.wahl.value), frei = wartend.value.length, offen = [...ideen.value, ...vorschlaege.value].filter((p) => !wahlVon(p)).length, s = d.sammler.value, neu = d.neues.value?.neu.length, l = d.nutzer.value?.filter((x) => !x.ich), aktiv = l?.filter((x) => x.nutzung.zuletzt).length;
  useEffect(() => { d.brauchtGross(); void d.holeNeues(); }, []);
  const c = d.letzter.value;
  return <><section class="held"><i style={c ? { backgroundImage: `url(https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${c}_0.jpg)` } : {}} aria-hidden="true" /><p>{gruss(new Date().getHours())}{n ? ',' : ''}</p>{n && <h1>{n}</h1>}<p class="leise">{liste.length + frei ? `${liste.length + frei === 1 ? 'Eine Sache wartet' : `${liste.length + frei} Sachen warten`} auf dich.` : offen ? `Nichts Dringendes. ${offen} Ideen kannst du in Ruhe durchgehen.` : 'Alles erledigt.'}</p></section>
    <div class="drei"><button type="button" onClick={() => gehe('sammeln')}><b>{s ? `${s.zahl.voll + s.zahl.brauchbar}` : '…'}</b><small>{s ? `von ${s.champions.length} Champions bereit` : 'Champions'}</small></button><button type="button" onClick={() => gehe('entscheiden')}><b>{offen + frei}</b><small>Punkte offen</small></button><button type="button" onClick={() => gehe('fassungen')}><b>{neu ?? '…'}</b><small>{neu === 1 ? 'Neuerung nur bei dir' : 'Neuerungen nur bei dir'}</small></button></div>
    {liste.length > 0 && <section class="teil"><h2>Deine Liste</h2><ul class="liste">{liste.map((p) => { const hakt = wahlVon(p) === 'nein'; return <li key={p.id}><h3>{p.titel}</h3><p class="leise">{hakt ? 'Du hast gesagt, es hakt. Claude schaut es sich beim nächsten Auftrag an.' : p.text.split(' Erledigt:')[0]}</p><div class="reihe"><Knopf haupt onClick={() => d.waehle(p.id, 'ja')}>Erledigt</Knopf><Knopf onClick={() => d.waehle(p.id, hakt ? null : 'nein')}>{hakt ? 'Geht wieder' : 'Hakt'}</Knopf></div></li>; })}</ul></section>}
    {w && w.weiter.length > 0 && <section class="teil"><h2>Als Nächstes</h2><ul class="liste">{w.weiter.map((x) => <li key={x.titel}><h3>{x.titel}</h3><p class="leise">{x.text}</p><div class="reihe"><Knopf onClick={() => (x.frage ? fange('fragen', x.frage) : gehe(ZIEL[x.tab ?? ''] ?? 'start'))}>{x.knopf}</Knopf></div></li>)}</ul></section>}
    <Eingabe /><Wartet />
    {aktiv != null && l!.length > 0 && <ul class="liste"><Zeile titel={`${aktiv} von ${l!.length} Testern waren schon aktiv`} los={() => gehe('nutzer')} /></ul>}
    {w && w.zuletzt.length > 0 && <section class="teil"><div><h2>Zuletzt fertig geworden</h2><p class="leise klein">{wann(w.stand)}</p></div><ul class="karte haken-liste">{w.zuletzt.map((x) => <li key={x}>{x}</li>)}</ul></section>}</>;
}
const ZIEL: Record<string, Seite> = { publishing: 'weg', sammler: 'sammeln', freigeben: 'fassungen', neues: 'entscheiden', vorschlaege: 'entscheiden', pruefen: 'stand', daten: 'riot', nutzer: 'nutzer' };

const GEPRUEFT: Record<string, [string, string]> = { selbst: ['Nachgesehen', 'gut'], claude: ['Nachgesehen', 'gut'], pruefer: ['Vor dem Bau noch bestätigen', 'warn'], unsicher: ['Unsicher', 'warn'] };
function PunktKarte({ p }: { p: Punkt }) {
  const w = wahlVon(p), g = GEPRUEFT[p.geprueft ?? ''];
  return <li><div class="zeile"><h3>{p.titel}</h3>{p.tipp && <span class="marke neu">Empfohlen</span>}</div><p class="leise">{p.text}</p>
    <Auswahl name={p.titel} wert={w} werte={istAufgabe(p) ? [['ja', 'Erledigt'], ['nein', 'Hakt'], ['spaeter', 'Später']] : [['ja', 'Ja'], ['nein', 'Nein'], ['spaeter', 'Später']]} setze={(x) => d.waehle(p.id, w === x ? null : x)} />
    {(p.beleg || p.aufwand) && <details><summary>{p.aufwand ? `Aufwand ${p.aufwand}` : 'Mehr dazu'}</summary>{p.beleg && <p class="klein">{p.beleg}</p>}{g && <p class={`klein ${g[1]}`}>{g[0]}</p>}</details>}</li>;
}
const BEREICH: [string, string][] = [['freigabe', 'Wartet auf dich'], ['name', 'Name wählen'], ['neu', 'Neue Funktionen'], ['werkzeug', 'Kleine Werkzeuge'], ['fehler', 'Fehler beheben'], ['bedienung', 'Einfacher bedienen'], ['daten', 'Mehr aus Riots Daten machen'], ['regeln', 'Riot-Regeln und Sicherheit'], ['wunsch', 'Größere Wünsche']];
function Entscheiden() {
  const [f, setze] = useState<'offen' | 'ja' | 'alle'>('offen'), eben = useRef(new Set<string>()), l = d.punkte.value.filter((p) => p.status === 'offen' && !istAufgabe(p));
  // Was hier gerade beantwortet wurde, bleibt stehen, bis man den Filter wechselt. Sonst springt die Liste unter dem Finger weg.
  if (f === 'offen') l.forEach((p) => { if (!wahlVon(p)) eben.current.add(p.id); });
  const da = l.filter((p) => f === 'alle' || (f === 'ja' ? wahlVon(p) === 'ja' : eben.current.has(p.id))), n = l.filter((p) => !wahlVon(p)).length;
  return <><section class="teil"><h2>{n ? `${n} ${n === 1 ? 'Punkt ist' : 'Punkte sind'} offen` : 'Alles entschieden'}</h2><p class="leise">Ja heißt: Der Punkt steht zum Bauen bereit. Es startet nichts von selbst.</p><Auswahl name="Filter" wert={f} werte={[['offen', 'Offen'], ['ja', `Mit Ja (${l.filter((p) => wahlVon(p) === 'ja').length})`], ['alle', 'Alle']]} setze={(x) => { eben.current.clear(); setze(x); }} /></section>
    {BEREICH.map(([b, t]) => { const x = da.filter((p) => (BEREICH.some((y) => y[0] === p.bereich) ? p.bereich : 'wunsch') === b).sort((x, y) => Number(!!y.tipp) - Number(!!x.tipp) || (x.reihe ?? 0) - (y.reihe ?? 0)); return x.length ? <section class="teil" key={b}><h2>{t}</h2><ul class="liste">{x.map((p) => <PunktKarte key={p.id} p={p} />)}</ul></section> : null; })}
    {!da.length && <p class="leise">Hier ist gerade nichts.</p>}</>;
}

const dauer = (m: number) => (m < 60 ? `${m} Min` : `${m / 60} Std`);
function Sammeln() {
  const m = d.meta.value, s = d.sammler.value, b = d.bestellung.value, laeuft = bestellt(b, m?.zeit ?? 0), [min, setze] = useState(60), [tut, setzeTut] = useState(false), l = d.laeufe.value;
  useEffect(() => { d.brauchtGross(); }, []); useEffect(() => { void d.holeLaeufe(); }, [m?.zeit]);
  const los = async () => { if (!confirm(`GitHub sammelt dann ${dauer(min)}. Mach das nur, wenn dein Mac gerade nicht sammelt, sonst bremsen sich beide aus.`)) return; setzeTut(true); sage((await d.sammle(min)) ? 'Bestellt. In etwa einer Minute geht es los.' : 'Das hat nicht geklappt. Prüf dein Internet.'); setzeTut(false); };
  return <><section class={`steuer${laeuft ? ' an' : ''}`}><div class="steuer-kopf"><div><h2>{laeuft && <span class="puls" aria-hidden="true" />}{laeuft ? 'GitHub sammelt' : 'Spiele sammeln'}</h2><p class="leise">{laeuft ? `Bestellt ${vor(b!.zeit)}, für ${dauer(b!.minuten)}. Danach stehen die neuen Zahlen hier.` : m ? `Zuletzt ${vor(m.zeit)}. Dein Mac sammelt jeden Morgen, wenn er an ist.` : 'Noch kein Stand da.'}</p></div></div>
      {m && !m.ok && <p class="warn klein">Der letzte Lauf ist nicht sauber durchgelaufen. Die Zahlen davor gelten weiter.</p>}
      {!laeuft && <><Auswahl name="Dauer" wert={`${min}`} werte={MINUTEN.map((x) => [`${x}`, dauer(x)] as [string, string])} setze={(x) => setze(Number(x))} /><Knopf haupt disabled={tut} onClick={() => void los()}>Bei GitHub sammeln</Knopf><p class="klein leise">Verbraucht Freiminuten bei GitHub. Den Mac startest du nur am Mac.</p></>}</section>
    {l && l.length > 0 && <section class="teil"><h2>Letzte Läufe</h2><ul class="liste laeufe">{l.slice(0, 6).map((x, i) => { const alt = l[i + 1]?.gesammelt, mehr = x.gesammelt != null && alt != null ? x.gesammelt - alt : null; return <li key={x.zeit}><span><b>{x.mac ? 'Dein Mac' : 'GitHub'}</b><small>{genau(x.zeit)}</small></span><span class="wert"><b class={mehr && mehr > 0 ? 'gut' : ''}>{mehr != null && mehr > 0 ? `+${zahl(mehr)}` : x.gesammelt != null ? zahl(x.gesammelt) : '–'}</b><small>{mehr != null && mehr > 0 ? `auf ${zahl(x.gesammelt!)}` : 'Spiele'}</small></span></li>; })}</ul></section>}
    {!s ? <Laden t="Champions werden geladen" /> : <>{s.fokus && <Zuerst f={s.fokus} v={s.version} />}{s.zuletzt.length > 0 && <Zuletzt l={s.zuletzt} v={s.version} />}<Champions e={s} /></>}</>;
}
function Nutzer() {
  useEffect(() => { void d.holeEintraege(); }, []); const l = d.nutzer.value, g = l?.filter((n) => !n.ich) ?? [], da = g.filter((n) => n.nutzung.zuletzt).length, m = d.mac.value;
  return <><section class="teil"><h2>{!l ? 'Wer nutzt deine App?' : g.length ? `${da} von ${g.length} Testern ${da === 1 ? 'war' : 'waren'} schon aktiv` : 'Deine Nutzung'}</h2>{g.length > 0 && m && <p class="leise">Tester: Stand {vor(m.zeit)}.</p>}</section>
    {!l ? <Laden t="Wird nachgesehen" /> : <ul class="liste leute">{l.map((n) => <Person key={n.repo} n={n} />)}</ul>}
    {l && !g.length && d.plaetze.value.length > 0 && <div class="karte"><p>Deine {d.plaetze.value.length} Tester erscheinen hier, sobald dein Mac das nächste Mal gesammelt hat.</p></div>}</>;
}

const Mehr = () => <><ul class="liste">{([['fassungen', 'Was du schon hast und deine Tester noch nicht'], ['verlauf', 'Was Claude am Mac gebaut hat'], ['weg', 'App Store und KI abbauen'], ['kann', 'Alle Funktionen, zum Ansehen'], ['stand', 'App, Spiele und Zahlen im Blick'], ['riot', 'Was Riot hergibt und was gesperrt ist']] as [keyof typeof MEHR, string][]).map(([k, t]) => <Zeile key={k} titel={MEHR[k]} was={t} los={() => gehe(k)} />)}</ul>
  <Knopf onClick={() => d.zurApp('start')}>Zur App</Knopf></>;
function Test() {
  const [tut, setze] = useState(false), los = async (v: (typeof VERSUCHE)[number], an: boolean) => { setze(true); sage((await d.schalte(v.id, an)) ? (an ? v.an : v.aus) : 'Das hat nicht geklappt. Prüf dein Internet.'); setze(false); };
  return <section class="teil"><h2>Neu hinzugefügt (Test)</h2><ul class="liste">{VERSUCHE.map((v) => { const an = versuchAn(d.versuche.value, v.id); return <li key={v.id}><div class="zeile"><h3>{v.titel}</h3><span class={`marke ${an ? 'gut' : ''}`}>{an ? 'An' : 'Aus'}</span></div><p class="leise">{v.text}</p><div class="reihe">{an && <Knopf haupt onClick={() => d.zurApp(v.ziel)}>Ansehen</Knopf>}<Knopf haupt={!an} disabled={tut} onClick={() => void los(v, !an)}>{an ? 'Rückgängig' : 'Wieder einschalten'}</Knopf></div></li>; })}</ul></section>;
}
function Fassungen() {
  useEffect(() => { void d.holeNeues(); }, []); const n = d.neues.value, f = d.freigaben.value[0], namen = d.plaetze.value.map((p) => p.name), alle = useState(false);
  if (!n) return <><Test /><Laden t="Wird nachgesehen" /></>; const z = n.neu.length, zeigt = alle[0] ? n.neu : n.neu.slice(0, 8);
  return <><Test /><section class="teil"><h2>{z ? `${z === 1 ? 'Eine Neuerung hast' : `${z} Neuerungen hast`} bisher nur du` : 'Alle haben deine neueste Fassung'}</h2>{z > 0 && <p class="leise">Probier sie in Ruhe aus. Für alle freigeben kannst du nur am Mac, dort laufen vorher alle Tests.</p>}</section>
    {z > 0 && <ul class="liste">{zeigt.map((x) => <li key={x.id}><b class="kurz">{x.titel}</b><small class="leise">{wann(x.zeit)}</small></li>)}</ul>}{z > 8 && !alle[0] && <Knopf onClick={() => alle[1](true)}>Alle {z} zeigen</Knopf>}
    <Knopf haupt onClick={() => d.zurApp('start')}>Neue Fassung ausprobieren</Knopf>
    {namen.length > 0 && <section class="teil"><h2>Deine Tester</h2><ul class="karte wer-hat">{namen.map((x) => <li key={x}><b>{x}</b><span class={`marke ${z ? '' : 'gut'}`}>{z ? 'Fassung davor' : 'Neueste Fassung'}</span></li>)}</ul></section>}
    {f && <p class="leise klein">{f.zurueck ? `Zurückgenommen ${vor(f.zurueck)}.` : `Zuletzt freigegeben ${vor(f.zeit)}.`}{n.oeffentlich && ` Ins Netz gestellt ${vor(n.oeffentlich.zeit)}${n.oeffentlich.ok ? '' : ', das hat nicht geklappt'}.`}</p>}</>;
}
const STAND: Record<string, [string, string]> = { laeuft: ['Läuft', 'neu'], prueft: ['Wird geprüft', 'neu'], fertig: ['Fertig', 'gut'], rot: ['Nicht gesichert', 'schlecht'], fehler: ['Hat nicht geklappt', 'schlecht'], gestoppt: ['Angehalten', 'warn'], verworfen: ['Weggelegt', ''], zurueck: ['Zurückgenommen', ''] };
const fett = (t: string) => t.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((x, i) => (x.startsWith('**') ? <b key={i}>{x.slice(2, -2)}</b> : x.startsWith('`') && x.length > 2 ? <span key={i}>{x.slice(1, -1)}</span> : x));
const Antwort = ({ t }: { t: string }) => <div class="antwort">{t.split('\n').filter((z) => z.trim() && !/^\s*(-{3,}|\*{3,})\s*$/.test(z)).map((z, i) => { const p = /^\s*(?:[-*•]|(\d+)[.)])\s+(.*)$/.exec(z), h = /^#+\s+(.*)$/.exec(z); return h ? <h3 key={i}>{fett(h[1])}</h3> : p ? <p key={i} class="punkt"><i>{p[1] ? `${p[1]}.` : '•'}</i><span>{fett(p[2])}</span></p> : <p key={i}>{fett(z)}</p>; })}</div>;
const Verlauf = () => <><Wartet /><section class="teil"><h2>Aus dem Mac-Cockpit</h2>{d.verlauf.value.length ? <ul class="liste">{d.verlauf.value.slice(0, 15).map((a) => { const [t, f] = STAND[a.stand] ?? [a.stand, '']; return <li key={a.id}><div class="zeile"><b class="kurz">{a.text}</b><span class={`marke ${f}`}>{t}</span></div><small class="leise">{wann(a.start)}</small>{a.antwort && <details><summary>Antwort lesen</summary><Antwort t={a.antwort} /></details>}</li>; })}</ul> : <p class="leise">Noch keine Aufträge.</p>}</section></>;

const WER = { du: 'Du', claude: 'Claude', beide: 'Zusammen' }, LAGE = { steht: ['Steht', 'gut'], teilweise: ['Zum Teil', 'warn'], fehlt: ['Fehlt noch', 'schlecht'] } as const;
const Woher = ({ q }: { q: Quelle }) => <p class="klein leise">Quelle: {q.url ? <a href={q.url}>{q.t}</a> : q.t}</p>;
type Plan = Pick<Fahrplan, 'urteil' | 'rat' | 'phasen'>;
function PlanTeil({ f, a, knopf }: { f: Plan; a: Art; knopf: string }) {
  const w = wegStand(f, d.wahl.value), n = w.dran, hake = (x: Schritt, an: boolean) => d.waehle(x.id, an ? 'ja' : null);
  return <><section class="karte urteil"><h2>{f.urteil.titel}</h2><p>{f.urteil.text}</p><div class="fortschritt" role="progressbar" aria-label="Fortschritt" aria-valuemin={0} aria-valuemax={w.von} aria-valuenow={w.fertig}><i style={{ transform: `scaleX(${w.fertig / w.von})` }} /></div><p class="klein leise">{w.fertig} von {w.von} Schritten erledigt</p></section>
    {n && <section class="teil"><h2>Dein nächster Schritt</h2><div class="karte dran"><div class="zeile"><h3>{n.t}</h3><span class="marke">{WER[n.wer]}</span></div><p>{n.text}</p><div class="reihe">{n.frage && <Knopf haupt onClick={() => fange(a, n.frage!)}>{knopf}</Knopf>}<Knopf haupt={!n.frage} onClick={() => hake(n, true)}>Erledigt</Knopf></div></div><p class="leise">{f.rat}</p></section>}
    <section class="teil"><h2>Der ganze Weg</h2>{f.phasen.map((p, i) => { const z = p.schritte.filter((x) => wahlVon(x) === 'ja').length; return <details class="karte phase" key={p.t} open={i === w.phase}><summary><b>{i + 1}. {p.t}</b><span class={`marke${z === p.schritte.length ? ' gut' : ''}`}>{z} von {p.schritte.length}</span></summary><p class="leise">{p.text}</p><ul>{p.schritte.map((x) => { const an = wahlVon(x) === 'ja'; return <li key={x.id} class={an ? 'zu' : ''}><label class="haken"><input type="checkbox" checked={an} onChange={() => hake(x, !an)} /><h3>{x.t}</h3></label><span class="marke">{WER[x.wer]}</span>{!an && <div><p>{x.text}</p><Woher q={x.quelle} /></div>}</li>; })}</ul></details>; })}</section></>;
}
const Lage = ({ titel, l }: { titel: string; l: Fahrplan['lage'] }) => <section class="teil"><h2>{titel}</h2><ul class="liste">{l.map((x) => <li key={x.t}><div class="zeile"><h3>{x.t}</h3><span class={`marke ${LAGE[x.stufe][1]}`}>{LAGE[x.stufe][0]}</span></div><p class="leise">{x.text}</p></li>)}</ul></section>;
const NotizZeile = ({ x }: { x: Notiz }) => <li><div class="zeile"><h3>{x.t}</h3>{x.marke && <span class={`marke ${x.farbe ?? ''}`}>{x.marke}</span>}</div><p class="leise">{x.text}</p>{x.quelle && <Woher q={x.quelle} />}</li>;
function Publishing() {
  const [r, setze] = useState<'store' | 'riot' | 'ki' | 'regeln'>('store'), q = d.riot.value, f = d.fahrplan.value, k = d.ohneki.value;
  return <><Auswahl name="Welcher Weg" wert={r} werte={[['store', 'App Store'], ['riot', 'Riot-Schlüssel'], ['ki', 'KI abbauen'], ['regeln', 'Riot-Regeln']]} setze={setze} />
    {r === 'store' ? !f ? <p class="leise">Noch kein Fahrplan da.</p> : <><PlanTeil key="s" f={f} a="fragen" knopf="Mit Claude anfangen" />{q && <RiotTuer {...wegStand(q, d.wahl.value)} los={() => { setze('riot'); scrollTo(0, 0); }} />}<Lage titel="Wo die App heute steht" l={f.lage} /><section class="teil"><h2>Womit du rechnen kannst</h2><ul class="prognose">{f.prognose.map((x) => <li class="karte" key={x.t}><small class="leise">{x.t}</small><b>{x.wert}</b><p class="klein">{x.text}</p><Woher q={x.quelle} /></li>)}</ul></section><section class="teil"><h2>So ging es anderen</h2><ul class="liste">{f.erfahrungen.map((x) => <li key={x.t}><h3>{x.t}</h3><p class="leise">{x.text}</p><p class="klein"><a href={x.url}>Bericht öffnen</a></p></li>)}</ul></section></>
      : r === 'regeln' ? <RiotRegelSeite r={d.riotregeln.value} stolpern={q?.stolpern} />
      : r === 'riot' ? !q ? <p class="leise">Noch keine Checkliste da.</p> : <><PlanTeil key="r" f={q} a="fragen" knopf="Mit Claude anfangen" /><RegelTuer los={() => { setze('regeln'); scrollTo(0, 0); }} /><RiotTexte p={q} /><RiotStand p={q} /></>
      : !k ? <p class="leise">Noch kein Plan da.</p> : <><PlanTeil key="k" f={k} a="bauen" knopf="Damit anfangen" /><section class="teil"><h2>Wo heute noch KI steckt</h2><ul class="liste">{k.stellen.map((x) => <NotizZeile key={x.t} x={x} />)}</ul></section><Lage titel="Deine fünf Bausteine" l={k.bausteine} />{k.mehr.map((m) => <details class="karte phase" key={m.t}><summary><b>{m.t}</b></summary><ul class="notizen">{m.punkte.map((x) => <NotizZeile key={x.t} x={x} />)}</ul></details>)}</>}</>;
}
const FZeile = ({ f }: { f: Funktion }) => <Zeile titel={f.titel} was={f.text} los={() => d.zurApp(f.ziel)} />;
const Kann = () => { const frisch = FUNKTIONEN.filter((f) => istFrisch(f)); return <><p class="leise">Ein Tipp öffnet die Funktion in deiner App.</p>{frisch.length > 0 && <section class="teil"><h2>Frisch eingebaut</h2><ul class="liste">{frisch.map((f) => <FZeile key={f.ziel} f={f} />)}</ul></section>}{GRUPPEN.map(([g, t]) => { const l = FUNKTIONEN.filter((f) => f.gruppe === g && !frisch.includes(f)); return l.length ? <section class="teil" key={g}><h2>{t}</h2><ul class="liste">{l.map((f) => <FZeile key={f.ziel} f={f} />)}</ul></section> : null; })}</>; };
const GRUPPE: [string[], string, string, string][] = [[['genutzt', 'teilweise'], 'Schon in der App', 'gut', 'Genutzt'], [['frei'], 'Verfügbar, aber ungenutzt', 'neu', 'Frei'], [['gesperrt', 'pc', 'passt nicht'], 'Geht heute nicht', 'warn', 'Nicht möglich'], [['verboten'], 'Von Riot verboten', 'schlecht', 'Verboten']];
const EXTRA: Record<string, string> = { teilweise: 'Teilweise', pc: 'Nur am PC', 'passt nicht': 'Passt nicht', gesperrt: 'Gesperrt' };
const Riot = () => <>{GRUPPE.map(([k, t, f, w]) => { const l = d.schnittstellen.value.filter((x) => k.includes(x.stand)); return l.length ? <section class="teil" key={t}><h2>{t}</h2><ul class="liste">{l.map((x) => <li key={x.id}><div class="zeile"><h3>{x.titel}</h3><span class={`marke ${f}`}>{EXTRA[x.stand] ?? w}</span></div><p class="leise">{x.text}</p><p class="klein leise">{x.beleg}</p></li>)}</ul></section> : null; })}</>;

interface Probe { titel: string; gut: boolean | null; text: string }
function Stand() {
  const [l, setze] = useState<Probe[] | null>(null), [nr, setzeNr] = useState(0);
  useEffect(() => { let weg = false; setze(null); void (async () => {
    const netz = (u: string) => fetch(u, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(10000) }).then((a) => a.ok, () => false), vorschau = /\/vorschau\//.test(location.pathname);
    const [da, vs, dd] = await Promise.all([netz(vorschau ? '../../' : '../'), vorschau ? netz('../') : netz('../vorschau/'), fetch('https://ddragon.leagueoflegends.com/api/versions.json', { signal: AbortSignal.timeout(10000) }).then((a) => a.json() as Promise<string[]>).catch(() => null), d.lade()]), s = d.laden.peek(), m = d.meta.peek(), patch = dd?.[0]?.split('.').slice(0, 2).join('.') ?? null;
    if (!weg) setze([{ titel: 'App im Netz', gut: da, text: da ? 'Erreichbar.' : 'Antwortet nicht.' }, { titel: 'Deine Vorschau', gut: vs, text: vs ? 'Erreichbar.' : 'Antwortet nicht.' }, { titel: 'Deine Spiele', gut: s ? !!s.ok : null, text: s ? `${s.spiele} Spiele, zuletzt geladen ${vor(s.zeit)}.` : 'Kein Stand da.' },
      { titel: 'Champion-Zahlen zum Patch', gut: patch && m ? m.gezeigterPatch === patch : null, text: m ? `Patch ${m.gezeigterPatch}, ${zahl(m.gesammelt)} Spiele aus ${m.gezeigterRang ?? 'deinem Rang'}.${patch ? ` Bei Riot ist ${patch} aktuell.` : ''}` : 'Kein Stand da.' }, { titel: 'Gegenprobe bei Riot', gut: m?.pruefung ? m.pruefung.ok : null, text: m?.pruefung ? `${m.pruefung.ergebnis.length} Champions nachgezählt, ${m.pruefung.ok ? 'alles gleich' : 'es gab Abweichungen'}.` : 'Beim letzten Lauf keine.' }, { titel: 'Spielregeln im Quiz', gut: patch ? !regelnVeraltet(patch) : null, text: !patch ? 'Riot ist gerade nicht erreichbar.' : regelnVeraltet(patch) ? 'Riot hat einen neuen Patch. Zeiten und Boni sollten nachgesehen werden.' : 'Passen zum aktuellen Patch.' }]);
  })(); return () => { weg = true; }; }, [nr]);
  const n = l?.filter((x) => x.gut === false).length ?? 0;
  return <><section class="teil"><h2>{!l ? 'Wird geprüft' : n ? `${n === 1 ? 'Ein Punkt braucht' : `${n} Punkte brauchen`} Arbeit` : 'Alles in Ordnung'}</h2></section>{!l ? <Laden t="Einen Moment" /> : <><ul class="liste">{l.map((x) => <li key={x.titel}><div class="zeile"><h3>{x.titel}</h3><span class={`marke ${x.gut == null ? '' : x.gut ? 'gut' : 'schlecht'}`}>{x.gut == null ? 'Nur Info' : x.gut ? 'In Ordnung' : 'Problem'}</span></div><p class="leise">{x.text}</p></li>)}</ul><Knopf onClick={() => setzeNr(nr + 1)}>Neu prüfen</Knopf></>}</>;
}

const FEHLER: Record<string, string> = { offline: 'Kein Internet. Du siehst den letzten Stand.', token: 'Dein Token ist abgelaufen.', limit: 'GitHub macht kurz Pause. Versuch es in ein paar Minuten noch einmal.', rechte: 'Der Token darf hier nicht schreiben.' };
const INHALT: Record<Seite, () => ComponentChildren> = { start: Start, entscheiden: Entscheiden, sammeln: Sammeln, nutzer: Nutzer, mehr: Mehr, fassungen: Fassungen, verlauf: Verlauf, weg: Publishing, kann: Kann, riot: Riot, stand: Stand };
function Cockpit() {
  const s = seite.value, unter = s in MEHR, I = INHALT[s] as any, z = wartend.value.length, da = d.punkte.value.length > 0 || !!d.meta.value;
  if (d.start.value === 'laedt') return <main class="mitte"><Laden t="Cockpit wird geöffnet" /></main>;
  if (d.start.value === 'ohne') return <main class="mitte"><h1>LoL Cockpit</h1><p class="leise">Das Cockpit braucht deinen Zugang. Öffne es über Scriptable, oder melde dich zuerst in der App an.</p><a class="knopf haupt" href="../">Zur App</a></main>;
  return <><header class="kopfzeile">{unter && <button type="button" class="rundknopf" aria-label="Zurück zu Mehr" onClick={() => gehe('mehr')}><Icon n="zurueck" /></button>}<h1>{unter ? MEHR[s as keyof typeof MEHR] : s === 'start' ? 'Cockpit' : HAUPT[s as keyof typeof HAUPT]}</h1><span class="klein leise" role="status">{d.ungesendet.value ? 'Wird gesichert' : d.laedt.value ? 'Lädt' : ''}</span><button type="button" class={`rundknopf${d.laedt.value ? ' dreht' : ''}`} aria-label="Neu laden" onClick={() => void d.lade()}><Icon n="neu" /></button></header>
    <main class="inhalt" key={s}>{d.fehler.value && <p class="warn klein" role="alert">{FEHLER[d.fehler.value] ?? 'GitHub antwortet gerade nicht richtig.'}{d.ungesendet.value && ' Deine Antworten werden nachgeschickt.'}</p>}{da ? <I /> : <Laden t="Daten werden geholt" />}</main>
    <nav class="unten" aria-label="Bereiche">{(Object.keys(HAUPT) as (keyof typeof HAUPT)[]).map((k) => <button type="button" key={k} aria-current={s === k || (k === 'mehr' && unter) ? 'page' : undefined} onClick={() => gehe(k)}><Icon n={k} /><span>{HAUPT[k]}</span>{k === 'entscheiden' && z > 0 && <i class="zahl">{z}</i>}</button>)}</nav>
    {meldung.value && <div class="meldung" role="status">{meldung.value}</div>}</>;
}
render(<Cockpit />, document.getElementById('werk')!);
void d.beginne();
document.addEventListener('visibilitychange', () => { void d.lade(); }); addEventListener('online', () => void d.lade()); setInterval(() => { if (!document.hidden) void d.lade(); }, 60000);

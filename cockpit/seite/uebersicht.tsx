// Fenster „Nutzer“ und der Datenstand unter „Riot-Daten“
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { computed, signal } from '@preact/signals';
import type { Bestand, ChampStand, Nutzer, Stufe } from '../bestand.ts';

const zahl = (n: number) => n.toLocaleString('de-DE');
/** Kalendertage, nicht 24-Stunden-Blöcke: Vorgestern Abend ist heute früh „vor 2 Tagen“. */
const tageHer = (t: number, j: number) => Math.round((new Date(j).setHours(12, 0, 0, 0) - new Date(t).setHours(12, 0, 0, 0)) / 864e5);
export const vor = (t: number, j = Date.now()) => { const m = Math.max(0, Math.round((j - t) / 6e4)); return m < 2 ? 'gerade eben' : m < 60 ? `vor ${m} Minuten` : m < 120 ? 'vor einer Stunde' : tageHer(t, j) === 0 ? `vor ${Math.round(m / 60)} Stunden` : tageHer(t, j) === 1 ? 'gestern' : `vor ${tageHer(t, j)} Tagen`; };
const lade = <T,>(weg: string, ziel: { value: T | null }, weg_: { value: boolean }) => fetch(weg).then((a) => (a.ok ? a.json() : Promise.reject())).then((x) => { ziel.value = x; weg_.value = false; }, () => { weg_.value = true; });
const Laden = ({ t }: { t: string }) => <p class="reihe leise"><span class="laeuft" />{t}</p>;
const Kachel = ({ wert, was, art = '' }: { wert: ComponentChildren; was: string; art?: string }) => <div class={`kennzahl ${art}`}><b>{wert}</b><span>{was}</span></div>;

const leute = signal<Nutzer[] | null>(null), leuteWeg = signal(false), offen = signal<string | null>(null);
function lageVon(n: Nutzer): [string, string] {
  if (!n.lesbar) return ['Nicht lesbar', 'schlecht']; if (n.fehler) return ['Laden klappt nicht', 'schlecht'];
  if (!n.nutzung.zuletzt) return ['Noch keine Spur', 'warn'];
  return Date.now() - n.nutzung.zuletzt < 7 * 864e5 ? ['Aktiv', 'gut'] : ['Länger nicht da', 'warn'];
}
const Balken = ({ l }: { l: [string, number][] }) => { const max = Math.max(...l.map((x) => x[1])); return <ul class="balken">{l.map(([t, n]) => <li key={t} title={`${t}: ${n}`}><span>{t}</span><i><em style={{ width: `${(n / max) * 100}%` }} /></i><b>{n}</b></li>)}</ul>; };
const Tage = ({ l }: { l: number[] }) => { const max = Math.max(1, ...l), d = (i: number) => new Date(Date.now() - (l.length - 1 - i) * 864e5).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' }); return <div class="tage" role="img" aria-label={`Schritte je Tag, letzte ${l.length} Tage: ${l.join(', ')}`}><div>{l.map((n, i) => <span key={i} title={`${d(i)}: ${n}`}><em class={n ? '' : 'leer'} style={{ height: `${n ? Math.max(8, (n / max) * 100) : 3}%` }} /></span>)}</div><p class="klein leise"><span>vor zwei Wochen</span><span>heute</span></p></div>; };
function Person({ n }: { n: Nutzer }) {
  const auf = offen.value === n.repo, [t, f] = lageVon(n), u = n.nutzung;
  return <li class={auf ? 'auf' : ''}><button type="button" class="person" aria-expanded={auf} onClick={() => (offen.value = auf ? null : n.repo)}>
    <span class="kreis" aria-hidden="true">{n.name[0]}</span><span class="wer"><b>{n.name}{n.ich ? ' (du)' : ''}</b><small>{u.zuletzt ? `Zuletzt ${vor(u.zuletzt)}` : n.konto ? 'Riot-ID ist da, in der App noch nichts gemacht' : 'Riot-ID fehlt noch'}</small></span>
    <span class="wert"><b>{u.tage}</b><small>{u.tage === 1 ? 'Tag aktiv' : 'Tage aktiv'}</small></span><span class="wert"><b>{u.schritte}</b><small>Schritte</small></span><span class={`marke ${f}`}>{t}</span><span class="pfeil" aria-hidden="true">›</span></button>
    {auf && <div class="mehr"><div class="kennzahlen"><Kachel wert={n.rang ?? '–'} was="Rang der Zahlen" /><Kachel wert={zahl(n.spiele)} was="Ranked, Normal" /><Kachel wert={zahl(n.andere)} was="Andere Modi" /><Kachel wert={n.geladen ? vor(n.geladen) : '–'} was="Spiele geladen" /></div>
      {u.schritte || n.geoeffnet ? <div class="zwei"><div class="teil"><h3>{n.geoeffnet ? 'Am meisten geöffnet' : 'Am meisten genutzt'}</h3><Balken l={(n.geoeffnet ?? u.bereiche).slice(0, 6)} /></div><div class="teil"><h3>Letzte zwei Wochen</h3><Tage l={u.verlauf} /></div></div>
        : <p class="leise">{n.konto ? `${n.name} hat in der App noch nichts gespeichert. Die Spiele hat die Automatik im Netz geladen.` : `Sobald ${n.name} die Riot-ID in der App einträgt, füllt sich diese Seite von selbst.`}</p>}</div>}</li>;
}
export function NutzerSeite() {
  useEffect(() => { void lade('/w/nutzer', leute, leuteWeg); }, []);
  const l = leute.value, gaeste = l?.filter((n) => !n.ich) ?? [], da = gaeste.filter((n) => n.nutzung.zuletzt).length;
  return <><section class="teil"><h2>{!l ? 'Wer nutzt deine App?' : `${da} von ${gaeste.length} Testern ${da === 1 ? 'war' : 'waren'} schon in der App aktiv`}</h2><p class="leise">Tippe auf eine Person, dann siehst du, was sie am meisten nutzt.</p></section>
    {leuteWeg.value ? <p class="schlecht">GitHub antwortet gerade nicht.</p> : !l ? <Laden t="Wird bei GitHub nachgesehen" /> : <ul class="liste leute">{l.map((n) => <Person key={n.repo} n={n} />)}</ul>}
    <p class="klein leise">Gezählt wird, was die App speichert, zum Beispiel eine Quizantwort oder ein Ziel. Welche Bereiche geöffnet werden, zählt die App bisher nur bei dir. Für deine Tester schaltest du das erst frei, wenn du es willst.</p></>;
}

const daten = signal<Bestand | null>(null), datenWeg = signal(false);
const STUFE: Record<Stufe, [string, string, string]> = { voll: ['Vollständig', 'gut', 'Siegquote, Items und ein eindeutiger Konter'], brauchbar: ['Brauchbar', 'neu', 'Konter nur als Tendenz'], duenn: ['Lücke', 'warn', 'Items oder Konter fehlen'], fehlt: ['Fehlt', 'schlecht', 'Zu selten gespielt'] };
const ROLLE: Record<string, string> = { TOP: 'Top', JUNGLE: 'Jungle', MIDDLE: 'Mid', BOTTOM: 'ADC', UTILITY: 'Support' };
const Haken = ({ da, t }: { da: boolean | 'halb'; t: string }) => <span class={`haekchen ${da === true ? 'ja' : da ? 'halb' : 'nein'}`} title={t}>{da === true ? '✓' : da ? '~' : '✕'}</span>;
export function Datenstand({ zaehle, zaehlt }: { zaehle: () => void; zaehlt: boolean }) {
  useEffect(() => { void lade('/w/champions', daten, datenWeg); }, []);
  const [f, setze] = useState<Stufe | 'meine' | 'alle'>('meine'), [suche, sucht] = useState(''), [lang, setzeLang] = useState(false), d = daten.value;
  if (datenWeg.value) return <p class="schlecht">Der Datenstand ist gerade nicht lesbar.</p>; if (!d) return <Laden t="Datenstand wird ausgezählt" />;
  const n = d.champions.length, alt = d.stand ? (Date.now() - +new Date(d.stand)) / 864e5 : null, passt = (c: ChampStand) => (suche ? c.name.toLowerCase().includes(suche.toLowerCase()) : f === 'alle' || (f === 'meine' ? c.meine > 0 : c.stufe === f)), l = d.champions.filter(passt).sort((a, b) => (f === 'meine' && !suche ? b.meine - a.meine : 0)), zeig = lang || suche ? l : l.slice(0, 8), meine = d.champions.filter((c) => c.meine).length;
  return <section class="teil"><div class="reihe aus"><div><h2>Für {d.zahl.voll + d.zahl.brauchbar} von {n} Champions reichen die Daten</h2><p class="leise">{zahl(d.gezaehlt)} Spiele aus {d.rang ?? 'deinem Rang'} gezählt, Patch {d.patch}, {d.stand ? vor(+new Date(d.stand)) : 'Stand unbekannt'}.</p></div><button type="button" class={`knopf${alt != null && alt > 8 ? ' haupt' : ''}`} disabled={zaehlt} onClick={zaehle}>{zaehlt ? <><span class="laeuft" /> Zählt gerade im Netz</> : 'Jetzt weiterzählen'}</button></div>
    <div class="karte"><div class="stapel" role="img" aria-label={(Object.keys(STUFE) as Stufe[]).map((s) => `${STUFE[s][0]}: ${d.zahl[s]}`).join(', ')}>{(Object.keys(STUFE) as Stufe[]).filter((s) => d.zahl[s]).map((s) => <i key={s} class={s} style={{ flexGrow: d.zahl[s] }} title={`${STUFE[s][0]}: ${d.zahl[s]}`} />)}</div>
      <div class="legende">{(Object.keys(STUFE) as Stufe[]).map((s) => <button type="button" key={s} aria-pressed={f === s && !suche} onClick={() => { setze(s); sucht(''); setzeLang(false); }}><i class={s} /><b>{d.zahl[s]}</b><span>{STUFE[s][0]}<small>{STUFE[s][2]}</small></span></button>)}</div></div>
    <div class="reihe aus"><div class="wahl" role="group" aria-label="Welche Champions">{([['meine', `Von mir gespielt (${meine})`], ['alle', `Alle (${n})`]] as const).map(([k, t]) => <button type="button" key={k} aria-pressed={f === k && !suche} onClick={() => { setze(k); sucht(''); setzeLang(false); }}>{t}</button>)}</div><input class="suche" type="search" aria-label="Champion suchen" placeholder="Champion suchen" value={suche} onInput={(e) => sucht(e.currentTarget.value)} /></div>
    {zeig.length ? <div class="liste"><table class="champs"><thead><tr><th>Champion</th><th class="r">Spiele</th><th>Quote</th><th>Items</th><th>Konter</th><th>Was noch fehlt</th></tr></thead><tbody>{zeig.map((c) => <tr key={c.id}><td><span class="champ"><img src={`https://ddragon.leagueoflegends.com/cdn/${d.version}/img/champion/${c.id}.png`} alt="" width="32" height="32" loading="lazy" /><span><b>{c.name}</b><small>{c.rolle ? ROLLE[c.rolle] : 'Keine Rolle'}</small></span></span></td><td class="r">{c.spiele ? zahl(c.spiele) : '–'}</td><td><Haken da={c.stufe !== 'fehlt'} t="Siegquote" /></td><td><Haken da={c.items} t="Items" /></td><td><Haken da={c.sicher > 0 || (c.tendenz > 0 && 'halb')} t={`${c.sicher} eindeutig, ${c.tendenz} als Tendenz`} /></td><td class={c.fehlt.length ? 'leise' : 'gut'}>{c.fehlt.join(', ') || 'Nichts'}</td></tr>)}</tbody></table></div> : <p class="leise">Hier ist gerade kein Champion.</p>}
    {l.length > zeig.length && <div class="reihe"><button type="button" class="knopf" onClick={() => setzeLang(true)}>Alle {l.length} zeigen</button></div>}
    <p class="klein leise">✓ ist da, ~ ist eine Tendenz, ✕ fehlt. Gezählt wird jeden Donnerstag früh von selbst. Neue Patches fangen wieder bei null an.</p></section>;
}

/** Die drei Zahlen auf der Startseite: brauchbare Champions, aktive Tester */
export const startZahlen = computed(() => { const d = daten.value, l = leute.value?.filter((n) => !n.ich); return { champs: d ? [d.zahl.voll + d.zahl.brauchbar, d.champions.length] as const : null, tester: l ? [l.filter((n) => n.nutzung.zuletzt).length, l.length] as const : null, weg: leuteWeg.value }; });
export const ladeStart = () => { if (!daten.value) void lade('/w/champions', daten, datenWeg); if (!leute.value) void lade('/w/nutzer', leute, leuteWeg); };

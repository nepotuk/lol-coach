// Fenster „Nutzer“ und die Zahlen auf der Startseite
import type { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';
import { computed, signal } from '@preact/signals';
import type { Bestand, Nutzer } from '../bestand.ts';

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
export function Person({ n }: { n: Nutzer }) {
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
/** Die drei Zahlen auf der Startseite: brauchbare Champions, aktive Tester */
export const startZahlen = computed(() => { const d = daten.value, l = leute.value?.filter((n) => !n.ich); return { champs: d ? [d.zahl.voll + d.zahl.brauchbar, d.champions.length] as const : null, tester: l ? [l.filter((n) => n.nutzung.zuletzt).length, l.length] as const : null, weg: leuteWeg.value }; });
export const ladeStart = () => { if (!daten.value) void lade('/w/champions', daten, datenWeg); if (!leute.value) void lade('/w/nutzer', leute, leuteWeg); };

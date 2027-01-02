import { render } from 'preact';
import { useEffect, useLayoutEffect } from 'preact/hooks';
import { effect } from '@preact/signals';
import './ui/stil/token.css';
import './ui/stil/basis.css';
import './ui/stil/designs.css';
import './ui/stil/buehne.css';
import './ui/stil/lernen.css';
import './ui/stil/quizlevel.css';
import './ui/stil/rang.css';
import './ui/stil/nachspiel.css';
import './ui/stil/guide.css';
import './ui/stil/wertung.css';
import './ui/stil/diagramme.css';
import { ROLLEN, type Rolle } from './kern/typen.ts';
import { neueWege, alleSpiele, bereit, cockpit, inStatistik, zeigtDesign, meldung, rolle, schema, merkeGesehen, nimmZurueck, spiele, sprache, starte, zaehleBereich, zurueck } from './ui/zustand.ts';
import { BegriffBlatt, Icon, davor, fenster, weg } from './ui/teile.tsx';
import { BuehnenKarte } from './ui/diagramme.tsx';
import { Hinweise } from './ui/seiten/laden.tsx';
import { WochenSeite } from './ui/seiten/woche.tsx';
import { Items } from './ui/seiten/items.tsx';
import { Banns, VorSpiel } from './ui/seiten/vorspiel.tsx';
import { Start, Training, fensterVon, name } from './ui/seiten/start.tsx';
import { Spiele, SpielSeite } from './ui/seiten/spiele.tsx';
import { Fortschritt } from './ui/seiten/fortschritt.tsx';
import { Champions, ChampionSeite } from './ui/seiten/champions.tsx';
import { MetaSeite } from './ui/seiten/meta.tsx';
import { Trainer } from './ui/seiten/trainer.tsx';
import { Einrichtung, Glossar, IPhone, Mehr } from './ui/seiten/mehr.tsx';
import { Augments, MayhemSeite } from './ui/seiten/mayhem.tsx';
import { Zentrale } from './ui/seiten/zentrale.tsx';
import { Coach } from './ui/seiten/coach.tsx';
import { Statistik } from './ui/seiten/statistik.tsx';
import { Lernen, Quiz, RollenSeite, Sprungtest, Ranked } from './ui/seiten/lernen.tsx';
import { BaronSeite, DuellSeite } from './ui/seiten/duell.tsx';
import { RangKarte, RangSeite } from './ui/seiten/rang.tsx';
import { THEMEN, type Thema } from './kern/schulfragen.ts';
import { TRAINING } from './kern/schule.ts';
import { stufe } from './kern/belohnung.ts';
import { Levelkarte } from './ui/belohnungen.tsx';
import { Laden } from './ui/seiten/shop.tsx';
import { Freunde } from './ui/seiten/freunde.tsx';
import { NachSpiel, Durchgang } from './ui/seiten/nachspiel.tsx';
import { Symbol, SymbolFarben } from './ui/symbole.tsx';
import { Neu } from './ui/seiten/neu.tsx';
import { Rueckmeldung, Testzugang } from './ui/seiten/test.tsx';

fenster.von = (w) => fensterVon(w.split('?')[0].split('/')[0])?.id;
fenster.tiefe = (w) => { const f = fensterVon(w.split('?')[0].split('/')[0]); return !f ? 0 : f.gruppe ? 2 : 1; };
/** Nur hier gilt der gewählte Rang, sonst der eigene. */
effect(() => { inStatistik.value = ['statistik', 'infos', 'meta', 'champs', 'champions'].includes(weg.value.split('?')[0].split('/')[0]); });
function Inhalt({ t }: { t: string[] }) {
  switch (t[0]) {
    case 'statistik': case 'infos': return <Statistik />; case 'coach': return <Coach />;
    case 'zentrale': return <Zentrale />;
    case 'spiele': return t[1] ? <SpielSeite id={decodeURIComponent(t[1])} /> : <Spiele />;
    case 'lernen': return t[1] === 'karte' ? <Levelkarte unten={<RangKarte />} /> : t[1] === 'rang' ? (t[2] === 'spiel' ? <Ranked /> : <RangSeite />) : t[1] === 'laden' ? <Laden /> : t[1] === 'sprung' ? <Sprungtest /> : t[1] === 'freunde' ? <Freunde /> : t[1] === 'duell' ? <DuellSeite id={decodeURIComponent(t[2] ?? '')} /> : t[1] === 'baron' ? <BaronSeite wer={decodeURIComponent(t[2] ?? '')} /> : t[1] === 'level' && stufe(t[2] ?? '') ? <Quiz key={t[2]} thema={null} level={stufe(t[2])} /> : t[1] === 'quiz' ? <Quiz key={t[2] ?? ''} training={TRAINING.find((x) => x.id === t[2]) ?? null} thema={(THEMEN.find((x) => x.id === t[2])?.id as Thema | undefined) ?? null} /> : t[1] === 'rolle' && ROLLEN.includes(t[2] as Rolle) ? <RollenSeite r={t[2] as Rolle} /> : <Lernen />;
    case 'fortschritt': return <Fortschritt />;
    case 'champions': return t[2] ? <ChampionSeite rolle={ROLLEN.includes(t[1] as Rolle) ? (t[1] as Rolle) : 'MIDDLE'} id={t[2]} /> : <Champions />;
    case 'meta': case 'champs': return t[2] ? <ChampionSeite von="meta" key={t[2]} rolle={ROLLEN.includes(t[1] as Rolle) ? (t[1] as Rolle) : 'MIDDLE'} id={t[2]} /> : <MetaSeite />;
    case 'trainer': return <Trainer key={t[1]} art={(['karten', 'schwach', 'stark', 'runde'] as const).find((x) => x === t[1]) ?? 'runde'} />;
    case 'mehr': case 'hilfe': return <Mehr />; case 'glossar': return <Glossar />; case 'einrichtung': return cockpit.value ? <Zentrale /> : <Einrichtung />; case 'iphone': return <IPhone />; case 'mayhem': return <MayhemSeite />; case 'augments': return <Augments />; case 'feedback': return <Rueckmeldung />; case 'test': return <Testzugang />; case 'neu': return <Neu id={t[1]} key={t[1]} />;
    case 'woche': return <WochenSeite />; case 'items': return <Items teil={t[1]} id={t[2]} />; case 'vorspiel': return t[1] === 'banns' ? <Banns /> : <VorSpiel />; case 'nachspiel': return t[1] ? <Durchgang key={t[1]} id={decodeURIComponent(t[1])} /> : <NachSpiel />; case 'fehler': case 'training': return <Training />;
    default: return <Start />;
  }
}
/** Nur im Design „Taktikkarte“: die Karte als Bühne hinter dem Inhalt. */
function Buehne({ t }: { t: string[] }) {
  const eins = t[0] === 'spiele' && t[1] ? spiele.value.find((s) => s.id === t[1]) : null, r = rolle.value, letzte = spiele.value.filter((s) => s.rolle === r && s.tode).slice(0, 10), tode = eins ? eins.tode ?? [] : letzte.flatMap((s) => s.tode!);
  return <div class="buehne" aria-hidden="true" inert><BuehnenKarte tode={tode} /><p>{eins ? 'Deine Tode in diesem Spiel' : letzte.length === 1 ? 'Deine Tode im letzten Spiel' : letzte.length ? `Deine Tode in den letzten ${letzte.length} Spielen` : 'Hier erscheinen deine Tode'}</p></div>;
}
const lage = new Map<string, number>(); let vorher = '';
function App() {
  const w = weg.value, t = w.split('?')[0].split('/'), f = fensterVon(t[0]), d = zeigtDesign.value, s = schema.value;
  useLayoutEffect(() => {
    const h = document.documentElement; h.dataset.design = d; h.classList.toggle('im-cockpit', !!cockpit.value); h.dataset.schema = d === 'arena' ? 'dunkel' : s;
    document.querySelector('meta[name="theme-color"]')!.setAttribute('content', (d !== 'arena' && f?.farbe) || getComputedStyle(h).getPropertyValue('--grund').trim() || '#0d1210');
  }, [d, s, w, cockpit.value]);
  // Beim Zurückgehen steht die Liste wieder dort, wo sie war.
  useLayoutEffect(() => { if (vorher && vorher !== w) { scrollTo(0, (t.length === 1 && vorher.startsWith(`${w}/`)) || (t[0] === 'items' && vorher.startsWith('items/i/')) ? lage.get(w) ?? 0 : 0); (document.querySelector('.kopf h1') as HTMLElement | null)?.focus({ preventScroll: true }); } vorher = w; const f = () => lage.set(w, scrollY); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, [w]);
  useEffect(() => { if (bereit.value && t[0] === 'spiele') void merkeGesehen(); }, [w, bereit.value, alleSpiele.value.length]);
  useEffect(() => { if (bereit.value) void zaehleBereich(t[0] === 'nachspiel' ? t[0] : f?.id ?? 'start'); }, [w, bereit.value]);
  useEffect(() => { document.title = `${document.querySelector('.kopf h1')?.textContent || 'Start'} · Gankmaster`; }, [w, bereit.value]);
  const oben = !!f && t.length === 1 && t[0] === f.id;
  return <>{d === 'karte' && bereit.value && t[0] === 'spiele' && t[1] && <Buehne t={t} />}
    <main class={f ? `fenster${oben ? ' oben' : ''}` : ''} style={{ '--farbe': f?.farbe ?? '' } as any} data-stufe={!f ? 0 : f.gruppe ? 2 : 1} data-tiefe={t.length > 1 ? 'tief' : 'oben'} data-seite={!f ? 'start' : cockpit.value && t[0] === 'einrichtung' ? 'zentrale' : t[0]}>
      {f && <div class="fensterkopf"><i><Symbol n={f.icon} /></i><b>{neueWege.value && t[0] === 'nachspiel' && t[1] ? 'Spielauswertung' : name(f)}</b><a class="zu" href={`#/${davor.value ?? f.gruppe ?? 'start'}`} aria-label={sprache.value === 'en' ? 'Close' : 'Schließen'}><Icon n="kreuz" /></a></div>}
      {bereit.value && <><Hinweise /><div class="wechsel" key={w}><Inhalt t={t} /></div></>}</main>
    <div class="toast" role="status" aria-live="polite">{meldung.value && <span>{meldung.value}{zurueck.value && <button type="button" onClick={nimmZurueck}>Rückgängig</button>}</span>}</div><BegriffBlatt /><SymbolFarben /></>;
}
/** Beim Umschalten der Sprache baut sich alles neu auf. */
const Wurzel = () => <App key={sprache.value} />;
render(<Wurzel />, document.getElementById('app')!);
void starte();
if ('serviceWorker' in navigator && !location.hostname.startsWith('localhost') && !new URLSearchParams(location.search).has('cockpit')) void navigator.serviceWorker.register('./sw.js').catch(() => {});

import { render } from 'preact';
import { useEffect, useLayoutEffect } from 'preact/hooks';
import './ui/stil/token.css';
import './ui/stil/basis.css';
import './ui/stil/designs.css';
import { ROLLEN, type Rolle } from './kern/typen.ts';
import { bereit, cockpit, design, meldung, rolle, schema, spiele, starte } from './ui/zustand.ts';
import { BegriffBlatt, Icon, weg, type IconName } from './ui/teile.tsx';
import { BuehnenKarte } from './ui/diagramme.tsx';
import { Hinweise } from './ui/seiten/laden.tsx';
import { Heute } from './ui/seiten/heute.tsx';
import { Spiele, SpielSeite } from './ui/seiten/spiele.tsx';
import { Fortschritt } from './ui/seiten/fortschritt.tsx';
import { Champions, ChampionSeite } from './ui/seiten/champions.tsx';
import { Trainer } from './ui/seiten/trainer.tsx';
import { Einrichtung, Glossar, IPhone, Mehr } from './ui/seiten/mehr.tsx';
import { Zentrale } from './ui/seiten/zentrale.tsx';
import { Neu } from './ui/seiten/neu.tsx';
import { Rueckmeldung, Testzugang } from './ui/seiten/test.tsx';

const REITER: [string, string, IconName, string[]][] = [['heute', 'Heute', 'heute', []], ['spiele', 'Spiele', 'spiele', ['neu']], ['fortschritt', 'Fortschritt', 'fortschritt', []], ['champions', 'Champions', 'champions', ['trainer']], ['mehr', 'Mehr', 'mehr', ['feedback', 'test', 'einrichtung', 'glossar', 'iphone']]];
function Inhalt({ t }: { t: string[] }) {
  switch (t[0]) {
    case 'zentrale': return <Zentrale />;
    case 'spiele': return t[1] ? <SpielSeite id={decodeURIComponent(t[1])} /> : <Spiele />;
    case 'fortschritt': return <Fortschritt />;
    case 'champions': return t[2] ? <ChampionSeite rolle={ROLLEN.includes(t[1] as Rolle) ? (t[1] as Rolle) : 'MIDDLE'} id={t[2]} /> : <Champions />;
    case 'trainer': return <Trainer key={t[1]} art={(['karten', 'schwach', 'stark', 'runde'] as const).find((x) => x === t[1]) ?? 'runde'} />;
    case 'mehr': return <Mehr />; case 'glossar': return <Glossar />; case 'einrichtung': return cockpit.value ? <Zentrale /> : <Einrichtung />; case 'iphone': return <IPhone />; case 'feedback': return <Rueckmeldung />; case 'test': return <Testzugang />; case 'neu': return <Neu id={t[1]} key={t[1]} />;
    default: return <Heute />;
  }
}
/** Nur im Design „Taktikkarte“: die Karte als Bühne hinter dem Inhalt. */
function Buehne({ t }: { t: string[] }) {
  const eins = t[0] === 'spiele' && t[1] ? spiele.value.find((s) => s.id === t[1]) : null, r = rolle.value, letzte = spiele.value.filter((s) => s.rolle === r && s.tode).slice(0, 10), tode = eins ? eins.tode ?? [] : letzte.flatMap((s) => s.tode!);
  return <div class="buehne" aria-hidden="true" inert><BuehnenKarte tode={tode} /><p>{eins ? 'Deine Tode in diesem Spiel' : letzte.length ? `Deine Tode in den letzten ${letzte.length} Spielen` : 'Hier erscheinen deine Tode'}</p></div>;
}
const lage = new Map<string, number>(); let vorher = '';
function App() {
  const w = weg.value, t = w.split('?')[0].split('/'), leiste: typeof REITER = cockpit.value ? [['zentrale', 'Zentrale', 'zentrale', ['einrichtung']], ...REITER] : REITER, aktiv = leiste.find(([id, , , mit]) => id === t[0] || mit.includes(t[0]))?.[0] ?? 'heute', d = design.value, s = schema.value;
  useLayoutEffect(() => {
    const h = document.documentElement; h.dataset.design = d; h.classList.toggle('im-cockpit', !!cockpit.value); h.dataset.schema = d === 'arena' ? 'dunkel' : s;
    document.querySelector('meta[name="theme-color"]')!.setAttribute('content', getComputedStyle(h).getPropertyValue('--grund').trim() || '#0d1210');
  }, [d, s, w, cockpit.value]);
  // Beim Zurückgehen steht die Liste wieder dort, wo sie war.
  useLayoutEffect(() => { if (vorher && vorher !== w) { scrollTo(0, t.length === 1 && vorher.startsWith(`${w}/`) ? lage.get(w) ?? 0 : 0); (document.querySelector('.kopf h1') as HTMLElement | null)?.focus({ preventScroll: true }); } vorher = w; const f = () => lage.set(w, scrollY); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, [w]);
  useEffect(() => { document.title = `${document.querySelector('.kopf h1')?.textContent ?? 'Heute'} · LoL Coach`; }, [w, bereit.value]);
  return <><nav class="reiter" aria-label="Hauptmenü"><span class="marke-app">LoL Coach</span>{leiste.map(([id, name, icon]) => <a key={id} href={`#/${id}`} aria-current={aktiv === id ? 'page' : undefined}><Icon n={icon} /><span>{name}</span></a>)}</nav>
    {d === 'karte' && bereit.value && <Buehne t={t} />}
    <main data-tiefe={t.length > 1 ? 'tief' : 'oben'} data-seite={cockpit.value && t[0] === 'einrichtung' ? 'zentrale' : t[0]}>{bereit.value && <><Hinweise /><div class="wechsel" key={w}><Inhalt t={t} /></div></>}</main>
    <div class="toast" role="status" aria-live="polite">{meldung.value && <span>{meldung.value}</span>}</div><BegriffBlatt /></>;
}
render(<App />, document.getElementById('app')!);
void starte();
if ('serviceWorker' in navigator && !location.hostname.startsWith('localhost') && !new URLSearchParams(location.search).has('cockpit')) void navigator.serviceWorker.register('./sw.js').catch(() => {});

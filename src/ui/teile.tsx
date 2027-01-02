import type { ComponentChildren, JSX } from 'preact';
import { signal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import { GLOSSAR, zerlege, type Begriff } from './glossar.ts';
import { spricht, tr } from './uebersetzen.ts';
import { ersterAbgleich, champBild, champName, neueWege } from './zustand.ts';
import { wegWeiter } from '../kern/wege.ts';

type K = { children?: ComponentChildren };
export const weg = signal(location.hash.slice(2) || 'start');
/** Von main.tsx gesetzt: zu welchem Symbol eine Seite gehört. Ohne Symbol ist es die Startseite. */
export const fenster = { von: (_: string): string | undefined => undefined, /** 0 Startseite, 1 Infos oder Mein Coach, 2 ein Bereich darin */ tiefe: (_: string) => 0 };
/** Wo man herkam, bevor sich das aktuelle Fenster geöffnet hat. Dorthin führt das Kreuz. */
export const davor = signal<string | null>(null);
// Kreuz und „Zurück“ ersetzen den Verlaufsschritt. Sonst öffnet das Zurückwischen die eben geschlossene Seite wieder.
addEventListener('click', (e) => { const a = (e.target as Element).closest?.('a.zu, a.zurueck'); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return; e.preventDefault(); location.replace(a.getAttribute('href')!); });
/** Die Seite direkt davor, auch innerhalb desselben Fensters */
export let vorige = '';
let spur: string[] = [];
addEventListener('hashchange', () => {
  const neu = location.hash.slice(2) || 'start', a = fenster.von(weg.value), b = fenster.von(neu), h = document.documentElement, setze = () => { weg.value = neu; };
  // Nur beim Öffnen und Schließen eines Fensters wächst das Symbol. Innerhalb eines Fensters bleibt es ruhig.
  const ta = fenster.tiefe(weg.value), tb = fenster.tiefe(neu); 
  vorige = weg.value.split('?')[0];
  spur = wegWeiter(spur, weg.value.split('?')[0], neu.split('?')[0], fenster.von);
  if (neueWege.peek()) davor.value = spur.at(-1) ?? null; else if (tb > ta) davor.value = weg.value.split('?')[0]; else if (tb < 2) davor.value = null;
  if (ta === tb || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return setze();
  const symbol = () => (document.querySelector(`[data-kachel="${tb > ta ? b : a}"] i`) as HTMLElement | null)?.style.setProperty('view-transition-name', 'fenster');
  if (tb > ta) symbol(); h.classList.add('wechselt'); h.dataset.wachs = String(Math.max(ta, tb));
  const v = document.startViewTransition(async () => { setze(); await new Promise((f) => setTimeout(f)); if (ta > tb) symbol(); });
  v.finished.finally(() => { h.classList.remove('wechselt'); document.querySelectorAll<HTMLElement>('[data-kachel] i').forEach((i) => i.style.removeProperty('view-transition-name')); });
});
export const gehe = (p: string) => { location.hash = `#/${p}`; };

export const PFADE = {
  krone: 'M4 18 3 7l5 4 4-6 4 6 5-4-1 11H4ZM4 21h16', oben: 'M4 20V4h16', mitte: 'M4 20 20 4', unten: 'M4 20h16V4', baum: 'M12 21v-5M12 3l5 7h-3l4 6H6l4-6H7l5-7Z', herz: 'M12 20C7 16.500 4 13 4 9.500a4 4 0 0 1 8-1.500 4 4 0 0 1 8 1.500C20 13 17 16.500 12 20Z',
  helm: 'M5 20v-9a7 7 0 0 1 14 0v9h-4v-6H9v6H5ZM12 4v6',
  kalender: 'M4 7h16v13H4V7ZM4 11h16M8 4v4M16 4v4', griff: 'M8 7h.01M8 12h.01M8 17h.01M16 7h.01M16 12h.01M16 17h.01', tasche: 'M6 8h12l1 12H5L6 8ZM9 8V6a3 3 0 0 1 6 0v2', regler: 'M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4',
  zentrale: 'M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z',
  saeulen: 'M5 20v-8M12 20V4M19 20v-12', hantel: 'M3 9.500v5M6 6.500v11M18 6.500v11M21 9.500v5M6 12h12',
  buch: 'M12 6.500C10 5 7 4.500 4 5v13c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500ZM12 6.500v13', frage: 'M9 9.500a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.100-1.500 2.400M12 17.500v.01M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17Z',
  heute: 'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
  spiele: 'M4 6h2M4 12h2M4 18h2M10 6h10M10 12h10M10 18h10', fortschritt: 'M4 19V5M4 19h16M8 15l4-5 3 3 5-7',
  champions: 'M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.500 7-10V6l-7-3ZM9 12l2 2 4-4', mehr: 'M5 12h.01M12 12h.01M19 12h.01',
  zurueck: 'M15 5l-7 7 7 7', vor: 'M9 5l7 7-7 7', plus: 'M12 5v14M5 12h14', lupeplus: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.3 15.3 20 20M10.5 7.800v5.400M7.800 10.5h5.400', lupeminus: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.3 15.3 20 20M7.800 10.5h5.400', freundplus: 'M9.5 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM3 20c.4-3.6 3-5.5 6.5-5.5s6.1 1.9 6.5 5.5M18.5 7.5v6M15.5 10.5h6', minus: 'M5 12h14', kamera: 'M4 8h3l2-3h6l2 3h3v11H4V8ZM12 10a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7Z',
  haken: 'M5 12.500 10 17 19 7', verbot: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M5.6 5.6l12.8 12.8', kreuz: 'M6 6l12 12M18 6 6 18', laden: 'M20 11a8 8 0 1 0-2.300 6M20 5v6h-6', ziel: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  drache: 'M12 3c2 3 6 5 6 10a6 6 0 0 1-12 0c0-2 1-3.500 2-4.500 0 2 1 3 2 3-.5-3 1-5.500 2-8.500Z', schwert: 'M19 4l-1 5-8 8-3-3 8-8 4-2ZM5 14l5 5M7.500 16.500 4 20', auge: 'M2.500 12C5 7.500 8.500 5.500 12 5.500s7 2 9.500 6.500c-2.500 4.500-6 6.500-9.500 6.500S5 16.500 2.500 12ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  flamme: 'M12 3c1 4 5 5.500 5 10.500a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.500 1 2 1.500 2C10.500 9 10.500 6 12 3Z', uhr: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 8v4.500l3 2', schule: 'M3 9.500 12 5l9 4.500-9 4.500-9-4.500ZM7 11.700V16c2.500 2.500 7.500 2.500 10 0v-4.300M21 9.500V15',
  warnung: 'M12 4 3 19h18L12 4ZM12 10v4M12 16.500v.01', auf: 'M6 9l6 6 6-6', suche: 'M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12ZM15.500 15.500 20 20', pause: 'M9 6v12M15 6v12', karten: 'M7 7h11v13H7zM4 16V4h11', blitz: 'M13 3 5 14h6l-1 7 8-11h-6l1-7Z', stift: 'M5 19l1-4L16 5l3 3L9 18l-4 1Z',
};
export type IconName = keyof typeof PFADE;
export const Icon = ({ n, k = '' }: { n: IconName; k?: string }) => <svg class={`icon ${k}`} viewBox="0 0 24 24" aria-hidden="true"><path d={PFADE[n]} /></svg>;

export const Seite = ({ titel, zurueck, neben, children, unter }: K & { titel: string; zurueck?: [string, string]; neben?: ComponentChildren; unter?: ComponentChildren }) => (
  <div class="seite">
    <header class="kopf">
      {zurueck && <a class="zurueck" href={`#/${zurueck[0]}`}><Icon n="zurueck" />{zurueck[1]}</a>}
      <div class="kopfzeile"><h1 tabIndex={-1}>{titel}</h1>{neben}</div>
      {unter && <p class="leise">{unter}</p>}
    </header>
    {children}
  </div>
);
export const Block = ({ titel, neben, children, k = '' }: K & { titel?: string; neben?: ComponentChildren; k?: string }) => (
  <section class={`block ${k}`}>{titel && <div class="blockkopf"><h2>{titel}</h2>{neben}</div>}{children}</section>
);
export const Karte = ({ children, k = '' }: K & { k?: string }) => <div class={`karte ${k}`}>{children}</div>;
export const Liste = ({ children, k = '' }: K & { k?: string }) => <div class={`karte liste ${k}`}>{children}</div>;
export function Zeile({ href, onClick, vorn, titel, unter, hinten, k = '' }: { href?: string; onClick?: () => void; vorn?: ComponentChildren; titel: ComponentChildren; unter?: ComponentChildren; hinten?: ComponentChildren; k?: string }) {
  const innen = <>{vorn}<span class="zeilentext"><span class="zeilentitel">{titel}</span>{unter && <span class="leise">{unter}</span>}</span>{hinten && <span class="hinten">{hinten}</span>}{(href || onClick) && <Icon n="vor" k="pfeil" />}</>;
  return href ? <a class={`zeile ${k}`} href={href}>{innen}</a> : onClick ? <button class={`zeile ${k}`} onClick={onClick}>{innen}</button> : <div class={`zeile ${k}`}>{innen}</div>;
}
export const Knopf = ({ children, art = 'voll', ...r }: K & { art?: 'voll' | 'sanft' | 'text' | 'gefahr' } & Omit<JSX.IntrinsicElements['button'], 'children'>) => <button type="button" {...(r as any)} class={`knopf ${art} ${(r as any).class ?? ''}`}>{children}</button>;
/** Steht auf leeren Seiten, die nur Ranked und Normal auswerten */
export const NurModi = () => <p>Hier zählen nur Ranked und Normal. Deine anderen Spiele findest du unter <a href="#/spiele">Letzte Spiele</a>.</p>;
export const Leer = ({ titel, children, icon = 'spiele' }: K & { titel: string; icon?: IconName }) => (ersterAbgleich.value ? <div class="leer" role="status"><Icon n="laden" /><h2>Wird geladen</h2><p>Deine Daten kommen zum ersten Mal auf dieses Gerät. Gleich steht hier alles.</p></div> : <div class="leer"><Icon n={icon} /><h2>{titel}</h2>{children}</div>);
export function Wahl<T extends string>({ werte, wert, setze, name }: { werte: [T, string][]; wert: T; setze: (t: T) => void; name: string }) {
  return <div class="wahl" role="radiogroup" aria-label={name}>{werte.map(([id, t]) => <button type="button" role="radio" aria-checked={id === wert} key={id} onClick={() => setze(id)}>{t}</button>)}</div>;
}
export function Auswahl<T extends string>({ werte, gruppen, wert, setze, name }: { werte?: [T, string][]; /** Lange Listen mit Zwischentiteln */ gruppen?: [titel: string, werte: [T, string][]][]; wert: T; setze: (t: T) => void; name: string }) {
  const punkte = (l: [T, string][] = []) => l.map(([id, t]) => <option value={id} key={id}>{t}</option>);
  return <span class="auswahl"><select aria-label={name} value={wert} onChange={(e) => setze(e.currentTarget.value as T)}>{gruppen ? gruppen.map(([t, l]) => <optgroup label={t} key={t}>{punkte(l)}</optgroup>) : punkte(werte)}</select><Icon n="auf" /></span>;
}
export function Portrait({ id, k = '' }: { id: string; k?: string }) {
  const [kaputt, setze] = useState(false);
  useEffect(() => setze(false), [id]);
  return kaputt ? <span class={`portrait ohne ${k}`} aria-hidden="true">{champName(id).slice(0, 2)}</span> : <img class={`portrait ${k}`} src={champBild(id)} alt="" loading="lazy" width="48" height="48" onError={() => setze(true)} />;
}

// ---- Blatt: ein natives <dialog>, deshalb stimmen Fokus, Esc und Vorlesen von selbst.
export function Blatt({ offen, zu, titel, children }: K & { offen: boolean; zu: () => void; titel: string }) {
  // Beim Schließen bleibt der letzte Inhalt stehen, bis das Blatt unten verschwunden ist.
  const r = useRef<HTMLDialogElement>(null), letzter = useRef<[string, ComponentChildren] | null>(null); if (offen) letzter.current = [titel, children]; const [t, c] = letzter.current ?? [titel, null];
  useEffect(() => { const d = r.current!; if (offen && !d.open) d.showModal(); if (!offen && d.open) d.close(); }, [offen]);
  return <dialog ref={r} class="blatt" aria-label={t} onClose={zu} onClick={(e) => e.target === r.current && zu()}>{c && <div class="blattinhalt"><div class="blattkopf"><h2>{t}</h2><button type="button" class="rund" aria-label="Schließen" onClick={zu}><Icon n="kreuz" /></button></div>{c}</div>}</dialog>;
}
export const begriff = signal<Begriff | null>(null);
/** Text mit antippbaren Fachbegriffen */
export const T = ({ t }: { t: string }) => <>{zerlege(tr(t), spricht.en).map((x, i, l) => {
  // Ein Satzzeichen direkt nach dem Fachwort rutscht nie allein in die nächste Zeile.
  const zeichen = (y: unknown) => (typeof y === 'string' && /^[.,:;!?“”)]+/.exec(y)?.[0]) || '';
  if (typeof x === 'string') return i ? x.slice(typeof l[i - 1] === 'string' ? 0 : zeichen(x).length) : x;
  const knopf = <button type="button" class="begriff" onClick={(e) => { e.preventDefault(); e.stopPropagation(); begriff.value = x.begriff; }}>{x.wort}</button>, z = zeichen(l[i + 1]);
  return z ? <span class="beisammen">{knopf}{z}</span> : knopf; })}</>;
/** Kleines Zeichen hinter Zahlen, die noch wackeln. Antippen erklärt, warum. */
/** Eigene Siege, überall gleich geschrieben: „16 von 35“, darunter „gewonnen“. */
export const Bilanz = ({ siege, spiele }: { siege: number; spiele: number }) => <span class="hinten bilanz"><b class="zahlen">{`${siege} von ${spiele}`}</b><span class="leise">gewonnen</span></span>;
export const Unsicher = () => <button type="button" class="begriff unsicher" aria-label="Noch nicht sicher" onClick={(e) => { e.preventDefault(); e.stopPropagation(); begriff.value = GLOSSAR.find((b) => b.id === 'unsicher')!; }}>?</button>;
export const BegriffBlatt = () => <Blatt offen={!!begriff.value} zu={() => (begriff.value = null)} titel={begriff.value?.name ?? 'Begriff'}><p>{begriff.value?.text}</p></Blatt>;
export const Klapp = ({ kopf, children, offen = false, k = '' }: K & { kopf: ComponentChildren; offen?: boolean; k?: string }) => <details class={`klapp ${k}`} open={offen}><summary>{kopf}<Icon n="auf" k="pfeil" /></summary><div class="klappinhalt">{children}</div></details>;
export const Balken = ({ wert, name, teile = 10 }: { wert: number; name: string; teile?: number }) => <div class="balken" style={{ '--teile': teile } as any} role="progressbar" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(wert * 100)}><i style={{ '--anteil': Math.max(0, Math.min(1, wert)) } as any} /></div>;
export const Ergebnis = ({ sieg }: { sieg: boolean }) => <span class={`ergebnis ${sieg ? 'gut' : 'schlecht'}`}>{sieg ? 'Sieg' : 'Niederlage'}</span>;

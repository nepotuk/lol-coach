// ARAM: Mayhem ohne Eintragen: Einrichtung des Windows-Helfers, dazu die Augments mit Riots Namen und Texten.
// Siegquoten zu Augments erlaubt Riot nicht, auch nicht aus eigenen Spielen. Deshalb steht hier nur, wie oft du eins genommen hast.
import { signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import { mehrzahl, vorWieLange } from '../../kern/format.ts';
import type { ModusSpiel } from '../../kern/modus.ts';
import { cockpit, helfer, imScriptable, sprache, testmodus, zeige, zugang } from '../zustand.ts';
import { Block, Icon, Karte, Klapp, Knopf, Leer, Liste, Seite, Zeile, gehe } from '../teile.tsx';

type Stufe = 's' | 'g' | 'p'; type Eintrag = [name: string, stufe: Stufe, bild: string, text?: string];
const STUFE: Record<Stufe, string> = { s: 'Silber', g: 'Gold', p: 'Prismatisch' }, REIHE: Stufe[] = ['p', 'g', 's'];
const daten = signal<Record<string, Eintrag> | null>(null); let laedt = '';
export function useAugments() {
  const datei = sprache.value === 'en' ? 'augments-en' : 'augments';
  useEffect(() => { if (laedt === datei) return; laedt = datei; fetch(`./daten/${datei}.json`).then((a) => a.json()).then((d) => { if (laedt === datei) daten.value = d; }, () => { laedt = ''; }); }, [datei]);
  return daten.value;
}
const Bild = ({ a }: { a: Eintrag }) => <img class={`portrait augment ${a[1]}`} src={`https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/${a[2]}`} alt="" width="48" height="48" loading="lazy" />;
const Reihe = ({ a, mehr }: { a: Eintrag; mehr?: string }) => { const kopf = <><Bild a={a} /><span class="zeilentext"><span class="zeilentitel" translate={false}>{a[0]}</span><span class="leise">{STUFE[a[1]]}</span>{mehr && <span class="leise">{mehr}</span>}</span></>; return a[3] ? <Klapp kopf={kopf}><p translate={false}>{a[3]}</p></Klapp> : <div class="zeile">{kopf}</div>; };

/** Die Augments eines Spiels. Antippen zeigt, was sie tun. */
export function SpielAugments({ s }: { s: ModusSpiel }) {
  const d = useAugments(), l = (s.augments ?? []).flatMap((n) => (d?.[n] ? [{ n, a: d[n] }] : []));
  return l.length ? <Block titel="Deine Augments"><div class="karte liste">{l.map(({ n, a }) => <Reihe key={n} a={a} />)}</div></Block> : null;
}
/** Was du am häufigsten nimmst, ohne Wertung */
export function MeineAugments({ l }: { l: ModusSpiel[] }) {
  const d = useAugments(), n = new Map<number, number>(); for (const s of l) for (const x of s.augments ?? []) n.set(x, (n.get(x) ?? 0) + 1);
  const oft = [...n].filter(([x, k]) => d?.[x] && k >= 2).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return <>{oft.length > 0 && <Block titel="Diese Augments nimmst du oft"><div class="karte liste">{oft.map(([x, k]) => <Reihe key={x} a={d![x]} mehr={mehrzahl(k, 'Spiel', 'Spiele')} />)}</div></Block>}
    <Liste><Zeile href="#/augments" vorn={<span class="symbol"><Icon n="suche" /></span>} titel="Augments nachschlagen" unter="Was jedes Augment macht" /></Liste></>;
}
export function Augments() {
  const d = useAugments(), [q, setze] = useState(''), s = q.trim().toLowerCase(); if (!d) return <Seite titel="Augments" zurueck={['spiele', 'Spiele']}><Leer titel="Augments werden geladen" icon="tasche" /></Seite>;
  const alle = Object.entries(d).filter(([, a]) => a[3] && (!s || a[0].toLowerCase().includes(s))).sort((a, b) => a[1][0].localeCompare(b[1][0], 'de'));
  return <Seite titel="Augments" zurueck={['spiele', 'Spiele']} unter="Verstärkungen aus ARAM: Mayhem">
    <label class="suche"><Icon n="suche" /><input type="search" placeholder="Augment suchen" aria-label="Augment suchen" autocomplete="off" autocorrect="off" spellcheck={false} enterkeyhint="search" value={q} onInput={(e) => setze(e.currentTarget.value)} /></label>
    {!alle.length && <p>Kein Augment mit diesem Namen gefunden.</p>}
    {REIHE.map((r) => { const l = alle.filter(([, a]) => a[1] === r); return l.length > 0 && <Block key={r} titel={STUFE[r]}><div class="karte liste">{l.map(([n, a]) => <Klapp key={n} kopf={<><Bild a={a} /><span class="zeilentitel" translate={false}>{a[0]}</span></>}><p translate={false}>{a[3]}</p></Klapp>)}</div></Block>; })}
    <p class="leise">Ein paar neue Augments fehlen hier, weil Riot ihre Zahlen nicht vollständig mitliefert.</p></Seite>;
}

/** Karte für alle Stellen, an denen früher das Eintragen stand */
export function MayhemHinweis({ kurz }: { kurz?: boolean }) {
  const h = helfer.value;
  if (h) return <Karte><p><Icon n="haken" /> <b>Mayhem-Spiele kommen von selbst.</b></p><p class="leise">{h.clientGesehen ? 'Nach dem Spiel dauert es ein paar Minuten. Lass League dafür kurz offen.' : 'Öffne League am PC und melde dich an. Dann kommen auch deine letzten Spiele.'}</p>{!kurz && <Knopf art="text" onClick={() => gehe('mayhem')}>Helfer ansehen</Knopf>}</Karte>;
  return <Karte><p><b>Hol dir deine Mayhem-Spiele von selbst in die App.</b></p><p class="leise">Riot gibt diesen Modus an keine App heraus, nur League selbst kennt die Spiele. Ein kleiner Helfer am Windows-PC holt sie dort ab.</p><Knopf onClick={() => gehe('mayhem')}>Einmal einrichten</Knopf></Karte>;
}
/** Der Zugangscode ist nur im Browser bekannt, in dem man sich selbst angemeldet hat. */
export function MayhemSeite() {
  const h = helfer.value, z = zugang.value, amPc = /Windows/.test(navigator.userAgent), hatCode = !!z && !cockpit.value && !imScriptable.value, [da, setze] = useState(false), hier = `${location.origin}${location.pathname}#/mayhem`;
  const kopiere = (t: string, m: string) => navigator.clipboard.writeText(t).then(() => { setze(true); zeige(m); }, () => zeige('Kopieren klappt hier nicht'));
  const schritte = <>
    {!amPc && <Block titel="Das geht nur am Windows-PC"><Karte><p>Öffne diese Seite auf dem PC, auf dem du League spielst, und melde dich dort mit deinem Zugangscode an.</p><Knopf art="sanft" onClick={() => void kopiere(hier, 'Adresse kopiert')}>Adresse kopieren</Knopf></Karte></Block>}
    {amPc && !hatCode && !testmodus.value && <Karte><p>Verbinde zuerst die App in diesem Browser. Danach geht es hier weiter.</p><Knopf onClick={() => gehe('start')}>App verbinden</Knopf></Karte>}
    {amPc && hatCode && <><Block titel="1. Helfer laden"><Karte><a class="knopf voll" href="./helfer/LoL-Coach-Helfer.cmd" download="Gankmaster-Helfer.cmd">Helfer laden</a></Karte></Block>
    <Block titel="2. Code kopieren"><Karte><Knopf art={da ? 'sanft' : 'voll'} onClick={() => void kopiere(`lolcoach:${z!.repo}:${z!.token}`, 'Code kopiert')}>{da ? 'Noch einmal kopieren' : 'Code kopieren'}</Knopf><p class="leise">Gib ihn niemandem. Er öffnet deinen Datenplatz.</p></Karte></Block>
    <Block titel="3. Helfer öffnen"><Karte><ol class="schritte"><li>Öffne unter „Downloads“ die Datei <b translate={false}>Gankmaster-Helfer</b>.</li><li>Fragt Windows nach, klicke auf <b>Weitere Informationen</b> und dann auf <b>Trotzdem ausführen</b>.</li><li>Warte, bis dort „Fertig“ steht.</li></ol></Karte></Block></>}</>;
  return <Seite titel="Mayhem von selbst" zurueck={['spiele', 'Spiele']} unter={h ? undefined : 'Einmal einrichten, dauert etwa zwei Minuten.'}>
    {h && <Karte><p><Icon n="haken" /> <b>{h.clientGesehen ? 'Der Helfer läuft.' : 'Der Helfer ist eingerichtet.'}</b></p><p class="leise">{h.clientGesehen ? `Zuletzt gemeldet: ${vorWieLange(h.zeit)}` : 'Jetzt fehlt nur noch League: Öffne es am PC und melde dich an.'}</p></Karte>}
    {h?.clientGesehen ? <div class="karte liste"><Klapp kopf={<span class="zeilentitel">Noch einmal einrichten</span>}>{schritte}</Klapp></div> : schritte}
    <div class="karte liste"><Klapp kopf={<span class="zeilentitel">Was der Helfer macht</span>}><ul class="punkte"><li>Er fragt League auf deinem PC nach deinen letzten Mayhem-Spielen.</li><li>Er schickt sie in deinen privaten Datenplatz, ohne Namen von Mitspielern.</li><li>Während eines Spiels fragt er nichts ab, und er ändert nichts an League.</li><li>Er startet mit Windows. Zum Entfernen öffnest du die Datei noch einmal und gibst E ein.</li></ul><p class="leise">Riot unterstützt diesen Weg nicht offiziell. Nach einem Update von League kann er deshalb ausfallen.</p></Klapp></div>
  </Seite>;
}

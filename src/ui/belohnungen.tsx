// Alles rund ums Dranbleiben im Quiz: Level, Serie, Tagesaufgaben, Truhe, Levelkarte und Laden. Gerechnet wird in kern/belohnung.ts.
import { computed, effect } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { aufgaben, benutzt, geschafft, KAPITEL, kasse, kaufbar, levelVon, MEISTER, naechsteStufe, naechsterTitel, offen, quizTag, serieAus, startEintrag, stufe, stufenVon, titelFuer, TRUHE, WAREN, type Kapitel, type Sorte, type Stufe, type Ware } from '../kern/belohnung.ts';
import { mehrzahl, ort, zahl } from '../kern/format.ts';
import { lernen, quizbuch, quizwahl, schreibeBuch, setzeQuizwahl, zeige } from './zustand.ts';
import { GRUBEN_BILD } from './taktik.tsx';
import type { GrubenId } from '../kern/gruben.ts';
import { Block, Icon, Knopf, Seite } from './teile.tsx';

export const versuche = computed(() => [...lernen.value.values()].filter((l) => l.id.startsWith('schule-')).flatMap((l) => l.versuche));
/** Bis zur ersten Runde mit Belohnung steht vorn, was man früher schon geübt hat. Danach steht es fest im Buch. */
export const hatStart = computed(() => quizbuch.value.some((e) => e.k === 'start'));
export const buch = computed(() => (hatStart.value ? quizbuch.value : [{ t: 0, g: '', ...startEintrag(versuche.value) }, ...quizbuch.value]));
export const stand = computed(() => kasse(buch.value));
/** Zählt mit der Uhr, deshalb kein gemerkter Wert */
export const serie = () => serieAus(stand.value.runden, quizTag(Date.now()));
const wahl = (f: Sorte) => benutzt(quizwahl.value, stand.value, f);
export const feier = computed(() => wahl('feier').replace('feier-', ''));
// Farbe der eigenen Figur und Aussehen der Karte gelten überall, wo die Taktikkarte steht.
effect(() => { const h = document.documentElement; h.dataset.figur = wahl('figur').replace('figur-', ''); h.dataset.kluft = wahl('karte').replace('karte-', ''); });

// ---- Kleine Zeichen, gefüllt statt gezeichnet
export const Stern = ({ an = true, k = '' }: { an?: boolean; k?: string }) => <svg class={`stern ${an ? 'an' : ''} ${k}`} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.600 14.800 8.500 21.300 9.400 16.600 13.900 17.700 20.400 12 17.300 6.300 20.400 7.400 13.900 2.700 9.400 9.200 8.500Z" /></svg>;
export const Coin = () => <svg class="coin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" /><circle class="innen" cx="12" cy="12" r="7" /><path d="M12 7.500 15.500 12 12 16.500 8.500 12Z" /></svg>;
const Schild = ({ an }: { an: boolean }) => <svg class={`schutz ${an ? 'an' : ''}`} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6v5c0 4.500 3 8 7 10 4-2 7-5.500 7-10V6Z" /></svg>;
const TruhenBild = ({ auf }: { auf: boolean }) => <svg class={`truhe ${auf ? 'auf' : ''}`} viewBox="0 0 64 56" aria-hidden="true"><rect class="holz" x="6" y="26" width="52" height="26" rx="4" /><g class="deckel"><path class="holz" d="M6 26v-6A14 14 0 0 1 20 6h24a14 14 0 0 1 14 14v6Z" /><path class="band" d="M14 7.500h5V26h-5zM45 7.500h5V26h-5z" /></g><path class="band" d="M14 26h5v26h-5zM45 26h5v26h-5zM6 24h52v5H6z" /><rect class="schloss" x="27" y="21" width="10" height="12" rx="2" /></svg>;
export const GrubenZeichen = ({ g, k = '' }: { g: GrubenId; k?: string }) => <svg class={`legendenzeichen ${k}`} viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill={GRUBEN_BILD[g].farbe} /><path class="zeichen" d={GRUBEN_BILD[g].bild} transform="translate(5 5) scale(.583)" /></svg>;
export const Sterne = ({ n, k = '' }: { n: number; k?: string }) => <span class={`sterne ${k}`} role="img" aria-label={`${n} von 3 Sternen`}>{[1, 2, 3].map((i) => <Stern key={i} an={n >= i} />)}</span>;
/** Zählt eine Zahl kurz hoch. Wer Bewegung abgestellt hat, sieht sofort das Ergebnis. */
export function Zaehler({ von = 0, bis, warte = 0 }: { von?: number; bis: number; warte?: number }) {
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches, [n, setze] = useState(ruhig ? bis : von);
  useEffect(() => { if (ruhig) return; let id = 0; const ab = performance.now() + warte, f = (t: number) => { const p = Math.min(1, Math.max(0, (t - ab) / 700)); setze(Math.round(von + (bis - von) * (1 - (1 - p) ** 3))); if (p < 1) id = requestAnimationFrame(f); }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id); }, [bis]);
  return <>{zahl(n)}</>;
}

/** Abzeichen mit dem Level und dem Fortschritt als Ring */
export function Abzeichen({ xp, k = '' }: { xp: number; k?: string }) {
  const l = levelVon(xp), [, , bild] = titelFuer(l.level);
  return <span class={`abzeichen ${k}`} style={{ '--anteil': l.in / l.von, ...(bild && { '--ton': GRUBEN_BILD[bild].farbe }) } as any}><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19" /><circle class="an" cx="22" cy="22" r="19" pathLength="1" /></svg><b>{l.level}</b></span>;
}
export const CoinStand = ({ n = stand.value.coins }: { n?: number }) => <a class="coinstand" href="#/lernen/laden" aria-label={`${zahl(n)} Coins, zum Laden`}><Coin />{zahl(n)}</a>;

/** Oben auf der Lernseite: wer man im Quiz ist und wie weit es bis zum nächsten Level ist. */
export function SpielerKopf() {
  const k = stand.value, l = levelVon(k.xp), t = titelFuer(l.level), n = naechsterTitel(l.level);
  return <div class="karte spielerkopf"><Abzeichen xp={k.xp} /><div><small>{`Level ${l.level}`}</small><b class="gross">{t[1]}</b><span class="leise">{n && n[0] === l.level + 1 ? `Noch ${zahl(l.fehlt)} XP bis zum Titel ${n[1]}` : `Noch ${zahl(l.fehlt)} XP bis Level ${l.level + 1}`}</span></div><CoinStand /></div>;
}
const TAGE = () => { const heute = quizTag(Date.now()), f = new Intl.DateTimeFormat(ort.en ? 'en-GB' : 'de-DE', { weekday: 'short', timeZone: 'UTC' }); return Array.from({ length: 7 }, (_, i) => { const t = heute - 6 + i; return { t, name: f.format(t * 864e5 + 432e5).slice(0, 2), heute: i === 6 }; }); };
export function SerienLeiste() {
  const s = serie(), r = stand.value.runden;
  return <div class="serienleiste"><div class="serienkopf"><Icon n="flamme" k={s.heute ? 'an' : ''} /><b>{s.tage ? `${mehrzahl(s.tage, 'Tag', 'Tage')} am Stück` : 'Starte heute deine Serie'}</b><span class="schilde" role="img" aria-label={`${s.schilde} von 2 Schilden`}><Schild an={s.schilde > 0} /><Schild an={s.schilde > 1} /></span></div>
    <ol>{TAGE().map((t) => <li key={t.t} class={`${r.has(t.t) ? 'da' : ''} ${t.heute ? 'heute' : ''}`} aria-label={`${t.name}, ${r.has(t.t) ? 'geübt' : 'nicht geübt'}`}><i>{r.has(t.t) && <Icon n="haken" />}</i><span aria-hidden="true">{t.name}</span></li>)}</ol>
    <p class="leise klein">{s.rettbar ? `Schön, dass du da bist. Mit zwei Runden heute läuft deine Serie von ${s.rettbar} Tagen weiter.` : s.schilde ? 'Verpasst du einen Tag, rettet ein Schild deine Serie von selbst.' : 'Alle fünf Lerntage bekommst du einen neuen Schild.'}</p></div>;
}
/** Drei kleine Aufgaben. Sind sie geschafft, geht die Truhe auf. Was drin ist, steht vorher dran. */
export function Tagesaufgaben({ kurz = false }: { kurz?: boolean }) {
  const heute = quizTag(Date.now()), l = aufgaben(buch.value, heute), alle = l.every((a) => a.wert >= a.ziel), auf = stand.value.truhen.has(heute), fertig = l.filter((a) => a.wert >= a.ziel).length;
  return <div class="karte tagesaufgaben"><ul>{l.map((a) => <li key={a.id} class={a.wert >= a.ziel ? 'da' : ''}><i>{a.wert >= a.ziel ? <Icon n="haken" /> : null}</i><span>{a.text}</span><b class="zahlen">{`${a.wert} von ${a.ziel}`}</b><div class="rundenbalken" aria-hidden="true"><i style={{ '--anteil': a.wert / a.ziel } as any} /></div></li>)}</ul>
    <div class={`truhenzeile ${alle && !auf ? 'bereit' : ''}`}><TruhenBild auf={auf} /><div aria-live="polite">{auf ? <><b>Für heute geschafft</b><span class="leise">Morgen warten drei neue Aufgaben und die nächste Truhe.</span></> : <><b>Tagestruhe</b><span class="leise">{alle ? `${TRUHE.coins} Coins sind drin.` : `${fertig} von 3 Aufgaben, dann bekommst du ${TRUHE.coins} Coins.`}</span></>}</div>
      {alle && !auf && <Knopf onClick={async () => { await schreibeBuch({ a: 'truhe', k: `truhe-${heute}`, coins: TRUHE.coins }); zeige(`${TRUHE.coins} Coins aus der Truhe`); }}>Öffnen</Knopf>}</div>{!kurz && <SerienLeiste />}</div>;
}

// ---- Levelkarte
const PLATZ = [24, 50, 76, 50];
function Weg({ k, stufen, fertig }: { k: Kapitel; stufen: Stufe[]; fertig: number }) {
  const dreh = KAPITEL.indexOf(k) % 2 === 1, x = (i: number) => { const p = PLATZ[i % 4]; return dreh ? 100 - p : p; }, linie = (n: number) => stufen.slice(0, n).map((_, i) => (i ? `C${x(i - 1)} ${i * 100} ${x(i)} ${i * 100} ${x(i)} ${i * 100 + 50}` : `M${x(0)} 50`)).join('');
  const s = stand.value, jetzt = naechsteStufe(s).id;
  return <ol class="weg" style={{ '--n': stufen.length } as any}><svg viewBox={`0 0 100 ${stufen.length * 100}`} preserveAspectRatio="none" aria-hidden="true"><path d={linie(stufen.length)} /><path class="an" d={linie(Math.min(stufen.length, fertig + 1))} /></svg>
    {stufen.map((l, i) => { const auf = offen(s, l.id), da = geschafft(s, l.id), dran = l.id === jetzt, n = s.sterne.get(l.id) ?? 0, name = l.boss ? `Boss: ${l.kapitel.bossName}` : `Level ${l.nr}`, innen = <><span class="stein">{l.boss ? <GrubenZeichen g={l.kapitel.boss} /> : auf ? <b>{l.nr}</b> : <svg class="riegel" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3M5.500 11h13v9h-13z" /></svg>}</span>{da ? <Sterne n={n} /> : l.boss ? <small>{l.kapitel.bossName}</small> : null}</>;
      return <li key={l.id} style={{ '--x': x(i) } as any} class={`${l.boss ? 'boss' : ''} ${dran ? 'dran' : da ? 'da' : auf ? '' : 'gesperrt'}`}>{dran && <span class="losfahne" aria-hidden="true">Los</span>}{auf ? <a href={`#/lernen/level/${l.id}`} aria-label={`${name}${da ? `, ${n} von 3 Sternen` : ', als Nächstes dran'}`} aria-current={dran ? 'step' : undefined}>{innen}</a> : <span class="knoten" role="img" aria-label={`${name}, noch zu`}>{innen}</span>}</li>; })}</ol>;
}
export function Levelkarte() {
  const s = stand.value, n = naechsteStufe(s), m = n.kapitel === MEISTER, ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const t = setTimeout(() => ref.current?.querySelector('.dran')?.scrollIntoView({ block: 'center' })); return () => clearTimeout(t); }, []);
  const ab = m ? Math.max(1, Math.floor((n.nr - 1) / 4) * 4 + 1) : 1, meister = Array.from({ length: 4 }, (_, i) => stufe(`m-${ab + i}`)!);
  const Kopf = ({ k, nr, zu, sterne, von }: { k: Kapitel; nr: number; zu: boolean; sterne: number; von?: number }) => <header style={{ '--ton': GRUBEN_BILD[k.boss].farbe } as any} class={zu ? 'gesperrt' : ''}><div><small>{k === MEISTER ? 'Zum Schluss' : `Kapitel ${nr}`}</small><h2>{k.name}</h2><p>{k.text}</p></div><span class="sternzahl"><Stern an={sterne > 0} />{von ? `${sterne} von ${von}` : zahl(sterne)}</span></header>;
  return <Seite titel="Levelkarte" zurueck={['lernen', 'Spiel verstehen']} neben={<CoinStand />}><div class="levelkarte" ref={ref}>
    {KAPITEL.map((k, i) => { const l = stufenVon(k), fertig = l.filter((x) => geschafft(s, x.id)).length; return <section key={k.id}><Kopf k={k} nr={i + 1} zu={!offen(s, l[0].id)} sterne={l.reduce((a, x) => a + (s.sterne.get(x.id) ?? 0), 0)} von={12} /><Weg k={k} stufen={l} fertig={fertig} /></section>; })}
    <section><Kopf k={MEISTER} nr={10} zu={!m} sterne={[...s.sterne].filter(([id]) => id.startsWith('m-')).reduce((a, [, x]) => a + x, 0)} />{m ? <Weg k={MEISTER} stufen={meister} fertig={meister.filter((x) => geschafft(s, x.id)).length} /> : <p class="leise mitte-text">Öffnet sich, wenn du Baron Nashor besiegt hast.</p>}</section>
  </div></Seite>;
}

// ---- Laden
const SORTEN: [Sorte, string, string][] = [['figur', 'Deine Figur', 'Die Farbe von „Du“ auf jeder Quizkarte'], ['karte', 'Deine Karte', 'So sieht die Kluft im Quiz aus'], ['feier', 'Deine Feier', 'Das regnet es, wenn du ein Level schaffst']];
const Vorschau = ({ w }: { w: Ware }) => <span class={`vorschau ${w.fach}`} data-figur={w.fach === 'figur' ? w.id.slice(6) : undefined} data-kluft={w.fach === 'karte' ? w.id.slice(6) : undefined} aria-hidden="true">{w.fach === 'figur' ? <b>Du</b> : w.fach === 'karte' ? <svg viewBox="0 0 60 40" preserveAspectRatio="xMidYMid slice"><rect class="grund" width="60" height="40" /><path class="fluss" d="M0 4 60 38" /><path class="lane" d="M4 38 56 2" /><rect class="fels" x="14" y="24" width="9" height="5" rx="2" transform="rotate(-20 18 26)" /><rect class="fels" x="40" y="12" width="9" height="5" rx="2" transform="rotate(25 44 14)" /></svg> : <span class={`regen ${w.id.slice(6)}`}>{[0, 1, 2, 3, 4, 5, 6].map((i) => <i key={i} />)}</span>}</span>;
export function Laden() {
  const s = stand.value;
  const nimm = async (w: Ware) => { const z = kaufbar(w, s); if (z === 'ja') { await schreibeBuch({ a: 'kauf', k: `kauf-${w.id}`, was: w.id, coins: -w.preis }); zeige(`${w.name} gehört jetzt dir`); } if (z === 'ja' || z === 'da') await setzeQuizwahl({ [w.fach]: w.id }); };
  return <Seite titel="Laden" zurueck={['lernen', 'Spiel verstehen']} neben={<span class="coinstand"><Coin />{zahl(s.coins)}</span>} unter="Coins gibt es für Runden, neue Sterne, Bosse und die Tagestruhe.">
    {SORTEN.map(([f, titel, text]) => <Block key={f} titel={titel}><p class="leise ladentext">{text}</p><div class="regal">{WAREN.filter((w) => w.fach === f).map((w) => { const z = kaufbar(w, s), an = wahl(f) === w.id; return <button type="button" key={w.id} class={`ware ${an ? 'an' : ''} ${z === 'level' || z === 'coins' ? 'gesperrt' : ''}`} aria-pressed={an} aria-disabled={z === 'level' || z === 'coins'} onClick={() => void nimm(w)}><Vorschau w={w} /><b>{w.name}</b><span class="preis">{an ? <><Icon n="haken" />Benutzt</> : z === 'da' ? 'Benutzen' : z === 'level' ? `Ab Level ${w.ab}` : <><Coin />{zahl(w.preis)}</>}</span></button>; })}</div></Block>)}
  </Seite>;
}
/** Konfetti und Ähnliches. Reine Zierde, ohne Bewegung bleibt es weg. */
export const Feier = ({ children }: { children?: ComponentChildren }) => <div class={`regen gross ${feier.value}`} aria-hidden="true">{Array.from({ length: 34 }, (_, i) => <i key={i} style={{ '--x': (i * 37) % 100, '--d': (i * 53) % 90, '--w': ((i * 29) % 40) - 20 } as any} />)}{children}</div>;

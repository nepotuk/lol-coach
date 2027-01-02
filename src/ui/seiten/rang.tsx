// Quiz-Ranked: öffnet sich nach dem Baron. Abzeichen, Eingang, die eigene Seite und das Ergebnis einer Runde. Die Punkte rechnet kern/belohnung.ts.
import { neueWege, quizName } from '../zustand.ts';
import { useEffect, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { naechsteStufe, geschafft, quizRang, QUIZ_RAENGE, rangHoechstens, rangOffen, RANG_FRAGEN, RANG_RICHTIG, WEG } from '../../kern/belohnung.ts';
import { zahl } from '../../kern/format.ts';
import { Coin, Feier, stand, Zaehler } from '../belohnungen.tsx';
import { Block, Icon, Knopf, Leer, Seite, gehe } from '../teile.tsx';

/** Je Rang: Grundfarbe, helle Kante, Stein in der Mitte. Eigene Zeichnung, kein Bild von Riot. */
const FARBE: [string, string, string][] = [['#5f5a59', '#9a9391', '#cfc8c4'], ['#8d5230', '#cf8c5f', '#ffd0ab'], ['#71838f', '#bccbd6', '#f2f8fc'], ['#b67c1c', '#f4c65a', '#fff0bd'], ['#1f8277', '#62d3c4', '#d5fff8'], ['#15803f', '#4fd685', '#d4ffe3'], ['#3c57c9', '#8ea8ff', '#e3eaff'], ['#7c34b0', '#c987f4', '#f5e2ff'], ['#ab2428', '#ff7a74', '#ffe0dd'], ['#1f6fae', '#ffd768', '#fff6d2']];
export function RangZeichen({ i, k = '' }: { i: number; k?: string }) {
  const [dunkel, hell, stein] = FARBE[i];
  return <svg class={`rangzeichen ${k}`} viewBox="0 0 80 72" aria-hidden="true">
    {i >= 3 && <g fill={hell} opacity=".85"><path d="M22 24 4 16c1 9 5 15 12 18l-9 0c3 7 8 11 16 12z" /><path d="M58 24 76 16c-1 9-5 15-12 18l9 0c-3 7-8 11-16 12z" /></g>}
    {i >= 6 && <g fill={dunkel}><path d="M22 42 9 44c4 6 9 9 16 9z" /><path d="M58 42 71 44c-4 6-9 9-16 9z" /></g>}
    <path fill={hell} d="M40 8 62 17v20c0 14-9 24-22 31C27 61 18 51 18 37V17z" /><path fill={dunkel} d="M40 13 57.500 20v17c0 11.500-7 19.500-17.500 25.500C29.500 56.500 22.500 48.500 22.500 37V20z" /><path fill="#fff" opacity=".13" d="M40 13v49.500C29.500 56.500 22.500 48.500 22.500 37V20z" />
    <path fill={stein} d="M40 24 49 36 40 50 31 36z" /><path fill={hell} d="M40 24v26L31 36z" opacity=".55" />
    {i >= 1 && i < 7 && Array.from({ length: Math.min(3, i) }, (_, n) => <circle key={n} cx={40 + (n - (Math.min(3, i) - 1) / 2) * 7} cy="55" r="1.900" fill={hell} />)}
    {i >= 7 && <path fill={hell} d="M27 11 25-1l8 6 7-7 7 7 8-6-2 12z" transform="translate(0 2)" />}
  </svg>;
}
const Balken = ({ anteil }: { anteil: number }) => <div class="rundenbalken" aria-hidden="true"><i style={{ '--anteil': anteil } as any} /></div>;

/** Der Eingang auf der Seite von Gankmaster: vor dem Baron nur eine Zeile, danach das große Ziel. */
export function RangKarte() {
  const k = stand.value, r = quizRang(k.lp);
  if (!rangOffen(k)) { const fehlt = WEG.filter((x) => !geschafft(k, x.id)).length, dran = naechsteStufe(k); if (neueWege.value && dran) return <a class="karte rangzu" href={`#/lernen/level/${dran.id}`}><RangZeichen i={3} /><div><b class="gross">Quiz-Ranked</b><p class="leise">{fehlt === 1 ? 'Noch gesperrt. Besieg Baron Nashor, dann startest du im Rang Eisen.' : `Noch gesperrt. Schaff die ${fehlt} Level bis Baron Nashor, dann startest du im Rang Eisen.`}</p></div><Icon n="vor" /></a>; return <div class="karte rangzu"><RangZeichen i={3} /><div><b class="gross">Quiz-Ranked</b><p class="leise">{fehlt === 1 ? 'Besieg Baron Nashor, dann geht es los.' : `Noch ${fehlt} Level. Besieg Baron Nashor, dann geht es in Eisen los.`}</p></div><svg class="riegel" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3M5.500 11h13v9h-13z" /></svg></div>; }
  return <section class="rangkarte" style={{ '--ton': FARBE[r.i][1] } as any}><span class="lohn" role="img" aria-label={`Bis zu ${rangHoechstens} Coins`}><span aria-hidden="true">bis {rangHoechstens}</span><Coin /></span>
    <RangZeichen i={r.i} /><div class="rangkarte-text"><small>Quiz-Ranked</small><h3>{r.text}</h3><div class="trailstand"><Balken anteil={r.anteil} /><span class="zahlen">{r.naechste ? `Noch ${r.naechste.fehlt} Punkte bis ${r.naechste.text}` : `${zahl(r.lp)} Punkte. Höher geht es nicht.`}</span></div></div>
    <div class="quizzeile"><a class="knopf voll" href="#/lernen/rang/spiel">{k.ranked ? 'Weiter aufsteigen' : 'Erste Runde spielen'}<Icon n="vor" /></a><a class="knopf sanft" href="#/lernen/rang">Alle Ränge</a></div></section>;
}

export function RangSeite() {
  const k = stand.value, r = quizRang(k.lp), hoch = quizRang(k.lpHoch);
  if (!rangOffen(k)) return <Seite titel="Quiz-Ranked" zurueck={['lernen', quizName()]}><Leer titel="Erst der Baron, dann die Ränge" icon="drache"><p>Ranked öffnet sich, sobald du Baron Nashor im Baron Trail besiegt hast.</p><Knopf onClick={() => gehe('lernen/karte')}>Zum Baron Trail</Knopf></Leer></Seite>;
  return <Seite titel="Quiz-Ranked" zurueck={['lernen', quizName()]}>
    <div class="karte rangstand"><RangZeichen i={r.i} k="riesig" /><h2>{r.text}</h2><p class="zahlen">{r.i < 7 ? `${r.lp} von 100 Punkten` : `${zahl(r.lp)} Punkte`}</p><Balken anteil={r.anteil} />{r.naechste && <p class="leise">{`Noch ${r.naechste.fehlt} Punkte bis ${r.naechste.text}`}</p>}{k.lpHoch > k.lp && hoch.text !== r.text && <p class="leise">{`Dein bester Rang: ${hoch.text}`}</p>}</div>
    <dl class="rangregeln"><div><dt>Richtig</dt><dd class="gut">{`+${RANG_RICHTIG}`}</dd></div><div><dt>Falsch</dt><dd class="schlecht">{`−${QUIZ_RAENGE[r.i].falsch}`}</dd></div><div><dt>Fragen</dt><dd>{RANG_FRAGEN}</dd></div></dl>
    <p class="leise">Jede Antwort zählt sofort, ohne Joker. Je höher dein Rang, desto schwerer die Fragen und desto mehr kostet ein Fehler. Fällst du in einem Rang auf null, ist er noch eine Runde sicher.</p>
    <Knopf onClick={() => gehe('lernen/rang/spiel')}>Runde starten</Knopf>
    <Block titel="Alle Ränge"><ol class="karte alleraenge">{[...QUIZ_RAENGE].reverse().map((x) => <li key={x.i} class={x.i === r.i ? 'jetzt' : x.i > hoch.i ? 'fern' : ''} aria-current={x.i === r.i ? 'step' : undefined}><RangZeichen i={x.i} /><b>{x.name}</b><span class="leise">{x.i === r.i ? 'Hier bist du' : x.i <= hoch.i ? 'Erreicht' : `Noch ${zahl(x.ab - k.lp)} Punkte`}</span></li>)}</ol></Block>
  </Seite>;
}

/** Nach einer Ranked-Runde: Punkte vorher und nachher, Auf- oder Abstieg. */
export function RangErgebnis({ von, bis, gut, n, nochmal, children, merk }: { von: number; bis: number; gut: number; n: number; nochmal: () => void; /** XP und Coins */ children?: ComponentChildren; /** Was falsch war */ merk?: ComponentChildren }) {
  const a = quizRang(von), z = quizRang(bis), auf = bis > von && a.text !== z.text, ab = bis < von && a.text !== z.text, neu = z.i > a.i, ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches, [da, setze] = useState(ruhig);
  useEffect(() => { const t = setTimeout(() => setze(true), 450); return () => clearTimeout(t); }, []);
  return <div class="seite auswertung">{auf && <Feier />}<header class="kopf"><h1 tabIndex={-1}>{neu ? `Willkommen in ${z.name}!` : auf ? 'Aufgestiegen!' : ab ? 'Abgestiegen' : bis > von ? 'Punkte geholt!' : bis < von ? 'Punkte verloren' : 'Unverändert'}</h1>{ab && <p>Mit einer guten Runde bist du wieder oben.</p>}</header>
    <div class="belohnung rangergebnis"><RangZeichen i={z.i} k={`riesig ${auf ? 'auf' : ''}`} /><h2>{z.text}</h2><p class={`rangplus zahlen ${bis > von ? 'gut' : bis < von ? 'schlecht' : ''}`}>{bis >= von ? '+' : '−'}<Zaehler bis={Math.abs(bis - von)} warte={300} /> Punkte</p>
      <div class="rangweg"><Balken anteil={da || a.text !== z.text ? z.anteil : a.anteil} /><small class="leise">{z.naechste ? `Noch ${z.naechste.fehlt} Punkte bis ${z.naechste.text}` : `${zahl(z.lp)} Punkte`}</small></div>
      <p class="ergebniszahl"><b>{gut} von {n}</b> richtig</p>{children}</div>
    <div class="knoepfe"><Knopf onClick={nochmal}>Nächste Runde</Knopf><Knopf art="sanft" onClick={() => gehe('lernen/rang')}>Alle Ränge</Knopf></div>{merk}</div>;
}

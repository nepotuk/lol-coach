import { useState } from 'preact/hooks';
import { brauchtPause, vorschlaege, zielStand, zielText, type Ziel } from '../../kern/muster.ts';
import { REGEL, wichtigste, type Befund } from '../../kern/regeln.ts';
import { vorWieLange } from '../../kern/format.ts';
import type { Notiz } from '../../kern/abgleich.ts';
import type { Spiel } from '../../kern/typen.ts';
import { ROLLEN_NAME } from '../../kern/typen.ts';
import { auswerter, beendeZiel, bildVon, champName, konto, nimmZiel, notizen, rolle, setzeNotiz, spiele, testmodus, ziel, zeige } from '../zustand.ts';
import { Blatt, Block, Ergebnis, Icon, Karte, Knopf, Leer, Portrait, Seite, T, gehe } from '../teile.tsx';
import { SpielKarte } from '../diagramme.tsx';
import { LadeKnopf } from './laden.tsx';

export const kda = (s: Spiel) => [s.ich.k, s.ich.d, s.ich.a].map((n) => n ?? '–').join(' / ');
export function DreiFragen({ b }: { b: Befund }) {
  return <dl class="fragen">
    <dt>Was ist passiert?</dt><dd><T t={b.was} />{b.vermutung && <span class="vermutung"><b>Unsicher:</b> {b.vermutung}</span>}</dd>
    <dt>Warum kostet mich das Spiele?</dt><dd><T t={b.warum} /></dd>
    <dt>Was mache ich nächstes Mal?</dt><dd class="naechstes"><T t={b.naechstes} /></dd>
  </dl>;
}

export const GEFUEHL: [number, string][] = [[1, 'Mies'], [2, 'Naja'], [3, 'Okay'], [4, 'Gut'], [5, 'Super']];
const SELBST = ['Zu früh gestorben', 'Farm verpasst', 'Nicht auf die Karte geschaut', 'Falscher Kampf', 'Beim Drachen gefehlt', 'Kein großer Fehler'];
/** Zwei Fragen, jede ein Tippen. Speichert sofort. */
export function Kurzabfrage({ s, n }: { s: Spiel; n: Notiz | undefined }) {
  return <div class="kurz">
    <p class="frage" id={`g-${s.id}`}>Wie hast du dich gefühlt?</p>
    <div class="chips fuenfer" role="group" aria-labelledby={`g-${s.id}`}>{GEFUEHL.map(([w, t]) => <button type="button" class="chip" key={w} aria-pressed={n?.gefuehl === w} onClick={() => setzeNotiz(s.id, { gefuehl: n?.gefuehl === w ? null : w })}>{t}</button>)}</div>
    <p class="frage" id={`f-${s.id}`}>Was war dein größter Fehler?</p>
    <div class="chips" role="group" aria-labelledby={`f-${s.id}`}>{SELBST.map((t) => <button type="button" class="chip" key={t} aria-pressed={n?.fehler === t} onClick={() => setzeNotiz(s.id, { fehler: n?.fehler === t ? null : t })}>{t}</button>)}</div>
  </div>;
}

function ZielWahl({ offen, zu }: { offen: boolean; zu: () => void }) {
  const r = rolle.value; if (!r) return null;
  const v = vorschlaege(bildVon(r), spiele.value);
  return <Blatt offen={offen} zu={zu} titel="Ziel wählen"><p class="leise">Für deine nächsten 5 Spiele als {ROLLEN_NAME[r]}. Geschafft ist es, wenn 4 davon passen.</p>
    <div class="auswahlliste">{v.map((x, i) => <button type="button" key={x.ziel.regel} onClick={async () => { await nimmZiel(x.ziel); zu(); zeige('Dein neues Ziel steht'); }}><b>{zielText(x.ziel)}</b><span class="leise">{REGEL[x.ziel.regel].titel}: {x.anzahl} von {x.von} Spielen{i === 0 ? ' · Empfohlen' : ''}</span></button>)}</div>
  </Blatt>;
}
export function ZielKarte() {
  const [wahl, setze] = useState(false), z = ziel.value, r = rolle.value; if (!r) return null;
  const bild = bildVon(r), v = vorschlaege(bild, spiele.value)[0], st = z && zielStand(z, spiele.value);
  let innen;
  if (z && st) {
    const punkte = st.spiele.filter((s) => s.geschafft != null).slice(0, z.anzahl), fertig = st.status === 'geschafft' || st.status === 'weiter üben';
    innen = <><p class="ziel"><T t={zielText(z)} /></p>
      <ol class="fuenf" aria-label={`${st.treffer} von ${st.gewertet} Spielen geschafft`}>{[...Array(z.anzahl)].map((_, i) => { const g = punkte[i]?.geschafft; return <li key={i} class={g == null ? '' : g ? 'ja' : 'nein'}>{g == null ? i + 1 : <Icon n={g ? 'haken' : 'kreuz'} />}</li>; })}</ol>
      {st.status === 'geschafft' ? <p><b>Geschafft!</b> {st.treffer} von {st.gewertet} Spielen haben gepasst.</p> : st.status === 'weiter üben' ? <p><b>Weiter üben.</b> {st.treffer} von {st.gewertet} haben gepasst, 4 brauchst du.</p>
        : <p class="leise">{st.gewertet ? `${st.treffer} von ${st.gewertet} geschafft, noch ${z.anzahl - st.gewertet} Spiele` : `Zählt ab deinem nächsten Spiel als ${ROLLEN_NAME[z.rolle]}`}</p>}
      <div class="knoepfe">{fertig && <>{st.status === 'weiter üben' && <Knopf onClick={() => nimmZiel({ ...z } as Ziel)}>Noch einmal</Knopf>}<Knopf art={st.status === 'geschafft' ? 'voll' : 'sanft'} onClick={() => (st.status === 'geschafft' ? beendeZiel() : setze(true))}>Neues Ziel</Knopf></>}{!fertig && <Knopf art="text" onClick={() => setze(true)}>Ziel ändern</Knopf>}</div></>;
  } else if (v) innen = <><p class="ziel"><T t={zielText(v.ziel)} /></p>
    <p class="leise">Vorschlag für 5 Spiele, weil „{REGEL[v.ziel.regel].titel}“ in {v.anzahl} von {v.von} Spielen vorkam{v.istMuster ? '.' : '. Das ist noch kein sicheres Muster.'}</p>
    <div class="knoepfe"><Knopf onClick={async () => { await nimmZiel(v.ziel); zeige('Dein neues Ziel steht'); }}>Annehmen</Knopf><Knopf art="sanft" onClick={() => setze(true)}>Anderes Ziel</Knopf></div></>;
  else innen = <p>{bild.spiele < 3 ? `Nach 3 Spielen als ${ROLLEN_NAME[r]} schlägt dir die App ein Ziel vor. Du hast ${bild.spiele}.` : 'Gerade gibt es keinen Fehler, der sich wiederholt. Weiter so!'}</p>;
  return <Block k="zielblock" titel="Dein Ziel"><Karte k="zielkarte">{innen}</Karte><ZielWahl offen={wahl} zu={() => setze(false)} /></Block>;
}

export function Heute() {
  const [offen, setzeOffen] = useState<string | null>(null);
  const s = spiele.value[0];
  if (!s) return <Seite titel="Heute"><Leer titel="Noch keine Spiele" icon="heute"><p>{konto.value ? 'Lade deine letzten 50 Spiele. Beim ersten Mal dauert das ein paar Minuten.' : 'Verbinde die App einmal, dann kommen deine Spiele von selbst.'}</p>{konto.value ? <LadeKnopf gross /> : <Knopf onClick={() => gehe('einrichtung')}>App einrichten</Knopf>}</Leer></Seite>;
  const a = auswerter.value(s), b = wichtigste(a.befunde, 1)[0], n = notizen.value.get(s.id), frisch = Date.now() - s.start < 864e5 && n?.gefuehl == null;
  return <Seite titel="Heute" neben={!testmodus.value && <LadeKnopf />}>
    {brauchtPause(spiele.value) && <Karte k="pause"><Icon n="pause" /><div><b>Drei Niederlagen in Folge. Zeit für eine Pause?</b><p>Steh kurz auf und trink etwas. Danach spielst du meist wieder klarer.</p></div></Karte>}
    <Block k="letzt" titel="Letztes Spiel"><a class={`karte letztes ${s.sieg ? 'gut' : 'schlecht'}`} href={`#/spiele/${s.id}`}>
      <Portrait id={s.ich.champ} k="gross" /><div class="wer"><Ergebnis sieg={s.sieg} /><b class="gross">{champName(s.ich.champ)}</b><span class="leise">{s.gegner ? `gegen ${champName(s.gegner.champ)} · ` : ''}{vorWieLange(s.start)}</span></div>
      <div class="kda"><b>{kda(s)}</b><span class="leise">KDA</span></div></a>
      {(frisch || offen === s.id) && (offen === s.id ? <Karte><Kurzabfrage s={s} n={n} /></Karte> : <Knopf art="sanft" onClick={() => setzeOffen(s.id)}>Wie war es für dich?</Knopf>)}
    </Block>
    {s.tode && s.tode.length > 0 && <Block k="ort" titel="Hier bist du gestorben" neben={<a class="mehr" href="#/fortschritt">Alle Spiele</a>}><Karte><SpielKarte key={s.id} tode={s.tode} /></Karte></Block>}
    <Block k="wichtig" titel="Wichtigster Fehler" neben={b && <a class="mehr" href={`#/spiele/${s.id}`}>Alles ansehen</a>}><Karte k="fehler">{b ? <><h3>{REGEL[b.regel].titel}</h3><DreiFragen b={b} /></> : <p>In diesem Spiel ist nichts Auffälliges passiert. {a.vergleichSpiele < 3 && 'Mit mehr Spielen in dieser Rolle wird der Vergleich genauer.'}</p>}</Karte></Block>
    <ZielKarte />
  </Seite>;
}

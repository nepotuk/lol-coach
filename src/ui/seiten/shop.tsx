// Der Shop in Gankmaster: Coins gegen Aussehen und Helfer. Preise und Regeln stehen in kern/belohnung.ts.
import { signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { bildWare, HELFER, helferKauf, helferStand, kaufbar, quizTag, WAREN, type Helfer, type Sorte, type Ware } from '../../kern/belohnung.ts';
import { meineChampions } from '../../kern/konter.ts';
import { zahl } from '../../kern/format.ts';
import { quizName, alleSpiele, champName, champions, champSzene, konto, rolle, schreibeBuch, setzeQuizwahl, spiele, zeige } from '../zustand.ts';
import { Coin, Gruss, Schild, serie, stand, wahl } from '../belohnungen.tsx';
import { Blatt, Block, Icon, Knopf, Seite, Wahl } from '../teile.tsx';
import { Picker } from './konter.tsx';

type Abteilung = 'profil' | 'quiz' | 'helfer';
const abteilung = signal<Abteilung>('profil');
const SORTEN: Record<Exclude<Abteilung, 'helfer'>, [Sorte, string, string][]> = {
  profil: [['bild', 'Dein Startbild', 'Dein Champion begrüßt dich, egal was du zuletzt gespielt hast'], ['rahmen', 'Dein Rahmen', 'Leuchtet um deine Begrüßung'], ['titel', 'Dein Titel', 'Steht unter deinem Namen']],
  quiz: [['figur', 'Deine Figur', 'Die Farbe von „Du“ auf jeder Quizkarte'], ['karte', 'Deine Karte', 'So sieht die Kluft im Quiz aus'], ['feier', 'Deine Feier', 'Das regnet es, wenn du ein Level schaffst']],
};
const OHNE_BILD: Ware = { id: 'bild-ohne', fach: 'bild', name: 'Zuletzt gespielt', preis: 0, ab: 1 };
const letzter = () => alleSpiele.value[0]?.champ ?? 'Jinx';
/** Startbilder: gekaufte zuerst, dann die zwei meistgespielten Champions als Vorschlag */
const bilder = (): Ware[] => { const da = [...stand.value.gekauft].filter((x) => x.startsWith('bild-')).map((x) => x.slice(5)), vor = meineChampions(spiele.value).map((c) => c.id).filter((c) => !da.includes(c)).slice(0, 2); return [OHNE_BILD, ...[...da, ...vor].map((c) => bildWare(c, champName(c)))]; };
const warenVon = (f: Sorte) => (f === 'bild' ? bilder() : WAREN.filter((w) => w.fach === f));

const Vorschau = ({ w }: { w: Ware }) => <span class={`vorschau ${w.fach}`} data-figur={w.fach === 'figur' ? w.id.slice(6) : undefined} data-kluft={w.fach === 'karte' ? w.id.slice(6) : undefined} data-rahmen={w.fach === 'rahmen' ? w.id.slice(7) : undefined} aria-hidden="true">{w.fach === 'figur' ? <b>Du</b> : w.fach === 'bild' ? <img src={champSzene(w.id === OHNE_BILD.id ? letzter() : w.id.slice(5))} alt="" loading="lazy" onError={(e) => (e.currentTarget.hidden = true)} /> : w.fach === 'rahmen' ? <i /> : w.fach === 'titel' ? <Icon n={w.preis ? 'krone' : 'kreuz'} /> : w.fach === 'karte' ? <svg viewBox="0 0 60 40" preserveAspectRatio="xMidYMid slice"><rect class="grund" width="60" height="40" /><path class="fluss" d="M0 4 60 38" /><path class="lane" d="M4 38 56 2" /><rect class="fels" x="14" y="24" width="9" height="5" rx="2" transform="rotate(-20 18 26)" /><rect class="fels" x="40" y="12" width="9" height="5" rx="2" transform="rotate(25 44 14)" /></svg> : <span class={`regen ${w.id.slice(6)}`}>{[0, 1, 2, 3, 4, 5, 6].map((i) => <i key={i} />)}</span>}</span>;
const HelferBild = ({ h }: { h: Helfer }) => <span class={`helferbild ${h.id}`} aria-hidden="true">{h.id === 'schild' ? <Schild an /> : <b>2×</b>}</span>;

/** Was man sich gerade leisten kann. Champions zählen einmal, sonst stünde dort immer eine riesige Zahl. */
function leistbar() { const s = stand.value, heute = quizTag(Date.now()); return WAREN.filter((w) => kaufbar(w, s) === 'ja').length + HELFER.filter((h) => helferStand(h, s, serie(), heute) === 'ja').length + (s.coins >= bildWare('', '').preis ? 1 : 0); }
/** Der Eingang zum Shop auf der Seite von Gankmaster */
export function ShopKarte() {
  const n = leistbar(), s = stand.value, zeig = ['rahmen-gold', 'karte-winter', 'figur-rosa'].map((id) => WAREN.find((w) => w.id === id)!);
  return <a class="karte shopkarte" href="#/lernen/laden"><div class="shopkopf"><b class="gross">Shop</b><span class="coinstand"><Coin />{zahl(s.coins)}</span></div><div class="auslage"><Vorschau w={bildWare(meineChampions(spiele.value)[0]?.id ?? letzter(), '')} />{zeig.map((w) => <Vorschau key={w.id} w={w} />)}</div>
    <div class="shopfuss"><span>{n > 1 ? `${n} Sachen kannst du dir gerade leisten` : n ? 'Eine Sache kannst du dir gerade leisten' : 'Sammle Coins für Bilder, Rahmen und Helfer'}</span><Icon n="vor" k="pfeil" /></div></a>;
}

export function Laden() {
  const s = stand.value, heute = quizTag(Date.now()), a = abteilung.value, [sicht, setzeSicht] = useState<Ware | null>(null), [sucht, setzeSucht] = useState(false);
  const benutze = async (w: Ware) => { await setzeQuizwahl({ [w.fach]: w.id }); };
  const tippe = (w: Ware) => { if (kaufbar(w, s) === 'da') void benutze(w); else setzeSicht(w); };
  const kaufe = async (w: Ware) => { setzeSicht(null); if (kaufbar(w, stand.peek()) !== 'ja') return; await schreibeBuch({ a: 'kauf', k: `kauf-${w.id}`, was: w.id, coins: -w.preis }); await benutze(w); zeige(`${w.name} gehört jetzt dir`); };
  const hilf = async (h: Helfer) => { if (helferStand(h, stand.peek(), serie(), heute) !== 'ja') return; await schreibeBuch(helferKauf(h, stand.peek(), heute)); zeige(h.id === 'schild' ? 'Dein Schild ist bereit' : 'Deine nächste Runde zählt doppelt'); };
  const z = sicht ? kaufbar(sicht, s) : 'da';
  return <Seite titel="Shop" zurueck={['lernen', quizName()]} neben={<span class="coinstand"><Coin />{zahl(s.coins)}</span>} unter="Coins gibt es für Runden, neue Sterne, Bosse und die Tagestruhe.">
    <Wahl<Abteilung> name="Abteilung" wert={a} setze={(x) => (abteilung.value = x)} werte={[['profil', 'Dein Profil'], ['quiz', 'Dein Quiz'], ['helfer', 'Helfer']]} />
    {a === 'profil' && <Gruss champ={letzter()} vorn={konto.value ? 'Willkommen zurück,' : undefined} name={konto.value?.name ?? 'Herzlich willkommen'} />}
    {a === 'helfer' ? <ul class="helferliste">{HELFER.map((h) => { const x = helferStand(h, s, serie(), heute); return <li key={h.id} class="karte helferkarte"><HelferBild h={h} /><div><b>{h.name}</b><p>{h.text}</p><span class="leise">{h.id === 'schild' ? `Du hast ${serie().schilde} von 2` : x === 'aktiv' ? 'Bereit für deine nächste Runde' : 'Gilt für eine Runde'}</span></div>
      <button type="button" class="knopf voll" disabled={x !== 'ja'} aria-label={`${h.name} kaufen für ${h.preis} Coins`} onClick={() => void hilf(h)}>{x === 'voll' ? 'Voll' : x === 'morgen' ? 'Ab morgen' : x === 'aktiv' ? 'Aktiv' : <><Coin />{zahl(h.preis)}</>}</button></li>; })}</ul>
      : SORTEN[a].map(([f, titel, text]) => <Block key={f} titel={titel}><p class="leise ladentext">{text}</p><div class="regal">{warenVon(f).map((w) => { const x = kaufbar(w, s), an = wahl(f) === w.id; return <button type="button" key={w.id} class={`ware ${an ? 'an' : ''} ${x === 'level' || x === 'coins' ? 'gesperrt' : ''}`} aria-pressed={an} onClick={() => tippe(w)}><Vorschau w={w} /><b>{w.name}</b><span class="preis">{an ? <><Icon n="haken" />Benutzt</> : x === 'da' ? 'Benutzen' : x === 'level' ? `Ab Level ${w.ab}` : <><Coin />{zahl(w.preis)}</>}</span></button>; })}
        {f === 'bild' && <button type="button" class="ware" onClick={() => setzeSucht(true)}><span class="vorschau titel" aria-hidden="true"><Icon n="suche" /></span><b>Anderer</b><span class="preis"><Coin />{bildWare('', '').preis}</span></button>}</div></Block>)}
    <Blatt offen={sucht} zu={() => setzeSucht(false)} titel="Dein Startbild">{sucht && <Picker r={rolle.value ?? 'MIDDLE'} waehle={(id) => { setzeSucht(false); if (champions.peek()[id]) tippe(bildWare(id, champName(id))); }} />}</Blatt>
    <Blatt offen={!!sicht} zu={() => setzeSicht(null)} titel={sicht?.name ?? 'Shop'}>{sicht && <div class="kaufblatt">{SORTEN.profil.some(([f]) => f === sicht.fach) ? <Gruss champ={letzter()} vorn={konto.value ? 'Willkommen zurück,' : undefined} name={konto.value?.name ?? 'Herzlich willkommen'} {...{ [sicht.fach]: sicht.id }} /> : <Vorschau w={sicht} />}
      {z === 'level' ? <p>{`Das gibt es ab Level ${sicht.ab}. Jede Runde bringt dich näher.`}</p> : z === 'coins' ? <p>{`Dir fehlen noch ${zahl(sicht.preis - s.coins)} Coins. Die Tagestruhe bringt dir jeden Tag 30.`}</p> : <p>{`Danach hast du noch ${zahl(s.coins - sicht.preis)} Coins.`}</p>}
      {z === 'ja' ? <Knopf onClick={() => void kaufe(sicht)}>{`Für ${sicht.preis} Coins kaufen`}</Knopf> : <Knopf art="sanft" onClick={() => setzeSicht(null)}>Alles klar</Knopf>}</div>}</Blatt>
  </Seite>;
}

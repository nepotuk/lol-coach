import { useEffect, useMemo, useState } from 'preact/hooks';
import { ROLLEN, ROLLEN_NAME, type Rolle, type Spiel, type Werte } from '../../kern/typen.ts';
import { MIT_ROLLE, MODUS_NAME, NUR_VON_HAND, type ModusId } from '../../kern/modus.ts';
import { modus } from './modi.tsx';
import { champions, cockpit, entwuerfe, holeFoto, imScriptable, istGast, ladeStatus, offeneHand, rolle, schickeFoto, setzeModusSpiel, setzeSpiel, testmodus, verwirfEntwurf, wartetAuf, zeige } from '../zustand.ts';
import { Auswahl, Block, Icon, Karte, Klapp, Knopf, Leer, Seite, T, Wahl, gehe } from '../teile.tsx';

const glatt = (t: string) => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const finde = (t: string) => { const g = glatt(t); return g ? Object.values(champions.value).find((c) => glatt(c.name) === g || glatt(c.id) === g)?.id ?? null : null; };
/** Verkleinert das Foto auf dem Gerät. Zahlen bleiben lesbar, und Standortdaten fallen dabei weg. */
export async function alsJpeg(d: Blob): Promise<string> {
  const b = await createImageBitmap(d), f = Math.min(1, 2000 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * f); c.height = Math.round(b.height * f);
  c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.86).split(',')[1];
}
const FELDER: [string, string][] = [['k', 'Kills'], ['d', 'Tode'], ['a', 'Assists'], ['cs', 'CS'], ['gold', 'Gold'], ['schaden', 'Schaden'], ['vision', 'Vision Score'], ['controlWards', 'Control Wards']];
/** „normal“ steht hier für die Kluft mit voller Auswertung. */
const EINTRAGBAR: ModusId[] = ['normal', 'swift', 'aram', 'chaos', 'arena'];
const leer = (champ: string): Werte => ({ champ, k: null, d: null, a: null, cs: null, gold: null, schaden: null, vision: null, controlWards: null, killBeteiligung: null, schadensanteil: null, cs10: null, cs15: null, gold10: null, gold15: null, xp10: null, xp15: null, erstesItem: null, erstesItemId: null });
const lokal = (ms: number) => new Date(ms - new Date(ms).getTimezoneOffset() * 6e4).toISOString().slice(0, 16);

export function Neu({ id }: { id?: string }) {
  const e = id ? entwuerfe.value.find((x) => x.id === id) : undefined, [laedt, setze] = useState(false), [zuerstHand] = useState(() => !e && !!offeneHand());
  if (id && !e) return <Seite titel="Foto prüfen" zurueck={['spiele', 'Spiele']}><Leer titel="Dieses Foto ist schon erledigt" icon="kamera" /></Seite>;
  const nimm = async (d: File | undefined) => { if (!d) return; setze(true); try { await schickeFoto(await alsJpeg(d)); } catch { zeige('Dieses Bild lässt sich nicht öffnen.'); } setze(false); };
  // Ist die Partie schon bekannt, fehlt nur das Ergebnis. Dann steht das Formular oben.
  const foto = !e && (!testmodus.value || cockpit.value) && <Block titel="Mit Foto"><Karte><p>Fotografiere den Endbildschirm. {ladeStatus.value?.claude || cockpit.value?.claude ? 'Claude liest die Werte aus, du prüfst sie danach.' : 'Danach trägst du die Werte selbst ein.'}</p>
      {wartetAuf.value === 'foto' ? <p role="status"><b>Das Foto wird ausgelesen.</b> Das dauert etwa eine Minute. Du kannst weiter in der App bleiben.</p> : <div class="knoepfe">{imScriptable.value && <a class="knopf voll" href="lolcoach://foto"><Icon n="kamera" />Kamera öffnen</a>}
        <label class={`knopf ${imScriptable.value ? 'sanft' : 'voll'} datei`}><input type="file" accept="image/*" disabled={laedt} onChange={(x) => { void nimm(x.currentTarget.files?.[0]); x.currentTarget.value = ''; }} /><Icon n="kamera" />{laedt ? 'Lädt …' : imScriptable.value ? 'Foto wählen' : 'Foto aufnehmen oder wählen'}</label></div>}</Karte></Block>;
  return <Seite titel={e ? 'Foto prüfen' : 'Spiel eintragen'} zurueck={['spiele', 'Spiele']}>
    {!zuerstHand && foto}
    <Formular key={e?.id ?? 'hand'} e={e} />
    {zuerstHand && foto}
  </Seite>;
}
function Formular({ e }: { e?: (typeof entwuerfe.value)[number] }) {
  // Eine eben geholte Mayhem-Partie füllt Modus, Champion, Uhrzeit und beide Teams vor.
  const [partie] = useState(() => (e ? null : offeneHand())), w = e?.werte ?? {}, txt = (n: unknown) => (n == null ? '' : String(n));
  const [f, setzeF] = useState<Record<string, string>>(() => ({ champ: champions.value[finde(txt(w.meinChampion)) ?? partie?.champ ?? '']?.name ?? '', gegner: champions.value[finde(txt(w.gegnerChampion)) ?? '']?.name ?? '', min: txt(w.dauerMinuten), sek: txt(w.dauerSekunden), start: lokal(e?.zeit ?? partie?.zeit ?? Date.now()), ...Object.fromEntries(FELDER.map(([k]) => [k, txt(w[k])])) }));
  const [sieg, setzeS] = useState<'ja' | 'nein' | ''>(w.sieg == null ? '' : w.sieg ? 'ja' : 'nein'), [r, setzeR] = useState<Rolle>(rolle.value ?? 'MIDDLE'), [m, setzeM] = useState<ModusId>(() => (partie ? NUR_VON_HAND : EINTRAGBAR.includes(modus.value as ModusId) ? (modus.value as ModusId) : 'normal')), [platz, setzeP] = useState('4'), [fehler, setzeFehler] = useState(''), [bild, setzeB] = useState<string | null>(null);
  useEffect(() => { let u: string | null = null; if (e) void holeFoto(e.foto).then((x) => { u = x; setzeB(x); }); return () => { if (u) URL.revokeObjectURL(u); }; }, [e?.id]);
  const namen = useMemo(() => Object.values(champions.value).map((c) => c.name).sort(), [champions.value]);
  const feld = (k: string, name: string, mehr: object = {}) => <div class={e && f[k] === '' ? 'feld-eins offen' : 'feld-eins'}><label for={`n-${k}`}><T t={name} /></label><input id={`n-${k}`} value={f[k]} onInput={(x) => setzeF({ ...f, [k]: x.currentTarget.value })} autocomplete="off" {...mehr} /></div>;
  const z = (k: string) => { const t = f[k].replace(/[.\s]/g, ''); return t === '' ? null : Number(t); };
  const sichere = async () => {
    const champ = finde(f.champ), gegner = finde(f.gegner), dauer = z('min'), start = +new Date(f.start);
    const p = !champ ? 'Welchen Champion hast du gespielt?' : MIT_ROLLE.has(m) && f.gegner.trim() && !gegner ? 'Den Gegner kennt die App nicht. Prüf die Schreibweise oder lass das Feld leer.' : !sieg ? 'Hast du gewonnen oder verloren?' : !dauer || dauer < 5 || dauer > 120 ? 'Wie viele Minuten hat das Spiel gedauert?' : !start || start > Date.now() + 36e5 ? 'Prüf Datum und Uhrzeit.' : FELDER.some(([k]) => { const n = z(k); return n != null && (!Number.isInteger(n) || n < 0); }) ? 'In den Zahlenfeldern stehen nur ganze Zahlen.' : '';
    if (p) { setzeFehler(p); return; }
    if (m !== 'normal') {
      const id = e ? e.id : `hand-${Date.now()}`;
      await setzeModusSpiel({ schema: 1, id, quelle: e ? 'foto' : 'hand', modus: m, queue: null, start, dauer: dauer! * 60 + (z('sek') ?? 0), patch: null, sieg: sieg === 'ja', platz: m === 'arena' ? Number(platz) : null, rolle: MIT_ROLLE.has(m) ? r : null, champ: champ!, gegner: MIT_ROLLE.has(m) ? gegner : null, k: z('k'), d: z('d'), a: z('a'), cs: z('cs'), gold: z('gold'), schaden: z('schaden'), heilung: 0, killBeteiligung: null, schadensanteil: null, items: [], team: [], ...(partie && m === NUR_VON_HAND && { dabei: { wir: partie.wir, sie: partie.sie } }), medien: e ? [{ art: 'foto', pfad: e.foto }] : [] }, e);
      zeige('Spiel gespeichert'); gehe(`nachspiel/${id}`); return;
    }
    const s: Spiel = { schema: 1, id: e ? e.id : `hand-${Date.now()}`, quelle: e ? 'foto' : 'hand', start, dauer: dauer! * 60 + (z('sek') ?? 0), queue: null, patch: null, sieg: sieg === 'ja', rolle: r, ich: { ...leer(champ!), ...Object.fromEntries(FELDER.map(([k]) => [k, z(k)])) }, gegner: gegner ? leer(gegner) : null, teamObjekte: null, meineObjekte: null, tode: null, objekte: null, verlauf: null, team: [], medien: e ? [{ art: 'foto', pfad: e.foto }] : [] };
    await setzeSpiel(s, e); zeige('Spiel gespeichert'); gehe(`spiele/${s.id}`);
  };
  // In Mayhem reichen Ergebnis, Dauer und K/D/A. Der Rest ist freiwillig und eingeklappt.
  const mehr = <><div class="felder">{FELDER.slice(3, MIT_ROLLE.has(m) ? undefined : 6).map(([k, n]) => feld(k, n, { inputMode: 'numeric' }))}</div>{feld('start', 'Wann?', { type: 'datetime-local' })}</>;
  return <Block titel={e ? 'Stimmen die Werte?' : 'Von Hand'}>{e && <><p class="leise">{(istGast.value && e.meldung?.includes('Claude') ? 'Trag die Werte vom Foto hier selbst ein.' : e.meldung) ?? w.hinweis ?? 'Markierte Felder waren nicht lesbar. Du kannst sie leer lassen.'}</p>{bild && <a href={bild} target="_blank" rel="noopener"><img class="beleg" src={bild} alt="Dein Foto vom Endbildschirm" /></a>}</>}
    <form class="karte formular" onSubmit={(x) => { x.preventDefault(); void sichere(); }}><datalist id="champs">{namen.map((n) => <option value={n} key={n} />)}</datalist>{!e && <p class="leise">Pflicht sind nur Ergebnis, Champion und Minuten.</p>}
      <Auswahl name="Spielmodus" wert={m} setze={setzeM} werte={EINTRAGBAR.map((x): [ModusId, string] => [x, x === 'normal' ? 'Normal oder Ranked' : MODUS_NAME[x]])} />
      <Wahl name="Ergebnis" wert={sieg as 'ja'} setze={setzeS as any} werte={[['ja', 'Sieg'], ['nein' as 'ja', 'Niederlage']]} />
      <div class="felder">{feld('champ', 'Dein Champion', { list: 'champs' })}{MIT_ROLLE.has(m) && feld('gegner', 'Direkter Gegner', { list: 'champs', placeholder: 'freiwillig' })}</div>
      {m === 'arena' && <Auswahl name="Platz" wert={platz} setze={setzeP} werte={[1, 2, 3, 4, 5, 6, 7, 8].map((n): [string, string] => [String(n), `Platz ${n}`])} />}
      {MIT_ROLLE.has(m) && <Auswahl name="Rolle" wert={r} setze={setzeR} werte={ROLLEN.map((x): [Rolle, string] => [x, ROLLEN_NAME[x]])} />}
      <div class="felder">{feld('min', 'Dauer: Minuten', { inputMode: 'numeric' })}{feld('sek', 'Sekunden', { inputMode: 'numeric', placeholder: 'freiwillig' })}</div>
      <div class="felder drei">{FELDER.slice(0, 3).map(([k, n]) => feld(k, n, { inputMode: 'numeric' }))}</div>{m === NUR_VON_HAND && !e ? <Klapp k="mehrdazu" kopf="Mehr eintragen">{mehr}</Klapp> : mehr}
      {fehler && <p class="fehlertext" role="alert">{fehler}</p>}<Knopf type="submit">{e ? 'Bestätigen' : 'Spiel speichern'}</Knopf>{e && <Knopf art="text" onClick={async () => { await verwirfEntwurf(e); gehe('spiele'); }}>Foto verwerfen</Knopf>}</form></Block>;
}

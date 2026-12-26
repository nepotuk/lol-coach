// Optional: nur mit ANTHROPIC_API_KEY. Liest Fotos vom Endbildschirm und erklärt Spiele ausführlich.
import Anthropic from '@anthropic-ai/sdk';
import type { Spiel } from '../src/kern/typen.ts';
import { werteAus } from '../src/kern/regeln.ts';
import type { Ablage } from './dateien.ts';

const MODELL = 'claude-opus-5-6';
const zahl = { anyOf: [{ type: 'integer' }, { type: 'null' }] }, text = { anyOf: [{ type: 'string' }, { type: 'null' }] }, wahr = { anyOf: [{ type: 'boolean' }, { type: 'null' }] };
const objekt = (p: Record<string, unknown>) => ({ type: 'object', properties: p, required: Object.keys(p), additionalProperties: false });
const FOTO = objekt({ sieg: wahr, dauerMinuten: zahl, dauerSekunden: zahl, meinChampion: text, gegnerChampion: text, k: zahl, d: zahl, a: zahl, cs: zahl, gold: zahl, schaden: zahl, vision: zahl, controlWards: zahl, hinweis: text });
const ERKLAERUNG = objekt({ kurz: { type: 'string' }, momente: { type: 'array', items: objekt({ minute: { type: 'integer' }, was: { type: 'string' }, besser: { type: 'string' } }) }, uebung: { type: 'string' } });

async function frage(client: Anthropic, schema: any, content: any[]): Promise<any> {
  const a = await client.beta.messages.create({
    model: MODELL, max_tokens: 16000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    output_config: { effort: 'medium', format: { type: 'json_schema', schema } }, messages: [{ role: 'user', content }],
  } as any) as any;
  if (a.stop_reason !== 'end_turn') throw new Error(`keine brauchbare Antwort: ${a.stop_reason}`);
  return JSON.parse(a.content.filter((b: any) => b.type === 'text').map((b: any) => b.text).join(''));
}
const grund = (e: unknown) => e instanceof Anthropic.AuthenticationError ? 'Der Claude-Schlüssel wird nicht angenommen.' : e instanceof Anthropic.RateLimitError ? 'Claude ist gerade ausgelastet. Versuch es später noch einmal.'
  : e instanceof Anthropic.BadRequestError && /credit/i.test(e.message) ? 'Das Guthaben für den Claude-Schlüssel ist aufgebraucht.' : 'Claude konnte das gerade nicht lesen.';

export async function bearbeite(ab: Ablage, auftraege: any[], schluessel: string | undefined, client = schluessel ? new Anthropic({ apiKey: schluessel }) : null) {
  for (const x of auftraege) {
    const id = String(x.id ?? '').replace(/[^\w-]/g, '');
    if (!id) continue;
    if (x.art === 'foto') {
      const pfad = `fotos/${id}.jpg`, ziel = `entwuerfe/${id}.json`;
      if (!ab.gibt(pfad)) continue;
      const basis = { schema: 1, id, foto: pfad, zeit: x.zeit ?? Date.now() };
      if (!client) { ab.schreib(ziel, { ...basis, status: 'von-hand', werte: null, meldung: 'Kein Claude-Schlüssel eingetragen. Du kannst die Werte selbst eintragen.' }); continue; }
      try {
        const werte = await frage(client, FOTO, [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: ab.bytes(pfad).toString('base64') } },
          { type: 'text', text: `Das ist ein Foto vom Endbildschirm eines Spiels League of Legends. Lies nur ab, was du sicher erkennst. Alles, was unscharf, verdeckt oder nicht zu sehen ist, wird null. Schätze nichts. Der gesuchte Spieler heißt „${x.name ?? ''}“; ist er nicht zu finden, nimm die hervorgehobene Zeile, sonst bleiben alle Spielerwerte null. Champions auf Englisch oder Deutsch so, wie sie dort stehen. „gegnerChampion“ nur, wenn Text oder Bild eindeutig zeigen, wer auf derselben Rolle spielte. „hinweis“: ein kurzer deutscher Satz, was unlesbar war, sonst null.` }]);
        ab.schreib(ziel, { ...basis, status: 'bereit', werte, meldung: null });
      } catch (e) { console.log('Foto:', e); ab.schreib(ziel, { ...basis, status: 'von-hand', werte: null, meldung: grund(e) }); }
    }
    if (x.art === 'erklaeren') {
      const ziel = `ki/${id}.json`, s = ab.lies<Spiel>(`spiele/${id}.json`);
      if (!s) continue;
      if (!client) { ab.schreib(ziel, { schema: 1, id, status: 'fehler', meldung: 'Kein Claude-Schlüssel eingetragen.' }); continue; }
      try {
        const a = werteAus(s, ab.alle<Spiel>('spiele'));
        const antwort = await frage(client, ERKLAERUNG, [{ type: 'text', text: `Du bist ein geduldiger Coach für League of Legends. Erkläre dieses beendete Spiel auf Deutsch in einfachen, kurzen Sätzen für jemanden, der oft nicht weiß, worauf er achten soll. Erkläre Fachbegriffe in Klammern.\nRegeln: Nutze nur die Daten unten. Positionen gibt es nur für Tode, Goldstände nur einmal pro Minute. Behaupte nichts, was die Daten nicht zeigen, und schreib „vermutlich“, wenn du etwas ableitest. Vergleiche nicht mit Rängen.\n„kurz“: 3 bis 5 Sätze. „momente“: höchstens 4 wichtige Minuten mit „was“ und „besser“. „uebung“: genau eine Übung für das nächste Spiel.\n\nDATEN\n${JSON.stringify({ spiel: s, erkannt: a.befunde.map((b) => b.was), gut: a.gut })}` }]);
        ab.schreib(ziel, { schema: 1, id, status: 'fertig', zeit: Date.now(), ...antwort });
      } catch (e) { console.log('Erklärung:', e); ab.schreib(ziel, { schema: 1, id, status: 'fehler', meldung: grund(e) }); }
    }
  }
}

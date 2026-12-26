// Optional: nur mit ANTHROPIC_API_KEY. Liest Fotos vom Endbildschirm und erklärt Spiele ausführlich.
import Anthropic from '@anthropic-ai/sdk';
import type { Spiel } from '../src/kern/typen.ts';
import { ERKLAERUNG, FOTO, erklaerFrage, fotoFrage } from '../src/kern/ki.ts';
import type { Ablage } from './dateien.ts';

const MODELL = 'claude-opus-5-6';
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
          { type: 'text', text: fotoFrage(x.name ?? '') }]);
        ab.schreib(ziel, { ...basis, status: 'bereit', werte, meldung: null });
      } catch (e) { console.log('Foto:', e); ab.schreib(ziel, { ...basis, status: 'von-hand', werte: null, meldung: grund(e) }); }
    }
    if (x.art === 'erklaeren') {
      const ziel = `ki/${id}.json`, s = ab.lies<Spiel>(`spiele/${id}.json`);
      if (!s) continue;
      if (!client) { ab.schreib(ziel, { schema: 1, id, status: 'fehler', meldung: 'Kein Claude-Schlüssel eingetragen.' }); continue; }
      try {
        const antwort = await frage(client, ERKLAERUNG, [{ type: 'text', text: erklaerFrage(s, ab.alle<Spiel>('spiele')) }]);
        ab.schreib(ziel, { schema: 1, id, status: 'fertig', zeit: Date.now(), ...antwort });
      } catch (e) { console.log('Erklärung:', e); ab.schreib(ziel, { schema: 1, id, status: 'fehler', meldung: grund(e) }); }
    }
  }
}

// Kleiner Server im LoL Cockpit. Nur auf diesem Mac erreichbar. Der GitHub-Zugang bleibt hier und kommt nie in die Oberfläche.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { execFile, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ERKLAERUNG, FOTO, erklaerFrage, fotoFrage } from '../src/kern/ki.ts';
import { erlaubt, istSchluessel } from './regeln.ts';
import * as werk from './werkstatt.ts';
import { champions, nutzer } from './auswertung.ts';
import * as sammler from './sammler.ts';
import { freigabeLage, gibFrei, holZurueck } from './freigabe.ts';

const PORT = Number(process.env.PORT ?? 47831), GEHEIM = process.env.GEHEIM ?? '', WEB = process.env.WEB ?? join(dirname(fileURLToPath(import.meta.url)), 'web');
if (GEHEIM.length < 20) throw new Error('GEHEIM fehlt');
const WERK = process.env.WERK ?? join(dirname(fileURLToPath(import.meta.url)), 'werk'), VORSCHAU = join(werk.APP, 'dist');
const findeProgramm = (n: string, orte: string[]) => orte.map((o) => join(o, n)).find((f) => existsSync(f)) ?? n;
const ORTE = [join(homedir(), 'bin'), join(homedir(), '.local/bin'), '/opt/homebrew/bin', '/usr/local/bin'], GH = findeProgramm('gh', ORTE), CLAUDE = findeProgramm('claude', [...ORTE].reverse());
const gh = (arg: string[], ein?: string) => new Promise<string>((ok, nein) => { const p = execFile(GH, arg, { timeout: 30000, maxBuffer: 4e6 }, (f, aus) => (f ? nein(new Error('gh')) : ok(aus.trim()))); p.stdin?.on('error', () => {}); p.stdin?.end(ein ?? ''); });
let zugang: { token: string; bis: number } | null = null, repo = '';
async function token(neu = false) { if (neu || !zugang || zugang.bis < Date.now()) zugang = { token: await gh(['auth', 'token']), bis: Date.now() + 6e5 }; return zugang.token; }
async function meinRepo() { return (repo ||= `${await gh(['api', 'user', '--jq', '.login'])}/lol-coach-daten`); }

const TYP: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const json = (r: ServerResponse, x: unknown, s = 200) => { r.writeHead(s, { 'content-type': 'application/json', 'cache-control': 'no-store' }); r.end(JSON.stringify(x)); };
const koerper = (q: IncomingMessage, max = 12e6) => new Promise<Buffer>((ok, nein) => { const t: Buffer[] = []; let n = 0; q.on('data', (d: Buffer) => { n += d.length; if (n > max) { nein(new Error('zu groß')); q.destroy(); } else t.push(d); }); q.on('end', () => ok(Buffer.concat(t))); q.on('error', nein); });

async function github(q: IncomingMessage, r: ServerResponse, pfad: string) {
  const b = q.method === 'GET' ? undefined : await koerper(q), rp = await meinRepo();
  // Eine Probe zum Testen darf nur lesen.
  if (process.env.PROBE && q.method !== 'GET' && pfad !== '/graphql') return json(r, { message: 'nur Probe' }, 403);
  if (!erlaubt(q.method ?? '', pfad, b?.toString('utf8') ?? '', rp)) return json(r, { message: 'nicht erlaubt' }, 403);
  const frage = async (t: string) => fetch(`https://api.github.com${pfad}`, { method: q.method, body: b as any, signal: AbortSignal.timeout(25000), headers: { Authorization: `Bearer ${t}`, 'User-Agent': 'lol-cockpit', Accept: String(q.headers.accept ?? 'application/vnd.github+json'), 'X-GitHub-Api-Version': '2022-11-28', ...(q.headers['if-none-match'] && { 'If-None-Match': String(q.headers['if-none-match']) }) } });
  let a = await frage(await token()); if (a.status === 401) a = await frage(await token(true));
  const kopf: Record<string, string> = { 'cache-control': 'no-store' }; for (const k of ['content-type', 'etag', 'x-ratelimit-remaining', 'retry-after']) { const w = a.headers.get(k); if (w) kopf[k] = w; }
  r.writeHead(a.status, kopf); r.end(Buffer.from(await a.arrayBuffer()));
}
/** Prüft den Schlüssel erst bei Riot und legt ihn dann als GitHub Secret ab. Er wird hier weder gespeichert noch angezeigt. */
async function schluessel(x: { schluessel?: string; konto?: { name: string; tag: string; region: string } | null }) {
  const s = String(x.schluessel ?? '').trim();
  if (!istSchluessel(s)) return { ok: false, text: 'Das sieht nicht nach einem Riot-Schlüssel aus. Er beginnt mit RGAPI- und ist ziemlich lang.' };
  const riot = (u: string) => fetch(u, { headers: { 'X-Riot-Token': s }, signal: AbortSignal.timeout(12000) });
  let konto: boolean | null = null;
  try {
    const frage = () => riot('https://euw1.api.riotgames.com/lol/status/v4/platform-data');
    // Ein frisch erzeugter Schlüssel gilt bei Riot oft erst nach einigen Sekunden.
    let a = await frage(); for (let n = 0; n < 6 && (a.status === 401 || a.status === 403); n++) { await new Promise((r) => setTimeout(r, 5000)); a = await frage(); }
    if (a.status === 401 || a.status === 403) return { ok: false, text: 'Riot nimmt diesen Schlüssel nicht an. Ist er ganz neu? Dann warte eine Minute und versuch es noch einmal. Sonst hol dir auf der Riot-Seite einen neuen.' };
    if (x.konto) { const k = await riot(`https://europe.api.riotgames.com/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(x.konto.name)}/${encodeURIComponent(x.konto.tag)}`); konto = k.ok ? true : k.status === 404 ? false : null; }
  } catch { return { ok: false, text: 'Riot ist gerade nicht erreichbar. Prüf dein Internet und versuch es gleich noch einmal.' }; }
  try { await gh(['secret', 'set', 'RIOT_API_KEY', '-R', await meinRepo()], s); } catch { return { ok: false, text: 'GitHub hat den Schlüssel nicht gespeichert. Versuch es gleich noch einmal.' }; }
  // Alle eingeladenen Personen bekommen denselben Schlüssel, auch später dazugekommene.
  const ich = (await meinRepo()).split('/')[0], gaeste = await gh(['repo', 'list', ich, '--limit', '200', '--json', 'name', '--jq', '.[].name']).then((t) => String(t).split('\n').filter((n) => /^lol-coach-gast(-\d+)?$/.test(n)), () => []);
  for (const g of gaeste) try { const gast = `${ich}/${g}`; await gh(['secret', 'set', 'RIOT_API_KEY', '-R', gast], s); } catch { /* kein Testzugang */ }
  return { ok: true, konto, text: konto === false ? 'Schlüssel gespeichert. Aber Riot kennt deine Riot-ID nicht, prüf die Schreibweise.' : 'Schlüssel gespeichert. Deine Spiele werden jetzt geladen.' };
}
const env = () => { const e = { ...process.env }; for (const k of Object.keys(e)) if (/^(CLAUDE|ANTHROPIC|GEHEIM)/.test(k)) delete e[k]; return e; };
/** Fragt Claude Code auf diesem Mac. Läuft über das vorhandene Abo, ohne eigenen Schlüssel. */
function claude(frage: string, schema: unknown, bild?: Buffer) {
  const ordner = mkdtempSync(join(tmpdir(), 'lol-cockpit-')); if (bild) writeFileSync(join(ordner, 'foto.jpg'), bild);
  const arg = ['-p', '--output-format', 'json', '--model', 'opus', '--effort', 'medium', '--tools', bild ? 'Read' : '', ...(bild ? ['--allowedTools', 'Read'] : []), '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence', '--json-schema', JSON.stringify(schema)];
  return new Promise<any>((ok, nein) => {
    const p = spawn(CLAUDE, arg, { cwd: ordner, stdio: ['pipe', 'pipe', 'ignore'], env: env() }); let o = ''; const uhr = setTimeout(() => p.kill(), 240000);
    p.stdout.on('data', (d) => (o += d)); p.on('error', () => nein(new Error('Claude Code wurde auf diesem Mac nicht gefunden.'))); p.stdin.on('error', () => {}); p.stdin.end(bild ? `Öffne das Bild foto.jpg in diesem Ordner. ${frage}` : frage);
    p.on('close', () => { clearTimeout(uhr); rmSync(ordner, { recursive: true, force: true }); try { const j = JSON.parse(o); if (!j.is_error && j.structured_output) return ok(j.structured_output); } catch { /* unten */ } nein(new Error('Claude hat gerade nicht geantwortet. Versuch es später noch einmal.')); });
  });
}
let laeuft = false;
async function frageClaude(x: any) {
  if (laeuft) return { ok: false, text: 'Claude arbeitet noch an der letzten Aufgabe.' };
  laeuft = true;
  try { return { ok: true, antwort: x.art === 'foto' ? await claude(fotoFrage(String(x.name ?? '').slice(0, 40)), FOTO, Buffer.from(String(x.bild), 'base64')) : await claude(erklaerFrage(x.spiel, x.alle), ERKLAERUNG) }; }
  catch (e) { return { ok: false, text: (e as Error).message }; } finally { laeuft = false; }
}
async function lage() {
  try {
    const rp = await meinRepo(), g = JSON.parse(await gh(['secret', 'list', '-R', rp, '--json', 'name,updatedAt'])) as { name: string; updatedAt: string }[], zeit = (n: string) => { const s = g.find((y) => y.name === n); return s ? +new Date(s.updatedAt) : null; };
    const l = JSON.parse(await gh(['run', 'list', '-R', rp, '-w', 'meta.yml', '-L', '1', '--json', 'status']).catch(() => '[]')) as { status: string }[];
    return { ok: true, repo: rp, riot: zeit('RIOT_API_KEY'), claude: existsSync(CLAUDE), sammelt: !!l[0] && l[0].status !== 'completed' };
  } catch { return { ok: false, repo: repo || null, riot: null, claude: existsSync(CLAUDE) }; }
}

const server = createServer(async (q, r) => {
  try {
    const u = new URL(q.url ?? '/', `http://127.0.0.1:${PORT}`), p = u.pathname;
    if (q.headers.host !== `127.0.0.1:${PORT}`) return json(r, {}, 403);
    if (p === '/puls') { if (u.searchParams.get('s') !== GEHEIM) return json(r, {}, 403); r.end(werk.belegt() ? 'lol-cockpit arbeitet' : 'lol-cockpit'); return; }
    if (p === '/start') { if (u.searchParams.get('s') !== GEHEIM) return json(r, {}, 403); r.writeHead(302, { 'set-cookie': `cockpit=${GEHEIM}; HttpOnly; SameSite=Strict; Path=/`, location: `/werk/${process.env.SEITE ? `#${process.env.SEITE}` : ''}`, 'cache-control': 'no-store' }); r.end(); return; }
    if (!(q.headers.cookie ?? '').split(/;\s*/).includes(`cockpit=${GEHEIM}`)) return json(r, {}, 403);
    if (q.method !== 'GET' && q.headers.origin && q.headers.origin !== `http://127.0.0.1:${PORT}`) return json(r, {}, 403);
    if (p.startsWith('/gh/')) return await github(q, r, p.slice(3) + u.search);
    if (p === '/lage') return json(r, await lage());
    if (p === '/w/stand') return json(r, { ...(await werk.stand()), claudeDa: existsSync(CLAUDE) });
    if (p === '/w/freigabe') return json(r, await freigabeLage());
    if (p.startsWith('/w/bild/')) { const f = werk.bildPfad(p.slice(8)); if (!f) return json(r, {}, 404); r.writeHead(200, { 'content-type': f.endsWith('.png') ? 'image/png' : 'image/jpeg', 'cache-control': 'max-age=86400' }); r.end(readFileSync(f)); return; }
    if (p === '/w/champions') return json(r, champions());
    if (p === '/w/sammler') return json(r, await sammler.lage());
    if (p === '/w/sammler/daten') return json(r, await sammler.daten());
    if (p === '/w/nutzer') return json(r, await nutzer(GH, await meinRepo()));
    if (p === '/w/pruefstand') return json(r, await werk.pruefstand(GH, await meinRepo()));
    if (q.method === 'POST') {
      const x = JSON.parse((await koerper(q, p === '/w/starte' ? 5e7 : 12e6)).toString('utf8') || '{}');
      if (process.env.PROBE && ['/schluessel', '/meta', '/claude'].includes(p)) return json(r, { ok: false, text: 'Nur eine Probe.' });
      if (p === '/schluessel') return json(r, await schluessel(x));
      if (p === '/claude') return json(r, await frageClaude(x));
      if (p === '/meta') { try { await gh(['workflow', 'run', 'meta.yml', '-R', await meinRepo(), '-f', 'minuten=120']); return json(r, { ok: true }); } catch { return json(r, { ok: false }); } }
      if (p === '/w/waehle') return json(r, werk.waehle(String(x.id), x.wahl));
      if (p === '/w/schalte') return json(r, await werk.schalte(String(x.id ?? 'coachScore'), x.an === true));
      if (p === '/w/starte') return json(r, await werk.starte(CLAUDE, { ...x, id: undefined }));
      if (p === '/w/streiche') return json(r, werk.streiche(String(x.id)));
      if (p === '/w/schlange') return json(r, await werk.weiterSchlange(CLAUDE));
      if (p === '/w/wieder') return json(r, await werk.holeWieder(String(x.id)));
      if (p === '/w/freigeben') return json(r, gibFrei());
      if (p === '/w/zuruecknehmen') return json(r, holZurueck());
      if (p === '/w/sammler/start') return json(r, await sammler.starte(x.minuten));
      if (p === '/w/sammler/stopp') return json(r, await sammler.stoppe());
      if (p === '/w/sammler/automatik') return json(r, sammler.automatik(x.an));
      if (p === '/w/stopp') return json(r, werk.stoppe());
      if (p === '/w/weglegen') return json(r, await werk.verwirf());
      if (p === '/w/zurueck') return json(r, await werk.zurueck(String(x.id)));
      if (p === '/w/vorschau') return json(r, await werk.vorschau(GH));
      return json(r, {}, 404);
    }
    // /werk/ ist die Werkstatt, /neu/ die zuletzt gebaute Fassung aus dem Ordner, alles andere die eingebaute App.
    const [wurzel, rest] = p.startsWith('/werk/') ? [WERK, p.slice(5)] : p.startsWith('/neu/') ? [VORSCHAU, p.slice(4)] : [WEB, p];
    const f = normalize(join(wurzel, rest === '/' ? 'index.html' : decodeURIComponent(rest)));
    if (!f.startsWith(wurzel + sep) || !existsSync(f) || !statSync(f).isFile()) return json(r, {}, 404);
    r.writeHead(200, { 'content-type': TYP[extname(f)] ?? 'application/octet-stream', 'cache-control': p.startsWith('/assets/') ? 'max-age=31536000' : 'no-store' }); r.end(readFileSync(f));
  } catch { if (!r.headersSent) json(r, { message: 'nicht erreichbar' }, 502); else r.end(); }
});
// Belegt ein anderes Cockpit den Anschluss, bleibt dessen laufender Auftrag unangetastet.
server.on('error', () => process.exit(3));
server.listen(PORT, '127.0.0.1', () => { werk.setzeClaude(CLAUDE); werk.raeumeAuf(); void werk.gesperrt(() => werk.holeNeues()).then(() => werk.holePost()); setInterval(() => void werk.holePost(), 180000); });
for (const s of ['SIGTERM', 'SIGINT'] as const) process.on(s, () => { werk.beende(); process.exit(0); });
// Endet mit dem Fenster: Die App hält die Leitung offen.
if (process.env.MIT_APP) { process.stdin.resume(); process.stdin.on('end', () => { werk.beende(); process.exit(0); }); }

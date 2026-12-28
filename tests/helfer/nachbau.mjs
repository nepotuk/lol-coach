// Spielt den League-Client und GitHub nach, damit der Windows-Helfer ohne Spiel geprüft werden kann. Aufruf: nachbau.mjs --app-port=… --remoting-auth-token=… <GitHub-Port> <pem> <key> <Ausgabe>
import https from 'node:https'; import http from 'node:http'; import { readFileSync, writeFileSync } from 'node:fs';
const [a, b, gh, pem, key, aus] = process.argv.slice(2), port = +a.split('=')[1], wort = b.split('=')[1], stand = { ablage: {}, fragen: [], fehler: [], phase: 'None' };
const sichere = () => writeFileSync(aus, JSON.stringify(stand)), P = 'probe-puuid';
const spiel = (nr, queue, art) => ({ gameId: nr, platformId: 'EUW1', queueId: queue, gameMode: art, gameType: 'MATCHED_GAME', gameCreation: 1798400000000 + nr, gameDuration: 1100, gameVersion: '16.24.1', endOfGameResult: 'GameComplete' });
const alle = [spiel(9000000001, 2400, 'KIWI'), spiel(9000000002, 450, 'ARAM'), spiel(9000000003, 2400, 'KIWI'), ...Array.from({ length: 30 }, (_, i) => spiel(8000000000 + i, 420, 'CLASSIC')), spiel(7000000001, 2400, 'KIWI')];
const voll = (g) => ({ ...g, participantIdentities: Array.from({ length: 10 }, (_, i) => ({ participantId: i + 1, player: { puuid: i === 3 ? P : `x${i}`, gameName: `Geheimer Name ${i}`, summonerName: 'Geheim' } })), participants: Array.from({ length: 10 }, (_, i) => ({ participantId: i + 1, teamId: i < 5 ? 100 : 200, championId: [222, 99, 103, 157, 412, 1, 22, 51, 202, 21][i], stats: { win: i < 5, kills: i, deaths: 3, assists: 7, totalMinionsKilled: 40, neutralMinionsKilled: 1, goldEarned: 12000, totalDamageDealtToChampions: 20000 + i, item0: 3031, item6: 0, playerAugment1: 1373, playerAugment2: 2132, playerAugment3: 1077, playerAugment4: 1416 } })) });
const verlauf = { frames: [{ timestamp: 0, events: [], participantFrames: { 4: { level: 3 }, 6: { level: 3 } } }, { timestamp: 60000, participantFrames: { 4: { level: 6 } }, events: [{ type: 'CHAMPION_KILL', timestamp: 61500, killerId: 6, victimId: 4, assistingParticipantIds: [7], position: { x: 6000, y: 6100 } }, { type: 'WARD_PLACED', timestamp: 62000 }] }, { timestamp: 120000, participantFrames: {}, events: [{ type: 'CHAMPION_KILL', timestamp: 130000, killerId: 4, victimId: 6, assistingParticipantIds: [], position: { x: 7000, y: 7000 } }] }] };
https.createServer({ cert: readFileSync(pem), key: readFileSync(key) }, (r, w) => {
  if (r.headers.authorization !== 'Basic ' + Buffer.from('riot:' + wort).toString('base64')) { stand.fehler.push('Kennwort'); w.writeHead(403); return w.end(); }
  const u = new URL(r.url, 'https://x'), gib = (d) => { w.writeHead(200, { 'content-type': 'application/json' }); w.end(JSON.stringify(d)); }; stand.fragen.push(r.url); sichere(); let m;
  if (u.pathname === '/lol-summoner/v1/current-summoner') return gib({ puuid: P, gameName: 'Jörg Ünal' });
  if (u.pathname === '/lol-gameflow/v1/gameflow-phase') return gib(stand.phase);
  if (u.pathname.endsWith('/current-summoner/matches')) { const s = +u.searchParams.get('begIndex'), e = +u.searchParams.get('endIndex'); return gib({ games: { games: alle.slice(s, e + 1) } }); }
  if ((m = u.pathname.match(/\/v1\/games\/(\d+)$/))) return gib(voll(alle.find((g) => g.gameId === +m[1])));
  if ((m = u.pathname.match(/\/game-timelines\/(\d+)$/))) { if (+m[1] === 7000000001) { w.writeHead(404); return w.end(); } return gib(verlauf); }
  w.writeHead(404); w.end();
}).listen(port, '127.0.0.1');
http.createServer((r, w) => {
  let t = ''; r.on('data', (x) => (t += x)); r.on('end', () => {
    const gib = (n, d) => { w.writeHead(n, { 'content-type': 'application/json' }); w.end(JSON.stringify(d)); sichere(); }, u = new URL(r.url, 'http://x'), pfad = u.pathname.split('/contents/')[1];
    if (u.pathname === '/phase') { stand.phase = u.searchParams.get('p'); return gib(200, {}); }
    if (r.headers.authorization !== 'Bearer github_pat_probe_1234567890') { stand.fehler.push('Zugang'); return gib(401, {}); }
    if (!pfad) return gib(200, { private: !u.pathname.endsWith('offen') });
    const da = stand.ablage[pfad]; if (r.method === 'GET') return da ? gib(200, { sha: 's' + da.n }) : gib(404, {});
    const d = JSON.parse(t); if (da && d.sha !== 's' + da.n) return gib(422, {});
    // Der erste Versuch scheitert absichtlich, wie wenn zwei Geräte gleichzeitig speichern.
    if (pfad === 'client/EUW1_9000000001.json' && !stand.konflikt) { stand.konflikt = true; return gib(409, {}); }
    stand.ablage[pfad] = { n: (da?.n ?? 0) + 1, text: Buffer.from(d.content, 'base64').toString() }; gib(201, { content: { sha: 's' + stand.ablage[pfad].n } });
  });
}).listen(+gh, '127.0.0.1'); sichere();

// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: green; icon-glyph: chart-line;

// Gankmaster fürs iPhone: öffnet die App im Vollbild, macht Fotos und zeigt das Widget.
const APP = "https://nepotuk.github.io/lol-coach/";
const REPO = APP.match(/\/\/([\w-]+)\.github\.io/)[1] + "/lol-coach-daten";
const SCHLUESSEL = "lol-coach-token";
const HILFE = "https://github.com/settings/personal-access-tokens/new?name=LoL+Coach+iPhone&expires_in=365&contents=write";

async function hinweis(titel, text) { const a = new Alert(); a.title = titel; a.message = text; a.addAction("OK"); await a.present(); }

// ---- Token: liegt nur im Schlüsselbund dieses iPhones
async function holeToken() {
  if (Keychain.contains(SCHLUESSEL)) return Keychain.get(SCHLUESSEL);
  const a = new Alert();
  a.title = "Gankmaster verbinden";
  a.message = "Füg einmal deinen GitHub-Token ein. Er bleibt im Schlüsselbund dieses iPhones. Oder schau dir die App erst mit Testdaten an.";
  a.addSecureTextField("github_pat_…");
  a.addAction("Speichern"); a.addAction("Token erstellen"); a.addAction("Nur ansehen (Testdaten)"); a.addCancelAction("Abbrechen");
  const wahl = await a.present();
  if (wahl === 1) { Safari.open(HILFE); return null; }
  if (wahl === 2) return "ansehen";
  const t = wahl === 0 ? a.textFieldValue(0).trim() : "";
  if (!t) return null;
  Keychain.set(SCHLUESSEL, t);
  return t;
}
function vergissToken() { if (Keychain.contains(SCHLUESSEL)) Keychain.remove(SCHLUESSEL); }

// ---- Kleine Daten für das Widget, mit Kopie für unterwegs
async function widgetDaten() {
  const fm = FileManager.local(), kopie = fm.joinPath(fm.documentsDirectory(), "lol-coach-widget.json");
  if (Keychain.contains(SCHLUESSEL)) {
    try {
      const r = new Request(`https://api.github.com/repos/${REPO}/contents/widget.json?ref=main`);
      r.headers = { Authorization: "Bearer " + Keychain.get(SCHLUESSEL), Accept: "application/vnd.github.raw+json" };
      r.timeoutInterval = 12;
      const text = await r.loadString();
      if (r.response.statusCode === 200) { const d = JSON.parse(text); fm.writeString(kopie, text); if (await bestelle(fm, d.stand)) d.bestellt = true; return d; }
      if (r.response.statusCode === 401) return { fehler: "Token abgelaufen. Tippe zum Erneuern." };
    } catch (e) { /* kein Internet: Kopie zeigen */ }
  }
  if (fm.fileExists(kopie)) return JSON.parse(fm.readString(kopie));
  return { fehler: Keychain.contains(SCHLUESSEL) ? "Noch keine Daten" : "Tippe zum Einrichten" };
}
// Ist der Stand älter als eine Stunde, bestellt das Widget neue Spiele. So kommen sie auch, wenn die App zu ist. Nachts ruht das.
async function bestelle(fm, stand) {
  const jetzt = Date.now(), merker = fm.joinPath(fm.documentsDirectory(), "lol-coach-bestellt.txt"), stunde = new Date(jetzt).getHours();
  if (!stand || jetzt - stand < 60 * 60e3 || (stunde >= 3 && stunde < 9)) return false;
  if (fm.fileExists(merker) && jetzt - Number(fm.readString(merker)) < 55 * 60e3) return false;
  fm.writeString(merker, String(jetzt));
  try {
    const r = new Request(`https://api.github.com/repos/${REPO}/contents/inbox/widget-${jetzt}.json`);
    r.method = "PUT"; r.timeoutInterval = 10;
    r.headers = { Authorization: "Bearer " + Keychain.get(SCHLUESSEL), Accept: "application/vnd.github+json", "Content-Type": "application/json" };
    r.body = JSON.stringify({ message: "Widget: Spiele laden", content: Data.fromString(JSON.stringify({ art: "laden", zeit: jetzt })).toBase64String() });
    await r.loadString();
    return r.response.statusCode === 201;
  } catch (e) { return false; }
}
function alter(ms) { const h = (Date.now() - ms) / 36e5; return h < 1 ? "gerade eben" : h < 24 ? `vor ${Math.floor(h)} Std.` : h < 48 ? "gestern" : `vor ${Math.floor(h / 24)} Tagen`; }

function baueWidget(d, groesse) {
  const w = new ListWidget(), klein = groesse === "small", sperre = String(groesse).startsWith("accessory");
  const farbe = (h, k) => Color.dynamic(new Color(h), new Color(k));
  const text = new Color("#eef4ef"), leise = new Color("#a3b3a9"), gut = new Color("#6fe0a0"), schlecht = new Color("#ff8a70"), akzent = new Color("#c8f04b");
  w.backgroundColor = new Color("#0d1210");
  w.url = URLScheme.forRunningScript();
  w.refreshAfterDate = new Date(Date.now() + (d.bestellt ? 4 : 30) * 60e3);
  const zeile = (ort, s, font, f, max = 1) => { const t = ort.addText(s); t.font = font; if (!sperre) t.textColor = f; t.lineLimit = max; t.minimumScaleFactor = 0.8; return t; };
  if (d.fehler) { zeile(w, "Gankmaster", Font.boldSystemFont(15), akzent); w.addSpacer(4); zeile(w, d.fehler, Font.systemFont(13), leise, 3); return w; }
  const z = d.ziel;
  if (sperre) {
    zeile(w, z ? `Ziel: ${z.treffer} von ${z.gewertet}` : "Kein Ziel", Font.boldSystemFont(14), text);
    zeile(w, z ? z.text : "Tippe für ein Ziel", Font.systemFont(12), text, 2);
    return w;
  }
  zeile(w, "Dein Ziel", Font.semiboldSystemFont(12), leise); w.addSpacer(3);
  zeile(w, z ? z.text : "Wähle in der App ein Ziel", Font.boldSystemFont(klein ? 14 : 17), text, klein ? 3 : 2);
  w.addSpacer(8);
  if (z) {
    const r = w.addStack(); r.spacing = klein ? 4 : 7; r.centerAlignContent();
    for (let i = 0; i < z.anzahl; i++) {
      const s = z.spiele[i], b = r.addImage(SFSymbol.named(s === true ? "checkmark.circle.fill" : s === false ? "xmark.circle.fill" : "circle").image);
      b.imageSize = new Size(klein ? 19 : 24, klein ? 19 : 24); b.tintColor = s === true ? gut : s === false ? schlecht : leise;
    }
    if (z.status === "geschafft" && !klein) { r.addSpacer(6); zeile(r, "Geschafft!", Font.boldSystemFont(14), gut); }
  }
  w.addSpacer();
  const l = d.letztes;
  if (l) {
    zeile(w, `${l.sieg ? "Sieg" : "Niederlage"} · ${l.champ}`, Font.semiboldSystemFont(13), l.sieg ? gut : schlecht);
    zeile(w, klein ? l.kda : `${l.kda}${l.gegner ? ` gegen ${l.gegner}` : ""} · ${alter(l.start)}`, Font.systemFont(12), leise);
  } else zeile(w, "Noch keine Spiele", Font.systemFont(12), leise);
  return w;
}

// ---- Foto: wird auf dem iPhone verkleinert, dann an die App übergeben
async function macheFoto() {
  let bild;
  try { bild = await Photos.fromCamera(); } catch (e) { return null; }
  const f = Math.min(1, 2000 / Math.max(bild.size.width, bild.size.height)), g = new Size(Math.round(bild.size.width * f), Math.round(bild.size.height * f));
  const c = new DrawContext(); c.size = g; c.respectScreenScale = false; c.opaque = true;
  c.drawImageInRect(bild, new Rect(0, 0, g.width, g.height));
  return Data.fromJPEG(c.getImage()).toBase64String();
}
const gibFoto = (w, b64) => w.evaluateJavaScript(`window.lolCoach.foto(${JSON.stringify(b64)}); null`);

async function oeffne(mitFoto) {
  const token = await holeToken();
  if (!token) return;
  const ansehen = token === "ansehen", foto = mitFoto && !ansehen ? await macheFoto() : null;
  const w = new WebView();
  w.shouldAllowRequest = (r) => {
    if (r.url.startsWith("lolcoach://foto")) { macheFoto().then((b) => { if (b) return gibFoto(w, b); }).catch((e) => console.error(e)); return false; }
    if (r.url.startsWith(APP) || r.url.startsWith("about:") || r.url.startsWith("blob:")) return true;
    Safari.open(r.url); return false;
  };
  try { await w.loadURL(ansehen ? APP : APP + "?scriptable=1"); }
  catch (e) { await hinweis("Kein Internet", "Hier braucht die App beim Öffnen Internet. Ohne Netz geht sie über das Symbol, das du mit Safari auf den Home-Bildschirm legst."); return; }
  if (ansehen) { await w.present(true); return; }
  const fehler = await w.evaluateJavaScript(`(async () => {
    for (let i = 0; i < 100 && !window.lolCoach; i++) await new Promise((r) => setTimeout(r, 100));
    completion(window.lolCoach ? await window.lolCoach.verbinden(${JSON.stringify({ token, repo: REPO })}) : "Die App antwortet nicht. Versuch es gleich noch einmal.");
  })(); null`, true);
  if (fehler) { await hinweis("Verbindung klappt nicht", fehler); if (/Token|Repo/.test(fehler)) vergissToken(); return; }
  if (foto) await gibFoto(w, foto);
  await w.present(true);
}

if (config.runsInWidget || config.runsInAccessoryWidget) {
  Script.setWidget(baueWidget(await widgetDaten(), config.widgetFamily));
} else {
  await oeffne((args.queryParameters && args.queryParameters.aktion === "foto") || args.shortcutParameter === "foto");
}
Script.complete();

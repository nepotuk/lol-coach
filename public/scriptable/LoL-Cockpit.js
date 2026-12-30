// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: yellow; icon-glyph: tachometer-alt;

// LoL Cockpit fürs iPhone: öffnet das Cockpit im Vollbild und zeigt als Widget, was auf dich wartet. Nutzt denselben Zugang wie das Skript „Gankmaster“.
const APP = "https://nepotuk.github.io/lol-coach/", COCKPIT = APP + "vorschau/cockpit/";
const REPO = APP.match(/\/\/([\w-]+)\.github\.io/)[1] + "/lol-coach-daten";
const SCHLUESSEL = "lol-coach-token";

async function hinweis(titel, text) { const a = new Alert(); a.title = titel; a.message = text; a.addAction("OK"); await a.present(); }
async function holeToken() {
  if (Keychain.contains(SCHLUESSEL)) return Keychain.get(SCHLUESSEL);
  const a = new Alert();
  a.title = "LoL Cockpit verbinden";
  a.message = "Füg einmal deinen GitHub-Token ein, denselben wie beim Skript Gankmaster. Er bleibt im Schlüsselbund dieses iPhones.";
  a.addSecureTextField("github_pat_…"); a.addAction("Speichern"); a.addCancelAction("Abbrechen");
  const t = (await a.present()) === 0 ? a.textFieldValue(0).trim() : "";
  if (!t) return null;
  Keychain.set(SCHLUESSEL, t);
  return t;
}

// ---- Widget
async function lies(pfad) {
  const r = new Request(`https://api.github.com/repos/${REPO}/contents/${pfad}?ref=main`);
  r.headers = { Authorization: "Bearer " + Keychain.get(SCHLUESSEL), Accept: "application/vnd.github.raw+json" };
  r.timeoutInterval = 12;
  const text = await r.loadString(), s = r.response.statusCode;
  if (s === 401) throw new Error("token");
  if (s === 404) return null;
  if (s !== 200) throw new Error("netz");
  return JSON.parse(text);
}
async function widgetDaten() {
  const fm = FileManager.local(), kopie = fm.joinPath(fm.documentsDirectory(), "lol-cockpit-widget.json");
  if (!Keychain.contains(SCHLUESSEL)) return { fehler: "Tippe zum Einrichten" };
  try {
    const [punkte, alt, handy, weiter, meta] = await Promise.all(["werkstatt/punkte.json", "werkstatt/entscheidungen.json", "werkstatt/handy.json", "werkstatt/weiter.json", "status/meta.json"].map(lies));
    // Zu jedem Punkt gilt die jüngere Antwort, egal ob vom Mac oder vom Handy.
    const wahl = (id) => { const a = (alt || {})[id], b = ((handy || {}).wahl || {})[id]; return (!a || (b && b.zeit >= a.zeit) ? b || {} : a).wahl || null; };
    const offen = (punkte || []).filter((p) => p.status === "offen"), wichtig = offen.filter((p) => p.bereich === "freigabe" && wahl(p.id) !== "ja" && !(wahl(p.id) === "nein" && !p.id.startsWith("m-")));
    const d = { wichtig: wichtig.length, ideen: offen.filter((p) => p.bereich !== "freigabe" && !wahl(p.id)).length, naechstes: wichtig.length ? wichtig[0].titel : weiter && weiter.weiter[0] ? weiter.weiter[0].titel : null, spiele: meta ? meta.gesammelt : null, gesammelt: meta ? meta.zeit : null };
    fm.writeString(kopie, JSON.stringify(d));
    return d;
  } catch (e) { if (String(e.message) === "token") return { fehler: "Token abgelaufen. Tippe zum Erneuern." }; }
  return fm.fileExists(kopie) ? JSON.parse(fm.readString(kopie)) : { fehler: "Noch keine Daten" };
}
function alter(ms) { const h = (Date.now() - ms) / 36e5; return h < 1 ? "gerade eben" : h < 24 ? `vor ${Math.floor(h)} Std.` : h < 48 ? "gestern" : `vor ${Math.floor(h / 24)} Tagen`; }
function baueWidget(d, groesse) {
  const w = new ListWidget(), klein = groesse === "small", sperre = String(groesse).startsWith("accessory");
  const text = new Color("#eef3f0"), leise = new Color("#a3b1aa"), akzent = new Color("#c8f04a");
  w.backgroundColor = new Color("#0d1210"); w.url = URLScheme.forRunningScript(); w.refreshAfterDate = new Date(Date.now() + 30 * 60e3);
  const zeile = (s, font, f, max = 1) => { const t = w.addText(s); t.font = font; if (!sperre) t.textColor = f; t.lineLimit = max; t.minimumScaleFactor = 0.8; };
  if (d.fehler) { zeile("LoL Cockpit", Font.boldSystemFont(15), akzent); w.addSpacer(4); zeile(d.fehler, Font.systemFont(13), leise, 3); return w; }
  const kopf = d.wichtig ? `${d.wichtig} ${d.wichtig === 1 ? "wartet" : "warten"} auf dich` : "Nichts Dringendes";
  if (sperre) { zeile(kopf, Font.boldSystemFont(14), text); if (d.naechstes) zeile(d.naechstes, Font.systemFont(12), text, 2); return w; }
  zeile("LoL Cockpit", Font.semiboldSystemFont(12), leise); w.addSpacer(3);
  zeile(kopf, Font.boldSystemFont(klein ? 16 : 19), d.wichtig ? akzent : text, 2);
  if (d.naechstes) { w.addSpacer(4); zeile(d.naechstes, Font.systemFont(13), text, klein ? 3 : 2); }
  w.addSpacer();
  if (d.ideen && !klein) zeile(`${d.ideen} ${d.ideen === 1 ? "Idee" : "Ideen"} offen`, Font.systemFont(12), leise);
  if (d.gesammelt) zeile(klein ? `Daten ${alter(d.gesammelt)}` : `${d.spiele.toLocaleString("de-DE")} Spiele, gesammelt ${alter(d.gesammelt)}`, Font.systemFont(12), leise);
  return w;
}

async function oeffne() {
  const token = await holeToken();
  if (!token) return;
  const w = new WebView();
  w.shouldAllowRequest = (r) => {
    // Die Kamera gehört zum Skript „Gankmaster“.
    if (r.url.startsWith("lolcoach://foto")) { Safari.open("scriptable:///run/LoL%20Coach?aktion=foto"); return false; }
    if (r.url.startsWith(APP) || r.url.startsWith("about:") || r.url.startsWith("blob:")) return true;
    Safari.open(r.url); return false;
  };
  try { await w.loadURL(COCKPIT + "?scriptable=1&frisch=" + Date.now()); }
  catch (e) { await hinweis("Kein Internet", "Das Cockpit braucht beim Öffnen Internet."); return; }
  const fehler = await w.evaluateJavaScript(`(async () => {
    for (let i = 0; i < 100 && !window.lolCockpit; i++) await new Promise((r) => setTimeout(r, 100));
    completion(window.lolCockpit ? await window.lolCockpit.verbinden(${JSON.stringify({ token, repo: REPO })}) : "Das Cockpit antwortet nicht. Versuch es gleich noch einmal.");
  })(); null`, true);
  if (fehler) { await hinweis("Verbindung klappt nicht", fehler); if (/Token/.test(fehler)) Keychain.remove(SCHLUESSEL); return; }
  await w.present(true);
}

if (config.runsInWidget || config.runsInAccessoryWidget) Script.setWidget(baueWidget(await widgetDaten(), config.widgetFamily));
else await oeffne();
Script.complete();

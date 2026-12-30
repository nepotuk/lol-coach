// Gankmaster Cockpit: Mac-Fenster um den Server aus dem App-Paket. Bauen mit cockpit/app/bauen.sh
import Cocoa
import WebKit
let basis = Bundle.main.resourcePath!
// Bei jedem Start neu: Nur dieses Fenster kommt an den lokalen Server heran.
let geheim = UUID().uuidString + UUID().uuidString
let anschluss = ProcessInfo.processInfo.environment["PORT"] ?? "47831"
let adresse = "http://127.0.0.1:" + anschluss
final class App: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, NSWindowDelegate, WKScriptMessageHandlerWithReply {
  var fenster: NSWindow!, web: WKWebView!, server: Process?, leitung = Pipe()
  func applicationDidFinishLaunching(_ n: Notification) {
    // Ein zweites Cockpit würde dem ersten in die Arbeit pfuschen. Dann nach vorn holen, was schon offen ist.
    if ProcessInfo.processInfo.environment["PORT"] == nil, let b = Bundle.main.bundleIdentifier, let schon = NSRunningApplication.runningApplications(withBundleIdentifier: b).first(where: { $0 != NSRunningApplication.current }) {
      let a = NSAlert(); a.messageText = "Das Cockpit ist schon offen."; a.informativeText = "Ich hole das offene Fenster nach vorn. Für eine neue Fassung beende es erst mit Cmd + Q."; a.runModal()
      schon.activate(options: [.activateAllWindows]); return NSApp.terminate(nil)
    }
    menue()
    let c = WKWebViewConfiguration()
    c.websiteDataStore = .default()
    c.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "foto")
    web = WKWebView(frame: .zero, configuration: c)
    web.uiDelegate = self; web.navigationDelegate = self
    web.underPageBackgroundColor = NSColor(red: 0.051, green: 0.071, blue: 0.063, alpha: 1)
    fenster = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1360, height: 880), styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView], backing: .buffered, defer: false)
    fenster.title = "Gankmaster Cockpit"; fenster.titlebarAppearsTransparent = true; fenster.titleVisibility = .hidden
    fenster.appearance = NSAppearance(named: .darkAqua); fenster.minSize = NSSize(width: 900, height: 620)
    fenster.contentView = web; fenster.center(); fenster.setFrameAutosaveName("LoLCockpit"); fenster.isReleasedWhenClosed = false; fenster.delegate = self
    fenster.makeKeyAndOrderFront(nil); NSApp.activate(ignoringOtherApps: true)
    starte(); warte(40)
  }
  func starte() {
    guard let node = ["/usr/local/bin/node", "/opt/homebrew/bin/node"].first(where: { FileManager.default.isExecutableFile(atPath: $0) }) else { return meldung("Node fehlt auf diesem Mac.") }
    let p = Process(); p.executableURL = URL(fileURLWithPath: node); p.arguments = [basis + "/server.mjs"]; p.currentDirectoryURL = URL(fileURLWithPath: basis)
    var u = ProcessInfo.processInfo.environment; u["MIT_APP"] = "1"; u["GEHEIM"] = geheim; u["PATH"] = NSHomeDirectory() + "/.local/bin:/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin"; p.environment = u
    p.standardInput = leitung; try? p.run(); server = p
  }
  func puls(_ f: @escaping (Bool) -> Void) {
    var r = URLRequest(url: URL(string: adresse + "/puls?s=" + geheim)!); r.timeoutInterval = 1
    URLSession.shared.dataTask(with: r) { d, _, _ in let ok = d.flatMap { String(data: $0, encoding: .utf8) }?.contains("lol-cockpit") ?? false; DispatchQueue.main.async { f(ok) } }.resume()
  }
  func warte(_ n: Int) { puls { ok in if ok { self.web.load(URLRequest(url: URL(string: adresse + "/start?s=" + geheim)!)) } else if n > 0 { DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) { self.warte(n - 1) } } else { self.meldung("Der Cockpit-Server startet nicht.") } } }
  func meldung(_ t: String) { let a = NSAlert(); a.messageText = t; a.informativeText = "Schreib Claude Code: „Das LoL Cockpit startet nicht“."; a.runModal() }
  func webView(_ w: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo, completionHandler c: @escaping ([URL]?) -> Void) { let o = NSOpenPanel(); o.canChooseFiles = true; o.allowsMultipleSelection = p.allowsMultipleSelection; o.beginSheetModal(for: fenster) { c($0 == .OK ? o.urls : nil) } }
  func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? { extern(a.request.url); return nil }
  func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler d: @escaping (WKNavigationActionPolicy) -> Void) { if let u = a.request.url, a.targetFrame?.isMainFrame ?? false, !u.absoluteString.hasPrefix(adresse + "/") { extern(u); return d(.cancel) }; d(.allow) }
  // Nur zum Testen: BILD=/pfad.png speichert einen Schnappschuss des Fensters
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) { if let z = ProcessInfo.processInfo.environment["BILD"] { DispatchQueue.main.asyncAfter(deadline: .now() + (Double(ProcessInfo.processInfo.environment["NACH"] ?? "") ?? 5)) { w.takeSnapshot(with: nil) { b, _ in if let t = b?.tiffRepresentation, let r = NSBitmapImageRep(data: t) { try? r.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: z)) } } } } }
  func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage t: String, initiatedByFrame f: WKFrameInfo, completionHandler c: @escaping (Bool) -> Void) { let a = NSAlert(); a.messageText = t; a.addButton(withTitle: "Ja"); a.addButton(withTitle: "Abbrechen"); a.beginSheetModal(for: fenster) { c($0 == .alertFirstButtonReturn) } }
  func extern(_ u: URL?) { if let u = u, u.scheme == "https" { NSWorkspace.shared.open(u) } }
  @objc func neuLaden() { puls { ok in if !ok { self.starte() }; self.warte(40) } }
  func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { true }
  // „Foto davon“: fotografiert nur den Ausschnitt mit der App, nie den Bildschirm.
  func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage, replyHandler f: @escaping (Any?, String?) -> Void) {
    guard m.frameInfo.isMainFrame, let r = m.body as? [String: Double], let x = r["x"], let y = r["y"], let b = r["b"], let h = r["h"] else { return f(nil, "ungültig") }
    let k = WKSnapshotConfiguration(); k.rect = CGRect(x: x, y: y, width: b, height: h)
    web.takeSnapshot(with: k) { i, _ in guard let t = i?.tiffRepresentation, let q = NSBitmapImageRep(data: t), let j = q.representation(using: .jpeg, properties: [.compressionFactor: 0.9]) else { return f(nil, "kein Bild") }; f("data:image/jpeg;base64," + j.base64EncodedString(), nil) }
  }
  func windowShouldClose(_ s: NSWindow) -> Bool { NSApp.terminate(nil); return false }
  func applicationShouldTerminate(_ s: NSApplication) -> NSApplication.TerminateReply {
    guard server?.isRunning ?? false else { return .terminateNow }
    var r = URLRequest(url: URL(string: adresse + "/puls?s=" + geheim)!); r.timeoutInterval = 1
    URLSession.shared.dataTask(with: r) { d, _, _ in let arbeitet = d.flatMap { String(data: $0, encoding: .utf8) }?.contains("arbeitet") ?? false
      DispatchQueue.main.async {
        if !arbeitet { return s.reply(toApplicationShouldTerminate: true) }
        let a = NSAlert(); a.messageText = "Claude arbeitet noch."; a.informativeText = "Wenn du jetzt schließt, hält der Auftrag an. Du kannst ihn später weitermachen."; a.addButton(withTitle: "Offen lassen"); a.addButton(withTitle: "Trotzdem schließen")
        s.reply(toApplicationShouldTerminate: a.runModal() == .alertSecondButtonReturn)
      } }.resume()
    return .terminateLater
  }
  func applicationWillTerminate(_ n: Notification) { server?.terminate() }
  func menue() {
    let m = NSMenu()
    func unter(_ t: String, _ e: [(String, Selector, String)]) { let i = NSMenuItem(), s = NSMenu(title: t); for x in e { s.addItem(NSMenuItem(title: x.0, action: x.1, keyEquivalent: x.2)) }; i.submenu = s; m.addItem(i) }
    unter("Cockpit", [("Ausblenden", #selector(NSApplication.hide(_:)), "h"), ("Beenden", #selector(NSApplication.terminate(_:)), "q")])
    unter("Bearbeiten", [("Widerrufen", Selector(("undo:")), "z"), ("Ausschneiden", #selector(NSText.cut(_:)), "x"), ("Kopieren", #selector(NSText.copy(_:)), "c"), ("Einsetzen", #selector(NSText.paste(_:)), "v"), ("Alles auswählen", #selector(NSText.selectAll(_:)), "a")])
    unter("Darstellung", [("Neu laden", #selector(neuLaden), "r"), ("Vollbild", #selector(NSWindow.toggleFullScreen(_:)), "f")])
    unter("Fenster", [("Im Dock ablegen", #selector(NSWindow.performMiniaturize(_:)), "m"), ("Schließen", #selector(NSWindow.performClose(_:)), "w")])
    NSApp.mainMenu = m
  }
}
let app = NSApplication.shared; let d = App(); app.delegate = d; app.setActivationPolicy(.regular); app.run()

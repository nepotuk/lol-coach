#!/bin/zsh
# Baut die Mac-App neu und legt sie nach ~/Applications
set -e
H=${0:A:h}; P=${H:h:h}; Z="${ZIEL:-$HOME/Applications/LoL Coach Cockpit.app}"; T=$(mktemp -d); A="$T/LoL Coach Cockpit.app"; mkdir -p "$A/Contents/MacOS" "$A/Contents/Resources" "$T/i.iconset" "$HOME/Applications"
cd "$P"; npm run build >/dev/null; cp -R dist "$A/Contents/Resources/web"
npx esbuild cockpit/server.ts --bundle --platform=node --format=esm --target=node20 --outfile="$A/Contents/Resources/server.mjs" --log-level=warning
mkdir "$A/Contents/Resources/werk"; cp cockpit/seite/index.html cockpit/seite/werk.css cockpit/seite/sammler.css "$A/Contents/Resources/werk/"; npx esbuild cockpit/seite/werk.tsx --bundle --minify --format=esm --target=safari16 --jsx=automatic --jsx-import-source=preact --outfile="$A/Contents/Resources/werk/werk.js" --log-level=warning
swiftc -O "$H/Cockpit.swift" -o "$A/Contents/MacOS/Cockpit"
for n in 16 32 128 256 512; do sips -z $n $n "$P/public/bilder/symbol-512.png" --out "$T/i.iconset/icon_${n}x${n}.png" >/dev/null; sips -z $((n*2)) $((n*2)) "$P/public/bilder/symbol-512.png" --out "$T/i.iconset/icon_${n}x${n}@2x.png" >/dev/null; done
iconutil -c icns "$T/i.iconset" -o "$A/Contents/Resources/symbol.icns"
cat > "$A/Contents/Info.plist" <<X
<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict>
<key>CFBundleDevelopmentRegion</key><string>de</string><key>CFBundleLocalizations</key><array><string>de</string></array><key>CFBundleName</key><string>Gankmaster Cockpit</string><key>CFBundleIdentifier</key><string>de.lolcoach.cockpit</string><key>CFBundleExecutable</key><string>Cockpit</string><key>CFBundleIconFile</key><string>symbol</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleShortVersionString</key><string>1.0</string><key>CFBundleVersion</key><string>1</string><key>LSMinimumSystemVersion</key><string>13.0</string><key>NSHighResolutionCapable</key><true/>
<key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict></dict></plist>
X
codesign --force --sign - "$A" 2>/dev/null; rsync -a --delete "$A/" "$Z/"; echo "fertig: $Z"

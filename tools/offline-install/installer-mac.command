#!/bin/sh
# Urtica OpenPlot: lager et lite program i «Programmer» i hjemmemappen, med ikon, og en snarvei på skrivebordet.
# Første gang: høyreklikk denne filen og velg «Åpne» (macOS spør fordi filen er lastet ned).
set -e
SRC="$(cd "$(dirname "$0")" && pwd)"
APP="$HOME/Applications/Urtica OpenPlot.app"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp "$SRC/urtica-openplot.html" "$SRC/urtica-openplot.icns" "$APP/Contents/Resources/"
cat > "$APP/Contents/MacOS/urtica-openplot" <<'LAUNCH'
#!/bin/sh
open "$(dirname "$0")/../Resources/urtica-openplot.html"
LAUNCH
chmod +x "$APP/Contents/MacOS/urtica-openplot"
cat > "$APP/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>Urtica OpenPlot</string>
  <key>CFBundleDisplayName</key><string>Urtica OpenPlot</string>
  <key>CFBundleIdentifier</key><string>design.urtica.openplot</string>
  <key>CFBundleExecutable</key><string>urtica-openplot</string>
  <key>CFBundleIconFile</key><string>urtica-openplot</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleVersion</key><string>1</string>
</dict>
</plist>
PLIST
touch "$APP"
ln -sfn "$APP" "$HOME/Desktop/Urtica OpenPlot"
echo "Ferdig: Urtica OpenPlot ligger i Programmer (i hjemmemappen) og på skrivebordet."
echo "Færdig: Urtica OpenPlot ligger i Programmer (i hjemmemappen) og på skrivebordet."
echo "Done: Urtica OpenPlot is in Applications (in your home folder) and on the desktop."

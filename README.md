<p align="center"><img src="assets/icon/urtica-openplot-256.png" alt="Ikonet til Urtica OpenPlot" width="128"> <img src="assets/urtica-design-logo.png" alt="Urtica design" width="180"></p>

# Urtica OpenPlot

Et program i nettleseren som lager plotteklare SVG-filer for penplottere, i  millimeter
(1 SVG-enhet = 1 mm). Det er laget for iDraw med Inkscape, men filene passer for de fleste plottere
som tar SVG (AxiDraw, NextDraw, iDraw og vinylkuttere som Silhoette Cameo 1-5, Cricut og Scanncut og lignende CNC-maskiner). Programmet er på norsk, dansk, engelsk, svensk og tysk.

*Laget av Urtica design med Claude.*

[English summary below](#english-summary)

## Innhold

- [Hva programmet gjør](#hva-programmet-gjør)
- [Bruk på nett](#bruk-på-nett)
- [Bruk uten nett (offline-versjon)](#bruk-uten-nett-offline-versjon)
- [Kjøre koden lokalt](#kjøre-koden-lokalt)
- [Plotte med iDraw og Inkscape](#plotte-med-idraw-og-inkscape)
- [Personvern](#personvern)
- [Tilbakemelding](#tilbakemelding)
- [Kilder, kreditering og lisenser](#kilder-kreditering-og-lisenser)
- [For utviklere](#for-utviklere)
- [English summary](#english-summary)

## Hva programmet gjør

- **118 algoritmer i 20 grupper og 8 områder:** matematiske kurver, tegnemaskiner og pendler, geometriske mønstre og
  fliser (blant annet Schotter, Truchet, keltiske knuter og labyrinter), optiske effekter, støy og flyt,
  vekst og naturprosesser, naturmønstre (treverk, blader, skjell, stein, vann og mer), fysikk, 3D-former, bilde til strek (konturer, skravering, punkter, én
  sammenhengende linje, sammenhengende skisse der hver farge er én linje), kart og stjernehimmel fra ekte data (blant annet verdenskart, orienteringskart,
  sjøkart, relieffkart, elver og «by i sirkel»), fiktive verdener, pensel og maling, tekst og lyd
  (også kalender og puslespill), og en eksperimentell gruppe for andre makerspace-maskiner.
- **Bilde til tegning:** last opp et foto eller en tegning. Knappen «Foreslå innstillinger» tilpasser
  algoritmen til bildet.
- **Felles verktøy for alle algoritmer:** former og maler, fyll og skravering, forstyrrelser og avrundede
  hjørner, rammer og registreringsmerker, signatur, flere kopier på ett ark, utstillingsoppsett,
  harmoniske proporsjoner (det gylne snitt og 12 andre regler) og fargehjelp.
- **Skrift og brev:** énstreksskrifter for plotter, hvilken som helst skriftfil (TTF, OTF, WOFF) med kant
  rundt bokstavene og fyll etter valg, egen håndskrift som du tegner selv (enkeltbokstaver eller
  sammenhengende), og maler for brev, kort og konvolutt med flettefelt ({dato}, {mottaker}, {avsender})
  og tekstutkast som huskes.
- **Pensel og maling:** dyppekar på arket, vannkar, pause før hvert lag, «Mal fra bilde» og
  «Maling etter tall» med fargenøkkel og blandingsråd.
- **Simulering av plottet:** se pennen tegne i riktig rekkefølge og fart, med luftbevegelser, blekk etter
  penntype, rekkefølgen i farger og et varmekart over steder der pennen går over samme sted flere ganger.
- **Veiledning som PDF:** hele brukerveiledningen på norsk, dansk, engelsk, svensk og tysk under «Veiledning (PDF)» i panelet
  (assets/guide). PDF-ene ligger også i mappen «veiledning» i offline-zip-filen.
- **Plotter-optimalisering:** færre penneløft, kortere vei mellom strekene, sammenslåing av linjer og
  færre noder.
- **Eksport:** SVG med Inkscape-lag, PDF med innstillinger, PNG, og filer for laserkutter, vinylkutter
  (også Silhouette Cameo), CNC og brodermaskin.
- **Designnavn og versjoner:** navnet du gir designet, brukes i alle filnavn, sammen med algoritmen og et automatisk versjonsnummer
  (v01, v02 …). Innstillingene for hver versjon kan hentes fram igjen.
- **Deling:** en kort innstillingskode, delingslenke og QR-kode gjenskaper et design.
- **Terning og seed:** tilfeldige, men harmoniske varianter som kan gjenskapes.

## Bruk på nett

Programmet er en vanlig nettside og ligger på
<https://urticadesign.github.io/Urtica_OpenPlot/>.

### Installer som app

Fra adressen over kan programmet installeres som app med eget ikon (en installerbar nett-app, PWA).
Etter første oppstart virker det uten nett. Ingen konto, ingen sporing, og ingenting sendes noe sted.

- **iPhone og iPad (Safari):** Del-knappen › «Legg til på Hjem-skjerm».
- **Android (Chrome):** «📲 Installer» i appen, eller menyen ⋮ › «Installer app».
- **Windows, macOS og Linux (Chrome eller Edge):** «📲 Installer» i appen, eller ikonet i adressefeltet.
- **Mac (Safari 17+):** Arkiv › «Legg til i Dock».
- **Windows (Firefox):** knappen «Legg til fane på oppgavelinjen» i adressefeltet.
- **Firefox på Mac og Linux** kan ikke installere nett-apper; bruk offline-filen (se under).

For utviklere: `sw.js` lages av `node tools/build-sw.mjs` og må lages på nytt etter hver endring i koden
(testen `tests/sw.test.js` sier fra). Alt som sendes til `main`, blir publisert på adressen over.

Det virker i Chrome, Edge, Firefox og Safari, på datamaskin (Windows, macOS og Linux), iPad og mobil.
Bildene og innstillingene dine blir på din egen maskin; de sendes ikke til noen server.

## Bruk uten nett (offline-versjon)

Hele programmet finnes i én fil: [`offline/urtica-openplot.html`](offline/urtica-openplot.html)
(omtrent 5 MB). Den kan også lastes ned fra seksjonen «Bruk uten nett» i selve programmet.

Med ikon på skrivebordet: last ned [`offline/urtica-openplot-offline.zip`](offline/urtica-openplot-offline.zip),
pakk den ut og kjør installasjonsfilen for maskinen din (`installer-windows.bat`, `installer-mac.command`
eller `sh installer-linux.sh`). Den kopierer bare programmet og ikonet til din egen brukermappe, lager
et ikon på skrivebordet og i programmenyen, og krever ikke administrator. Se `LES-MEG.txt` i zip-filen.

1. Last ned filen og lagre den, for eksempel i mappen *Dokumenter* eller *Nedlastinger*.
2. Åpne den med et dobbeltklikk. Den åpnes i nettleseren, uten internett.

| System | Slik åpnes filen |
|---|---|
| **Windows** | Dobbeltklikk, eller høyreklikk → *Åpne med* → Chrome, Edge eller Firefox. |
| **macOS** | Dobbeltklikk, eller høyreklikk → *Åpne med* → Safari, Chrome eller Firefox. |
| **Linux** | Dobbeltklikk i filbehandleren, eller høyreklikk → *Åpne med* → Firefox eller Chromium. Fra terminalen: `xdg-open urtica-openplot.html`, eller `firefox urtica-openplot.html`. |

Tips for Linux: Firefox og Chromium installert som *Snap* eller *Flatpak* kan bare åpne filer i
hjemmemappen. Lagre derfor filen et sted under `~/` (for eksempel `~/Nedlastinger`), ikke i `/tmp` eller
på en ekstern disk.

Det som trenger nett også i offline-versjonen: kartdata fra OpenStreetMap og høydedata, stedssøk og
demobildet. Alt annet virker uten nett. Når en ny versjon kommer, last ned filen på nytt.

## Kjøre koden lokalt

Koden har ingen byggesteg: bare HTML, CSS og ES-moduler. Den må serveres over HTTP, fordi
ES-moduler ikke lastes fra `file://` (offline-filen over er unntaket).

```bash
git clone https://github.com/UrticaDesign/Urtica_OpenPlot.git
cd Urtica_OpenPlot
python3 -m http.server 8000
# åpne http://localhost:8000 i nettleseren
```

Dette virker likt på Windows (bruk `py -m http.server 8000` hvis `python3` mangler), macOS og Linux.
VS Code-utvidelsen Live Server virker også.

## Plotte med iDraw og Inkscape

1. Trykk **Eksporter SVG**. Filnavnet følger malen under Eksport (algoritme, type, format, seed, dato og mer). Algoritmen er alltid med, og et filnavn limt inn i søket over listen finner den igjen.
2. Åpne filen i Inkscape. Dokumentet har riktig størrelse i mm, og strekene er allerede klippet mot margen.
3. Hvert pennelag er et eget Inkscape-lag med et nummer først i navnet (`1 Lag 1`, `2 Lag 2` …). I
   iDraw-utvidelsen velges plotting per lag: skriv inn nummeret, bytt penn og plott neste lag på samme ark.
4. Alle innstillinger ligger lagret i SVG-filen (`<metadata>`), så et verk kan gjenskapes. PDF-en med
   innstillinger har også en kort innstillingskode.

Hurtigtaster: `R` gir ny seed, `S` laster ned SVG.

## Personvern

Programmet har ingen innlogging, ingen sporing og ingen informasjonskapsler. Bilder, lyd, skriftfiler,
håndskrift, tekstutkast og innstillinger behandles og lagres bare i nettleseren. Kartsøk sendes til OpenStreetMap sine tjenester (Nominatim og Overpass) bare
når du selv trykker på søk eller henting. Seksjonen «Personvern og nettvett» i programmet forklarer mer.

## Tilbakemelding

Ros, feil og ønsker kan sendes til **urticaopenplot@gmail.com**, eller via «Tilbakemelding» i programmet
(Hjelp og program), som fyller ut e-posten med innstillingskoden. Feedback in English or Danish is welcome too.

## Kilder, kreditering og lisenser

Alle algoritmer er skrevet på nytt i dette prosjektet. Kunstnerne, forskerne og verkene de bygger på er
kreditert med lenker under «Takk og kilder» i programmet og i [`generators/credits.js`](generators/credits.js).
Data og kode fra andre (p5.js, OpenStreetMap, høydedata, stjernedata, QR-kode og mer) står med lisens i
[`LICENSES/README.md`](LICENSES/README.md).

**Lisens for dette prosjektet:** [GNU General Public License v3.0](LICENSE) © 2026 Urtica design. Koden kan
brukes, endres og deles fritt, også kommersielt, men den som deler en endret versjon, må også dele kildekoden
under samme lisens. Data og kode fra andre
har sine egne lisenser, se over. Logoen «Urtica design» og ikonet til Urtica OpenPlot er ikke en del av GPL-lisensen. Tegningene du lager
med programmet, er dine.

## For utviklere

### Struktur

```
index.html, style.css, sketch.js   Brukergrensesnitt og p5.js-forhåndsvisning
core/          Motoren, uten DOM: pipeline, optimalisering, SVG/PDF-eksport, bilde, kart, fyll, former,
               effekter, språk (i18n), Web Worker og mer
generators/    Én fil per algoritme + index.js (register), catalog.js (grupper, navn) og credits.js
i18n/          Oversettelser: keys.js (norsk), da.js, en.js, sv.js og de.js i samme rekkefølge, og nb.js
               (norske navn på korte valgkoder)
assets/        Logo, demobilde, kartdata og veiledningen som PDF
docs/guide/    Kildeteksten til veiledningen, én fil per språk, med skjermbilder og eksempelbilder
vendor/        Små tredjepartsfiler (QR-kode, MIT)
offline/       Den ferdige offline-filen
tools/         build-offline.mjs lager offline-filen, build-guide.mjs lager veiledningen
tests/         Enhetstester (node --test)
```

### Legge til en algoritme

Lag en fil i `generators/` som eksporterer `meta` (id, navn og parametere) og `generate(ctx)`, og
registrer den i `generators/index.js` og `generators/catalog.js`. Generatoren skal være ren JavaScript uten
p5.js eller DOM, og bruke `ctx.rng` og `ctx.noise` (aldri `Math.random()`), så seed virker. Den returnerer:

```js
[{ layerIndex: 0, color: '#000', name: 'Kontur', polylines: [[[x, y], [x, y], ...], ...] }]
```

Panelet bygges automatisk fra `meta.params`. Ny tekst i grensesnittet må få oversettelse på alle fem
språk: legg den norske teksten sist i `i18n/keys.js`, og oversettelsene sist i `i18n/da.js`, `i18n/en.js`,
`i18n/sv.js` og `i18n/de.js`. Tall og navn som skifter, skrives som `#`. `npm test` stopper hvis en tekst
mangler på ett av språkene. Legg kilden til i `generators/credits.js`.

### Tester

```bash
npm test          # eller: node --test tests/*.test.js
```

### Veiledningen

Teksten ligger i `docs/guide/<språk>.md`. Endres en funksjon, oppdateres teksten på alle språkene samtidig;
testen `tests/guide.test.js` sier fra hvis de ikke har samme oppbygning. Navn på knapper skrives på norsk som
`[[Eksporter SVG]]` og algoritmer som `[[gen:joyPlot]]`, og hentes på riktig språk fra `i18n/`.

```bash
pip install pypdf pikepdf                               # og Playwright med Chromium
node tools/build-guide-images.mjs   # ved nye algoritmer eller nytt utseende
node tools/build-guide.mjs                              # PDF-ene i assets/guide
node tools/build-sw.mjs                                 # til slutt, som ved alle endringer
```

### Wikien

Sidene i wikien lages fra `docs/guide/<språk>.md` og startsidene i `docs/wiki`. Endringer gjøres der, ikke i wikien.
Jobben `.github/workflows/wiki.yml` legger dem ut når de er på `main`. For å se sidene før det:

```bash
mkdir ../wiki
node tools/build-wiki.mjs ../wiki
```

### Bygge offline-filen

```bash
npm install --no-save esbuild
ESBUILD_MODULE=node_modules/esbuild/lib/main.js node tools/build-offline.mjs
```

## English summary

**Urtica OpenPlot** is a browser app that makes plot-ready SVG files for pen plotters in real
millimetres. It has 118 algorithms in 20 groups and 8 areas (mathematical curves, drawing machines, tiles and Celtic
knots, op art, flow fields, growth, 3D, image to line art (including a connected sketch where each colour is one line), maps from real data (world, orienteering, sea charts, relief, rivers, city in a circle) and star maps, calendars and jigsaw puzzles, brush and
paint, text and sound) and shared tools for shapes, fills, stroke effects, frames, proportions and colour.
The interface is in Norwegian, Danish and English (🌐 menu at the top).

- **Online:** <https://urticadesign.github.io/Urtica_OpenPlot/>.
- **Offline:** download [`offline/urtica-openplot.html`](offline/urtica-openplot.html) and open it
  in a browser on Windows, macOS or Linux (on Linux: `xdg-open urtica-openplot.html`; Snap/Flatpak
  browsers can only open files in your home folder). For a desktop icon, download
  [`offline/urtica-openplot-offline.zip`](offline/urtica-openplot-offline.zip) and run the installer for your system.
- **Run the code:** `python3 -m http.server 8000` in the repository, then open <http://localhost:8000>.
- **Privacy:** everything runs in your browser; nothing is uploaded.
- **Credits:** every artist, paper and data source is credited with links in the app and in
  [`LICENSES/README.md`](LICENSES/README.md).
- **License:** [GNU GPL v3.0](LICENSE) © 2026 Urtica design (the Urtica design logo and the Urtica OpenPlot icon are not covered). Third-party data
  and code keep their own licenses. The drawings you make are yours.

*Made by Urtica design.*

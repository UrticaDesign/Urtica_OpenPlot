# Penplotter SVG-generator

Nettleserbasert generator for penplotter-kunst i p5.js. Den lager plotteklare SVG-filer i ekte
millimeter (1 SVG-enhet = 1 mm) for A5, A4 og A3. Det er ingen byggesteg: bare HTML, CSS og
native ES-moduler.

## Kjøre lokalt

```bash
python3 -m http.server 8000
# åpne http://localhost:8000
```

VS Code Live Server fungerer også. Filen må serveres over HTTP fordi ES-moduler ikke lastes fra `file://`.

## Plotte med iDraw og Inkscape

1. Trykk **Eksporter SVG** (eller tasten `S`). Filnavnet blir `{generator}_{format}_{orientering}_seed{seed}.svg`.
2. Åpne filen i Inkscape. Dokumentet har riktig mm-størrelse, og linjene er allerede klippet mot margen.
3. Hvert pennelag er et eget Inkscape-lag med et nummer først i navnet (`1 Lag 1`, `2 Lag 2` …).
   I iDraw-utvidelsen kan du velge plotting per lag og skrive inn nummeret, bytte penn og
   plotte neste lag på samme ark.
4. Alle innstillinger, seed og parametere ligger lagret i `<metadata>` i SVG-filen, så et verk kan gjenskapes.

## Hurtigtaster

- `R`: ny tilfeldig seed
- `S`: last ned SVG

## Struktur

```
index.html, style.css, sketch.js   UI og p5.js-forhåndsvisning (instansmodus)
core/prng.js          Mulberry32, deterministisk
core/noise.js         Ren-JS Simplex/Perlin + fBm/ridged/billow
core/paper.js         A5/A4/A3, orientering, marger
core/clipper.js       Cohen-Sutherland-klipping mot marg
core/optimizer.js     Deduplisering, linjesammenslåing, nearest neighbor-sortering, statistikk
core/spatialHash.js   Romlig hash for nabosøk
core/pipeline.js      generer -> klipp -> optimaliser -> statistikk (DOM-fri, klar for Web Worker)
core/svgExporter.js   Ren mm-SVG med Inkscape-lag
core/settings.js      Skjema for globale innstillinger
core/imageSampler.js  Bildemotor: utsnitt, tone, blur/skarphet, gradient, kanter (Sobel/DoG), CMYK, blekkbuffer
core/imageFilters.js  Rene bildefiltre (DOM-fri)
core/imageLoader.js   Dekoder opplastede bilder til rå piksler (hovedtråden) + demobilde
core/worker.js        Web Worker som kjører pipelinen; core/workerClient.js styrer jobber og avbrudd
core/download.js      Nedlasting lokalt og i Claude-artifact
core/pdfExporter.js   PDF uten bibliotek: vektortegning + innstillinger og bildebeskrivelse
core/presetManager.js Lagrede oppsett (localStorage) og import/eksport som JSON eller fra app-SVG
core/frame.js         Ramme rundt motivet
core/hatching.js      Skravering, konturfølgende strøk, skribling, lange linjer
core/marchingSquares.js Isolinjer med sammenkobling (delt motor for konturer/topografi)
core/edgeTrace.js     Kantdeteksjon, Zhang-Suen-tynning og sporing til polylinjer
core/polyline.js      Chaikin, RDP-forenkling, resampling, tangenter
core/centerline.js    Midtlinje-vektorisering: skjelett -> graf, nøyaktige kryss/T-punkter, skarpe hjørner, glipper
core/lineInk.js       Rens av strektegninger: papirtone, fargede flater, flater vs. streker, hysterese-terskel
core/imageEraser.js   Viskelær-maske for bildet (visket område blir hvitt før generatorene)
core/ranges.js        Utvidede slider-spenn (verdier utenfor kan skrives inn ved å trykke på tallet)
assets/               Demobildet (ammonitt-gravyr)
generators/           Joy Plot, Flow Field, Schotter, Foto-til-skisse, Vektorisering, Midtlinje-vektorisering,
                      SquiggleCam (+ register i index.js)
tests/                Enhetstester (node --test)
```

## Legge til en generator

Lag en fil i `generators/` som eksporterer `meta` (id, navn, kategori og parametere) og
`generate(ctx)`, og registrer den i `generators/index.js`. Generatoren skal være ren JavaScript
uten p5.js eller DOM, og bare bruke `ctx.rng` og `ctx.noise` (aldri `Math.random()`). Den skal returnere:

```js
[{ layerIndex: 0, color: '#000', name: 'Kontur', polylines: [[[x, y], [x, y], ...], ...] }]
```

Parameter-UI-et bygges automatisk fra `meta.params`. Sett `meta.usesImage: true` for bildegeneratorer:
da får `ctx.imageSampler` bildemotoren, og bildepanelet vises. Kall `ctx.progress(0..1)` i lange løkker
for å oppdatere fremdriftslinjen.

## Tester

```bash
node --test tests/*.test.js
```

## Status

- **Steg 1 (ferdig):** kjerne, optimalisering, SVG-eksport og tre generatorer.
- **Steg 2 (ferdig):** bildemotor (`core/imageSampler.js`, `core/imageFilters.js`), bildeopplasting med demobilde,
  Web Worker (`core/worker.js`) med fremdriftslinje og «Avbryt», og SquiggleCam som første bildegenerator.
- **Steg 3 (pågår):** Foto-til-skisse (`generators/photoSketch.js`), ett pass om gangen.
  Konturpass og skyggepass er ferdige (`core/edgeTrace.js`, `core/hatching.js`): kanter med overshoot,
  brudd og wobble, og skygger som kryss-skravering, konturfølgende strøk, skribling eller lange linjer. Detaljpass kommer.
- **Ekstra (ferdig):** ramme, PDF, beskjæring (med lås), lagrede oppsett, vektorisering, midtlinje-vektorisering
  med bildetyper (ren strektegning, bokside, fargelagt, gravyr, manuskript), lagstabel (flere generatorer oppå
  hverandre, hvert med egne innstillinger og egne Inkscape-lag), viskelær, zoom/flytting av visning og bilde,
  «Fjern bakgrunn», invertering til hvit penn på sort papir, unike filnavn med tidsstempel.
- **Steg 4:** ny prioritering av resten av katalogen.


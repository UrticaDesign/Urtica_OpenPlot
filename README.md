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
generators/           Joy Plot, Flow Field, Schotter (+ register i index.js)
tests/                Enhetstester (node --test)
```

## Legge til en generator

Lag en fil i `generators/` som eksporterer `meta` (id, navn, kategori og parametere) og
`generate(ctx)`, og registrer den i `generators/index.js`. Generatoren skal være ren JavaScript
uten p5.js eller DOM, og bare bruke `ctx.rng` og `ctx.noise` (aldri `Math.random()`). Den skal returnere:

```js
[{ layerIndex: 0, color: '#000', name: 'Kontur', polylines: [[[x, y], [x, y], ...], ...] }]
```

Parameter-UI-et bygges automatisk fra `meta.params`.

## Tester

```bash
node --test tests/*.test.js
```

## Status

- **Steg 1 (ferdig):** kjerne, optimalisering, SVG-eksport og tre generatorer.
- **Steg 2:** bildemotor (`core/imageSampler.js`) og Web Worker med fremdrift og avbryt.
- **Steg 3:** Foto-til-skisse, ett pass om gangen: kontur, skygge, detalj/fokus.
- **Steg 4:** ny prioritering av resten av katalogen.


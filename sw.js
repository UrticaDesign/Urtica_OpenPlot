// Laget av tools/build-sw.mjs. Ikke rediger for hånd.
// Tjenestearbeider for Urtica OpenPlot som installert nett-app: lagrer programfilene i nettleseren,
// så appen starter og virker uten nett. Ingenting sendes noe sted; filene hentes bare fra der appen ligger.
const VERSION = '9c9b3b2f4e5d';
const CACHE = 'urtica-openplot-' + VERSION;
const RUNTIME = 'urtica-openplot-data';
// Veiledningen (PDF) ligger i et eget lager og hentes bare på nytt når den er endret
const GUIDE = 'urtica-openplot-guide-d4074ce9942c';
const GUIDES = ["assets/guide/veiledning-nb.pdf",
  "assets/guide/vejledning-da.pdf",
  "assets/guide/guide-en.pdf",
  "assets/guide/vagledning-sv.pdf",
  "assets/guide/anleitung-de.pdf"];
const FILES = ["./",
  "index.html",
  "style.css",
  "sketch.js",
  "feedback.config.js",
  "manifest.webmanifest",
  "LICENSE",
  "core/audioLoader.js",
  "core/audioSampler.js",
  "core/basicFields.js",
  "core/beetleTracks.js",
  "core/boneShade.js",
  "core/bulbCut.js",
  "core/centerline.js",
  "core/clipper.js",
  "core/cobbles.js",
  "core/colorHelp.js",
  "core/colorWheel.js",
  "core/cones.js",
  "core/convex.js",
  "core/crackNet.js",
  "core/customShape.js",
  "core/cutDemo.js",
  "core/delaunay.js",
  "core/demTools.js",
  "core/designVersions.js",
  "core/download.js",
  "core/echinoParts.js",
  "core/echoRings.js",
  "core/edgeTrace.js",
  "core/elevation.js",
  "core/endgrainDemo.js",
  "core/exhibit.js",
  "core/exporters.js",
  "core/feathers.js",
  "core/fillEngine.js",
  "core/fold.js",
  "core/fontOutline.js",
  "core/frame.js",
  "core/geoProjection.js",
  "core/globalFill.js",
  "core/glyphText.js",
  "core/gridSpots.js",
  "core/harmonize.js",
  "core/harmony.js",
  "core/hatching.js",
  "core/heightField.js",
  "core/i18n.js",
  "core/i18nDom.js",
  "core/imageAnalysis.js",
  "core/imageColors.js",
  "core/imageEraser.js",
  "core/imageFilters.js",
  "core/imageLoader.js",
  "core/imagePalette.js",
  "core/imageSampler.js",
  "core/imageShading.js",
  "core/imageStore.js",
  "core/keyProfiles.js",
  "core/knotFill.js",
  "core/layerDistribution.js",
  "core/leafDemo.js",
  "core/leafVeins.js",
  "core/lichens.js",
  "core/light.js",
  "core/lineEraser.js",
  "core/lineInk.js",
  "core/localData.js",
  "core/longGrain.js",
  "core/lsystem.js",
  "core/machine.js",
  "core/makerspace.js",
  "core/mapContext.js",
  "core/mapFetcher.js",
  "core/mapGeometry.js",
  "core/mapPresets.js",
  "core/marbling.js",
  "core/marchingSquares.js",
  "core/mesh3d.js",
  "core/moduleName.js",
  "core/naturalDemo.js",
  "core/naturePattern.js",
  "core/noise.js",
  "core/optimizer.js",
  "core/osmData.js",
  "core/overlap.js",
  "core/ownFill.js",
  "core/paintSegment.js",
  "core/paper.js",
  "core/pdfExporter.js",
  "core/penProfile.js",
  "core/penRoute.js",
  "core/penSets.js",
  "core/penTypes.js",
  "core/photoBands.js",
  "core/photoCells.js",
  "core/photoDialog.js",
  "core/photoLines.js",
  "core/photoPart.js",
  "core/photoPlace.js",
  "core/photoSurface.js",
  "core/pipeline.js",
  "core/plank.js",
  "core/plankDemo.js",
  "core/plotExtras.js",
  "core/plotSim.js",
  "core/pngDpi.js",
  "core/polyline.js",
  "core/preciseLines.js",
  "core/presetManager.js",
  "core/prng.js",
  "core/proportions.js",
  "core/ranges.js",
  "core/raster.js",
  "core/relevance.js",
  "core/relief.js",
  "core/ringTrace.js",
  "core/rock.js",
  "core/safePreset.js",
  "core/safeSvg.js",
  "core/seaStars.js",
  "core/seaUrchins.js",
  "core/seedDemo.js",
  "core/seedHeads.js",
  "core/series.js",
  "core/settings.js",
  "core/shade.js",
  "core/shapePieces.js",
  "core/shapes.js",
  "core/shareCode.js",
  "core/shells.js",
  "core/signature.js",
  "core/skeletonBones.js",
  "core/skeletons.js",
  "core/skewDemo.js",
  "core/spatialHash.js",
  "core/spiderWeb.js",
  "core/splitPhoto.js",
  "core/splitPlot.js",
  "core/starCatalog.js",
  "core/starData.js",
  "core/starts.js",
  "core/stipple.js",
  "core/stoneSlab.js",
  "core/straighten.js",
  "core/strokeEffects.js",
  "core/strokeFont.js",
  "core/surface3d.js",
  "core/surfaceDemo.js",
  "core/svgExporter.js",
  "core/symmetry.js",
  "core/themes.js",
  "core/tiles.js",
  "core/toneBrush.js",
  "core/toneControls.js",
  "core/toneShading.js",
  "core/treeDemo.js",
  "core/treeFiction.js",
  "core/treeGrow.js",
  "core/treePhoto.js",
  "core/tsp.js",
  "core/tube.js",
  "core/uiLevel.js",
  "core/vectorImport.js",
  "core/veinPhoto.js",
  "core/version.js",
  "core/water.js",
  "core/waveModulation.js",
  "core/webDemo.js",
  "core/webPhoto.js",
  "core/woodDetails.js",
  "core/woodFiction.js",
  "core/woodGrain.js",
  "core/worker.js",
  "core/workerClient.js",
  "core/worldData.js",
  "core/zip.js",
  "generators/about.js",
  "generators/attractors.js",
  "generators/audioWave.js",
  "generators/beetleTracks.js",
  "generators/boids.js",
  "generators/brushDabs.js",
  "generators/brushStrokes.js",
  "generators/bulbCut.js",
  "generators/calendar.js",
  "generators/catalog.js",
  "generators/cellularAutomaton.js",
  "generators/celticKnot.js",
  "generators/centerline.js",
  "generators/chaosPendulum.js",
  "generators/chladni.js",
  "generators/circleMap.js",
  "generators/circlePacking.js",
  "generators/cityMap.js",
  "generators/coastline.js",
  "generators/cobbles.js",
  "generators/colorLayer.js",
  "generators/concentricRings.js",
  "generators/cones.js",
  "generators/connectedSketch.js",
  "generators/cracks.js",
  "generators/credits.js",
  "generators/crossHatching.js",
  "generators/crossStitch.js",
  "generators/cycloidMachine.js",
  "generators/differentialGrowth.js",
  "generators/dla.js",
  "generators/enso.js",
  "generators/epicycles.js",
  "generators/fantasyMap.js",
  "generators/feathers.js",
  "generators/fieldLines.js",
  "generators/figureGround.js",
  "generators/flowField.js",
  "generators/flowHatching.js",
  "generators/fractals.js",
  "generators/gpxTrack.js",
  "generators/greedyLines.js",
  "generators/guilloche.js",
  "generators/halftone.js",
  "generators/harmonograph.js",
  "generators/imageFlow.js",
  "generators/imageTopography.js",
  "generators/index.js",
  "generators/isometric.js",
  "generators/jigsaw.js",
  "generators/joyPlot.js",
  "generators/lSystem.js",
  "generators/landscape.js",
  "generators/leafVeins.js",
  "generators/lichen.js",
  "generators/lissajous.js",
  "generators/lowPoly.js",
  "generators/mapFromImage.js",
  "generators/mathCurves.js",
  "generators/maze.js",
  "generators/meshModel.js",
  "generators/metroMap.js",
  "generators/modularCircle.js",
  "generators/moduleIndex.js",
  "generators/moire.js",
  "generators/mondrian.js",
  "generators/morseCode.js",
  "generators/noiseTopo.js",
  "generators/opArt.js",
  "generators/orienteeringMap.js",
  "generators/paintByNumber.js",
  "generators/paintFromImage.js",
  "generators/penTest.js",
  "generators/photoSketch.js",
  "generators/phyllotaxis.js",
  "generators/physarum.js",
  "generators/pintograph.js",
  "generators/preciseLines.js",
  "generators/reactionDiffusion.js",
  "generators/reliefMap.js",
  "generators/rhythm.js",
  "generators/riverMap.js",
  "generators/sandLines.js",
  "generators/schotter.js",
  "generators/scribbleSketch.js",
  "generators/seaChart.js",
  "generators/seaUrchins.js",
  "generators/seedHeads.js",
  "generators/shells.js",
  "generators/shortStrokes.js",
  "generators/skeletons.js",
  "generators/skyline.js",
  "generators/spaceColonization.js",
  "generators/spaceFilling.js",
  "generators/spiderWeb.js",
  "generators/spiralPortrait.js",
  "generators/spirograph.js",
  "generators/squiggleCam.js",
  "generators/starMap.js",
  "generators/stippling.js",
  "generators/stone.js",
  "generators/streetMap.js",
  "generators/stringArt.js",
  "generators/substrate.js",
  "generators/suminagashi.js",
  "generators/tenPrint.js",
  "generators/terrainJoy.js",
  "generators/tessellation.js",
  "generators/textFrame.js",
  "generators/topoContours.js",
  "generators/torusKnot.js",
  "generators/treeCrown.js",
  "generators/truchet.js",
  "generators/tspArt.js",
  "generators/vectorImport.js",
  "generators/vectorize.js",
  "generators/voronoi.js",
  "generators/water.js",
  "generators/watercolorWash.js",
  "generators/wireframe3d.js",
  "generators/wood.js",
  "generators/woodPhoto.js",
  "generators/worldMap.js",
  "i18n/da.js",
  "i18n/de.js",
  "i18n/en.js",
  "i18n/keys.js",
  "i18n/nb.js",
  "i18n/sv.js",
  "vendor/opentype.mjs",
  "vendor/p5.min.js",
  "vendor/qrcode.mjs",
  "assets/icon/urtica-openplot-180.png",
  "assets/icon/urtica-openplot-192.png",
  "assets/icon/urtica-openplot-256.png",
  "assets/icon/urtica-openplot-32.png",
  "assets/icon/urtica-openplot-512.png",
  "assets/icon/urtica-openplot.ico",
  "assets/urtica-design-logo.png",
  "assets/demo-ammonite.jpg"];

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const c = await caches.open(CACHE);
      // Hver fil hentes med ?v=versjon og cache: 'reload', så verken nettleseren eller GitHub Pages sitt
      // mellomlager kan gi en eldre fil. Da er alle filene garantert fra samme utgave.
      await Promise.all(
        FILES.map(async (f) => {
          const res = await fetch(new Request(f + (f.includes('?') ? '&' : '?') + 'v=' + VERSION, { cache: 'reload' }));
          if (!res.ok) throw new Error(f + ': ' + res.status);
          await c.put(f, res);
        })
      );
      // Mangler en PDF, installeres appen likevel. Den hentes da fra nettet når den trengs
      const g = await caches.open(GUIDE);
      await Promise.all(
        GUIDES.map(async (f) => {
          try {
            if (await g.match(f)) return;
            const res = await fetch(new Request(f + '?v=d4074ce9942c', { cache: 'reload' }));
            if (res.ok) await g.put(f, res);
          } catch {
            /* hentes neste gang */
          }
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k.startsWith('urtica-openplot-') && k !== CACHE && k !== RUNTIME && k !== GUIDE) await caches.delete(k);
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'version') e.source?.postMessage({ type: 'version', version: VERSION });
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  if (!same) return;
  // version.json brukes til å se etter nye utgaver og skal alltid hentes fra nettet
  if (same && url.pathname.endsWith('/version.json')) return;
  e.respondWith(
    (async () => {
      // Programfilene fra denne utgavens lager først, så eventuelle data hentet underveis
      const opts = { ignoreSearch: same && (req.mode === 'navigate' || url.searchParams.has('v')) };
      const hit = (await (await caches.open(CACHE)).match(req, opts)) || (await (await caches.open(GUIDE)).match(req)) || (await (await caches.open(RUNTIME)).match(req));
      if (hit) return hit;
      try {
        const res = await fetch(req);
        // Kartdata og andre filer som hentes ved bruk, lagres også, så de virker uten nett neste gang
        if (res.ok && same) (await caches.open(url.pathname.includes('/assets/guide/') ? GUIDE : RUNTIME)).put(req, res.clone());
        return res;
      } catch (err) {
        if (req.mode === 'navigate') return (await caches.match('./')) || Response.error();
        throw err;
      }
    })()
  );
});

// generators/index.js
// Register over alle generatorer. Nye generatorer legges til her.

import { NAMES } from './catalog.js';
import * as joyPlot from './joyPlot.js';
import * as flowField from './flowField.js';
import * as brushStrokes from './brushStrokes.js';
import * as enso from './enso.js';
import * as watercolorWash from './watercolorWash.js';
import * as brushDabs from './brushDabs.js';
import * as mathCurves from './mathCurves.js';
import * as modularCircle from './modularCircle.js';
import * as fractals from './fractals.js';
import * as torusKnot from './torusKnot.js';
import * as maze from './maze.js';
import * as cellularAutomaton from './cellularAutomaton.js';
import * as crossStitch from './crossStitch.js';
import * as substrate from './substrate.js';
import * as physarum from './physarum.js';
import * as dla from './dla.js';
import * as phyllotaxis from './phyllotaxis.js';
import * as boids from './boids.js';
import * as sandLines from './sandLines.js';
import * as schotter from './schotter.js';
import * as squiggleCam from './squiggleCam.js';
import * as photoSketch from './photoSketch.js';
import * as vectorize from './vectorize.js';
import * as centerline from './centerline.js';
import * as mapFromImage from './mapFromImage.js';
import * as paintFromImage from './paintFromImage.js';
import * as paintByNumber from './paintByNumber.js';
import * as spiralPortrait from './spiralPortrait.js';
import * as concentricRings from './concentricRings.js';
import * as rhythm from './rhythm.js';
import * as halftone from './halftone.js';
import * as stippling from './stippling.js';
import * as shortStrokes from './shortStrokes.js';
import * as connectedSketch from './connectedSketch.js';
import * as charcoalGuide from './charcoalGuide.js';
import * as preciseLines from './preciseLines.js';
import * as colorLayer from './colorLayer.js';
import * as tspArt from './tspArt.js';
import * as imageFlow from './imageFlow.js';
import * as stringArt from './stringArt.js';
import * as lowPoly from './lowPoly.js';
import * as topoContours from './topoContours.js';
import * as terrainJoy from './terrainJoy.js';
import * as coastline from './coastline.js';
import * as streetMap from './streetMap.js';
import * as figureGround from './figureGround.js';
import * as gpxTrack from './gpxTrack.js';
import * as starMap from './starMap.js';
import * as worldMap from './worldMap.js';
import * as jigsaw from './jigsaw.js';
import * as orienteeringMap from './orienteeringMap.js';
import * as seaChart from './seaChart.js';
import * as reliefMap from './reliefMap.js';
import * as riverMap from './riverMap.js';
import * as circleMap from './circleMap.js';
import * as calendar from './calendar.js';
import * as audioWave from './audioWave.js';
import * as penTest from './penTest.js';
import * as harmonograph from './harmonograph.js';
import * as pintograph from './pintograph.js';
import * as cycloidMachine from './cycloidMachine.js';
import * as epicycles from './epicycles.js';
import * as guilloche from './guilloche.js';
import * as chaosPendulum from './chaosPendulum.js';
import * as landscape from './landscape.js';
import * as fantasyMap from './fantasyMap.js';
import * as skyline from './skyline.js';
import * as metroMap from './metroMap.js';
import * as cityMap from './cityMap.js';

import { WIDER_RANGES, widen } from '../core/ranges.js';

import * as crossHatching from './crossHatching.js';
import * as flowHatching from './flowHatching.js';
import * as greedyLines from './greedyLines.js';
import * as scribbleSketch from './scribbleSketch.js';
import * as imageTopography from './imageTopography.js';
import * as noiseTopo from './noiseTopo.js';
import * as moire from './moire.js';
import * as spirograph from './spirograph.js';
import * as lissajous from './lissajous.js';
import * as truchet from './truchet.js';
import * as tenPrint from './tenPrint.js';
import * as voronoi from './voronoi.js';
import * as mondrian from './mondrian.js';
import * as spaceFilling from './spaceFilling.js';
import * as circlePacking from './circlePacking.js';
import * as differentialGrowth from './differentialGrowth.js';
import * as spaceColonization from './spaceColonization.js';
import * as lSystem from './lSystem.js';
import * as reactionDiffusion from './reactionDiffusion.js';
import * as meshModel from './meshModel.js';
import * as vectorImport from './vectorImport.js';
import * as wireframe3d from './wireframe3d.js';
import * as isometric from './isometric.js';
import * as attractors from './attractors.js';
import * as chladni from './chladni.js';
import * as fieldLines from './fieldLines.js';
import * as opArt from './opArt.js';
import * as tessellation from './tessellation.js';
import * as celticKnot from './celticKnot.js';
import * as textFrame from './textFrame.js';
import * as morseCode from './morseCode.js';
import * as wood from './wood.js';
import * as treeCrown from './treeCrown.js';
import * as spiderWeb from './spiderWeb.js';
import * as leafVeins from './leafVeins.js';
import * as bulbCut from './bulbCut.js';
import * as cones from './cones.js';
import * as cracks from './cracks.js';
import * as cobbles from './cobbles.js';
import * as stone from './stone.js';
import * as water from './water.js';
import * as beetleTracks from './beetleTracks.js';
import * as lichen from './lichen.js';
import * as shells from './shells.js';
import * as seedHeads from './seedHeads.js';
import * as suminagashi from './suminagashi.js';
import * as feathers from './feathers.js';
import * as skeletons from './skeletons.js';
import * as seaUrchins from './seaUrchins.js';
export const GENERATORS = [mathCurves, joyPlot, flowField, schotter, noiseTopo, moire, spirograph, lissajous, truchet, tenPrint, voronoi, mondrian, spaceFilling, circlePacking, differentialGrowth, spaceColonization, lSystem, reactionDiffusion, wireframe3d, meshModel, isometric, attractors, chladni, fieldLines, opArt, tessellation, celticKnot, textFrame, morseCode, photoSketch, vectorize, centerline, squiggleCam, spiralPortrait, concentricRings, halftone, stippling, tspArt, imageFlow, stringArt, lowPoly, crossHatching, flowHatching, greedyLines, scribbleSketch, imageTopography, topoContours, terrainJoy, coastline, streetMap, figureGround, gpxTrack, mapFromImage, worldMap, orienteeringMap, seaChart, reliefMap, riverMap, circleMap, starMap, audioWave, penTest, jigsaw, calendar, harmonograph, pintograph, cycloidMachine, epicycles, guilloche, chaosPendulum, landscape, fantasyMap, skyline, metroMap, cityMap, brushStrokes, enso, watercolorWash, brushDabs, paintFromImage, paintByNumber, modularCircle, fractals, torusKnot, maze, cellularAutomaton, crossStitch, substrate, physarum, dla, phyllotaxis, boids, sandLines, rhythm, vectorImport, shortStrokes, connectedSketch, preciseLines, colorLayer, charcoalGuide, wood, treeCrown, spiderWeb, leafVeins, seedHeads, bulbCut, cones, cracks, cobbles, stone, water, beetleTracks, lichen, shells, suminagashi, feathers, skeletons, seaUrchins];
for (const g of GENERATORS) widen(g.meta.params, WIDER_RANGES[g.meta.id]);
// Presise visningsnavn fra katalogen
for (const g of GENERATORS) if (NAMES[g.meta.id]) g.meta.name = NAMES[g.meta.id];
// Alle design kan roteres på arket fra sitt eget panel (Urtica 18. desember)
export const PLACEMENT_PARAMS = [
  { type: 'heading', label: 'Plassering på arket' },
  { key: 'designRotateDeg', basic: true, label: 'Roter designet (°)', type: 'range', min: -180, max: 180, step: 1, default: 0, noRandom: true, help: 'Roterer hele designet rundt midten av tegneområdet. Formen og arket står stille.' },
  { key: 'designRotateFit', basic: true, label: 'Krymp så alt får plass', type: 'checkbox', default: true, noRandom: true, showIf: (p) => Math.abs(p.designRotateDeg || 0) > 0.01, help: 'Av: hjørnene som havner utenfor margen, klippes bort.' },
  { key: 'designScalePct', basic: true, label: 'Størrelse (%)', type: 'range', min: 10, max: 300, step: 1, default: 100, noRandom: true, help: 'Gjør designet mindre eller større rundt midten. Det som havner utenfor margen, klippes bort. Nyttig når flere lag i lagstabelen skal plasseres hver for seg.' },
  { key: 'designRecompute', label: 'Mindre design regnes ut på nytt (samme strektetthet)', type: 'checkbox', default: true, noRandom: true, advanced: true, showIf: (p) => (p.designScalePct ?? 100) < 100, help: 'På: algoritmen tegner på nytt i det mindre området, så avstanden mellom strekene er den samme. Av: hele designet krympes, så strekene kommer tettere.' },
  { key: 'designOffsetXPct', basic: true, label: 'Flytt sidelengs (% av bredden)', type: 'range', min: -100, max: 100, step: 1, default: 0, noRandom: true },
  { key: 'designOffsetYPct', basic: true, label: 'Flytt opp/ned (% av høyden)', type: 'range', min: -100, max: 100, step: 1, default: 0, noRandom: true },
];
for (const g of GENERATORS) if (!g.meta.params.some((d) => d.key === 'designRotateDeg')) g.meta.params.push(...PLACEMENT_PARAMS);

export function getGenerator(id) {
  return GENERATORS.find((g) => g.meta.id === id) || GENERATORS[0];
}

export function defaultParams(generator) {
  const out = {};
  for (const def of generator.meta.params) if (def.key) out[def.key] = def.default;
  return out;
}

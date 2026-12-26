// Feltene som «🌱 Enkel» viser for hver algoritme: de som endrer uttrykket mest.
// Resten finnes under «Alle innstillinger» og med «… skjult – vis alle» nederst i seksjonen.
// Omtrent 5–8 felt skal være synlige samtidig. Felt som bare gjelder etter et valg (for eksempel
// «Avstand i fyllet» når fyll er slått på), kan stå i listen i tillegg. Plassering på arket
// (roter, størrelse, flytt) vises alltid og står ikke her.
// tests/uiLevel.test.js sier fra når en algoritme mangler, eller et felt ikke finnes lenger.

const F = (s) => s.trim().split(/\s+/);

export const BASIC_FIELDS = {
  // Kurver og tegnemaskiner
  mathCurves: F('curve m n1 limaconA superN roseN roseD cusps turns logGrowth spiralHole copies spiralCopies scaleStep rotateStepDeg minGapMm'),
  spirograph: F('sizing lineSpacingMm fullness openCenterPct mode outerRadiusR innerRadiusr penOffsetD rotationOffsetDeg layerCopies phaseShiftPerCopyDeg'),
  lissajous: F('freqX freqY phaseDeg damping cycles ribbonLines phaseStepDeg'),
  harmonograph: F('pendulumType intervalPreset detune randomPhases rotaryTableSpeed damping durationSec'),
  pintograph: F('wheelDistanceMm radius1Mm radius2Mm speedRatio paperTurns rotations damping'),
  cycloidMachine: F('turntableTeeth driveGearTeeth fulcrumMode secondGearTeeth penArmLengthMm eccentricityMm rotations'),
  epicycles: F('mode armCount symmetry maxSpeed radiusFalloff rotations maurerN maurerD showRose planetPair lineCount orbitScale showOrbits'),
  guilloche: F('baseShape waveType bands strandCount waveFrequency bandWidthMm loopSize'),
  chaosPendulum: F('pendulumMode magnetCount initialAngle1Deg initialAngle2Deg friction steps traceCount'),
  modularCircle: F('mode points factor factorSteps factorStep jump sides axesAngleDeg axesCopies showCircle sizePct'),
  fractals: F('kind cRe cIm centerX centerY zoom levels depth treeAngleDeg treeJitter treeStyle minRadiusMm'),
  torusKnot: F('knot p q innerRatio lx ly lz chainN chainRing tiltDeg turnDeg style tubeLines sizePct'),
  attractors: F('type steps trajectories yawDeg elevationDeg variation dotSizeMm'),

  // Mønstre
  schotter: F('cols rows shapeType chaosFactor maxRotationDeg maxShiftMm concentricInners fillStyle fillSpacingMm fillAngleDeg'),
  moire: F('patternType spiralArms moireLayers lineSpacingMm offsetXMm offsetYMm angleOffsetDeg waveAmplitudeMm waveFreq radialSpokes separatePenLayers'),
  truchet: F('tileSizeMm style concentricCount multiScaleLevels crossShare orientationBias noiseControlled fillMode fillPattern fillSpacingMm fillAngleDeg'),
  tenPrint: F('cellSizeMm patternSet probability noiseControlled doubleStroke rotationDeg borderFrame'),
  voronoi: F('pointCount distribution mode insetMm nestedRings cornerRounding cellHatching cellFillPattern hatchSpacingMm hatchAngleDeg'),
  mondrian: F('maxDepth splitProbability minSizeMm lineStyle waveAmpMm cornerRadiusMm fillMode emptyCellProbability hatchSpacingMinMm'),
  spaceFilling: F('curveType order fitMode tilesAcross scaleRatio cornerRounding parallelLines parallelGapPct splitIntoLayers'),
  circlePacking: F('minRadiusMm maxRadiusMm paddingMm maxCircles sizeGradientMode innerStyle ringSpacingMm innerTurnDeg petalCount polygonSides'),
  opArt: F('style pattern lineSpacingMm cellSizeMm zigzagMm rays strength radius wavelengthMm amplitudeMm lobes waveAngleDeg points noiseScaleMm'),
  tessellation: F('type generations hatchSpacingMm tileSizeMm contactAngleDeg rotationDeg layerMode'),
  celticKnot: F('style layout panelShape motifN motifKind spiralArms spiralTurns keyDepth keyRows cols rows sectors rings bandWidth linesInBand knotFillArea fillPattern fillSpacingMm fillAngleDeg'),
  maze: F('shape cellMm straightness showSolution wallStyle'),
  cellularAutomaton: F('kind rule start cellMm cellStyle density generations'),
  phyllotaxis: F('style count angleDeg element elementSize sizeMode polygonSides rings spirals'),
  wood: F('species cut detail interpretation view age archLength knots mirrors heartwood bark fillArea woodFill woodFillSpacingMm'),
  woodPhoto: F('cut fiction fantasy photoPct method detail sensitivity minGapMm flowSpacingMm'),
  bulbCut: F('source kind detail count cutVariation fantasy fiction photoPct sensitivity cutFill'),
  cones: F('source species detail count openPct tiltDeg spirals fantasy fiction photoPct sensitivity'),
  leafVeins: F('source species detail count layout leafVariation fantasy fiction photoPct sensitivity leafFill dew'),
  seedHeads: F('source species detail count seedVariation fantasy fiction photoPct threshold thickMm seedFill dew'),
  spiderWeb: F('source species detail count webVariation damage fantasy fantasyForm sensitivity fiction dew'),
  treeCrown: F('style detail trunk treeFill treeFillSpacingMm threshold fiction fantasy leafForm leafMm'),
  rhythm: F('rule ratio count motif layout gapRatio repeatRows alternate echo rotateStepDeg'),
  jigsaw: F('kind cols rows tabStyle tabSize jitter drawFrame numbers'),
  calendar: F('layout year month lang showTitle weekNumbers grid fontStyle'),

  // Støy, vekst og natur
  joyPlot: F('lineCount amplitudeMm noiseType noiseScaleX baselineEnvelope edgeFalloff hiddenLineRemoval perspectiveTilt'),
  flowField: F('fieldType particleCount stepLengthMm noiseScale turbulence angleQuantizeSteps minSpacingMm layerMode'),
  noiseTopo: F('levels noiseType noiseScale domainWarpStrengthMm islandMask smoothingPasses indexContourEvery'),
  differentialGrowth: F('startShape iterations maxNodes repulsionRadiusMm noiseInfluence scaleToFit recordHistoryEvery'),
  spaceColonization: F('attractorCount attractorMask crownSizePct rootCount taperWithDoubleLines leafStyle leafSizeMm crownFill crownFillSpacingMm crownFillAngleDeg drawGround'),
  lSystem: F('preset iterations angleDeg randomAngleJitterDeg lengthJitterRatio leafStyle layerByDepth'),
  reactionDiffusion: F('preset gridWidth iterations seedPattern contourLevels smoothingPasses'),
  substrate: F('style maxCracks startCracks angleMode gridAngleDeg curvature shading shadeSpacingMm'),
  physarum: F('style agents iterations startMode foodCount drawFood drawMode drawnAgents contourLevels'),
  dla: F('style seedMode seedCount particles stickiness branchStyle thickTrunk smoothing'),
  boids: F('style count steps separation alignment cohesion wind drawMode snapshotCount birdShape birdSizeMm'),
  sandLines: F('style mode lineSpacingMm lineAngleDeg waveAmpMm waveLengthMm stoneCount stoneSizeMm ringCount splineShape bands passes'),
  chladni: F('plate n m mix drawMode contourCount sandDots drawPlate'),
  fieldLines: F('layout poleCount positiveShare linesPerCharge falloff drawPoles equipotentials'),

  // Tredimensjonalt
  wireframe3d: F('shape uLines vLines lineMode hiddenLines yawDeg elevationDeg twist'),
  meshModel: F('source model detail yawDeg elevationDeg sizePct edges hatchOn hatchSpacingMm'),
  isometric: F('mode cols rows maxHeight emptyChance rounding shadeRightMm shadeLeftMm'),

  // Bilde
  photoSketch: F('sketchPreset enableOutlinePass enableShadingPass edgeSensitivity shadingStyle toneLevels hatchSpacingMinMm handJitterMm'),
  vectorize: F('mode thresholdLevel levels colorCount ignoreLightest edgeSensitivity drawOutlines fillMode fillPattern hatchSpacingMm hatchAngleDeg minAreaMm2'),
  centerline: F('imageType autoThreshold threshold lineSensitivity spurLengthMm minSpeckMm2 smoothCurves thickLines shadingMode shadeAmount shadeContrast hatchSpacingMinMm angleJitterDeg handJitterMm curvatureAmount'),
  squiggleCam: F('lineCount lineAngleDeg modulation maxFreq lineFill toneCurve waveShape penLiftOnWhite'),
  spiralPortrait: F('spiralType centerXRatio centerYRatio spiralSpacingMm modulationMode lineFill toneCurve penLiftOnWhite'),
  concentricRings: F('centerXRatio centerYRatio ringSpacingMm mode lineFill waveFreq toneCurve penLiftOnWhite'),
  halftone: F('colorMode spotChannel cellSizeMm gridType gridAngleDeg shape maxSizeRatio toneCurve whiteThreshold'),
  stippling: F('pointCount toneCurve whiteThreshold dotStyle dotSizeMinMm dotSizeMaxMm spiralTurns cleanBackground'),
  tspArt: F('densityMode lineSpacingMm points edgeDetail toneCurve whiteThreshold lineMode lineCount cleanBackground smoothing'),
  imageFlow: F('direction noiseMix angleOffsetDeg minSpacingMm maxSpacingMm toneCurve whiteThreshold'),
  stringArt: F('shape pinCount lineCount lineWeight toneCurve autoContrast drawPins'),
  lowPoly: F('pointCount edgeFocus fillStyle drawEdges spacingMinMm spacingMaxMm hatchAngle fixedAngleDeg'),
  crossHatching: F('toneLevels hatchSpacingMinMm hatchSpacingMaxMm primaryAngleDeg secondaryAngleOffsetDeg handJitterMm curvatureAmount'),
  flowHatching: F('toneLevels hatchSpacingMinMm hatchSpacingMaxMm primaryAngleDeg followImageContours handJitterMm curvatureAmount'),
  greedyLines: F('toneLevels hatchSpacingMinMm enableHighlightProtection handJitterMm curvatureAmount'),
  scribbleSketch: F('toneLevels hatchSpacingMinMm hatchSpacingMaxMm strokeLengthMinMm strokeLengthMaxMm'),
  imageTopography: F('levels gamma smoothingCells curveSmoothing indexEvery skipLightest'),
  shortStrokes: F('strokeCount strokeLenMinMm strokeLenMaxMm direction angleDeg angleJitterDeg curve toneCurve whiteThreshold'),
  connectedSketch: F('colorCount skipPaper whiteAreas minSpacingMm maxSpacingMm lightBoostPct smoothing threadMode'),
  preciseLines: F('sensitivity detailMm shadowLift colorEdges evenOut minLengthMm smooth'),
  colorLayer: F('colorCount colorIndex skipBackground strokeStyle spacingMm looseness shiftXMm shiftYMm'),
  crossStitch: F('cellMm levels threshold stitchInset backstitch backstitchLevel'),
  mapFromImage: F('imageType colorCount ignorePaper flattenPaper drawOutlines fillDefault fillSpacingMm minAreaMm2'),

  // Pensel og maling
  brushStrokes: F('arrangement direction strokeCount lengthMm curvature bodyLines bodyWidthMm colorMode'),
  enso: F('layout count sizePct openingDeg wobble turns bristles widthMm dryBrush'),
  watercolorWash: F('blobCount blobSizePct sizeVariation shape deform glazes washSpacingMm colorMode'),
  brushDabs: F('pattern count spacingMm sizePct dabShape dabLengthMm orientation angleDeg jitterMm colorMode'),
  paintFromImage: F('paintCount skipPaper strokeStyle hatchAngleDeg brushWidthMm overlapPct strokeLenMm sketch'),
  paintByNumber: F('mode colorCount skipPaper minAreaMm2 outlineSmooth numberMaxMm swatchRow strokeStyle brushWidthMm'),

  // Kart
  topoContours: F('autoInterval autoContourCount contourIntervalM indexContourEvery seaLevelContour smoothingPasses overlayWaterFromOSM'),
  terrainJoy: F('lineCount verticalExaggeration viewAngleDeg skipSeaLevel smoothingPasses hiddenLineRemoval'),
  coastline: F('waterRippleCount rippleSpacingMm rippleGrowthFactor hatchLand hatchWater hatchSpacingMm hatchAngleDeg includeLakes'),
  streetMap: F('includeMotorways includePrimaryRoads includeResidential includeFootpaths includeRailways includeWater includeBuildings doubleStrokeMajorRoads'),
  figureGround: F('fillBuildingsWithHatch hatchSpacingMm buildingFillPattern hatchAngleMode hatchAngleDeg includeStreetCenterlines'),
  gpxTrack: F('backgroundMode contourIntervalM doubleTrackLine showStartEndMarkers showElevationProfile'),
  worldMap: F('region projection zoom showBorders showLakes showRivers graticuleDeg rippleCount rippleSpacingMm'),
  orienteeringMap: F('contourM showOpenLand showVegetation showMarsh showTracks northLinesMm controls'),
  seaChart: F('depthSet depthStepM shallowM soundings labelContours land compass'),
  reliefMap: F('style spacingMm exaggeration lightDeg shadeLevels showCoast'),
  riverMap: F('source threshold widthLines lakeDepthM showCoast faintContours'),
  circleMap: F('title subtitle subtitleText textSizeMm content contourCount rings compassTicks'),
  starMap: F('place year month day hour minute timeZone showConstellations'),
  landscape: F('landStyle terrainType horizonPct mountainHeightPct erosion skyStyle sunMoonPosition includeTrees ridgeLayers'),
  fantasyMap: F('islandShape noiseScale seaLevel mountainDensity riverCount forestDensity showCompassRose showFictionalLabels'),
  skyline: F('style depthLayers buildingCount maxHeightMm windowStyle shadeSideFaces foreground skyObject'),
  metroMap: F('lineCount stationsPerLine lineStrokes includeRingLine includeRiver stationStyle showStationLabels showLegend'),
  cityMap: F('cityStyle roadDensity cityScale includeRiver includeCityWall parkCount fillBlocksWithBuildings hatchBuildings'),

  // Tekst, lyd og verktøy
  textFrame: F('template text sender recipient signOff cardFold cardBackText fontStyle fontFill fontFillSpacingMm fontFillAngleDeg sizeMm align position border titleBlockText'),
  morseCode: F('text layout markStyle autoSize unitMm markHeight repeat showLetters'),
  audioWave: F('audioMode startTimeSec durationSec amplitudeMm waveformStyle mirrorWaveform rows barCount circularStyle turns radialCount ringCount densityRows scopeCopies pitchStyle rhythmLayout dotMaxMm lineCount'),
  penTest: F('testType swatchPens minSpacingMm maxSpacingMm steps penCount includeLabels'),
  vectorImport: F('fit sizePct scalePct rotateDeg mirror layerMode'),
};

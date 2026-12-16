// core/ranges.js
// Utvidede slider-spenn. Standardverdiene er uendret; bare min/maks er større, så sliderne ikke
// «brukes opp». Verdier utenfor kan i tillegg skrives inn ved å trykke på tallet ved slideren.

export const WIDER_RANGES = {
  joyPlot: { lineCount: [5, 400], amplitudeMm: [1, 150], noiseScaleX: [0.001, 0.3], noiseScaleY: [0.001, 0.3], octaves: [1, 8], persistence: [0.05, 0.95], lacunarity: [1.2, 4], xStepMm: [0.1, 5], peakBias: [0.2, 6], baselineJitterMm: [0, 10], smoothingPasses: [0, 8] },
  flowField: { particleCount: [20, 10000], maxSteps: [5, 1000], stepLengthMm: [0.1, 6], noiseScale: [0.0005, 0.2], octaves: [1, 8], turbulence: [0.1, 20], minSpacingMm: [0, 15], minPathLengthMm: [0.5, 60] },
  schotter: { cols: [2, 60], rows: [2, 80], cellPaddingMm: [0, 15], chaosFactor: [0, 4], maxShiftMm: [0, 60], sizeJitterRatio: [0, 0.9], cornerJitterMm: [0, 10], repeatsPerCell: [1, 12], concentricInners: [1, 12], insetStepMm: [0.2, 8], skipProbability: [0, 0.95] },
  photoSketch: { traceResolutionMm: [0.1, 2], outlinePasses: [1, 6], outlineOvershootMm: [0, 10], outlineGapProb: [0, 0.8], minOutlineLengthMm: [0.2, 40], simplifyToleranceMm: [0.01, 3], toneLevels: [2, 12], hatchSpacingMinMm: [0.15, 4], hatchSpacingMaxMm: [0.5, 12], secondaryAngleOffsetDeg: [0, 90], strokeLengthMinMm: [0.5, 40], strokeLengthMaxMm: [3, 200], darknessMultiPass: [1, 6], handJitterMm: [0, 6], wobbleAmplitudeMm: [0, 6], wobbleFrequency: [0.005, 1], angleJitterDeg: [0, 60] },
  vectorize: { resolutionMm: [0.1, 3], thresholdLevel: [0.01, 0.99], levels: [2, 16], minLevel: [0, 0.9], maxLevel: [0.1, 1], colorCount: [2, 12], hatchSpacingMm: [0.15, 10], smoothingPasses: [0, 8], simplifyToleranceMm: [0.005, 3], minAreaMm2: [0, 300], minLengthMm: [0, 80] },
  centerline: { resolutionMm: [0.05, 1.5], presmoothing: [0, 12], paperRadiusMm: [0.5, 50], maxLineWidthMm: [0.1, 15], threshold: [0.01, 0.99], hysteresis: [0, 0.98], lineDetailMm: [0.1, 16], cornerAngleDeg: [5, 170], snapGapMm: [0, 10], spurLengthMm: [0, 15], minSpeckMm2: [0, 50], fillHolesMm2: [0, 30], simplifyToleranceMm: [0.005, 2], smoothCurves: [0, 6], minLengthMm: [0, 40], penSpacingMm: [0.1, 3] },
  squiggleCam: { lineCount: [5, 500], minFreq: [0, 20], maxFreq: [0.5, 40], maxAmplitudeMm: [0.2, 20], minAmplitudeMm: [0, 8], lineFill: [0.1, 3], toneCurve: [0.1, 6], smoothingMm: [0, 15], stepXMm: [0.05, 5], whiteThreshold: [0, 0.6], minSegmentMm: [0.1, 10] },
  image: { cropLeftPct: [0, 49], cropRightPct: [0, 49], cropTopPct: [0, 49], cropBottomPct: [0, 49], brightness: [-200, 200], contrast: [0.1, 6], gamma: [0.1, 6], whiteCutoff: [0.5, 1], blackClip: [0, 0.5], blurRadiusPx: [0, 50], sharpenAmount: [0, 5] },
  globals: { frameOffsetMm: [0, 40], frameDoubleGapMm: [0.2, 15], cornerTickMm: [1, 80], dedupeToleranceMm: [0.005, 2], joinToleranceMm: [0.01, 3], plotSpeedMmPerSec: [5, 300] },
};

/** Setter nye min/maks på range-parametere (endrer listen på stedet). */
export function widen(params, table) {
  if (!table) return params;
  for (const def of params) {
    const r = def.key && table[def.key];
    if (r && def.type === 'range') {
      def.min = Math.min(r[0], def.default);
      def.max = Math.max(r[1], def.default);
    }
  }
  return params;
}

import { clamp, smoothstep } from '@/lib/math';
import { createTrack, type ScalarTrackFn } from '@/lib/track';

// ============================================================================
// Named Monotone-Cubic Story Tracks (one named export per track, flat ends)
// Story time tau spans [3.2 .. 22.6] across scroll s in [0 .. 18].
// ============================================================================

// Intro time-based tracks (seconds since load)
export const introRevealTrack: ScalarTrackFn = createTrack([
  [0.2, 0],
  [0.4, 0.26],
  [0.6, 0.43],
  [1.0, 0.72],
  [1.5, 0.9],
  [2.1, 1.0],
]);

export const introDensityTrack: ScalarTrackFn = createTrack([
  [0.3, 0.3],
  [2.0, 1.0],
]);

export const introWallDimTrack: ScalarTrackFn = createTrack([
  [1.9, 1.0],
  [3.0, 0.3],
]);

// Camera tracks (tau)
export const cameraDollyTrack: ScalarTrackFn = createTrack([
  [3.2, 0],
  [3.6, 0.5],
  [4.0, 2.4],
  [4.4, 3.2],
  [5.4, 3.5],
  [7.0, 3.4],
  [9.8, 1.6],
  [12.0, 0.4],
  [16.0, 0.0],
  [22.6, 0.0],
]);

export const cameraYawTrack: ScalarTrackFn = createTrack([
  [3.2, 0],
  [5.4, 0.18],
  [7.0, 0.18],
  [9.8, 0.04],
  [12.0, 0.0],
  [22.6, 0.0],
]);

export const cameraPanXTrack: ScalarTrackFn = createTrack([
  [3.2, 0],
  [7.0, 0],
  [9.8, 0.28],
  [12.0, 0],
  [22.6, 0],
]);

export const cameraPanYTrack: ScalarTrackFn = createTrack([
  [3.2, 0],
  [7.0, 0],
  [9.8, -0.06],
  [12.0, 0],
  [22.6, 0],
]);

// Beat 1 & 5: Hero Fan (300 strands)
export const heroOriginYOffsetTrack: ScalarTrackFn = createTrack([
  [3.2, 0],
  [4.6, 0.25],
  [9.2, 0.25],
  [11.6, 0.28],
]);

export const heroOriginXTrack: ScalarTrackFn = createTrack([
  [3.2, 1.0],
  [9.2, 1.0],
  [11.6, 1.32],
]);

export const heroWaveAmpTrack: ScalarTrackFn = createTrack([
  [3.2, 0.012],
  [4.6, 0.23],
  [7.0, 0.23],
  [8.4, 0.06],
  [11.6, 0.03],
]);

export const heroCurlTrack: ScalarTrackFn = createTrack([
  [3.2, 0],
  [4.6, 0.35],
  [7.0, 0.35],
  [8.4, 0.14],
]);

export const heroSpreadScaleTrack: ScalarTrackFn = createTrack([
  [3.2, 1.0],
  [7.0, 1.0],
  [8.4, 0.38],
  [11.6, 0.32],
]);

export const heroDensityScaleTrack: ScalarTrackFn = createTrack([
  [3.2, 1.0],
  [7.0, 1.0],
  [8.4, 0.3],
  [11.6, 0.15],
]);

export const heroAlphaScaleTrack: ScalarTrackFn = createTrack([
  [3.2, 1.0],
  [7.0, 1.0],
  [8.4, 0.75],
  [9.2, 0.75],
  [11.6, 0.0],
]);

// Particle Wall W1
export const wall1XTrack: ScalarTrackFn = createTrack([
  [3.2, 0.47],
  [3.6, 0.48],
  [4.6, 0.53],
  [7.0, 0.55],
  [9.2, 0.58],
  [11.6, 0.72],
]);

export const wall1BeadAlphaTrack: ScalarTrackFn = createTrack([
  [3.2, 0.0],
  [3.4, 1.0],
  [7.2, 1.0],
  [8.2, 0.0],
]);

// Beat 2: The Line (1 bright strand + node glow)
export const lineRevealTrack: ScalarTrackFn = createTrack([
  [4.15, 0],
  [4.6, 1],
  [8.8, 1],
]);

export const lineAlphaTrack: ScalarTrackFn = createTrack([
  [4.1, 0],
  [4.2, 1],
  [7.0, 0.85],
  [9.2, 0.0],
]);

export const nodeGlowAlphaTrack: ScalarTrackFn = createTrack([
  [4.4, 0],
  [4.6, 1],
  [7.0, 0.9],
  [9.4, 0.0],
]);

// Beat 3 & 5: The Brush (460 strands)
export const brushRevealTrack: ScalarTrackFn = createTrack([
  [4.6, 0],
  [4.7, 0.2],
  [4.85, 0.38],
  [5.0, 0.52],
  [5.2, 0.68],
  [5.5, 0.86],
  [5.9, 1.0],
]);

export const brushWidthTrack: ScalarTrackFn = createTrack([
  [4.6, 2.8],
  [7.0, 2.8],
  [8.2, 1.9],
]);

export const brushFocusOffsetTrack: ScalarTrackFn = createTrack([
  [4.6, 2.8],
  [7.0, 2.8],
  [8.0, 0.0],
]);

export const brushDroopTrack: ScalarTrackFn = createTrack([
  [4.6, 2.2],
  [7.0, 2.0],
  [7.6, 0.9],
  [8.2, 0.2],
  [9.2, 0.1],
]);

export const brushSpreadTrack: ScalarTrackFn = createTrack([
  [4.6, 1.0],
  [7.0, 1.1],
  [8.0, 1.8],
  [9.0, 2.2],
]);

export const brushNodeXTrack: ScalarTrackFn = createTrack([
  [4.6, 0.605],
  [7.0, 0.6],
  [9.8, 1.08],
]);

export const brushNodeYTrack: ScalarTrackFn = createTrack([
  [4.6, 0.5],
  [7.0, 0.5],
  [9.8, 0.18],
]);

export const brushAlphaTrack: ScalarTrackFn = createTrack([
  [4.55, 0.0],
  [4.7, 0.42],
  [10.8, 0.4],
  [12.4, 0.0],
]);

// Second Wall W2 (Brush endings)
export const wall2XTrack: ScalarTrackFn = createTrack([
  [8.5, 0.38],
  [9.1, 0.49],
  [9.25, 0.52],
  [9.8, 0.58],
  [10.5, 0.62],
  [11.5, 0.7],
]);

export const wall2SharpnessTrack: ScalarTrackFn = createTrack([
  [8.5, 0.0],
  [9.05, 1.0],
]);

export const wall2DimTrack: ScalarTrackFn = createTrack([
  [8.45, 1.0],
  [9.05, 0.3],
]);

export const wall2BeadAlphaTrack: ScalarTrackFn = createTrack([
  [8.55, 0.0],
  [9.0, 1.0],
  [10.4, 1.0],
  [11.2, 0.0],
]);

// Beat 6, 7, 9, 10: The Beam -> Hourglass -> Collapse -> Catmull-Rom Satin Tube (250 strands)
export const beamRevealTrack: ScalarTrackFn = createTrack([
  [9.0, 0],
  [9.3, 0.2],
  [9.6, 0.45],
  [10.0, 0.8],
  [10.4, 1.0],
]);

export const beamAnchorXTrack: ScalarTrackFn = createTrack([
  [9.0, 0.52],
  [9.5, 0.58],
  [10.0, 0.62],
  [10.6, 0.66],
  [12.0, 0.5],
]);

export const beamRollTrack: ScalarTrackFn = createTrack([
  [9.0, 0],
  [12.0, -0.35],
  [12.4, -0.52],
  [12.8, -0.7],
  [13.1, -1.15],
  [13.4, -1.8],
  [13.7, -2.62],
  [14.0, -3.1],
  [14.5, -3.14159265],
]);

export const beamHourglassMixTrack: ScalarTrackFn = createTrack([
  [11.8, 0.0],
  [12.8, 1.0],
]);

export const beamTwistTrack: ScalarTrackFn = createTrack([
  [12.0, 0.35],
  [12.8, 0.6],
  [14.5, 2.75],
  [16.4, 3.2],
]);

export const beamRingRadiusTrack: ScalarTrackFn = createTrack([
  [12.0, 1.0],
  [13.4, 0.62],
  [14.5, 1.35],
  [15.7, 1.35],
  [16.4, 0.03],
]);

export const beamSlotSnapTrack: ScalarTrackFn = createTrack([
  [12.4, 0.0],
  [13.2, 1.0],
]);

export const beamFocusOffsetTrack: ScalarTrackFn = createTrack([
  [12.5, 0.0],
  [13.35, 9.0],
  [14.3, 0.0],
]);

export const beamWidthTrack: ScalarTrackFn = createTrack([
  [9.0, 1.8],
  [12.0, 2.2],
  [13.35, 4.4],
  [14.5, 2.88], // 3.6 * 0.8 hourglass look
  [16.4, 2.4],
  [18.6, 2.6],
]);

export const beamAlphaTrack: ScalarTrackFn = createTrack([
  [8.95, 0.0],
  [9.2, 0.42],
  [13.35, 0.22],
  [14.4, 0.45],
  [16.4, 0.65],
  [18.2, 0.65],
  [18.6, 0.0],
]);

export const beamBrightBoostTrack: ScalarTrackFn = createTrack([
  [14.5, 1.0],
  [15.7, 1.0],
  [16.4, 1.6],
  [18.6, 1.5],
]);

export const tubeMorphTrack: ScalarTrackFn = createTrack([
  [16.25, 0.0],
  [16.95, 1.0],
]);

export const tubeRadiusTrack: ScalarTrackFn = createTrack([
  [16.0, 0.045],
  [18.4, 0.05],
]);

export const tubeScaleTrack: ScalarTrackFn = createTrack([
  [16.0, 0.7],
  [16.4, 0.82],
  [16.8, 0.98],
  [17.2, 1.08],
  [17.6, 1.22],
  [18.0, 1.5],
  [18.4, 1.9],
]);

export const tubePushZTrack: ScalarTrackFn = createTrack([
  [16.0, 0.0],
  [16.5, 0.6],
  [17.0, 0.9],
  [17.5, 1.4],
  [18.0, 3.0],
  [18.4, 4.4],
]);

export const tubeDriftXTrack: ScalarTrackFn = createTrack([
  [16.0, 0.0],
  [18.4, 0.7],
]);

export const tubeTiltXTrack: ScalarTrackFn = createTrack([
  [16.0, 0.0],
  [18.4, 0.9],
]);

// Beat 11: Iris (720 radial fibres)
export const irisInnerRadiusTrack: ScalarTrackFn = createTrack([
  [18.6, 0.03],
  [18.8, 0.04],
  [19.2, 0.09],
  [19.6, 0.16],
  [20.2, 0.32],
]);

export const irisOuterRadiusTrack: ScalarTrackFn = createTrack([
  [18.6, 0.05],
  [18.8, 0.09],
  [19.2, 0.19],
  [19.6, 0.45],
  [20.2, 0.95],
]);

export const irisTiltTrack: ScalarTrackFn = createTrack([
  [18.6, 0.8],
  [20.2, 0.5],
]);

export const irisCenterYTrack: ScalarTrackFn = createTrack([
  [18.6, 0.5],
  [20.2, 0.4],
]);

export const irisAlphaTrack: ScalarTrackFn = createTrack([
  [18.55, 0.0],
  [18.9, 0.46],
  [22.6, 0.44],
]);

// DOM Beats (Beats 1, 4, 8, 12)
export const domHeroSlideOutTrack: ScalarTrackFn = createTrack([
  [3.6, 0],
  [3.95, 1],
]);

export const domSectionBInTrack: ScalarTrackFn = createTrack([
  [4.65, 0],
  [5.05, 1],
]);

export const domSectionBOutTrack: ScalarTrackFn = createTrack([
  [7.0, 0],
  [7.9, 1],
]);

export const domSectionCInTrack: ScalarTrackFn = createTrack([
  [13.8, 0],
  [14.3, 1],
]);

export const domSectionCOutTrack: ScalarTrackFn = createTrack([
  [15.75, 0],
  [16.45, 1],
]);

export const domDashboardProgressTrack: ScalarTrackFn = createTrack([
  [19.3, 0],
  [20.2, 0.45],
  [21.4, 0.85],
  [22.6, 1.0],
]);

export interface StorySample {
  tau: number;
  time: number;
  isPortrait: boolean;

  // Camera
  dolly: number;
  yaw: number;
  panX: number;
  panY: number;

  // Bokeh
  bokehAlpha: number;

  // Hero Fan (300 strands)
  heroOriginX: number;
  heroOriginY: number;
  heroLengthFactor: number;
  heroSpread: number;
  heroWidth: number;
  heroFocus: number;
  heroReveal: number;
  heroDensity: number;
  heroAlpha: number;
  heroWaveAmp: number;
  heroCurl: number;
  heroWallX: number;
  heroWallDim: number;

  // W1 Beads (300)
  w1Alpha: number;

  // Beat 2 Line & Node
  lineReveal: number;
  lineAlpha: number;
  nodeX: number;
  nodeY: number;
  nodeGlowAlpha: number;

  // Beat 3 & 5 Brush (460 strands)
  brushNodeX: number;
  brushNodeY: number;
  brushLengthFactor: number;
  brushSpread: number;
  brushDroop: number;
  brushReveal: number;
  brushWidth: number;
  brushFocus: number;
  brushAlpha: number;
  brushWallX: number;
  brushWallDim: number;
  brushWallEdgeWidth: number;

  // W2 Beads (300)
  w2Alpha: number;

  // Beat 6-10 Beam -> Hourglass -> Collapse -> Satin Tube (250 strands)
  beamReveal: number;
  beamAnchorX: number;
  beamRoll: number;
  beamHourglassMix: number;
  beamTwist: number;
  beamRingRadius: number;
  beamSlotSnap: number;
  beamFocus: number;
  beamWidth: number;
  beamAlpha: number;
  beamBrightBoost: number;
  tubeMorph: number;
  tubeRadius: number;
  tubeScale: number;
  tubePushZ: number;
  tubeDriftX: number;
  tubeTiltX: number;

  // Beat 11 Iris (720 fibres)
  irisInnerRadius: number;
  irisOuterRadius: number;
  irisTilt: number;
  irisCenterY: number;
  irisScale: number;
  irisAlpha: number;

  // DOM beat normalized progress values
  domHeroSlide: number;
  domSectionBIn: number;
  domSectionBOut: number;
  domSectionCIn: number;
  domSectionCOut: number;
  domDashboard: number;
}

export function sampleStory(tau: number, time: number, isPortrait = false): StorySample {
  const dolly = cameraDollyTrack(tau);
  const fanLengthMult = isPortrait ? 1.5 : 1.0;
  const fanSpreadMult = isPortrait ? 0.85 : 1.0;
  const beamIrisScale = isPortrait ? 0.68 : 1.0;

  const baseHeroY = isPortrait ? 0.36 : 0.55;
  const baseHeroAlpha = 0.42;

  const wall2Sharp = wall2SharpnessTrack(tau);
  const brushNodeX = brushNodeXTrack(tau);
  const brushNodeY = brushNodeYTrack(tau);

  return {
    tau,
    time,
    isPortrait,

    dolly,
    yaw: cameraYawTrack(tau),
    panX: cameraPanXTrack(tau),
    panY: cameraPanYTrack(tau),

    bokehAlpha: clamp(1.0 - smoothstep(3.3, 4.6, tau), 0, 1),

    heroOriginX: heroOriginXTrack(tau),
    heroOriginY: baseHeroY + heroOriginYOffsetTrack(tau),
    heroLengthFactor: 2.1 * fanLengthMult,
    heroSpread: 2.05 * fanSpreadMult * heroSpreadScaleTrack(tau),
    heroWidth: 1.6,
    heroFocus: 6.0 - dolly * 0.9,
    heroReveal: introRevealTrack(time),
    heroDensity: introDensityTrack(time) * heroDensityScaleTrack(tau),
    heroAlpha: baseHeroAlpha * heroAlphaScaleTrack(tau),
    heroWaveAmp: heroWaveAmpTrack(tau),
    heroCurl: heroCurlTrack(tau),
    heroWallX: wall1XTrack(tau),
    heroWallDim: introWallDimTrack(time),

    w1Alpha: wall1BeadAlphaTrack(tau) * smoothstep(2.2, 3.0, time),

    lineReveal: lineRevealTrack(tau),
    lineAlpha: lineAlphaTrack(tau),
    nodeX: brushNodeX,
    nodeY: brushNodeY,
    nodeGlowAlpha: nodeGlowAlphaTrack(tau),

    brushNodeX,
    brushNodeY,
    brushLengthFactor: 1.3 * fanLengthMult,
    brushSpread: brushSpreadTrack(tau) * fanSpreadMult,
    brushDroop: brushDroopTrack(tau),
    brushReveal: brushRevealTrack(tau),
    brushWidth: brushWidthTrack(tau),
    brushFocus: 6.0 + brushFocusOffsetTrack(tau),
    brushAlpha: brushAlphaTrack(tau),
    brushWallX: wall2XTrack(tau),
    brushWallDim: wall2DimTrack(tau),
    brushWallEdgeWidth: 0.09 - 0.06 * wall2Sharp,

    w2Alpha: wall2BeadAlphaTrack(tau),

    beamReveal: beamRevealTrack(tau),
    beamAnchorX: beamAnchorXTrack(tau),
    beamRoll: beamRollTrack(tau),
    beamHourglassMix: beamHourglassMixTrack(tau),
    beamTwist: beamTwistTrack(tau),
    beamRingRadius: beamRingRadiusTrack(tau) * beamIrisScale,
    beamSlotSnap: beamSlotSnapTrack(tau),
    beamFocus: 6.0 + beamFocusOffsetTrack(tau),
    beamWidth: beamWidthTrack(tau),
    beamAlpha: beamAlphaTrack(tau),
    beamBrightBoost: beamBrightBoostTrack(tau),
    tubeMorph: tubeMorphTrack(tau),
    tubeRadius: tubeRadiusTrack(tau) * beamIrisScale,
    tubeScale: tubeScaleTrack(tau) * beamIrisScale,
    tubePushZ: tubePushZTrack(tau),
    tubeDriftX: tubeDriftXTrack(tau),
    tubeTiltX: tubeTiltXTrack(tau),

    irisInnerRadius: irisInnerRadiusTrack(tau) * beamIrisScale,
    irisOuterRadius: irisOuterRadiusTrack(tau) * beamIrisScale,
    irisTilt: irisTiltTrack(tau),
    irisCenterY: isPortrait ? irisCenterYTrack(tau) - 0.08 : irisCenterYTrack(tau),
    irisScale: beamIrisScale,
    irisAlpha: irisAlphaTrack(tau),

    domHeroSlide: domHeroSlideOutTrack(tau),
    domSectionBIn: domSectionBInTrack(tau),
    domSectionBOut: domSectionBOutTrack(tau),
    domSectionCIn: domSectionCInTrack(tau),
    domSectionCOut: domSectionCOutTrack(tau),
    domDashboard: domDashboardProgressTrack(tau),
  };
}

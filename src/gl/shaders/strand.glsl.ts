export const FAN_EVAL_GLSL = `
vec3 evalFanPoint(
  float t,
  vec4 s0,
  vec4 s1,
  vec3 origin,
  float uLength,
  float uSpread,
  float uWaveAmp,
  float uDroop,
  float uCurl,
  float uBendMix,
  float uNeckLen,
  float uLayerSnap,
  float uFixedLen,
  float uTime
) {
  float u = s0.x * 2.0 - 1.0;
  // Bias strand distribution toward outer bands
  float outer = sign(u) * pow(abs(u), 0.72);
  if (uLayerSnap > 0.5 && s1.x < 0.55) {
    float layer = (floor(outer * 3.5 + 3.5) - 3.0) / 3.0;
    outer = mix(outer, layer, 0.86);
  }
  float theta0 = outer * (uSpread * 0.5);

  float lenRand = mix(0.6, 1.0, fract(s0.y * 7.13));
  float L = mix(uLength * lenRand, uLength, uFixedLen);
  float ds = L / 20.0;

  float phase = s1.w * 6.2831853;
  float speed = mix(0.6, 1.4, fract(s0.w * 3.91));
  float freq = mix(1.6, 3.6, fract(s1.w * 5.73));
  float amp = mix(0.06, 0.20, fract(s1.y * 4.37)) * uWaveAmp;

  float targetStep = clamp(t, 0.0, 1.0) * 20.0;
  vec2 accum = vec2(0.0);
  float s0Len = max(0.06, 0.24 * L);

  for (int i = 0; i < 20; i++) {
    float fi = float(i);
    if (fi >= targetStep) {
      break;
    }
    float frac = clamp(targetStep - fi, 0.0, 1.0);
    float s = (fi + 0.5 * frac) * ds;
    float sEff = max(0.0, s - uNeckLen);

    float bExp = 1.0 - exp(-sEff / s0Len);
    float bSq = 1.0 - exp(-pow(sEff / s0Len, 2.0));
    float b = mix(bExp, bSq, uBendMix);

    float fadeIn = smoothstep(0.0, 0.35 * max(L, 0.01), sEff);
    float wave = amp * fadeIn * sin(s * freq + phase - uTime * speed * 1.4);

    float heading = theta0 * b + wave;
    heading -= uDroop * (s * s) * 0.28;
    heading = max(heading, -1.62);

    float curlTerm = s1.w * (1.0 - s0.z) * theta0 * 0.55 * s0.w * uCurl * (s / max(L, 0.001));
    heading += curlTerm;

    // Mirrored in x so fans point left (-cos) while drooping downward (+sin when negative)
    accum += (ds * frac) * vec2(-cos(heading), sin(heading));
  }

  float az = (s0.z - 0.5) * 1.4;
  float z = origin.z + az * (t * L) * 0.5;
  // ~3.5% lens-close strands pushed toward camera for soft DOF blur
  if (uLayerSnap > 0.5 && s0.z > 0.965) {
    z += 2.7 * t;
  }

  return vec3(origin.x + accum.x, origin.y + accum.y, z);
}
`;

export const STRAND_VERTEX_SHADER = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aTSide;
layout(location = 1) in vec4 aSeed0;
layout(location = 2) in vec4 aSeed1;

uniform mat4 uViewProj;
uniform vec2 uRes;
uniform vec2 uHalfSize;
uniform float uDPR;
uniform float uTime;
uniform float uReveal;
uniform float uWidth;
uniform float uDof;
uniform float uFocus;
uniform float uAlpha;
uniform float uStrandCount;
uniform float uBrightBoost;
uniform int uMode;

// Fan mode (uMode == 0) uniforms
uniform vec3 uOrigin;
uniform float uLength;
uniform float uSpread;
uniform float uWaveAmp;
uniform float uDroop;
uniform float uCurl;
uniform float uBendMix;
uniform float uNeckLen;
uniform float uLayerSnap;
uniform float uFixedLen;

// Beam / Hourglass / Tube (uMode == 1) uniforms
uniform float uAnchorX;
uniform float uRoll;
uniform float uHourglassMix;
uniform float uTwist;
uniform float uRingRadius;
uniform float uSlotSnap;
uniform float uTubeMorph;
uniform float uTubeRadius;
uniform float uTubeScale;
uniform float uTubePushZ;
uniform float uTubeDriftX;
uniform float uTubeTiltX;

// Iris (uMode == 2) uniforms
uniform float uIrisInner;
uniform float uIrisOuter;
uniform float uIrisTilt;
uniform float uIrisCenterY;

out float vSide;
out float vT;
out float vBright;
out float vColorMix;
out float vAlpha;
out float vWallOffset;
out float vIsIris;

${FAN_EVAL_GLSL}

vec3 screenToWorld(float sx, float sy, float z) {
  return vec3((sx - 0.5) * 2.0 * uHalfSize.x, (0.5 - sy) * 2.0 * uHalfSize.y, z);
}

vec3 catmullRomControlPoint(int idx) {
  if (idx <= 0) return screenToWorld(-0.15, 0.92, 0.0);
  if (idx == 1) return screenToWorld(0.05, 0.80, 0.1);
  if (idx == 2) return screenToWorld(0.22, 0.62, 0.2);
  if (idx == 3) return screenToWorld(0.35, 0.40, 0.3);
  if (idx == 4) return screenToWorld(0.45, 0.22, 0.35);
  if (idx == 5) return screenToWorld(0.58, 0.16, 0.35);
  if (idx == 6) return screenToWorld(0.70, 0.26, 0.3);
  if (idx == 7) return screenToWorld(0.74, 0.44, 0.25);
  if (idx == 8) return screenToWorld(0.66, 0.60, 0.2);
  if (idx == 9) return screenToWorld(0.52, 0.64, 0.2);
  if (idx == 10) return screenToWorld(0.42, 0.56, 0.25);
  if (idx == 11) return screenToWorld(0.40, 0.44, 0.3);
  if (idx == 12) return screenToWorld(0.48, 0.36, 0.3);
  if (idx == 13) return screenToWorld(0.62, 0.46, 0.3);
  if (idx == 14) return screenToWorld(0.80, 0.70, 0.2);
  return screenToWorld(1.15, 0.95, 0.1);
}

vec3 evalCatmullRom(float t) {
  float scaled = clamp(t, 0.0, 1.0) * 15.0;
  int seg = int(floor(scaled));
  if (seg >= 15) seg = 14;
  float u = scaled - float(seg);
  float u2 = u * u;
  float u3 = u2 * u;

  vec3 p0 = catmullRomControlPoint(seg - 1);
  vec3 p1 = catmullRomControlPoint(seg);
  vec3 p2 = catmullRomControlPoint(seg + 1);
  vec3 p3 = catmullRomControlPoint(seg + 2);

  return 0.5 * (
    (2.0 * p1) +
    (-p0 + p2) * u +
    (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * u2 +
    (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * u3
  );
}

vec3 rotateZ(vec3 p, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z);
}

vec3 rotateX(vec3 p, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
}

vec3 evalBeamHourglassTube(float t, vec4 s0, vec4 s1) {
  float phiFree = s0.x * 6.2831853;
  float phiSlot = (floor(s0.x * 72.0) / 72.0) * 6.2831853;
  float phi = mix(phiFree, phiSlot, uSlotSnap);
  float wave = sin(t * 5.0 - uTime * 0.9 + s1.w * 6.2831853) * 0.015 * (1.0 - uTubeMorph);

  // 1) Horn profile from anchor leftward
  vec3 hornStart = screenToWorld(uAnchorX, 0.5, 0.0);
  vec3 hornEnd = screenToWorld(0.06, 0.5, 0.0);
  vec3 axisPos = mix(hornStart, hornEnd, t);
  float hornRadius = mix(0.04, 0.09, t) + 0.36 * sin(t * 3.14159265);
  float hornPhi = phi + t * 1.1;
  vec3 hornOffset = vec3(0.0, cos(hornPhi) * hornRadius, sin(hornPhi) * hornRadius);
  vec3 pHorn = rotateZ(axisPos + hornOffset, uRoll);

  // 2) Ruled hourglass (straight lines connecting top & bottom ring with twist)
  float ringY = uHalfSize.y * 0.86;
  vec3 ringA = vec3(cos(phi) * uRingRadius, ringY, sin(phi) * uRingRadius);
  vec3 ringB = vec3(cos(phi + uTwist) * uRingRadius, -ringY, sin(phi + uTwist) * uRingRadius);
  vec3 pHourglass = rotateZ(mix(ringA, ringB, t), uRoll);

  vec3 pMorph = mix(pHorn, pHourglass, uHourglassMix);
  pMorph.y += wave;

  // 3) Catmull-Rom 16-point glossy tube
  if (uTubeMorph > 0.001) {
    vec3 c0 = evalCatmullRom(t);
    vec3 cNext = evalCatmullRom(min(1.0, t + 0.02));
    vec3 cPrev = evalCatmullRom(max(0.0, t - 0.02));
    vec3 tang = normalize(cNext - cPrev);
    vec3 upRef = abs(tang.z) < 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
    vec3 norm = normalize(cross(upRef, tang));
    vec3 binorm = cross(tang, norm);

    float tubePhi = s0.x * 6.2831853 + t * 5.0;
    vec3 pTube = c0 + (norm * cos(tubePhi) + binorm * sin(tubePhi)) * uTubeRadius;
    pTube = rotateX(pTube * uTubeScale, uTubeTiltX);
    pTube += vec3(-uTubeDriftX, -uTubeDriftX * 0.25, uTubePushZ);
    pMorph = mix(pMorph, pTube, uTubeMorph);
  }

  return pMorph;
}

vec3 evalIris(float t, vec4 s0, vec4 s1) {
  float angle = s0.x * 6.2831853 + (s0.y - 0.5) * 0.03 + sin(uTime * 0.3 + s1.w * 6.2831853) * 0.015;
  float rIn = uIrisInner * mix(0.9, 1.1, s0.z);
  float rOut = uIrisOuter * mix(0.86, 1.10, s1.x);
  float r = mix(rIn, rOut, t) * (uHalfSize.y * 1.9);
  float coneZ = (1.0 - t) * 0.24;

  vec3 local = vec3(cos(angle) * r, sin(angle) * r, coneZ);
  local = rotateX(local, uIrisTilt);
  vec3 center = screenToWorld(0.5, uIrisCenterY, 0.0);
  return center + local;
}

vec3 evalCenter(float t, vec4 s0, vec4 s1) {
  if (uMode == 0) {
    return evalFanPoint(
      t, s0, s1,
      uOrigin, uLength, uSpread, uWaveAmp, uDroop, uCurl,
      uBendMix, uNeckLen, uLayerSnap, uFixedLen, uTime
    );
  }
  if (uMode == 1) {
    return evalBeamHourglassTube(t, s0, s1);
  }
  return evalIris(t, s0, s1);
}

void main() {
  float visRand = aSeed1.x;
  if (visRand > uStrandCount || uReveal <= 0.0001 || uAlpha <= 0.0001) {
    gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
    vSide = 0.0;
    vT = 0.0;
    vBright = 0.0;
    vColorMix = 0.0;
    vAlpha = 0.0;
    vWallOffset = 0.5;
    vIsIris = 0.0;
    return;
  }

  float t = aTSide.x;
  float side = aTSide.y;
  float dt = 1.0 / 95.0;

  vec3 pCurr = evalCenter(t, aSeed0, aSeed1);
  vec3 pPrev = evalCenter(max(0.0, t - dt), aSeed0, aSeed1);
  vec3 pNext = evalCenter(min(1.0, t + dt), aSeed0, aSeed1);

  vec4 clipCurr = uViewProj * vec4(pCurr, 1.0);
  vec4 clipPrev = uViewProj * vec4(pPrev, 1.0);
  vec4 clipNext = uViewProj * vec4(pNext, 1.0);

  vec2 ndcPrev = clipPrev.xy / max(abs(clipPrev.w), 0.0001);
  vec2 ndcNext = clipNext.xy / max(abs(clipNext.w), 0.0001);

  vec2 screenDelta = (ndcNext - ndcPrev) * (uRes * 0.5);
  float len = length(screenDelta);
  vec2 tangent = len > 0.0001 ? screenDelta / len : vec2(1.0, 0.0);
  vec2 normalPx = vec2(-tangent.y, tangent.x);

  float w = max(clipCurr.w, 0.15);
  float baseWidth = uWidth * uDPR * (6.0 / w) * (0.55 + 0.9 * aSeed0.w);
  float totalWidth = baseWidth + abs(w - uFocus) * uDof * uDPR;
  float alphaRatio = baseWidth / max(totalWidth, 0.0001);

  clipCurr.xy += normalPx * (side * totalWidth * 0.5) * (2.0 / uRes) * clipCurr.w;
  gl_Position = clipCurr;

  vSide = side;
  vT = t;

  float baseBright = mix(0.65, 1.35, aSeed1.y) * uBrightBoost;
  if (uMode == 1 && uTubeMorph > 0.001) {
    float ph = aSeed0.x * 6.2831853;
    float rim = pow(abs(cos(ph)), 2.0);
    float satin = mix(1.5, 0.12, rim);
    baseBright = mix(baseBright, satin * uBrightBoost, uTubeMorph);
  }
  if (uMode == 2) {
    baseBright *= mix(1.1, 0.7, t);
  }

  vBright = baseBright;
  vColorMix = aSeed1.z;
  vAlpha = uAlpha * alphaRatio;
  vWallOffset = fract(aSeed0.y * 13.37 + aSeed1.z * 7.91);
  vIsIris = uMode == 2 ? 1.0 : 0.0;
}
`;

export const STRAND_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in float vSide;
in float vT;
in float vBright;
in float vColorMix;
in float vAlpha;
in float vWallOffset;
in float vIsIris;

uniform float uReveal;
uniform vec2 uRes;
uniform float uWallX;
uniform float uWallDim;
uniform float uWallEdgeWidth;
uniform vec3 uHighlight;
uniform vec3 uGold;
uniform vec3 uDeep;

out vec4 fragColor;

void main() {
  if (vAlpha <= 0.0001 || vT > uReveal) {
    discard;
  }

  float x = vSide;
  float outerGlow = exp(-x * x * 2.4);
  float coreGlow = exp(-x * x * 14.0);
  float crossSection = outerGlow + coreGlow;

  float headFade = smoothstep(0.0, 0.02, vT);
  float tipFade = 1.0 - smoothstep(max(0.0, uReveal - 0.06), uReveal, vT);

  vec3 baseColor = mix(uDeep, uGold, vColorMix);
  if (vIsIris > 0.5) {
    baseColor = mix(uHighlight, mix(uGold, uDeep, vT), smoothstep(0.0, 0.42, vT));
  }
  vec3 color = mix(baseColor, uHighlight, clamp(coreGlow * 0.75, 0.0, 1.0));

  float wallFactor = 1.0;
  if (uWallDim < 0.999) {
    float screenX = gl_FragCoord.x / max(uRes.x, 1.0);
    float edge = uWallX + (vWallOffset - 0.5) * 0.035;
    float halfBand = max(0.004, uWallEdgeWidth * 0.5);
    wallFactor = mix(uWallDim, 1.0, smoothstep(edge - halfBand, edge + halfBand, screenX));
  }

  float intensity = crossSection * vBright * vAlpha * headFade * tipFade * wallFactor;
  fragColor = vec4(color * intensity, 1.0);
}
`;

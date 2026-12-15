import { FAN_EVAL_GLSL } from '@/gl/shaders/strand.glsl';

export const BEADS_VERTEX_SHADER = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 aSeed0;
layout(location = 2) in vec4 aSeed1;
layout(location = 3) in vec4 aBeadMeta; // x=sizeR, y=isBigDisc, z=isTwinkle, w=twinkleT

uniform mat4 uViewProj;
uniform vec2 uRes;
uniform vec2 uHalfSize;
uniform float uDPR;
uniform float uTime;
uniform float uAlpha;
uniform int uBeadMode; // 0 = strand wall (W1/W2), 1 = single node glow

// Fan curve uniforms so particle wall walks the exact matching strands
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
uniform float uStrandCount;
uniform float uReveal;
uniform float uWallX;

out vec2 vQuad;
out float vBright;
out float vIsBig;
out float vAlpha;

${FAN_EVAL_GLSL}

void main() {
  if (uAlpha <= 0.0001) {
    gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
    vQuad = vec2(0.0);
    vBright = 0.0;
    vIsBig = 0.0;
    vAlpha = 0.0;
    return;
  }

  vec3 worldPos;
  float alphaMod = 1.0;
  float bright = mix(0.7, 1.9, aBeadMeta.x);
  float isBig = step(0.5, aBeadMeta.y);

  if (uBeadMode == 1) {
    // Beat 2 glowing node at uOrigin
    worldPos = uOrigin;
    bright = 1.85;
  } else {
    if (aSeed1.x > uStrandCount || uReveal <= 0.05) {
      gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
      vQuad = vec2(0.0);
      vBright = 0.0;
      vIsBig = 0.0;
      vAlpha = 0.0;
      return;
    }

    float strandOffset = fract(aSeed0.y * 13.37 + aSeed1.z * 7.91);
    float targetX = uWallX + (strandOffset - 0.5) * 0.035 - 0.008;

    float tCross = uReveal;
    vec3 prevP = evalFanPoint(
      0.0, aSeed0, aSeed1,
      uOrigin, uLength, uSpread, uWaveAmp, uDroop, uCurl,
      uBendMix, uNeckLen, uLayerSnap, uFixedLen, uTime
    );
    float prevSx = 0.5 + prevP.x / max(2.0 * uHalfSize.x, 0.001);

    for (int i = 1; i <= 28; i++) {
      float ti = (float(i) / 28.0) * uReveal;
      vec3 p = evalFanPoint(
        ti, aSeed0, aSeed1,
        uOrigin, uLength, uSpread, uWaveAmp, uDroop, uCurl,
        uBendMix, uNeckLen, uLayerSnap, uFixedLen, uTime
      );
      float sx = 0.5 + p.x / max(2.0 * uHalfSize.x, 0.001);
      if (sx <= targetX) {
        float denom = prevSx - sx;
        float frac = abs(denom) > 0.00001 ? clamp((prevSx - targetX) / denom, 0.0, 1.0) : 0.0;
        float prevT = (float(i - 1) / 28.0) * uReveal;
        tCross = mix(prevT, ti, frac);
        break;
      }
      prevSx = sx;
    }

    float isTwinkle = step(0.5, aBeadMeta.z);
    float finalT = mix(tCross, tCross * mix(0.7, 1.0, aBeadMeta.w), isTwinkle);
    worldPos = evalFanPoint(
      finalT, aSeed0, aSeed1,
      uOrigin, uLength, uSpread, uWaveAmp, uDroop, uCurl,
      uBendMix, uNeckLen, uLayerSnap, uFixedLen, uTime
    );

    float jitter = (fract(aBeadMeta.w * 19.7 + aSeed1.w * 11.3) - 0.5) * 0.008 * (2.0 * uHalfSize.x);
    worldPos.x += jitter;

    if (isTwinkle > 0.5) {
      float twSpeed = mix(1.4, 3.2, aBeadMeta.x);
      float twPhase = aSeed1.w * 6.2831853 + aBeadMeta.w * 6.2831853;
      alphaMod = 0.5 + 0.5 * sin(uTime * twSpeed + twPhase);
    }
  }

  vec4 clipCenter = uViewProj * vec4(worldPos, 1.0);
  float w = max(clipCenter.w, 0.15);

  float r = aBeadMeta.x;
  float smallPx = min((3.0 + r * r * 10.0) * (6.0 / w), 13.0);
  float sizePx = mix(smallPx, min(smallPx * 7.0, 110.0), isBig) * uDPR;

  clipCenter.xy += aCorner * (sizePx * 0.5) * (2.0 / uRes) * clipCenter.w;
  gl_Position = clipCenter;

  vQuad = aCorner;
  vBright = bright;
  vIsBig = isBig;
  vAlpha = uAlpha * alphaMod * mix(1.0, 0.16, isBig);
}
`;

export const BEADS_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 vQuad;
in float vBright;
in float vIsBig;
in float vAlpha;

uniform vec3 uGold;
uniform vec3 uHighlight;

out vec4 fragColor;

void main() {
  float d = length(vQuad);
  if (d >= 1.0 || vAlpha <= 0.0001) {
    discard;
  }

  float soft = smoothstep(1.0, 0.0, d);
  float hotCore = exp(-d * d * 12.0) * (1.0 - vIsBig * 0.72);
  vec3 color = mix(uGold, uHighlight, clamp(hotCore, 0.0, 1.0));
  float intensity = (soft * 0.52 + hotCore * 0.95) * vBright * vAlpha;

  fragColor = vec4(color * intensity, 1.0);
}
`;

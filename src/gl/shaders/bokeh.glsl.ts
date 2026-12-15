export const BOKEH_VERTEX_SHADER = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aCorner; // [-1, 1] quad
layout(location = 1) in vec4 aSeed;   // x=x0, y=y0, z=sizeR, w=phase

uniform mat4 uViewProj;
uniform vec2 uRes;
uniform float uDPR;
uniform float uTime;
uniform float uTau;
uniform float uHalfWidth;
uniform float uHalfHeight;

out vec2 vQuad;
out float vAlphaScale;

void main() {
  float speed = 0.03 + aSeed.z * 0.045;
  float span = max(uHalfWidth * 2.4, 2.0);
  float baseX = (aSeed.x - 0.5) * span;
  float parallaxX = -uTau * (0.04 + aSeed.z * 0.05);
  float worldX = mod(baseX - speed * uTime + parallaxX + span * 0.5, span) - span * 0.5;

  float baseY = (aSeed.y - 0.5) * (uHalfHeight * 1.85);
  float worldY = baseY + sin(uTime * 0.3 + aSeed.w * 6.2831853) * 0.02;
  float worldZ = (aSeed.z - 0.5) * 1.4;

  vec4 clipCenter = uViewProj * vec4(worldX, worldY, worldZ, 1.0);

  float r = aSeed.z;
  float sizePx = (10.0 + r * r * 150.0) * uDPR;
  vec2 offsetClip = aCorner * (sizePx * 0.5) * (2.0 / uRes) * clipCenter.w;
  clipCenter.xy += offsetClip;

  gl_Position = clipCenter;
  vQuad = aCorner;
  vAlphaScale = mix(0.6, 1.1, aSeed.w);
}
`;

export const BOKEH_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 vQuad;
in float vAlphaScale;

uniform vec3 uGold;
uniform float uAlpha;

out vec4 fragColor;

void main() {
  float dist = length(vQuad);
  if (dist >= 1.0) {
    discard;
  }

  float falloff = smoothstep(1.0, 0.08, dist);
  float alpha = falloff * falloff * uAlpha * vAlphaScale;
  fragColor = vec4(uGold * alpha, 1.0);
}
`;

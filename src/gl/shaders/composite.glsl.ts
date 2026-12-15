export const COMPOSITE_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 vUv;

uniform sampler2D uSceneTex;
uniform sampler2D uBlur1Tex;
uniform sampler2D uBlur2Tex;
uniform sampler2D uDitherTex;
uniform vec3 uStage;
uniform vec2 uRes;

out vec4 fragColor;

void main() {
  vec3 sharp = texture(uSceneTex, vUv).rgb;
  vec3 blur1 = texture(uBlur1Tex, vUv).rgb;
  vec3 blur2 = texture(uBlur2Tex, vUv).rgb;

  vec3 c = sharp + blur1 * 0.26 + blur2 * 0.34;
  vec3 mapped = 1.0 - exp(-c * 0.95);

  // Faint radial warm glow near the fibre origin + smooth vignette to #080502 (linear space before dithering)
  vec2 aspectDelta = vec2((vUv.x - 0.5) * (uRes.x / max(uRes.y, 1.0)), vUv.y - 0.5);
  float vig = smoothstep(0.32, 1.18, length(aspectDelta));
  vec3 stageDeepLinear = vec3(0.00098, 0.00038, 0.000062);
  float originDist = length(vUv - vec2(0.82, 0.46));
  float warmGlow = exp(-originDist * originDist * 5.2) * 0.032;
  vec3 bgLinear = mix(uStage, stageDeepLinear, vig) + vec3(0.418, 0.186, 0.044) * warmGlow;

  // Composite over linear stage colour, then convert to sRGB
  vec3 outLinear = bgLinear + (vec3(1.0) - bgLinear) * mapped;
  vec3 srgb = pow(max(outLinear, 0.0), vec3(1.0 / 2.2));

  // 1.5/255 blue-noise dither to eliminate 8-bit banding on #0e0904 gradients
  float noise = texture(uDitherTex, gl_FragCoord.xy / 64.0).r;
  float dither = (noise - 0.5) * (1.5 / 255.0);

  fragColor = vec4(clamp(srgb + dither, 0.0, 1.0), 1.0);
}
`;

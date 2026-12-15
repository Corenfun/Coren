export const FULLSCREEN_VERTEX_SHADER = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aPosition;

out vec2 vUv;

void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

export const DOWNSAMPLE_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 vUv;

uniform sampler2D uTexture;
uniform vec2 uTexelSize;

out vec4 fragColor;

void main() {
  // 4-tap box downsample to prevent firefly aliasing
  vec2 d = uTexelSize * 0.5;
  vec3 c = texture(uTexture, vUv + vec2(-d.x, -d.y)).rgb;
  c += texture(uTexture, vUv + vec2( d.x, -d.y)).rgb;
  c += texture(uTexture, vUv + vec2(-d.x,  d.y)).rgb;
  c += texture(uTexture, vUv + vec2( d.x,  d.y)).rgb;
  fragColor = vec4(c * 0.25, 1.0);
}
`;

export const BLUR_9TAP_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 vUv;

uniform sampler2D uTexture;
uniform vec2 uTexelSize;
uniform vec2 uDirection;

out vec4 fragColor;

void main() {
  // Separable 9-tap Gaussian weights (sigma ~ 2.0)
  vec2 stepUv = uTexelSize * uDirection;
  vec3 sum = texture(uTexture, vUv).rgb * 0.2270270270;

  sum += texture(uTexture, vUv + stepUv * 1.3846153846).rgb * 0.3162162162;
  sum += texture(uTexture, vUv - stepUv * 1.3846153846).rgb * 0.3162162162;

  sum += texture(uTexture, vUv + stepUv * 3.2307692308).rgb * 0.0702702703;
  sum += texture(uTexture, vUv - stepUv * 3.2307692308).rgb * 0.0702702703;

  fragColor = vec4(sum, 1.0);
}
`;

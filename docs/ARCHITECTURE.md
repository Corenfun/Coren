# Coren Architecture

Coren separates its real-time WebGL2 rendering pipeline from React's reconciler. React manages routing, workspace forms, and wallet/UI state, while a single imperative `Engine` instance (`src/gl/Engine.ts`) owns the `<canvas>`, WebGL2 context, shader programs, render targets, and `requestAnimationFrame` loop.

## End-to-End Data Flow

```text
window scroll / wheel input
  │
  ▼  getWindowScrollProgress() -> ScrollController.setTarget(raw)
raw scroll progress [0, 1]
  │
  ▼  ScrollController.step(dt, reducedMotion)
smoothed s [0, 1]  (exponential damping; instant snap under prefers-reduced-motion)
  │
  ▼  clamp(s, 0, 1)
story time tau [0, 1]
  │
  ▼  sampleStory(tau) across Fritsch-Carlson monotone cubic tracks (src/gl/story.ts)
StorySample { cameraPosition, cameraTarget, cameraFov, fanSpread, brushEnergy, beamIntensity, ... }
  │
  ├───────────────────────────────────────────┐
  ▼                                           ▼
GL Uniforms & Scene Objects               DOM Transforms (optional EngineFrameListener)
  - Camera.setPose(...) -> uViewProjection   - Section parallax / opacity / Scramble progress
  - Object.update(sample)                    - Applied via direct style refs, zero React re-renders
  - Targets ping-pong + Program uniforms
  - gl.clear(...) & glRenderable.draw(...)
```

## Key Stages

1. **Scroll Normalization (`src/lib/scroll.ts`)**: `getWindowScrollProgress()` converts `window.scrollY` relative to scrollable document height into a clamped `[0, 1]` scalar. `useScrollEngine` forwards this into `engine.setScrollTarget(raw)` via a passive listener.
2. **Smoothed `s` (`ScrollController`)**: Every animation frame, `ScrollController.step(dt, reducedMotion)` applies frame-rate-independent exponential smoothing (`1 - exp(-stiffness * dt)`) to produce `s`. When `prefers-reduced-motion: reduce` is active, `s` snaps directly to `raw`.
3. **Story Time `tau`**: The smoothed scalar `s` maps into normalized story time `tau` (`[0, 1]`) across the full landing narrative.
4. **Monotone Cubic Tracks (`src/lib/track.ts`, `src/gl/story.ts`)**: `sampleStory(tau)` evaluates Fritsch-Carlson monotone cubic Hermite splines (`createTrack`, `createVec3Track`), guaranteeing smooth $C^1$ camera motion and object envelopes with zero overshoot between keyframes.
5. **Uniforms & GL Draw (`src/gl/Engine.ts`)**: `Engine` updates `Camera` matrices (`uViewProjection`), updates each `GlRenderable` object (`HeroFan`, `Brush`, `Beam`, `Tube`, `Iris`, `Beads`, `Bokeh`), binds offscreen/screen framebuffers (`Targets`), sets uniforms on `Program`, and issues WebGL2 draw calls.
6. **DOM Transforms**: An optional `onFrame(sample)` callback writes scroll-coupled transforms and scramble progress directly to DOM element refs without triggering React state updates at 60/120 Hz.

## Chunk & Boundary Isolation

- `/gl` (`Engine`, `Camera`, `Program`, `Targets`, shaders, objects, `story`) is isolated in its own Vite chunk.
- `/wallet/*` and Web3 SDKs (`ethers`, `@solana/*`, `@cosmjs/*`) are isolated and dynamically imported only when the Connect modal or a chain action is invoked.
- `/pages/Portfolio` is lazy-loaded into its own `dashboard` chunk.
- `src/config/env.ts` validates environment variables via `zod`; missing RPC endpoints disable only the affected chain's checkout while keeping the rest of the application operational.

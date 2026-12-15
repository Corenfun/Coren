# Coren Design Notes

Coren is a clean-energy asset marketplace and settlement workspace. Every visual decision favours calm precision, warm obsidian depth, and hairline metallic restraint—never hype, never pure `#000`/`#fff`, and never purple/blue/teal accents.

## 1. Brand Assets

- **Master Emblem**: Extracted from `Futuristic_Gold_Infinity_Coin_Emblem.png` (opaque `1024×1024` RGB JPEG with baked checkerboard).
- **Masking Pipeline**: Detected the outer bronze ellipse bounding box (`(30, 33)` to `(988, 976)`), normalized to `1024×1024`, trimmed `1.5%` inside the outer rim (`r = 504.32px`), and feathered over `1.5px` (`smoothstep`) so zero checkerboard halo appears on `#0e0904` or `#ffffff`.
- **Generated Files (`/public/brand`)**: `coren-mark-1024.png`, `coren-mark-512.png`, `coren-mark-192.png`, `coren-mark-64.png`, `coren-mark-32.png`, `apple-touch-icon.png` (`180×180`), `favicon.ico` (`16/32/48`), and `og.png` (`1200×630` on `#0e0904` with Geist wordmark and tagline).

## 2. Colour Tokens (`src/styles/tokens.css` & `tailwind.config.ts`)

| Token              | Value                                                         | Purpose & Rationale                                                          |
| ------------------ | ------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `--stage`          | `#0e0904`                                                     | Primary obsidian-umber canvas; avoids sterile pure black.                    |
| `--stage-deep`     | `#080502`                                                     | Edge vignette stop framing the WebGL2 fibre stage.                           |
| `--surface`        | `#151210`                                                     | Primary elevated card and table surface.                                     |
| `--surface-2`      | `#1b1713`                                                     | Interactive control surface (inputs, secondary chips, row hover).            |
| `--surface-3`      | `#221c16`                                                     | Hover / nested well state above `--surface-2`.                               |
| `--charcoal`       | `#1a1816`                                                     | Neutral dark backing matching the emblem interior disc.                      |
| `--line`           | `rgba(231, 189, 100, 0.14)`                                   | Subtle warm hairline rule for cards and dividers.                            |
| `--line-strong`    | `rgba(231, 189, 100, 0.28)`                                   | Active border emphasis and modal framing.                                    |
| `--gold-hi`        | `#f7e6c4`                                                     | Specular highlight stop for brushed-metal gradients and top bevels.          |
| `--gold`           | `#e7bd64`                                                     | Primary metallic accent, focus indicators, active tabs/thumbs.               |
| `--bronze`         | `#a56e36`                                                     | Mid-shadow metallic stop and faint fibre-origin ambient glow (`0.08`).       |
| `--bronze-deep`    | `#6e4723`                                                     | Deep shadow rim for metallic shading.                                        |
| `--text`           | `#f5f4f7`                                                     | Primary warm off-white ink (never pure `#ffffff`).                           |
| `--muted`          | `rgba(245, 244, 247, 0.62)`                                   | Body copy, eyebrows, and secondary labels.                                   |
| `--faint`          | `rgba(245, 244, 247, 0.52)`                                   | Tertiary captions and hints (raised from `0.38` for WCAG AA compliance).     |
| `--ink-on-gold`    | `#1a1204`                                                     | High-contrast dark ink on white/gold primary pill buttons and active thumbs. |
| `--ok`             | `#7fd1a0`                                                     | Desaturated sage green for settled/healthy status dots and chips only.       |
| `--warn`           | `#e7a64a`                                                     | Desaturated amber for cap/pending status dots and chips only.                |
| `--danger`         | `#e0685a`                                                     | Desaturated terracotta for validation errors and blocked status only.        |
| `--gold-grad`      | `linear-gradient(135deg,#f7e6c4 0%,#e7bd64 45%,#a56e36 100%)` | Full metallic gradient for primary disc highlights.                          |
| `--gold-grad-soft` | `linear-gradient(135deg,#f4d898,#c8913f)`                     | Restrained metallic gradient for subtle accents.                             |

## 3. Typography & Viewport Scaling (`src/styles/typography.css`)

- **Base Unit `--u`**: `min(100vw / 1440, 100vh / 900)` on desktop (`1u = 1px` at `1440×900`), switching to `100vw / 430` when viewport width `<= 820px` or portrait (`aspect < 1`).
- **Fonts**: Self-hosted `Geist` (`400`, `500`, `600`) and `Geist Mono` (`400`) in `/public/fonts`, preloaded (`400` + `500`), `font-display: swap`, subset unicode-range covering Latin, Latin-Ext, digits, `→`, `·`, `—`, and `’`.
- **Roles**:
  - `H1`: Geist `400`, `50u` (portrait `clamp()`), `-0.022em`, `1.1`, `text-wrap: balance`.
  - `H2-B`: Geist `400`, `38u` (portrait `clamp()`), `-0.022em`, `1.1`.
  - `H2-C`: Geist `400`, `34u` (portrait `clamp()`), `-0.022em`, `1.1`.
  - `Eyebrow`: Geist `500`, `12u`, uppercase, `0.24em`, `--muted`, preceded by a `14u` SVG gold ring (`1.5px` stroke + `3u` offset dot) with `8u` gap.
  - `Nav`: Geist `600`, `12u`, uppercase, `0.09em`, `1px` gold left-origin underline (`260ms`).
  - `Body`: Geist `400`, `15u`, `1.55`, `--muted`, `max-width: 430u`, `text-wrap: pretty`, `hyphens: none`.
  - `Numerals`: Geist Mono `400`, `font-variant-numeric: tabular-nums`.

## 4. Surfaces, Grain & Motion

- **Stage Backdrop**: `#0e0904` with a `rgba(165, 110, 54, 0.08)` radial origin glow, `#080502` edge vignette, and a static `3%` monochrome noise film grain generated once on an offscreen `<canvas>` (`src/lib/grain.ts`, `mix-blend-mode: soft-light`, `pointer-events: none`).
- **Cards**: `--surface`, `1px var(--line)`, inner bevel `inset 0 1px 0 rgba(247, 230, 196, 0.06)`, shadow `0 30px 80px rgba(0, 0, 0, 0.45)`.
- **`.metal`**: Subtle `4%` conic-gradient sweep + noise, strictly restricted to the logo ring hover glow (`1.2s` 1-turn highlight) and active sidebar item.
- **Motion**: `--ease-out: cubic-bezier(0.22, 1, 0.36, 1)`, `--ease-inout: cubic-bezier(0.65, 0, 0.35, 1)`, `--t-micro: 140ms`, `--t-std: 320ms`, `--t-large: 700ms`. Zero bounce/overshoot; `prefers-reduced-motion: reduce` collapses durations to `0.01ms` and resolves scrambles immediately.

## 5. WCAG 2.1 AA Contrast Audit

Normal text threshold: **4.50:1** (large text: **3.00:1**).

| Foreground                 | `--stage` (`#0e0904`) | `--stage-deep` (`#080502`) | `--surface` (`#151210`) | `--surface-2` (`#1b1713`) | `--surface-3` (`#221c16`) | `--charcoal` (`#1a1816`) | Status        |
| -------------------------- | --------------------: | -------------------------: | ----------------------: | ------------------------: | ------------------------: | -----------------------: | ------------- |
| `--text` (`#f5f4f7`)       |                 18.09 |                      18.56 |                   17.02 |                     16.26 |                     15.39 |                    16.16 | PASS (AAA)    |
| `--muted` (`0.62`)         |                  7.15 |                       7.19 |                    7.01 |                      6.86 |                      6.64 |                     6.83 | PASS (AA)     |
| `--faint` (initial `0.38`) |                _3.29_ |                     _3.25_ |                  _3.36_ |                    _3.37_ |                    _3.34_ |                   _3.37_ | FAIL -> Fixed |
| `--faint` (fixed `0.52`)   |                  5.28 |                       5.27 |                    5.26 |                      5.19 |                      5.08 |                     5.18 | PASS (AA)     |
| `--gold-hi` (`#f7e6c4`)    |                 16.11 |                      16.53 |                   15.16 |                     14.48 |                     13.70 |                    14.39 | PASS (AAA)    |
| `--gold` (`#e7bd64`)       |                 11.19 |                      11.48 |                   10.53 |                     10.06 |                      9.52 |                    10.00 | PASS (AAA)    |
| `--ok` (`#7fd1a0`)         |                 10.88 |                      11.16 |                   10.24 |                      9.78 |                      9.26 |                     9.72 | PASS (AAA)    |
| `--warn` (`#e7a64a`)       |                  9.39 |                       9.63 |                    8.84 |                      8.44 |                      7.99 |                     8.39 | PASS (AAA)    |
| `--danger` (`#e0685a`)     |                  5.94 |                       6.10 |                    5.59 |                      5.34 |                      5.06 |                     5.31 | PASS (AA)     |

Additional interactive pair checks:

- `--ink-on-gold` (`#1a1204`) on Primary Pill (`#f5f4f7`): **16.93:1** (PASS)
- `--ink-on-gold` (`#1a1204`) on Gold (`#e7bd64`): **10.48:1** (PASS)
- `--text` (`#f5f4f7`) on Secondary Pill (`rgba(40,36,32,0.82)` over `#0e0904`): **14.91:1** (PASS)
- Tinted Chip text over `--surface`: Gold (`12.61:1`), OK (`8.93:1`), Warn (`7.80:1`), Danger (`5.12:1`) — all PASS AA.
- `--bronze` (`#a56e36`) measures `3.92:1`–`4.73:1` across dark surfaces and is restricted strictly to metallic borders, gradients, and ambient glow (never body text).

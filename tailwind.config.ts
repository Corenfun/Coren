import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        stage: {
          DEFAULT: 'var(--stage)',
          deep: 'var(--stage-deep)',
        },
        surface: {
          DEFAULT: 'var(--surface)',
          2: 'var(--surface-2)',
          3: 'var(--surface-3)',
        },
        charcoal: 'var(--charcoal)',
        line: {
          DEFAULT: 'var(--line)',
          strong: 'var(--line-strong)',
        },
        gold: {
          hi: 'var(--gold-hi)',
          DEFAULT: 'var(--gold)',
        },
        bronze: {
          DEFAULT: 'var(--bronze)',
          deep: 'var(--bronze-deep)',
        },
        ink: {
          DEFAULT: 'var(--text)',
          muted: 'var(--muted)',
          faint: 'var(--faint)',
          'on-gold': 'var(--ink-on-gold)',
        },
        status: {
          ok: 'var(--ok)',
          warn: 'var(--warn)',
          danger: 'var(--danger)',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
        mono: ['var(--font-mono)'],
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        pill: 'var(--radius-pill)',
      },
      transitionTimingFunction: {
        'coren-out': 'var(--ease-out)',
        'coren-inout': 'var(--ease-inout)',
      },
      transitionDuration: {
        micro: 'var(--t-micro)',
        std: 'var(--t-std)',
        large: 'var(--t-large)',
      },
    },
  },
  plugins: [],
};

export default config;

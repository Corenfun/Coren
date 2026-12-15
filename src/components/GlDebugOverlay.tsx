import { useEffect, useState } from 'react';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Slider } from '@/components/Slider';
import type { Engine, EngineMetrics } from '@/gl/Engine';
import { TAU_KNOTS } from '@/lib/scroll';

export interface GlDebugOverlayProps {
  engine: Engine | null;
  glSupported: boolean;
}

const DEFAULT_METRICS: EngineMetrics = {
  s: 0,
  sSm: 0,
  tau: TAU_KNOTS[0],
  time: 0,
  fps: 0,
  frameMs: 0,
  dpr: 1,
  targetFormat: 'RGBA8',
  reducedMotion: false,
  tauOverride: null,
};

export function GlDebugOverlay({ engine, glSupported }: GlDebugOverlayProps) {
  const [open, setOpen] = useState(false);
  const [metrics, setMetrics] = useState<EngineMetrics>(DEFAULT_METRICS);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === '~' || (event.code === 'Backquote' && event.shiftKey)) {
        event.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!open || !engine) return;
    setMetrics(engine.getMetrics());
    const intervalId = window.setInterval(() => {
      setMetrics(engine.getMetrics());
    }, 100);
    return () => {
      window.clearInterval(intervalId);
    };
  }, [open, engine]);

  if (!open) return null;

  return (
    <aside
      aria-label="WebGL2 Engine Debug Harness"
      className="surface-card fixed bottom-5 left-5 z-50 w-80 rounded-lg p-4 text-xs text-ink"
    >
      <div className="mb-3 flex items-center justify-between border-b border-line pb-2">
        <span className="font-semibold uppercase tracking-[0.14em] text-gold">GL Harness</span>
        <div className="flex items-center gap-2">
          <Chip tone={glSupported ? 'ok' : 'danger'} dot>
            {glSupported ? metrics.targetFormat : 'NO GL2'}
          </Chip>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
            }}
            aria-label="Close debug harness"
            className="focus-ring rounded-sm px-1.5 py-0.5 text-ink-muted hover:text-ink"
          >
            ~
          </button>
        </div>
      </div>

      <dl className="type-mono grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
        <div className="flex justify-between">
          <dt className="text-ink-faint">s</dt>
          <dd>{metrics.s.toFixed(3)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-ink-faint">sSm</dt>
          <dd>{metrics.sSm.toFixed(3)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-ink-faint">tau</dt>
          <dd className="text-gold">{metrics.tau.toFixed(3)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-ink-faint">time</dt>
          <dd>{metrics.time.toFixed(2)}s</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-ink-faint">fps</dt>
          <dd>{metrics.fps}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-ink-faint">frame</dt>
          <dd>{metrics.frameMs.toFixed(2)} ms</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-ink-faint">DPR</dt>
          <dd>{metrics.dpr.toFixed(2)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-ink-faint">motion</dt>
          <dd>{metrics.reducedMotion ? 'reduced' : 'smooth'}</dd>
        </div>
      </dl>

      <div className="mt-4 space-y-2 border-t border-line pt-3">
        <Slider
          label="tau scrubber"
          value={Number(metrics.tau.toFixed(2))}
          min={TAU_KNOTS[0]}
          max={TAU_KNOTS[TAU_KNOTS.length - 1]}
          step={0.01}
          onChange={(nextTau) => {
            engine?.setTauOverride(nextTau);
            if (engine) setMetrics(engine.getMetrics());
          }}
        />
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-ink-faint">
            {metrics.tauOverride !== null ? 'Manual tau locked' : 'Live scroll active'}
          </span>
          {metrics.tauOverride !== null ? (
            <Button
              variant="ghost"
              onClick={() => {
                engine?.setTauOverride(null);
                if (engine) setMetrics(engine.getMetrics());
              }}
            >
              Release
            </Button>
          ) : null}
        </div>
      </div>
    </aside>
  );
}

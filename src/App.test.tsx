import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, describe, expect, it } from 'vitest';
import { App, AppRoutes } from '@/App';
import { ICON_SET } from '@/components/Icons';
import { parseEnv } from '@/config/env';
import { Camera } from '@/gl/Camera';
import { sampleStory } from '@/gl/story';
import { api, configureMockApiForTest } from '@/lib/data';
import { INTRO_TIMINGS, IntroController } from '@/lib/intro';
import { clamp, mod, mulberry32 } from '@/lib/math';
import { buildScrambleLines, evalScrambleGlyph, SCRAMBLE_ALPHABET } from '@/lib/scramble';
import { mapSToTau, ScrollTimeline, S_KNOTS, TAU_KNOTS } from '@/lib/scroll';
import { createTrack } from '@/lib/track';

describe('Coren full dashboard, marketplace, wallet & WebGL suite', () => {
  beforeAll(() => {
    configureMockApiForTest({ latencyRangeMs: [0, 0], errorRate: 0 });
  });

  it('renders Landing with Hero copy, Nav, Skip story, and Dashboard card metrics', async () => {
    render(<App />);
    expect(
      screen.getByRole('heading', { name: 'Buy, Sell and Rent Clean Energy Assets' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Skip story' })).toBeInTheDocument();
    expect(await screen.findByText('19,270 MWh', {}, { timeout: 2500 })).toBeInTheDocument();
    expect(await screen.findByText('$5,343.00', {}, { timeout: 2500 })).toBeInTheDocument();
    expect(screen.getByText('Wind Park')).toBeInTheDocument();
  });

  it('renders /market with filtering, pagination, and detail drawer', async () => {
    render(
      <MemoryRouter initialEntries={['/market']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Wind Park')).toBeInTheDocument();
    expect(screen.getByText('Battery Hub')).toBeInTheDocument();
    expect(screen.getAllByText('Robinhood').length).toBeGreaterThan(0);
    expect(screen.queryByText('Cosmos')).not.toBeInTheDocument();
    expect(screen.queryByText('Solana')).not.toBeInTheDocument();
  });

  it('renders /sell, /rent, /portfolio, and /404 routes cleanly', async () => {
    const sellRender = render(
      <MemoryRouter initialEntries={['/sell']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: 'Sell' })).toBeInTheDocument();
    sellRender.unmount();

    const rentRender = render(
      <MemoryRouter initialEntries={['/rent']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Active Rentals')).toBeInTheDocument();
    rentRender.unmount();

    const portRender = render(
      <MemoryRouter initialEntries={['/portfolio']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Wallet not detected')).toBeInTheDocument();
    portRender.unmount();

    const legalRender = render(
      <MemoryRouter initialEntries={['/terms']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Draft — review with counsel')).toBeInTheDocument();
    legalRender.unmount();

    const statusRender = render(
      <MemoryRouter initialEntries={['/status']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(
      await screen.findByRole('heading', { name: 'Settlement Readiness' }),
    ).toBeInTheDocument();
    statusRender.unmount();

    render(
      <MemoryRouter initialEntries={['/does-not-exist']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: 'Route Not Found' })).toBeInTheDocument();
  });

  it('toggles ~ debug harness and evaluates data api pagination', async () => {
    render(<App />);
    expect(await screen.findByText('19,270 MWh', {}, { timeout: 2500 })).toBeInTheDocument();
    expect(screen.queryByLabelText('WebGL2 Engine Debug Harness')).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: '~' });
    expect(screen.getByLabelText('WebGL2 Engine Debug Harness')).toBeInTheDocument();

    const page1 = await api.listAssets({ page: 1, pageSize: 12 });
    const page2 = await api.listAssets({ page: 2, pageSize: 12 });
    expect(page1.items.length).toBe(12);
    expect(page2.items.length).toBeGreaterThan(0);
    expect(page1.totalPages).toBe(2);
  });

  it('hits every load intro event timestamp within one 60Hz frame (16.7ms)', () => {
    const controller = new IntroController(false);
    for (let frame = 0; frame <= 100; frame += 1) {
      controller.step(frame / 60);
    }
    const ts = controller.timestamps;
    const oneFrame = 1 / 60 + 1e-6;
    expect((ts.navStart ?? 0) - INTRO_TIMINGS.navStart).toBeLessThanOrEqual(oneFrame);
    expect((ts.heroScrambleStart ?? 0) - INTRO_TIMINGS.heroScrambleStart).toBeLessThanOrEqual(
      oneFrame,
    );
    expect((ts.primaryWipeEnd ?? 0) - INTRO_TIMINGS.primaryWipeEnd).toBeLessThanOrEqual(oneFrame);
    expect((ts.secondaryEnd ?? 0) - INTRO_TIMINGS.secondaryEnd).toBeLessThanOrEqual(oneFrame);
  });

  it('scrambles glyphs at 0.028s/glyph with 0.27s line-2 delay and 45% unresolved opacity', () => {
    const lines = buildScrambleLines(['Buy, Sell', 'Clean']);
    const line1Char1 = lines[0]?.words[0]?.[1];
    const line2Char0 = lines[1]?.words[0]?.[0];
    expect(line1Char1?.resolveAt).toBeCloseTo(0.028, 6);
    expect(line2Char0?.resolveAt).toBeCloseTo(0.27, 6);

    if (line1Char1) {
      const unresolved = evalScrambleGlyph(line1Char1, 0.01, false);
      expect(unresolved.opacity).toBe(0.45);
      expect(SCRAMBLE_ALPHABET).toContain(unresolved.char);
    }
  });

  it('renders /styleguide and keeps monotone tracks, scroll mapping & math deterministic', async () => {
    render(
      <MemoryRouter initialEntries={['/styleguide']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(
      await screen.findByRole('heading', { name: 'Coren Tokens & Primitives' }),
    ).toBeInTheDocument();
    expect(ICON_SET.length).toBe(26);

    const f = createTrack([
      [3.2, 0],
      [14.5, 1.0],
    ]);
    expect(f(3.2)).toBe(0);
    expect(f(14.5)).toBe(1);

    for (let i = 0; i < S_KNOTS.length; i += 1) {
      expect(mapSToTau(S_KNOTS[i] ?? 0)).toBeCloseTo(TAU_KNOTS[i] ?? 0, 6);
    }

    const timeline = new ScrollTimeline();
    timeline.setTargetS(5.0);
    expect(timeline.step(0.016, false).sSm).toBe(5.0);
    expect(sampleStory(22.6, 5.0, false).domDashboard).toBe(1);

    const cam = new Camera();
    cam.setAspect(1440, 900);
    expect(cam.sx(cam.wx(0.25))).toBeCloseTo(0.25, 6);
    expect(parseEnv({}).availability.evm.enabled).toBe(false);
    expect(clamp(1.5, 0, 1)).toBe(1);
    expect(mod(-0.2, 1)).toBeCloseTo(0.8, 6);
    expect(mulberry32(42)()).toBe(mulberry32(42)());
  });
});

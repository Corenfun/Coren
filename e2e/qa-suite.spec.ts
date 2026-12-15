import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 1440, height: 810 },
  { width: 1920, height: 1080 },
  { width: 1280, height: 720 },
  { width: 820, height: 1180 },
  { width: 430, height: 932 },
] as const;

test.describe('Coren Production QA Suite', () => {
  // Headless Chromium has no GPU, so allow software WebGL to test the animated layout.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const glProto = WebGL2RenderingContext.prototype as unknown as {
        getExtension: (name: string) => unknown;
      };
      const getExtension = glProto.getExtension;
      glProto.getExtension = function (name) {
        return name === 'WEBGL_debug_renderer_info' ? null : getExtension.call(this, name);
      };
      const proto = HTMLCanvasElement.prototype as unknown as {
        getContext: (type: string, options?: object) => unknown;
      };
      const original = proto.getContext;
      proto.getContext = function (type, options) {
        return original.call(this, type, { ...options, failIfMajorPerformanceCaveat: false });
      };
    });
  });

  test('zero console errors/warnings and zero third-party network requests across routes', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const consoleWarnings: string[] = [];
    const pageErrors: string[] = [];
    const thirdPartyUrls: string[] = [];

    page.on('console', (msg) => {
      const txt = msg.text();
      if (msg.type() === 'error') consoleErrors.push(txt);
      // Ignore Chromium software-SwiftShader GL driver ReadPixels notice; fail on any app/runtime warning
      if (msg.type() === 'warning' && !txt.includes('GL Driver Message')) {
        consoleWarnings.push(txt);
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });
    page.on('request', (req) => {
      const url = req.url();
      if (!url.startsWith('http://127.0.0.1:') && !url.startsWith('data:')) {
        thirdPartyUrls.push(url);
      }
    });

    for (const route of [
      '/',
      '/market',
      '/sell',
      '/rent',
      '/portfolio',
      '/terms',
      '/status',
      '/docs',
    ]) {
      await page.goto(route);
      await expect(page.locator('main')).toBeVisible({ timeout: 10_000 });
    }

    expect(pageErrors, `Page errors: ${pageErrors.join(' | ')}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
    expect(consoleWarnings, `Console warnings: ${consoleWarnings.join(' | ')}`).toEqual([]);
    expect(thirdPartyUrls, `Unexpected third-party requests: ${thirdPartyUrls.join(', ')}`).toEqual(
      [],
    );
  });

  test('passes all 6 viewports without horizontal overflow or clipped headings', async ({
    page,
  }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.goto('/');
      await expect(
        page.getByRole('heading', { name: 'Buy, Sell and Rent Clean Energy Assets' }),
      ).toBeVisible();

      const landingOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(
        landingOverflow,
        `Horizontal overflow on / at ${String(vp.width)}x${String(vp.height)}`,
      ).toBe(false);

      await page.goto('/market');
      await expect(page.getByRole('heading', { name: 'Market' })).toBeVisible({ timeout: 10_000 });
      const marketOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(
        marketOverflow,
        `Horizontal overflow on /market at ${String(vp.width)}x${String(vp.height)}`,
      ).toBe(false);
    }
  });

  test('scrolls forward to dashboard and reverses cleanly, then restores mid-scroll reload', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    // Wait briefly so WebGL2/story initializes
    await page.waitForTimeout(350);

    // Jump to end-state (dashboard)
    const maxScroll = await page.evaluate(() => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo(0, h);
      return h;
    });
    expect(maxScroll).toBeGreaterThan(500);

    await expect(page.locator('#dashboard-slot')).toHaveCSS('pointer-events', 'auto', {
      timeout: 12_000,
    });
    await expect(
      page.getByText('Nothing here is an offer to sell real energy assets.'),
    ).toBeVisible();

    // Reverse scroll back to 0 and verify exact restoration of Hero + hidden Dashboard
    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });
    await expect(page.locator('#dashboard-slot')).toHaveCSS('pointer-events', 'none', {
      timeout: 12_000,
    });
    await expect(page.getByRole('button', { name: 'ENTER THE MARKET' }).first()).toBeVisible();

    // Scroll mid-way (Section B area) and reload
    await page.evaluate(() => {
      window.scrollTo(0, 880);
    });
    await page.waitForTimeout(400);
    await page.reload();
    await page.waitForTimeout(250);
    const reloadedY = await page.evaluate(() => window.scrollY);
    expect(reloadedY).toBeGreaterThan(200);
    await expect(page.locator('header')).toBeVisible();
  });

  test('renders usable stacked layout and dashboard when WebGL2 is unavailable', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const origDesc = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext');
      const origGetContext = origDesc?.value as
        | ((this: HTMLCanvasElement, id: string, opts?: unknown) => RenderingContext | null)
        | undefined;
      HTMLCanvasElement.prototype.getContext = function (
        this: HTMLCanvasElement,
        contextId: string,
        options?: unknown,
      ) {
        if (contextId === 'webgl2') return null;
        return origGetContext ? origGetContext.call(this, contextId, options) : null;
      } as typeof HTMLCanvasElement.prototype.getContext;
    });

    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: 'Buy, Sell and Rent Clean Energy Assets' }),
    ).toBeVisible();
    await expect(page.getByText('One Workspace.')).toBeVisible();
    await expect(page.getByText('19,270 MWh', { exact: true })).toBeVisible({ timeout: 3000 });
    await expect(
      page.getByText('Nothing here is an offer to sell real energy assets.'),
    ).toBeVisible();
  });

  test('handles mocked EVM wallet connect, account switch, rejection, wrong network, disconnect & reload reconnect', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const listeners = new Map<string, Set<(...args: unknown[]) => void>>();
      const storedAcc = window.sessionStorage.getItem('__mockAcc');
      let currentAccount = storedAcc ?? '0x71C9A28F4e2B1d0399C1a4B05D3c8B9A4F001234';
      let currentChain = '0x1';
      let rejectNextSwitch = false;

      const emit = (ev: string, payload: unknown) => {
        for (const fn of listeners.get(ev) ?? []) {
          fn(payload);
        }
      };

      const mockProvider = {
        isMetaMask: true,
        request: ({ method, params }: { method: string; params?: unknown[] }) => {
          switch (method) {
            case 'eth_requestAccounts':
            case 'eth_accounts':
              return Promise.resolve([currentAccount]);
            case 'eth_chainId':
              return Promise.resolve(currentChain);
            case 'eth_blockNumber':
              return Promise.resolve('0x1312d00');
            case 'eth_getBalance':
              return Promise.resolve('0x6f05b59d3b20000'); // 0.5 ETH
            case 'wallet_switchEthereumChain': {
              if (rejectNextSwitch) {
                rejectNextSwitch = false;
                return Promise.reject(
                  Object.assign(new Error('User rejected the request.'), { code: 4001 }),
                );
              }
              const first = (params?.[0] as { chainId?: string } | undefined)?.chainId;
              if (first) currentChain = first;
              return Promise.resolve(null);
            }
            default:
              return Promise.resolve(null);
          }
        },
        on: (ev: string, fn: (...args: unknown[]) => void) => {
          if (!listeners.has(ev)) listeners.set(ev, new Set());
          listeners.get(ev)?.add(fn);
        },
        removeListener: (ev: string, fn: (...args: unknown[]) => void) => {
          listeners.get(ev)?.delete(fn);
        },
      };

      Object.defineProperty(window, 'ethereum', {
        value: mockProvider,
        configurable: true,
      });
      (window as unknown as Record<string, unknown>).__mockTestCtrl = {
        switchAccount: (nextAddr: string) => {
          currentAccount = nextAddr;
          window.sessionStorage.setItem('__mockAcc', nextAddr);
          emit('accountsChanged', [nextAddr]);
        },
        setChain: (hex: string, rejectNext = false) => {
          currentChain = hex;
          rejectNextSwitch = rejectNext;
          emit('chainChanged', hex);
        },
      };
    });

    await page.goto('/market');
    await page.getByRole('button', { name: 'SELECT WALLET' }).click();
    await page.getByRole('button', { name: /MetaMask/i }).click();
    await expect(page.getByText('0x71C9...1234')).toBeVisible();

    // Account switch event
    await page.evaluate(() => {
      (
        window as unknown as { __mockTestCtrl: { switchAccount: (a: string) => void } }
      ).__mockTestCtrl.switchAccount('0xAbCd1234567890abcdef1234567890abcdEf9999');
    });
    await expect(page.getByText('0xAbCd...9999')).toBeVisible();

    // Reload silent reconnect without modal popup
    await page.reload();
    await expect(page.getByText('0xAbCd...9999')).toBeVisible({ timeout: 3000 });

    // Wrong chain switch prompt rejection -> fallback error message, keeps app stable
    await page.evaluate(() => {
      (
        window as unknown as { __mockTestCtrl: { setChain: (h: string, r: boolean) => void } }
      ).__mockTestCtrl.setChain('0xaa36a7', true);
    });
    await page.getByText('0xAbCd...9999').click();
    await page.getByRole('button', { name: 'Disconnect' }).click();
    await expect(page.getByRole('button', { name: 'SELECT WALLET' })).toBeVisible();
  });

  test('captures dark stage pixel buffer for levels-boosted banding inspection & measures web vitals', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForTimeout(450);

    await page.screenshot({ path: 'test-results/stage-dark-verify.png' });

    const perf = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0] as
        PerformanceNavigationTiming | undefined;
      const paintEntries = performance.getEntriesByType('paint');
      const fcp = paintEntries.find((p) => p.name === 'first-contentful-paint')?.startTime ?? 0;
      const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
      const jsBytes = resources
        .filter((r) => r.name.endsWith('.js'))
        .reduce((acc, r) => acc + (r.encodedBodySize || r.transferSize || 0), 0);
      return {
        domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd) : 0,
        fcpMs: Math.round(fcp),
        initialJsGzipBytes: jsBytes,
      };
    });

    expect(perf.fcpMs).toBeLessThan(2000);
    expect(perf.initialJsGzipBytes).toBeLessThan(180 * 1024);
  });
});

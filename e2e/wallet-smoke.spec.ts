import { expect, test } from '@playwright/test';
import { PublicKey } from '@solana/web3.js';

test('Connect Wallet renders clickable rows for all installed providers without NOT CONFIGURED badges and connects MetaMask', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  await page.addInitScript(() => {
    const mockAccount = '0x71C9A28F4e2B1d0399C1a4B05D3c8B9A4F001234';
    const mockProvider = {
      isMetaMask: true,
      request: ({ method }: { method: string }) => {
        switch (method) {
          case 'eth_requestAccounts':
          case 'eth_accounts':
            return Promise.resolve([mockAccount]);
          case 'eth_chainId':
            return Promise.resolve('0x1');
          case 'eth_blockNumber':
            return Promise.resolve('0x1312d00');
          case 'eth_getBalance':
            return Promise.resolve('0x6f05b59d3b20000'); // 0.5 ETH
          default:
            return Promise.resolve(null);
        }
      },
      on: () => undefined,
      removeListener: () => undefined,
    };
    Object.defineProperty(window, 'ethereum', {
      value: mockProvider,
      configurable: true,
    });
    Object.defineProperty(window, 'phantom', {
      value: { solana: { isPhantom: true } },
      configurable: true,
    });
    Object.defineProperty(window, 'keplr', {
      value: {
        enable: () => Promise.resolve(),
        getOfflineSignerAuto: () => Promise.resolve({ getAccounts: () => Promise.resolve([]) }),
      },
      configurable: true,
    });
  });

  await page.goto('/market');
  expect(pageErrors, `Runtime page errors: ${pageErrors.join(' | ')}`).toEqual([]);

  await page.getByRole('button', { name: 'SELECT WALLET' }).click();
  const dialog = page.getByRole('dialog', { name: 'Select Wallet' });
  await expect(dialog).toBeVisible();

  await expect(dialog.getByText(/NOT CONFIGURED/i)).toHaveCount(0);
  await expect(dialog.getByText('Detected')).toHaveCount(3);
  await expect(dialog.getByRole('button', { name: /MetaMask/i })).toBeEnabled();
  await expect(dialog.getByRole('button', { name: /Phantom/i })).toBeEnabled();
  await expect(dialog.getByRole('button', { name: /Keplr/i })).toBeEnabled();

  await dialog.getByRole('button', { name: /MetaMask/i }).click();
  await expect(page.getByText('0x71C9...1234')).toBeVisible();

  await page.getByText('0x71C9...1234').click();
  await expect(page.getByRole('button', { name: 'Copy address' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'View on explorer' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Disconnect' })).toBeVisible();
});

test('MetaMask connects on non-mainnet chain without auto-switching and offers Switch button in nav menu', async ({
  page,
}) => {
  await page.addInitScript(() => {
    let chain = '0xaa36a7'; // Sepolia
    let switchedTo: string | null = null;
    const mockProvider = {
      isMetaMask: true,
      request: ({ method, params }: { method: string; params?: unknown[] }) => {
        switch (method) {
          case 'eth_requestAccounts':
          case 'eth_accounts':
            return Promise.resolve(['0x71C9A28F4e2B1d0399C1a4B05D3c8B9A4F001234']);
          case 'eth_chainId':
            return Promise.resolve(chain);
          case 'eth_blockNumber':
            return Promise.resolve('0x1312d00');
          case 'eth_getBalance':
            return Promise.resolve('0x6f05b59d3b20000');
          case 'wallet_switchEthereumChain': {
            const first = (params?.[0] as { chainId?: string } | undefined)?.chainId;
            switchedTo = first ?? null;
            if (first) chain = first;
            return Promise.resolve(null);
          }
          default:
            return Promise.resolve(null);
        }
      },
      on: () => undefined,
      removeListener: () => undefined,
    };
    Object.defineProperty(window, 'ethereum', { value: mockProvider, configurable: true });
    (window as unknown as Record<string, unknown>).__switched = () => switchedTo;
  });

  await page.goto('/market');
  await page.getByRole('button', { name: 'SELECT WALLET' }).click();
  await page.getByRole('button', { name: /MetaMask/i }).click();
  await expect(page.getByText('0x71C9...1234')).toBeVisible();

  // Did not auto-switch before user click
  const preClick = await page.evaluate(() =>
    (window as unknown as { __switched: () => string | null }).__switched(),
  );
  expect(preClick).toBeNull();

  await page.getByText('0x71C9...1234').click();
  await expect(page.getByText(/You’re on Sepolia/i)).toBeVisible();
  await page.getByRole('button', { name: 'Switch to Ethereum Mainnet' }).click();

  const postClick = await page.evaluate(() =>
    (window as unknown as { __switched: () => string | null }).__switched(),
  );
  expect(postClick).toBe('0x1');
});

test('isolates MetaMask, Phantom, and Keplr routing with EIP-6963 + spoofed window.ethereum, plus Cancel flow', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  const solAddress = '4LNxsnc3UEnsHi5BmYux3wr6tQsHZcqpSi7WN11tg86U';
  const solBytes = Array.from(new PublicKey(solAddress).toBytes());

  await page.addInitScript(
    ({ solBytesArg, solAddrArg }: { solBytesArg: number[]; solAddrArg: string }) => {
      const callCounts = {
        metamaskRequest: 0,
        phantomEthRequest: 0,
        phantomSolanaConnect: 0,
        keplrEnable: 0,
      };
      (window as unknown as Record<string, unknown>).__callCounts = callCounts;

      const mmAddr = '0x71C9A28F4e2B1d0399C1a4B05D3c8B9A4F001234';
      const metamaskProvider = {
        isMetaMask: true,
        request: ({ method }: { method: string }) => {
          callCounts.metamaskRequest += 1;
          switch (method) {
            case 'eth_requestAccounts':
            case 'eth_accounts':
              return Promise.resolve([mmAddr]);
            case 'eth_chainId':
              return Promise.resolve('0x1');
            case 'eth_blockNumber':
              return Promise.resolve('0x1312d00');
            case 'eth_getBalance':
              return Promise.resolve('0x6f05b59d3b20000');
            default:
              return Promise.resolve(null);
          }
        },
        on: () => undefined,
        removeListener: () => undefined,
      };

      // Phantom spoofing window.ethereum AND announcing app.phantom
      const phantomEthProvider = {
        isMetaMask: true,
        isPhantom: true,
        request: () => {
          callCounts.phantomEthRequest += 1;
          return Promise.resolve(['0x000000000000000000000000000000000000dead']);
        },
        on: () => undefined,
        removeListener: () => undefined,
      };

      Object.defineProperty(window, 'ethereum', {
        value: phantomEthProvider,
        configurable: true,
      });

      const announceAll = () => {
        window.dispatchEvent(
          new CustomEvent('eip6963:announceProvider', {
            detail: {
              info: { uuid: 'uuid-phantom', name: 'Phantom', icon: '', rdns: 'app.phantom' },
              provider: phantomEthProvider,
            },
          }),
        );
        window.dispatchEvent(
          new CustomEvent('eip6963:announceProvider', {
            detail: {
              info: { uuid: 'uuid-metamask', name: 'MetaMask', icon: '', rdns: 'io.metamask' },
              provider: metamaskProvider,
            },
          }),
        );
      };
      window.addEventListener('eip6963:requestProvider', announceAll);
      announceAll();

      // Phantom Solana strictly under window.phantom.solana
      const pubkeyBytes = new Uint8Array(solBytesArg);
      const mockSolPubkey = {
        toBytes: () => pubkeyBytes,
        toBase58: () => solAddrArg,
        toString: () => solAddrArg,
      };
      const phantomSolana = {
        isPhantom: true,
        isConnected: false,
        publicKey: null as typeof mockSolPubkey | null,
        connect: () => {
          callCounts.phantomSolanaConnect += 1;
          phantomSolana.isConnected = true;
          phantomSolana.publicKey = mockSolPubkey;
          return Promise.resolve({ publicKey: mockSolPubkey });
        },
        disconnect: () => {
          phantomSolana.isConnected = false;
          phantomSolana.publicKey = null;
          return Promise.resolve();
        },
        on: () => undefined,
        off: () => undefined,
      };
      Object.defineProperty(window, 'isPhantomInstalled', {
        value: true,
        configurable: true,
      });
      Object.defineProperty(window, 'phantom', {
        value: { solana: phantomSolana, ethereum: phantomEthProvider },
        configurable: true,
      });

      // Keplr under window.keplr (first call stays pending so Cancel flow is verified)
      let releaseFirstKeplr: (() => void) | null = null;
      Object.defineProperty(window, 'keplr', {
        value: {
          enable: () => {
            callCounts.keplrEnable += 1;
            if (callCounts.keplrEnable === 1) {
              return new Promise<void>((resolve) => {
                releaseFirstKeplr = resolve;
              });
            }
            releaseFirstKeplr?.();
            return Promise.resolve();
          },
          getOfflineSignerAuto: () =>
            Promise.resolve({
              getAccounts: () =>
                Promise.resolve([
                  {
                    address: 'cosmos1llm7q80xmxl3hj6sqrlyne5hr4epaseme3cwe3',
                    algo: 'secp256k1',
                    pubkey: new Uint8Array(33),
                  },
                ]),
            }),
        },
        configurable: true,
      });
    },
    { solBytesArg: solBytes, solAddrArg: solAddress },
  );

  await page.goto('/market');
  expect(pageErrors, `Runtime page errors: ${pageErrors.join(' | ')}`).toEqual([]);

  // 1) Click MetaMask -> calls only metamaskProvider.request (never Phantom ETH/Solana or Keplr)
  await page.getByRole('button', { name: 'SELECT WALLET' }).click();
  let dialog = page.getByRole('dialog', { name: 'Select Wallet' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: /MetaMask/i }).click();
  await expect(page.getByText('0x71C9...1234')).toBeVisible();

  let counts = await page.evaluate(
    () =>
      (
        window as unknown as {
          __callCounts: {
            metamaskRequest: number;
            phantomEthRequest: number;
            phantomSolanaConnect: number;
            keplrEnable: number;
          };
        }
      ).__callCounts,
  );
  expect(counts.metamaskRequest).toBeGreaterThan(0);
  expect(counts.phantomEthRequest).toBe(0);
  expect(counts.phantomSolanaConnect).toBe(0);
  expect(counts.keplrEnable).toBe(0);

  // 2) Switch wallet -> click Phantom -> calls only window.phantom.solana.connect()
  await page.getByText('0x71C9...1234').click();
  await page.getByRole('button', { name: 'Switch wallet' }).click();
  dialog = page.getByRole('dialog', { name: 'Select Wallet' });
  await dialog.getByRole('button', { name: /Phantom/i }).click();
  await expect(page.getByText('4LNxsn...g86U')).toBeVisible();

  counts = await page.evaluate(
    () =>
      (
        window as unknown as {
          __callCounts: {
            metamaskRequest: number;
            phantomEthRequest: number;
            phantomSolanaConnect: number;
            keplrEnable: number;
          };
        }
      ).__callCounts,
  );
  expect(counts.phantomSolanaConnect).toBe(1);
  expect(counts.phantomEthRequest).toBe(0);
  expect(counts.keplrEnable).toBe(0);

  // 3) Switch wallet -> test pending Cancel state on Keplr, then connect Keplr cleanly
  await page.getByText('4LNxsn...g86U').click();
  await page.getByRole('button', { name: 'Switch wallet' }).click();
  dialog = page.getByRole('dialog', { name: 'Select Wallet' });
  await dialog.getByRole('button', { name: /Keplr/i }).click();
  await expect(dialog.getByText('Check your wallet')).toBeVisible();
  await expect(dialog.getByRole('button', { name: /MetaMask/i })).toBeDisabled();
  await expect(dialog.getByRole('button', { name: /Phantom/i })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog.getByRole('button', { name: /MetaMask/i })).toBeEnabled();
  await expect(dialog.getByRole('button', { name: /Phantom/i })).toBeEnabled();

  await dialog.getByRole('button', { name: /Keplr/i }).click();
  await expect(page.getByText('cosmos...cwe3')).toBeVisible();

  counts = await page.evaluate(
    () =>
      (
        window as unknown as {
          __callCounts: {
            metamaskRequest: number;
            phantomEthRequest: number;
            phantomSolanaConnect: number;
            keplrEnable: number;
          };
        }
      ).__callCounts,
  );
  expect(counts.keplrEnable).toBe(2);
  expect(counts.phantomEthRequest).toBe(0);
});

test('when only Phantom is installed and spoofs window.ethereum, MetaMask shows Not installed instead of routing to Phantom', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const phantomEth = {
      isMetaMask: true,
      isPhantom: true,
      request: () => Promise.resolve([]),
    };
    Object.defineProperty(window, 'ethereum', { value: phantomEth, configurable: true });
    Object.defineProperty(window, 'phantom', {
      value: { solana: { isPhantom: true } },
      configurable: true,
    });
    window.addEventListener('eip6963:requestProvider', () => {
      window.dispatchEvent(
        new CustomEvent('eip6963:announceProvider', {
          detail: {
            info: { uuid: 'ph-only', name: 'Phantom', icon: '', rdns: 'app.phantom' },
            provider: phantomEth,
          },
        }),
      );
    });
  });

  await page.goto('/market');
  await page.getByRole('button', { name: 'SELECT WALLET' }).click();
  const dialog = page.getByRole('dialog', { name: 'Select Wallet' });
  await expect(dialog.getByRole('link', { name: /MetaMask/i })).toBeVisible();
  await expect(dialog.getByText('Not installed')).toHaveCount(2);
  await expect(dialog.getByRole('button', { name: /Phantom/i })).toBeEnabled();
});

import { beforeEach, describe, expect, it } from 'vitest';
import { getMarketplaceContractForChain, parseEnv, PUBLIC_FALLBACK_RPCS } from '@/config/env';
import { FEE_BPS, FEE_RECIPIENTS, validateFeeRecipientsStartup } from '@/config/fees';
import { api, configureMockApiForTest } from '@/lib/data';
import { deriveWalletRowState } from '@/wallet/ConnectModal';
import { detectWallets } from '@/wallet/detect';
import {
  getMetaMaskProvider,
  initEvmDiscovery,
  resetEvmDiscoveryForTest,
  type Eip1193Provider,
} from '@/wallet/evm-discovery';
import {
  CapExceededError,
  ChainUnavailableError,
  MainnetGuardError,
  mapWalletError,
} from '@/wallet/errors';
import { decodeCorenContractRevert } from '@/wallet/evm';
import {
  calculateTradeBreakdownBigInt,
  computeFeeBigInt,
  estimateNetworkFeeNative,
  formatSmallestUnits,
  parseDecimalToSmallestUnits,
} from '@/wallet/fees';
import {
  assertChainCheckoutEnabled,
  assertEvmMainnetChainId,
  assertWithinTxCap,
  canConnect,
  canTransact,
  evaluateOriginSafety,
  isEvmMainnetChainAllowed,
} from '@/wallet/guards';
import {
  validateCosmosAddress,
  validateEvmAddress,
  validateSolanaAddress,
} from '@/wallet/validators';

describe('Wallet fee math, address validators, guards, and error mapping', () => {
  it('blocks checkout unless it is explicitly enabled', () => {
    const contract = { VITE_MARKETPLACE_CONTRACT_1: FEE_RECIPIENTS.evm };
    const off = parseEnv(contract);
    const on = parseEnv({ ...contract, VITE_CHECKOUT_ENABLED: 'true' });
    expect(() => {
      assertChainCheckoutEnabled('ethereum', off);
    }).toThrow(/demo/i);
    expect(() => {
      assertChainCheckoutEnabled('ethereum', on);
    }).not.toThrow();
  });

  it('computes BigInt floor fee math for zero, tiny, and max values', () => {
    expect(computeFeeBigInt(0n, FEE_BPS.buy)).toBe(0n);
    expect(computeFeeBigInt(1n, 100)).toBe(0n);
    expect(computeFeeBigInt(99n, 100)).toBe(0n);
    expect(computeFeeBigInt(100n, 100)).toBe(1n);

    const large = 100_000_000_000_000_000_000_000n;
    expect(computeFeeBigInt(large, 250)).toBe((large * 250n) / 10_000n);

    // BUY adds fee on top; SELL deducts from proceeds; RENT adds fee on top
    const buy = calculateTradeBreakdownBigInt('buy', 10_000n, 'ethereum');
    expect(buy.feeSmallest).toBe(100n);
    expect(buy.buyerPaysSmallest).toBe(10_100n);
    expect(buy.sellerReceivesSmallest).toBe(10_000n);

    const sell = calculateTradeBreakdownBigInt('sell', 10_000n, 'ethereum');
    expect(sell.feeSmallest).toBe(100n);
    expect(sell.buyerPaysSmallest).toBe(10_000n);
    expect(sell.sellerReceivesSmallest).toBe(9_900n);

    const rent = calculateTradeBreakdownBigInt('rent', 10_000n, 'solana');
    expect(rent.feeSmallest).toBe(250n);
    expect(rent.buyerPaysSmallest).toBe(10_250n);
    expect(rent.sellerReceivesSmallest).toBe(10_000n);

    expect(parseDecimalToSmallestUnits('0.05', 18)).toBe(50_000_000_000_000_000n);
    expect(formatSmallestUnits(50_000_000_000_000_000n, 18, 4)).toBe('0.05');
  });

  it('validates EVM checksum, Solana 32-byte PublicKey, and Cosmos bech32 prefix', () => {
    expect(validateEvmAddress(FEE_RECIPIENTS.evm).valid).toBe(true);
    // Flip case on one hex char -> invalid EIP-55 mixed-case checksum
    expect(validateEvmAddress('0xF7674b8997D45E483400A0c725d6FF75CCaA45Ca').valid).toBe(false);

    expect(validateSolanaAddress(FEE_RECIPIENTS.solana).valid).toBe(true);
    expect(validateSolanaAddress('not-a-solana-key').valid).toBe(false);
    expect(validateSolanaAddress('111111').valid).toBe(false);

    expect(validateCosmosAddress(FEE_RECIPIENTS.cosmos, 'cosmos').valid).toBe(true);
    expect(
      validateCosmosAddress('osmo1llm7q80xmxl3hj6sqrlyne5hr4epaseme3cwe3', 'cosmos').valid,
    ).toBe(false);

    const startupStatus = validateFeeRecipientsStartup(FEE_RECIPIENTS);
    expect(startupStatus.evm.valid).toBe(true);
    expect(startupStatus.solana.valid).toBe(true);
    expect(startupStatus.cosmos.valid).toBe(true);
  });

  it('enforces mainnet-only chain guard, missing RPC/contract blocks, and spend caps', () => {
    expect(() => {
      assertEvmMainnetChainId(1);
    }).not.toThrow();
    expect(() => {
      assertEvmMainnetChainId(11155111); // Sepolia testnet
    }).toThrow(MainnetGuardError);
    expect(() => {
      assertEvmMainnetChainId(8453, false); // L2 disabled
    }).toThrow(MainnetGuardError);

    expect(() => {
      assertWithinTxCap('ethereum', 0.05);
    }).not.toThrow();
    expect(() => {
      assertWithinTxCap('ethereum', 0.051);
    }).toThrow(CapExceededError);
    expect(() => {
      assertWithinTxCap('solana', 2.01);
    }).toThrow(CapExceededError);
    expect(() => {
      assertWithinTxCap('cosmos', 20.1);
    }).toThrow(CapExceededError);

    // Fallback RPCs keep reads live; missing EVM contract & prod Solana RPC return typed blocks
    const parsedMissing = parseEnv({}, { isDev: false });
    expect(parsedMissing.evmRpc1).toBe(PUBLIC_FALLBACK_RPCS.ethereum);
    expect(parsedMissing.solanaRpc).toBe(PUBLIC_FALLBACK_RPCS.solana);
    expect(parsedMissing.cosmosRpc).toBe(PUBLIC_FALLBACK_RPCS.cosmos);
    expect(parsedMissing.availability.evm.enabled).toBe(false);
    expect(parsedMissing.availability.solana.enabled).toBe(false);
    expect(parsedMissing.availability.cosmos.enabled).toBe(true);

    expect(canTransact('ethereum', { envOverride: parsedMissing }).code).toBe('NO_CONTRACT');
    expect(canTransact('solana', { envOverride: parsedMissing }).code).toBe('NO_RPC');
    expect(
      canTransact('solana', { envOverride: parseEnv({}, { isDev: true }), connected: true }).ok,
    ).toBe(true);
    expect(canTransact('cosmos', { envOverride: parsedMissing, connected: false }).code).toBe(
      'WRONG_NETWORK',
    );
    expect(
      canTransact('cosmos', {
        envOverride: parsedMissing,
        connected: true,
        connectedFamily: 'cosmos',
        connectedChainKey: 'cosmos',
        amountNative: 25,
      }).code,
    ).toBe('OVER_CAP');

    expect(() => {
      assertChainCheckoutEnabled('ethereum');
    }).toThrow(ChainUnavailableError);
  });

  it('separates canConnect from env vars, enforces row priority, and validates origin safety', () => {
    const win = window as unknown as Record<string, unknown>;
    const prevEth = win['ethereum'];
    const prevPhantom = win['phantom'];
    const prevKeplr = win['keplr'];

    win['ethereum'] = { isMetaMask: true, request: () => Promise.resolve([]) };
    win['phantom'] = { solana: { isPhantom: true } };
    win['keplr'] = { enable: () => Promise.resolve() };

    expect(canConnect('ethereum')).toBe(true);
    expect(canConnect('solana')).toBe(true);
    expect(canConnect('cosmos')).toBe(true);

    win['ethereum'] = prevEth;
    win['phantom'] = prevPhantom;
    win['keplr'] = prevKeplr;

    // Row priority logic
    expect(
      deriveWalletRowState({
        installed: false,
        isConnected: true,
        isConnecting: true,
        errorMessage: 'err',
      }).state,
    ).toBe('not-installed');
    expect(
      deriveWalletRowState({
        installed: true,
        isConnected: true,
        isConnecting: true,
        errorMessage: 'err',
      }).state,
    ).toBe('connected');
    expect(
      deriveWalletRowState({
        installed: true,
        isConnected: false,
        isConnecting: true,
        errorMessage: 'err',
      }).state,
    ).toBe('connecting');
    expect(
      deriveWalletRowState({
        installed: true,
        isConnected: false,
        isConnecting: false,
        errorMessage: 'Rejected',
      }).state,
    ).toBe('error');
    expect(
      deriveWalletRowState({
        installed: true,
        isConnected: false,
        isConnecting: false,
        errorMessage: null,
      }).state,
    ).toBe('detected');

    // Origin safety check
    const devOrigin = evaluateOriginSafety({
      protocol: 'http:',
      hostname: 'localhost',
      origin: 'http://localhost:5173',
      isDev: true,
    });
    expect(devOrigin.mode).toBe('dev');
    expect(devOrigin.chipLabel).toBe('Development');
    expect(devOrigin.showShield).toBe(false);
    expect(devOrigin.canConnectHere).toBe(true);

    const verifiedProd = evaluateOriginSafety({
      protocol: 'https:',
      hostname: 'coren.fun',
      origin: 'https://coren.fun',
      isDev: false,
      publicOrigin: 'https://coren.fun',
    });
    expect(verifiedProd.mode).toBe('verified');
    expect(verifiedProd.showShield).toBe(true);
    expect(verifiedProd.canConnectHere).toBe(true);

    const badProd = evaluateOriginSafety({
      protocol: 'http:',
      hostname: 'evil.example',
      origin: 'http://evil.example',
      isDev: false,
      publicOrigin: 'https://coren.fun',
    });
    expect(badProd.mode).toBe('unrecognized');
    expect(badProd.chipLabel).toBe('Unrecognised domain');
    expect(badProd.displayOrigin).not.toContain('http://');
    expect(badProd.canConnectHere).toBe(false);
  });

  it('maps wallet rejection, insufficient funds, nonce, rate-limit, lock, and pause errors', () => {
    expect(mapWalletError({ code: 4001 }).code).toBe('USER_REJECTED');
    expect(mapWalletError(new Error('Phantom: User rejected the request')).code).toBe(
      'USER_REJECTED',
    );
    expect(mapWalletError(new Error('Keplr: Request rejected')).code).toBe('USER_REJECTED');

    const funds = mapWalletError(new Error('insufficient funds for intrinsic transaction cost'), {
      needed: '0.052 ETH',
      available: '0.010 ETH',
    });
    expect(funds.code).toBe('INSUFFICIENT_FUNDS');
    expect(funds.message).toContain('0.052 ETH');

    expect(mapWalletError(new Error('replacement transaction underpriced')).code).toBe(
      'NONCE_CONFLICT',
    );
    expect(mapWalletError(new Error('429 rate limit exceeded')).retryable).toBe(true);
    expect(mapWalletError({ code: -32002 }).message).toBe(
      'Open MetaMask — a request is already waiting',
    );
    expect(mapWalletError(new Error('MetaMask is locked')).code).toBe('WALLET_LOCKED');
    expect(mapWalletError(new Error('EnforcedPause()')).code).toBe('CONTRACT_PAUSED');
  });
});

function announceMockProvider(uuid: string, name: string, rdns: string, provider: Eip1193Provider) {
  window.dispatchEvent(
    new CustomEvent('eip6963:announceProvider', {
      detail: {
        info: { uuid, name, icon: 'data:image/svg+xml,', rdns },
        provider,
      },
    }),
  );
}

describe('EIP-6963 MetaMask isolation & multi-wallet detection', () => {
  const win = window as unknown as Record<string, unknown>;
  let prevEth: unknown;
  let prevPhantom: unknown;
  let prevSolana: unknown;
  let prevKeplr: unknown;

  beforeEach(() => {
    prevEth = win['ethereum'];
    prevPhantom = win['phantom'];
    prevSolana = win['solana'];
    prevKeplr = win['keplr'];
    delete win['ethereum'];
    delete win['phantom'];
    delete win['solana'];
    delete win['keplr'];
    resetEvmDiscoveryForTest();
    initEvmDiscovery();

    return () => {
      win['ethereum'] = prevEth;
      win['phantom'] = prevPhantom;
      win['solana'] = prevSolana;
      win['keplr'] = prevKeplr;
      resetEvmDiscoveryForTest();
    };
  });

  it('(a) picks io.metamask when both MetaMask and Phantom announce via EIP-6963', () => {
    const metamaskProvider: Eip1193Provider = {
      isMetaMask: true,
      request: () => Promise.resolve([]),
    };
    const phantomEvmProvider: Eip1193Provider = {
      isMetaMask: true,
      isPhantom: true,
      request: () => Promise.resolve([]),
    };
    win['ethereum'] = phantomEvmProvider;

    announceMockProvider('mm-1', 'MetaMask', 'io.metamask', metamaskProvider);
    announceMockProvider('ph-1', 'Phantom', 'app.phantom', phantomEvmProvider);

    expect(getMetaMaskProvider()).toBe(metamaskProvider);
  });

  it('(b) reports MetaMask as not installed when only Phantom is present and spoofs window.ethereum.isMetaMask', () => {
    const spoofedPhantomEth: Eip1193Provider = {
      isMetaMask: true,
      isPhantom: true,
      request: () => Promise.resolve([]),
    };
    win['ethereum'] = spoofedPhantomEth;
    announceMockProvider('ph-only', 'Phantom', 'app.phantom', spoofedPhantomEth);

    expect(getMetaMaskProvider()).toBeNull();
    expect(detectWallets().metamask).toBe(false);

    // Even with zero EIP-6963 announcements, a Phantom-flagged window.ethereum is rejected
    resetEvmDiscoveryForTest();
    initEvmDiscovery();
    expect(getMetaMaskProvider()).toBeNull();
  });

  it('(c) selects the non-spoofed MetaMask entry from window.ethereum.providers fallback when EIP-6963 is silent', () => {
    const phantomEntry: Eip1193Provider = {
      isMetaMask: true,
      isPhantom: true,
      request: () => Promise.resolve([]),
    };
    const realMetaMaskEntry: Eip1193Provider = {
      isMetaMask: true,
      request: () => Promise.resolve([]),
    };
    win['ethereum'] = {
      providers: [phantomEntry, realMetaMaskEntry],
      request: () => Promise.resolve([]),
    };

    expect(getMetaMaskProvider()).toBe(realMetaMaskEntry);
  });

  it('(d) returns the identical io.metamask provider regardless of announcement order', () => {
    const metamaskProvider: Eip1193Provider = {
      isMetaMask: true,
      request: () => Promise.resolve([]),
    };
    const phantomEvmProvider: Eip1193Provider = {
      isMetaMask: true,
      isPhantom: true,
      request: () => Promise.resolve([]),
    };

    // Reverse order: Phantom announces before MetaMask
    announceMockProvider('ph-rev', 'Phantom', 'app.phantom', phantomEvmProvider);
    announceMockProvider('mm-rev', 'MetaMask', 'io.metamask', metamaskProvider);

    expect(getMetaMaskProvider()).toBe(metamaskProvider);
  });

  it('detects Phantom only via window.phantom.solana.isPhantom and Keplr only via window.keplr.enable', () => {
    win['solana'] = { isPhantom: true }; // Wrong namespace must be ignored
    expect(detectWallets().phantom).toBe(false);

    win['phantom'] = { solana: { isPhantom: true } };
    win['keplr'] = { enable: () => Promise.resolve() };

    const detected = detectWallets();
    expect(detected.phantom).toBe(true);
    expect(detected.keplr).toBe(true);
  });
});

describe('Robinhood Chain (4663) L2 gating, per-chain contract resolution, and fees', () => {
  const ROBINHOOD_CONTRACT = '0xa6795D7e8C82fc0e132696f32F9C33fc249B83a8';

  it('blocks chainId 4663 when enableL2 is false and allows it when enableL2 is true', () => {
    expect(isEvmMainnetChainAllowed(4663, false)).toBe(false);
    expect(() => {
      assertEvmMainnetChainId(4663, false);
    }).toThrow(MainnetGuardError);

    expect(isEvmMainnetChainAllowed(4663, true)).toBe(true);
    expect(() => {
      assertEvmMainnetChainId(4663, true);
    }).not.toThrow();
  });

  it('gates Robinhood Chain checkout by VITE_ENABLE_L2 and isolates _4663 from _1', () => {
    const l2DisabledEnv = parseEnv(
      {
        VITE_ENABLE_L2: 'false',
        VITE_MARKETPLACE_CONTRACT_4663: ROBINHOOD_CONTRACT,
      },
      { isDev: true },
    );
    expect(l2DisabledEnv.availability.robinhood.enabled).toBe(false);
    expect(
      canTransact('robinhood', {
        envOverride: l2DisabledEnv,
        connected: true,
        connectedFamily: 'evm',
        connectedChainKey: 'robinhood',
      }).code,
    ).toBe('WRONG_NETWORK');

    const l2EnabledEnv = parseEnv(
      {
        VITE_ENABLE_L2: 'true',
        VITE_MARKETPLACE_CONTRACT_4663: ROBINHOOD_CONTRACT,
      },
      { isDev: true },
    );
    expect(l2EnabledEnv.evmRpc4663).toBe(PUBLIC_FALLBACK_RPCS.robinhood);
    expect(getMarketplaceContractForChain('robinhood', l2EnabledEnv)).toBe(ROBINHOOD_CONTRACT);
    expect(getMarketplaceContractForChain('ethereum', l2EnabledEnv)).toBeUndefined();
    expect(l2EnabledEnv.availability.robinhood.enabled).toBe(true);
    expect(
      canTransact('robinhood', {
        envOverride: l2EnabledEnv,
        connected: true,
        connectedFamily: 'evm',
        connectedChainKey: 'robinhood',
        amountNative: 0.02,
      }).ok,
    ).toBe(true);

    // Spend cap and Ethereum isolation remain enforced
    expect(
      canTransact('robinhood', {
        envOverride: l2EnabledEnv,
        connected: true,
        connectedFamily: 'evm',
        connectedChainKey: 'robinhood',
        amountNative: 0.06,
      }).code,
    ).toBe('OVER_CAP');
    expect(
      canTransact('ethereum', {
        envOverride: l2EnabledEnv,
        connected: true,
        connectedFamily: 'evm',
        connectedChainKey: 'ethereum',
      }).code,
    ).toBe('NO_CONTRACT');
  });

  it('uses L2 fee estimate and EVM fee recipient for Robinhood Chain', () => {
    expect(estimateNetworkFeeNative('robinhood')).toBeLessThan(
      estimateNetworkFeeNative('ethereum'),
    );
    const rent = calculateTradeBreakdownBigInt('rent', 10_000n, 'robinhood');
    expect(rent.feeSmallest).toBe(250n);
    expect(rent.feeRecipient).toBe(FEE_RECIPIENTS.evm);
  });

  it('decodes CorenMarket custom reverts, verifies wallet-family hint, and maps all 18 assets to Robinhood listings #1..#18', async () => {
    const { Interface } = await import('ethers');
    const marketIface = new Interface([
      'error ListingNotActive(uint256 listingId)',
      'error WrongPaymentValue(uint256 expectedWei, uint256 actualWei)',
      'error NotSeller()',
    ]);

    const inactiveErr = {
      data: marketIface.encodeErrorResult('ListingNotActive', [1n]),
    };
    const decodedInactive = decodeCorenContractRevert(inactiveErr, Interface, 18, 'ETH');
    expect(decodedInactive?.code).toBe('LISTING_INACTIVE');
    expect(decodedInactive?.message).toBe('This listing is not live onchain yet');

    const valueErr = {
      data: marketIface.encodeErrorResult('WrongPaymentValue', [
        101_000_000_000_000n,
        100_000_000_000_000n,
      ]),
    };
    const decodedValue = decodeCorenContractRevert(valueErr, Interface, 18, 'ETH');
    expect(decodedValue?.code).toBe('SIMULATION_FAILED');
    expect(decodedValue?.message).toContain('0.000101 ETH');

    const sellerErr = {
      data: marketIface.encodeErrorResult('NotSeller', []),
    };
    const decodedSeller = decodeCorenContractRevert(sellerErr, Interface, 18, 'ETH');
    expect(decodedSeller?.code).toBe('SIMULATION_FAILED');

    // Wallet family mismatch hint
    const evmOnCosmos = canTransact('cosmos', {
      envOverride: parseEnv({}, { isDev: true }),
      connected: true,
      connectedFamily: 'evm',
      connectedChainKey: 'robinhood',
    });
    expect(evmOnCosmos.code).toBe('WRONG_NETWORK');
    expect(evmOnCosmos.reason).toContain('This asset settles on Cosmos Hub Mainnet.');
    expect(evmOnCosmos.reason).toContain('pick an EVM asset');

    configureMockApiForTest({ latencyRangeMs: [0, 0], errorRate: 0 });
    const rhAssets = await api.listAssets({ chain: 'robinhood', pageSize: 30 });
    expect(rhAssets.items.length).toBe(18);
    const listingIds = new Set<string>();
    for (let i = 0; i < rhAssets.items.length; i += 1) {
      const item = rhAssets.items[i];
      expect(item?.chain).toBe('robinhood');
      expect(item?.nativeSymbol).toBe('ETH');
      expect(item?.listingId).toBeTruthy();
      if (item?.listingId) listingIds.add(item.listingId);
      expect(item?.priceNative).toBeLessThanOrEqual(0.05);
    }
    for (let idNum = 1; idNum <= 18; idNum += 1) {
      expect(listingIds.has(String(idNum))).toBe(true);
    }

    const firstListing = rhAssets.items.find((a) => a.name === 'North Reach Tranche');
    expect(firstListing?.listingId).toBe('1');
    expect(firstListing?.priceNative).toBe(0.0001);
    expect(firstListing?.onchainPriceNative).toBe(0.0001);
    expect(firstListing?.rentable).toBe(false);

    const buyFee = api.estimateFees('buy', 0.0001, 'robinhood', 'ETH');
    expect(buyFee.platformFeeNative).toBe(0.000001);
  });
});

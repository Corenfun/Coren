import { CHAINS, type ChainKey } from '@/config/chains';
import { getEvmRpcForChain, getMarketplaceContractForChain } from '@/config/env';
import { FEE_RECIPIENTS } from '@/config/fees';
import {
  type Eip1193Provider,
  getMetaMaskProvider,
  waitForProviders,
} from '@/wallet/evm-discovery';
import {
  MainnetGuardError,
  WALLET_INSTALL_URLS,
  WalletError,
  mapWalletError,
} from '@/wallet/errors';
import { validateEvmAddress } from '@/wallet/evmValidators';
import { calculateTradeBreakdownBigInt, formatSmallestUnits } from '@/wallet/fees';
import {
  assertChainCheckoutEnabled,
  assertEvmMainnetChainId,
  assertWithinTxCap,
  isEvmMainnetChainAllowed,
} from '@/wallet/guards';
import type {
  EstimateResult,
  SendProgressCallbacks,
  SendResult,
  TradeRequest,
  WalletAccountInfo,
  WalletAdapter,
  WalletBalance,
  WalletChainChangeMeta,
} from '@/wallet/types';

const COREN_MARKET_ABI = [
  'function listings(uint256 listingId) external view returns (address seller, bytes32 assetId, uint256 priceWei, uint256 hourlyRateWei, bool rentable, bool active)',
  'function rentals(uint256 rentalId) external view returns (uint256 listingId, address lessor, address renter, uint256 escrowedWei, uint64 startedAt, uint64 endsAt, bool active)',
  'function buyFeeBps() external view returns (uint16)',
  'function rentFeeBps() external view returns (uint16)',
  'function maxTxCapWei() external view returns (uint256)',
  'function paused() external view returns (bool)',
  'function createListing(bytes32 assetId, uint256 priceWei, uint256 hourlyRateWei, bool rentable) external returns (uint256)',
  'function buy(uint256 listingId) external payable',
  'function rent(uint256 listingId, uint256 durationHours) external payable returns (uint256)',
  'function endRental(uint256 rentalId) external',
  'function cancelListing(uint256 listingId) external',
  'error ZeroAddress()',
  'error FeeBpsTooHigh(uint16 requestedBps)',
  'error InvalidAmount()',
  'error ExceedsTxCap(uint256 amountWei, uint256 capWei)',
  'error ListingNotActive(uint256 listingId)',
  'error ListingNotRentable(uint256 listingId)',
  'error NotSeller()',
  'error WrongPaymentValue(uint256 expectedWei, uint256 actualWei)',
  'error RentalNotActive(uint256 rentalId)',
  'error UnauthorizedRentalAction()',
  'error TimelockNotElapsed(uint256 unlockTime, uint256 currentTime)',
  'error NoPendingFeeRecipient()',
  'error NothingToWithdraw()',
  'error EnforcedPause()',
] as const;

export function decodeCorenContractRevert(
  err: unknown,
  InterfaceClass: {
    new (abi: readonly string[]): {
      parseError: (data: string) => { name: string; args: readonly unknown[] } | null;
    };
  },
  decimals = 18,
  symbol = 'ETH',
): WalletError | null {
  if (typeof err !== 'object' || err === null) return null;
  const candidateObj = err as {
    data?: unknown;
    info?: { error?: { data?: unknown } };
    error?: { data?: unknown };
    message?: unknown;
  };
  const candidates = [candidateObj.data, candidateObj.info?.error?.data, candidateObj.error?.data];
  let hexData: string | null = null;
  for (const c of candidates) {
    if (typeof c === 'string' && /^0x[0-9a-fA-F]{8,}$/.test(c)) {
      hexData = c;
      break;
    }
  }
  if (!hexData && typeof candidateObj.message === 'string') {
    const match = /data="(0x[0-9a-fA-F]{8,})"/.exec(candidateObj.message);
    if (match?.[1]) {
      hexData = match[1];
    }
  }
  if (!hexData) return null;

  try {
    const iface = new InterfaceClass(COREN_MARKET_ABI);
    const parsed = iface.parseError(hexData);
    if (!parsed) return null;

    switch (parsed.name) {
      case 'ListingNotActive':
        return new WalletError('LISTING_INACTIVE', 'This listing is not live onchain yet');
      case 'ListingNotRentable':
        return new WalletError(
          'SIMULATION_FAILED',
          'This listing is not enabled for rent onchain.',
        );
      case 'WrongPaymentValue': {
        const expectedWei = typeof parsed.args[0] === 'bigint' ? parsed.args[0] : 0n;
        const actualWei = typeof parsed.args[1] === 'bigint' ? parsed.args[1] : 0n;
        return new WalletError(
          'SIMULATION_FAILED',
          `Payment mismatch: contract requires ${formatSmallestUnits(expectedWei, decimals, 6)} ${symbol}, tried to send ${formatSmallestUnits(actualWei, decimals, 6)} ${symbol}.`,
        );
      }
      case 'ExceedsTxCap': {
        const amountWei = typeof parsed.args[0] === 'bigint' ? parsed.args[0] : 0n;
        const capWei = typeof parsed.args[1] === 'bigint' ? parsed.args[1] : 0n;
        return new WalletError(
          'TX_CAP_EXCEEDED',
          `Amount (${formatSmallestUnits(amountWei, decimals, 6)} ${symbol}) exceeds contract cap (${formatSmallestUnits(capWei, decimals, 6)} ${symbol}).`,
        );
      }
      case 'InvalidAmount':
        return new WalletError(
          'SIMULATION_FAILED',
          'Listing or rental duration amount cannot be zero.',
        );
      case 'NotSeller':
        return new WalletError(
          'SIMULATION_FAILED',
          'Only the listing seller can cancel this listing.',
        );
      case 'RentalNotActive':
        return new WalletError('SIMULATION_FAILED', 'This rental is not active onchain.');
      case 'UnauthorizedRentalAction':
        return new WalletError(
          'SIMULATION_FAILED',
          'Only the renter (or lessor after lease end) can end this rental.',
        );
      case 'EnforcedPause':
        return new WalletError('CONTRACT_PAUSED', 'CorenMarket contract is temporarily paused.');
      default:
        return new WalletError(
          'SIMULATION_FAILED',
          `Contract rejected transaction (${parsed.name}).`,
        );
    }
  } catch {
    return null;
  }
}

const L2_ADD_CHAIN_PARAMS: Record<
  8453 | 137 | 4663,
  {
    chainId: string;
    chainName: string;
    nativeCurrency: { name: string; symbol: string; decimals: number };
    rpcUrls: string[];
    blockExplorerUrls: string[];
  }
> = {
  8453: {
    chainId: '0x2105',
    chainName: 'Base',
    nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
    rpcUrls: ['https://mainnet.base.org'],
    blockExplorerUrls: ['https://basescan.org'],
  },
  137: {
    chainId: '0x89',
    chainName: 'Polygon Mainnet',
    nativeCurrency: { name: 'POL', symbol: 'POL', decimals: 18 },
    rpcUrls: ['https://polygon-rpc.com'],
    blockExplorerUrls: ['https://polygonscan.com'],
  },
  4663: {
    chainId: '0x1237',
    chainName: 'Robinhood Chain',
    nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
    rpcUrls: ['https://rpc.mainnet.chain.robinhood.com'],
    blockExplorerUrls: ['https://robinhoodchain.blockscout.com'],
  },
};

const EVM_CHAIN_NAMES: Record<number, string> = {
  1: 'Ethereum Mainnet',
  5: 'Goerli Testnet',
  10: 'Optimism',
  137: 'Polygon',
  4663: 'Robinhood Chain',
  8453: 'Base',
  42161: 'Arbitrum One',
  17000: 'Holesky Testnet',
  11155111: 'Sepolia',
};

function getEvmNetworkName(chainId: number): string {
  return EVM_CHAIN_NAMES[chainId] ?? `Chain ${String(chainId)}`;
}

function chainKeyFromId(chainId: number): ChainKey {
  if (chainId === 4663) return 'robinhood';
  if (chainId === 8453) return 'base';
  if (chainId === 137) return 'polygon';
  return 'ethereum';
}

function targetChainIdFromKey(chainKey: ChainKey): number {
  const id = CHAINS[chainKey].id;
  return typeof id === 'number' ? id : 1;
}

function extractRpcErrorCode(err: unknown): number | undefined {
  if (typeof err !== 'object' || err === null) return undefined;
  if ('code' in err && typeof (err as { code?: unknown }).code === 'number') {
    return (err as { code: number }).code;
  }
  const nested = (err as { data?: { originalError?: { code?: unknown } } }).data?.originalError
    ?.code;
  return typeof nested === 'number' ? nested : undefined;
}

async function ensureMainnetChain(
  rawProvider: Eip1193Provider,
  desiredChainId: number,
): Promise<void> {
  assertEvmMainnetChainId(desiredChainId);
  const hexChainId = `0x${desiredChainId.toString(16)}`;
  try {
    await rawProvider.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: hexChainId }],
    });
  } catch (err) {
    const code = extractRpcErrorCode(err);
    if (
      code === 4902 &&
      (desiredChainId === 8453 || desiredChainId === 137 || desiredChainId === 4663)
    ) {
      await rawProvider.request({
        method: 'wallet_addEthereumChain',
        params: [L2_ADD_CHAIN_PARAMS[desiredChainId]],
      });
      return;
    }
    const targetName = EVM_CHAIN_NAMES[desiredChainId] ?? 'Ethereum Mainnet';
    throw new MainnetGuardError(`Switch to ${targetName}`);
  }
}

function parsePositiveUintId(rawId: string | undefined): bigint {
  if (!rawId || !/^\d+$/.test(rawId.trim())) {
    throw new WalletError('LISTING_INACTIVE', 'This listing is not live onchain yet');
  }
  const parsed = BigInt(rawId.trim());
  if (parsed <= 0n) {
    throw new WalletError('LISTING_INACTIVE', 'This listing is not live onchain yet');
  }
  return parsed;
}

function buildContractCallArgs(request: TradeRequest): {
  method: string;
  args: readonly unknown[];
  valueWei: bigint;
  listingId?: bigint;
} {
  const action =
    request.action === 'extend' || request.action === 'end-rental' ? 'rent' : request.action;
  const breakdown = calculateTradeBreakdownBigInt(action, request.amountSmallest, request.chainKey);

  if (request.action === 'sell') {
    const assetHash = request.assetIdBytes32 ?? `0x${'11'.repeat(32)}`;
    return {
      method: 'createListing',
      args: [
        assetHash,
        request.amountSmallest,
        request.hourlyRateSmallest ?? 0n,
        Boolean(request.rentable),
      ],
      valueWei: 0n,
    };
  }

  const targetId = parsePositiveUintId(request.listingId);

  if (request.action === 'buy') {
    return {
      method: 'buy',
      args: [targetId],
      valueWei: breakdown.buyerPaysSmallest,
      listingId: targetId,
    };
  }

  if (request.action === 'end-rental') {
    return {
      method: 'endRental',
      args: [targetId],
      valueWei: 0n,
      listingId: targetId,
    };
  }

  return {
    method: 'rent',
    args: [targetId, BigInt(request.durationHours ?? 24)],
    valueWei: breakdown.buyerPaysSmallest,
    listingId: targetId,
  };
}

export class EvmWalletAdapter implements WalletAdapter {
  readonly walletType = 'metamask' as const;
  private activeProvider: Eip1193Provider | null = null;
  private connectedAddress: string | null = null;

  isInstalled(): boolean {
    return getMetaMaskProvider() !== null;
  }

  async connect(silent = false): Promise<WalletAccountInfo> {
    const rawProvider = (await waitForProviders(400)) ?? getMetaMaskProvider();
    if (!rawProvider) {
      throw new WalletError('PROVIDER_MISSING', 'MetaMask is not detected in this browser.', {
        installUrl: WALLET_INSTALL_URLS.metamask,
      });
    }

    const { BrowserProvider } = await import('ethers');
    const provider = new BrowserProvider(rawProvider);

    try {
      const method = silent ? 'eth_accounts' : 'eth_requestAccounts';
      const accounts = (await rawProvider.request({ method })) as string[];
      if (!accounts[0]) {
        throw new WalletError('PROVIDER_MISSING', 'No MetaMask account selected.');
      }

      const network = await provider.getNetwork();
      const chainId = Number(network.chainId);
      const wrongNetwork = !isEvmMainnetChainAllowed(chainId);
      const networkName = getEvmNetworkName(chainId);

      const blockNumber = await provider.getBlockNumber().catch(() => undefined);
      this.activeProvider = rawProvider;
      this.connectedAddress = accounts[0];

      return {
        walletType: 'metamask',
        chainKey: chainKeyFromId(chainId),
        family: 'evm',
        address: accounts[0],
        providerName: 'MetaMask',
        blockNumber,
        chainId,
        networkName,
        wrongNetwork,
      };
    } catch (err) {
      throw mapWalletError(err);
    }
  }

  async disconnect(): Promise<void> {
    this.activeProvider = null;
    this.connectedAddress = null;
    await Promise.resolve();
  }

  async switchToMainnet(targetChainKey: ChainKey = 'ethereum'): Promise<void> {
    const rawProvider = this.activeProvider ?? getMetaMaskProvider();
    if (!rawProvider) {
      throw new WalletError('PROVIDER_MISSING', 'MetaMask provider disconnected.');
    }
    try {
      await ensureMainnetChain(rawProvider, targetChainIdFromKey(targetChainKey));
    } catch (err) {
      throw mapWalletError(err);
    }
  }

  async getBalance(address: string, chainKey: ChainKey): Promise<WalletBalance> {
    const rawProvider = this.activeProvider ?? getMetaMaskProvider();
    const chainMeta = CHAINS[chainKey];
    const symbol = chainMeta.nativeSymbol;
    if (rawProvider) {
      try {
        const { BrowserProvider } = await import('ethers');
        const provider = new BrowserProvider(rawProvider);
        const wei = await provider.getBalance(address);
        return {
          smallestUnit: wei,
          formatted: `${formatSmallestUnits(wei, chainMeta.decimals, 4)} ${symbol}`,
          symbol,
        };
      } catch {
        // Fallback to configured/public JSON-RPC reader if wallet provider fails
      }
    }

    const rpcUrl = getEvmRpcForChain(chainKey);
    if (!rpcUrl) {
      throw new WalletError('CHAIN_DISABLED', `RPC not configured for ${chainMeta.name}.`);
    }

    const { JsonRpcProvider } = await import('ethers');
    const rpcProvider = new JsonRpcProvider(rpcUrl);
    const wei = await rpcProvider.getBalance(address);
    return {
      smallestUnit: wei,
      formatted: `${formatSmallestUnits(wei, chainMeta.decimals, 4)} ${symbol}`,
      symbol,
    };
  }

  async estimate(request: TradeRequest, fromAddress: string): Promise<EstimateResult> {
    assertChainCheckoutEnabled(request.chainKey);
    const feeValidation = validateEvmAddress(FEE_RECIPIENTS.evm);
    if (!feeValidation.valid) {
      throw new WalletError('CHAIN_DISABLED', feeValidation.reason ?? 'Invalid EVM fee address.');
    }

    const contractAddress = getMarketplaceContractForChain(request.chainKey);
    if (!contractAddress) {
      throw new WalletError('CHAIN_DISABLED', 'Contract not configured');
    }

    const chainMeta = CHAINS[request.chainKey];
    const amountEth = Number(formatSmallestUnits(request.amountSmallest, chainMeta.decimals, 8));
    assertWithinTxCap(request.chainKey, amountEth);

    const rawProvider = this.activeProvider;
    if (!rawProvider) {
      throw new WalletError('PROVIDER_MISSING', 'MetaMask is not connected.', {
        installUrl: WALLET_INSTALL_URLS.metamask,
      });
    }
    const discovered = getMetaMaskProvider();
    if (discovered && discovered !== rawProvider) {
      throw new WalletError('PROVIDER_MISSING', 'Wallet changed. Please reconnect.');
    }

    const { BrowserProvider, Contract, Interface } = await import('ethers');
    const provider = new BrowserProvider(rawProvider);
    const network = await provider.getNetwork();
    const desiredChainId = targetChainIdFromKey(request.chainKey);
    if (Number(network.chainId) !== desiredChainId) {
      throw new MainnetGuardError(`Switch to ${CHAINS[request.chainKey].name}`);
    }

    const action =
      request.action === 'extend' || request.action === 'end-rental' ? 'rent' : request.action;
    const breakdown = calculateTradeBreakdownBigInt(
      action,
      request.amountSmallest,
      request.chainKey,
    );
    const callData = buildContractCallArgs(request);
    const contract = new Contract(contractAddress, COREN_MARKET_ABI, provider);

    try {
      if (
        (request.action === 'buy' || request.action === 'rent' || request.action === 'extend') &&
        callData.listingId !== undefined
      ) {
        const listingResult = (await contract.getFunction('listings')(callData.listingId)) as {
          priceWei?: bigint;
          hourlyRateWei?: bigint;
          rentable?: boolean;
          active?: boolean;
          2?: bigint;
          3?: bigint;
          4?: boolean;
          5?: boolean;
        };
        const isActive = Boolean(listingResult.active ?? listingResult[5]);
        if (!isActive) {
          throw new WalletError('LISTING_INACTIVE', 'This listing is not live onchain yet');
        }
        const onchainPrice = listingResult.priceWei ?? listingResult[2] ?? 0n;
        const onchainHourlyRate = listingResult.hourlyRateWei ?? listingResult[3] ?? 0n;
        const isRentable = Boolean(listingResult.rentable ?? listingResult[4]);

        if (request.action === 'buy' && onchainPrice !== request.amountSmallest) {
          throw new WalletError(
            'SIMULATION_FAILED',
            `Price mismatch: onchain listing #${callData.listingId.toString()} is ${formatSmallestUnits(onchainPrice, chainMeta.decimals, 6)} ${chainMeta.nativeSymbol}, UI requested ${formatSmallestUnits(request.amountSmallest, chainMeta.decimals, 6)} ${chainMeta.nativeSymbol}.`,
          );
        }
        if (request.action === 'rent' || request.action === 'extend') {
          if (!isRentable) {
            throw new WalletError(
              'SIMULATION_FAILED',
              'This onchain listing is not enabled for rent.',
            );
          }
          const expectedRentWei = onchainHourlyRate * BigInt(request.durationHours ?? 24);
          if (expectedRentWei !== request.amountSmallest) {
            throw new WalletError(
              'SIMULATION_FAILED',
              `Rental amount mismatch: onchain rate requires ${formatSmallestUnits(expectedRentWei, chainMeta.decimals, 6)} ${chainMeta.nativeSymbol} subtotal.`,
            );
          }
        }
      } else if (request.action === 'end-rental' && callData.listingId !== undefined) {
        const rentalResult = (await contract.getFunction('rentals')(callData.listingId)) as {
          active?: boolean;
          6?: boolean;
        };
        const isRentalActive = Boolean(rentalResult.active ?? rentalResult[6]);
        if (!isRentalActive) {
          throw new WalletError('SIMULATION_FAILED', 'This rental is not active onchain.');
        }
      }

      const fn = contract.getFunction(callData.method);
      // Pre-sign simulation: staticCall (eth_call) + estimateGas
      await fn.staticCall(...callData.args, { from: fromAddress, value: callData.valueWei });
      const balance = await provider.getBalance(fromAddress);
      if (balance < callData.valueWei) {
        throw new WalletError(
          'INSUFFICIENT_FUNDS',
          `Insufficient ${chainMeta.nativeSymbol} balance. Needed ${formatSmallestUnits(callData.valueWei, chainMeta.decimals, 6)} ${chainMeta.nativeSymbol} + gas, available ${formatSmallestUnits(balance, chainMeta.decimals, 6)} ${chainMeta.nativeSymbol}.`,
        );
      }

      const gasEstimate = await fn.estimateGas(...callData.args, {
        from: fromAddress,
        value: callData.valueWei,
      });
      const feeData = await provider.getFeeData();
      const defaultGasPrice = chainMeta.isL2 ? 100_000_000n : 20_000_000_000n;
      const gasPrice = feeData.maxFeePerGas ?? feeData.gasPrice ?? defaultGasPrice;
      const networkFeeSmallest = gasEstimate * gasPrice;

      const neededTotal = callData.valueWei + networkFeeSmallest;
      if (balance < neededTotal) {
        throw new WalletError(
          'INSUFFICIENT_FUNDS',
          `Insufficient ${chainMeta.nativeSymbol} balance. Needed ${formatSmallestUnits(neededTotal, chainMeta.decimals, 6)} ${chainMeta.nativeSymbol}, available ${formatSmallestUnits(balance, chainMeta.decimals, 6)} ${chainMeta.nativeSymbol}.`,
        );
      }

      return {
        networkFeeSmallest,
        networkFeeFormatted: `${formatSmallestUnits(networkFeeSmallest, chainMeta.decimals, 6)} ${chainMeta.nativeSymbol}`,
        platformFeeSmallest: breakdown.feeSmallest,
        platformFeeBps: breakdown.bps,
        feeRecipient: breakdown.feeRecipient,
        totalBuyerSmallest: breakdown.buyerPaysSmallest,
        parsedInstructions: [
          `CorenMarket.${callData.method}(${callData.args.map(String).join(', ')})`,
          `Value: ${formatSmallestUnits(callData.valueWei, chainMeta.decimals, 6)} ${chainMeta.nativeSymbol}`,
          `Fee recipient: ${breakdown.feeRecipient}`,
        ],
      };
    } catch (err) {
      const decoded = decodeCorenContractRevert(
        err,
        Interface,
        chainMeta.decimals,
        chainMeta.nativeSymbol,
      );
      if (decoded) throw decoded;
      throw mapWalletError(err);
    }
  }

  async send(
    request: TradeRequest,
    fromAddress: string,
    callbacks: SendProgressCallbacks,
  ): Promise<SendResult> {
    assertChainCheckoutEnabled(request.chainKey);
    const contractAddress = getMarketplaceContractForChain(request.chainKey);
    if (!contractAddress) {
      throw new WalletError('CHAIN_DISABLED', 'Contract not configured');
    }

    const rawProvider = this.activeProvider;
    if (!rawProvider) {
      throw new WalletError('PROVIDER_MISSING', 'MetaMask is not connected.');
    }
    const discovered = getMetaMaskProvider();
    if (discovered && discovered !== rawProvider) {
      throw new WalletError('PROVIDER_MISSING', 'Wallet changed. Please reconnect.');
    }

    const { BrowserProvider, Contract, Interface } = await import('ethers');
    const chainMeta = CHAINS[request.chainKey];
    const provider = new BrowserProvider(rawProvider);

    // Re-verify account and chainId immediately before signing
    const desiredChainId = targetChainIdFromKey(request.chainKey);
    const currentNet = await provider.getNetwork();
    if (Number(currentNet.chainId) !== desiredChainId) {
      await ensureMainnetChain(rawProvider, desiredChainId);
    }
    const verifiedProvider = new BrowserProvider(rawProvider);
    const verifiedNet = await verifiedProvider.getNetwork();
    if (Number(verifiedNet.chainId) !== desiredChainId) {
      throw new MainnetGuardError(`Switch to ${CHAINS[request.chainKey].name}`);
    }

    const signer = await verifiedProvider.getSigner();
    const signerAddress = await signer.getAddress().catch(() => '');
    const expectedAddr = this.connectedAddress ?? fromAddress;
    if (
      !signerAddress ||
      signerAddress.toLowerCase() !== fromAddress.toLowerCase() ||
      signerAddress.toLowerCase() !== expectedAddr.toLowerCase()
    ) {
      throw new WalletError('PROVIDER_MISSING', 'Wallet changed. Please reconnect.');
    }
    const callData = buildContractCallArgs(request);
    const contract = new Contract(contractAddress, COREN_MARKET_ABI, signer);

    try {
      const fn = contract.getFunction(callData.method);
      const txResponse = (await fn(...callData.args, {
        value: callData.valueWei,
      })) as { hash: string; wait: (confs?: number) => Promise<unknown> };

      callbacks.onPending(txResponse.hash);
      await txResponse.wait(1);
      callbacks.onConfirmations(1, 'Confirmed (1/12)');

      // Continue tracking up to 12 confirmations in the background
      void (async () => {
        for (const targetConf of [3, 6, 12]) {
          try {
            await txResponse.wait(targetConf);
            callbacks.onConfirmations(targetConf, `Confirmed (${String(targetConf)}/12)`);
          } catch {
            break;
          }
        }
      })();

      return { txHash: txResponse.hash, confirmations: 1 };
    } catch (err) {
      const decoded = decodeCorenContractRevert(
        err,
        Interface,
        chainMeta.decimals,
        chainMeta.nativeSymbol,
      );
      if (decoded) throw decoded;
      throw mapWalletError(err);
    }
  }

  subscribe(handlers: {
    onAccountChange: (address: string | null) => void;
    onChainChange: (chainKey: ChainKey, meta?: WalletChainChangeMeta) => void;
    onDisconnect: () => void;
  }): () => void {
    const rawProvider = this.activeProvider;
    if (!rawProvider?.on || !rawProvider.removeListener) {
      return () => undefined;
    }

    const handleAccounts = (accountsArg: unknown) => {
      const list = Array.isArray(accountsArg) ? (accountsArg as string[]) : [];
      handlers.onAccountChange(list[0] ?? null);
    };
    const handleChain = (chainHexArg: unknown) => {
      const parsed = typeof chainHexArg === 'string' ? parseInt(chainHexArg, 16) : 1;
      handlers.onChainChange(chainKeyFromId(parsed), {
        chainId: parsed,
        networkName: getEvmNetworkName(parsed),
        wrongNetwork: !isEvmMainnetChainAllowed(parsed),
      });
    };
    const handleDisconnect = () => {
      handlers.onDisconnect();
    };

    rawProvider.on('accountsChanged', handleAccounts);
    rawProvider.on('chainChanged', handleChain);
    rawProvider.on('disconnect', handleDisconnect);

    return () => {
      rawProvider.removeListener?.('accountsChanged', handleAccounts);
      rawProvider.removeListener?.('chainChanged', handleChain);
      rawProvider.removeListener?.('disconnect', handleDisconnect);
    };
  }
}

export async function connectEvmWallet(): Promise<WalletAccountInfo> {
  return new EvmWalletAdapter().connect(false);
}

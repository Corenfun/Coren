import type { TransactionInstruction } from '@solana/web3.js';
import type { ChainKey } from '@/config/chains';
import { env } from '@/config/env';
import { FEE_RECIPIENTS } from '@/config/fees';
import { getPhantomSolanaProvider } from '@/wallet/detect';
import { WALLET_INSTALL_URLS, WalletError, mapWalletError } from '@/wallet/errors';
import { calculateTradeBreakdownBigInt, formatSmallestUnits } from '@/wallet/fees';
import { assertChainCheckoutEnabled, assertWithinTxCap } from '@/wallet/guards';
import { validateSolanaAddress } from '@/wallet/solanaValidators';
import type {
  EstimateResult,
  SendProgressCallbacks,
  SendResult,
  TradeRequest,
  WalletAccountInfo,
  WalletAdapter,
  WalletBalance,
} from '@/wallet/types';

let loggedSolanaDevWarn = false;

export class SolanaWalletAdapter implements WalletAdapter {
  readonly walletType = 'phantom' as const;
  private connectedAddress: string | null = null;
  private activeAdapter: {
    publicKey: { toBase58: () => string } | null;
    disconnect: () => Promise<void>;
    sendTransaction: (tx: unknown, conn: unknown) => Promise<string>;
    on?: (event: string, fn: (...args: unknown[]) => void) => void;
    off?: (event: string, fn: (...args: unknown[]) => void) => void;
  } | null = null;

  isInstalled(): boolean {
    return getPhantomSolanaProvider() !== null;
  }

  async connect(silent = false): Promise<WalletAccountInfo> {
    const phantomProvider = getPhantomSolanaProvider();
    if (!phantomProvider) {
      throw new WalletError('PROVIDER_MISSING', 'Phantom Solana wallet is not installed.', {
        installUrl: WALLET_INSTALL_URLS.phantom,
      });
    }

    const { WalletReadyState } = await import('@solana/wallet-adapter-base');
    const { PhantomWalletAdapter } = await import('@solana/wallet-adapter-phantom');
    const adapter = new PhantomWalletAdapter();

    if (silent && adapter.readyState !== WalletReadyState.Installed) {
      throw new WalletError('PROVIDER_MISSING', 'Phantom is not installed.');
    }

    try {
      await adapter.connect();
      if (!adapter.publicKey) {
        throw new WalletError('PROVIDER_MISSING', 'Phantom returned no public key.', {
          installUrl: WALLET_INSTALL_URLS.phantom,
        });
      }
      this.activeAdapter = adapter as unknown as typeof this.activeAdapter;
      const address = adapter.publicKey.toBase58();
      this.connectedAddress = address;

      const clusterRaw = phantomProvider.cluster ?? phantomProvider.network;
      const lowerCluster = typeof clusterRaw === 'string' ? clusterRaw.toLowerCase() : '';
      const wrongNetwork = lowerCluster.includes('devnet') || lowerCluster.includes('testnet');
      const networkName = wrongNetwork
        ? lowerCluster.includes('devnet')
          ? 'Solana Devnet'
          : 'Solana Testnet'
        : 'Solana Mainnet-Beta';

      return {
        walletType: 'phantom',
        chainKey: 'solana',
        family: 'solana',
        address,
        providerName: 'Phantom',
        networkName,
        wrongNetwork,
      };
    } catch (err) {
      throw mapWalletError(err);
    }
  }

  async disconnect(): Promise<void> {
    if (this.activeAdapter) {
      await this.activeAdapter.disconnect().catch(() => undefined);
      this.activeAdapter = null;
    }
    this.connectedAddress = null;
  }

  async getBalance(address: string, _chainKey: ChainKey): Promise<WalletBalance> {
    const { Connection, PublicKey } = await import('@solana/web3.js');
    const conn = new Connection(env.solanaRpc, 'confirmed');
    const lamports = await conn.getBalance(new PublicKey(address));
    const smallest = BigInt(lamports);
    return {
      smallestUnit: smallest,
      formatted: `${formatSmallestUnits(smallest, 9, 4)} SOL`,
      symbol: 'SOL',
    };
  }

  private async buildTransaction(request: TradeRequest, fromAddress: string) {
    if (!env.solanaRpc) {
      throw new WalletError('CHAIN_DISABLED', 'RPC not configured');
    }

    const { Connection, PublicKey, SystemProgram, TransactionMessage, VersionedTransaction } =
      await import('@solana/web3.js');
    const action =
      request.action === 'extend' || request.action === 'end-rental' ? 'rent' : request.action;
    const breakdown = calculateTradeBreakdownBigInt(action, request.amountSmallest, 'solana');

    const payer = new PublicKey(fromAddress);
    const seller = new PublicKey(request.recipientAddress);
    const feeRecipient = new PublicKey(breakdown.feeRecipient);

    const conn = new Connection(env.solanaRpc, 'confirmed');
    const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash('confirmed');

    const instructions: TransactionInstruction[] = [];
    const parsedInstructions: string[] = [];

    instructions.push(
      SystemProgram.transfer({
        fromPubkey: payer,
        toPubkey: seller,
        lamports: Number(breakdown.sellerReceivesSmallest),
      }),
    );
    parsedInstructions.push(
      `SystemProgram.transfer: ${formatSmallestUnits(breakdown.sellerReceivesSmallest, 9, 6)} SOL -> ${seller.toBase58()}`,
    );

    if (breakdown.feeSmallest > 0n) {
      instructions.push(
        SystemProgram.transfer({
          fromPubkey: payer,
          toPubkey: feeRecipient,
          lamports: Number(breakdown.feeSmallest),
        }),
      );
      parsedInstructions.push(
        `SystemProgram.transfer (Fee): ${formatSmallestUnits(breakdown.feeSmallest, 9, 6)} SOL -> ${feeRecipient.toBase58()}`,
      );
    }

    const messageV0 = new TransactionMessage({
      payerKey: payer,
      recentBlockhash: blockhash,
      instructions,
    }).compileToV0Message();
    const tx = new VersionedTransaction(messageV0);

    return { conn, tx, messageV0, blockhash, lastValidBlockHeight, breakdown, parsedInstructions };
  }

  async estimate(request: TradeRequest, fromAddress: string): Promise<EstimateResult> {
    assertChainCheckoutEnabled('solana');
    const feeValidation = validateSolanaAddress(FEE_RECIPIENTS.solana);
    if (!feeValidation.valid) {
      throw new WalletError(
        'CHAIN_DISABLED',
        feeValidation.reason ?? 'Invalid Solana fee recipient.',
      );
    }

    const amountSol = Number(formatSmallestUnits(request.amountSmallest, 9, 6));
    assertWithinTxCap('solana', amountSol);

    try {
      const { conn, tx, messageV0, breakdown, parsedInstructions } = await this.buildTransaction(
        request,
        fromAddress,
      );

      // Mandatory pre-sign simulateTransaction
      const sim = await conn.simulateTransaction(tx, { sigVerify: false });
      if (sim.value.err !== null) {
        throw new WalletError(
          'SIMULATION_FAILED',
          `Solana transaction simulation failed: ${JSON.stringify(sim.value.err)}`,
        );
      }

      const feeResp = await conn.getFeeForMessage(messageV0, 'confirmed');
      const networkFeeSmallest = BigInt(feeResp.value ?? 5000);

      const balance = await this.getBalance(fromAddress, 'solana');
      const needed = breakdown.buyerPaysSmallest + networkFeeSmallest;
      if (balance.smallestUnit < needed) {
        throw new WalletError(
          'INSUFFICIENT_FUNDS',
          `Insufficient SOL balance. Needed ${formatSmallestUnits(needed, 9, 6)} SOL, available ${formatSmallestUnits(balance.smallestUnit, 9, 6)} SOL.`,
        );
      }

      return {
        networkFeeSmallest,
        networkFeeFormatted: `${formatSmallestUnits(networkFeeSmallest, 9, 6)} SOL`,
        platformFeeSmallest: breakdown.feeSmallest,
        platformFeeBps: breakdown.bps,
        feeRecipient: breakdown.feeRecipient,
        totalBuyerSmallest: breakdown.buyerPaysSmallest,
        parsedInstructions,
      };
    } catch (err) {
      throw mapWalletError(err);
    }
  }

  async send(
    request: TradeRequest,
    fromAddress: string,
    callbacks: SendProgressCallbacks,
  ): Promise<SendResult> {
    assertChainCheckoutEnabled('solana');
    if (env.isDev && !env.hasExplicitSolanaRpc && !loggedSolanaDevWarn) {
      loggedSolanaDevWarn = true;
      // eslint-disable-next-line no-console
      console.warn(
        '[Coren] Sending Solana transaction over public mainnet-beta RPC fallback (dev only). Configure VITE_SOLANA_RPC before production.',
      );
    }
    if (!this.activeAdapter) {
      throw new WalletError('PROVIDER_MISSING', 'Phantom wallet is not connected.');
    }
    const phantomProvider = getPhantomSolanaProvider();
    const adapterPubkey = this.activeAdapter.publicKey?.toBase58();
    const providerPubkey = phantomProvider?.publicKey?.toBase58();
    const expectedAddr = this.connectedAddress ?? fromAddress;
    if (
      !phantomProvider ||
      adapterPubkey !== fromAddress ||
      adapterPubkey !== expectedAddr ||
      (providerPubkey && providerPubkey !== fromAddress)
    ) {
      throw new WalletError('PROVIDER_MISSING', 'Wallet changed. Please reconnect.');
    }

    try {
      const { conn, tx, blockhash, lastValidBlockHeight } = await this.buildTransaction(
        request,
        fromAddress,
      );
      const sim = await conn.simulateTransaction(tx, { sigVerify: false });
      if (sim.value.err !== null) {
        throw new WalletError(
          'SIMULATION_FAILED',
          `Simulation blocked signing: ${JSON.stringify(sim.value.err)}`,
        );
      }

      const signature = await this.activeAdapter.sendTransaction(tx, conn);
      callbacks.onPending(signature);

      await conn.confirmTransaction({ signature, blockhash, lastValidBlockHeight }, 'confirmed');
      callbacks.onConfirmations(1, 'Confirmed (awaiting finalized)');

      void conn
        .confirmTransaction({ signature, blockhash, lastValidBlockHeight }, 'finalized')
        .then(() => {
          callbacks.onConfirmations(32, 'Finalized');
        })
        .catch(() => undefined);

      return { txHash: signature, confirmations: 1 };
    } catch (err) {
      throw mapWalletError(err);
    }
  }

  subscribe(handlers: {
    onAccountChange: (address: string | null) => void;
    onChainChange: (chainKey: ChainKey) => void;
    onDisconnect: () => void;
  }): () => void {
    const adapter = this.activeAdapter;
    if (!adapter?.on || !adapter.off) return () => undefined;

    const handleDisconnect = () => {
      handlers.onDisconnect();
    };
    adapter.on('disconnect', handleDisconnect);
    return () => {
      adapter.off?.('disconnect', handleDisconnect);
    };
  }
}

export async function connectSolanaWallet(): Promise<WalletAccountInfo> {
  return new SolanaWalletAdapter().connect(false);
}

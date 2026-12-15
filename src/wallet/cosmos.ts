import type { ChainKey } from '@/config/chains';
import { env } from '@/config/env';
import { FEE_RECIPIENTS } from '@/config/fees';
import { validateCosmosAddress } from '@/wallet/cosmosValidators';
import { getKeplrProvider } from '@/wallet/detect';
import { WALLET_INSTALL_URLS, WalletError, mapWalletError } from '@/wallet/errors';
import { calculateTradeBreakdownBigInt, formatSmallestUnits } from '@/wallet/fees';
import { assertChainCheckoutEnabled, assertWithinTxCap } from '@/wallet/guards';
import type {
  EstimateResult,
  SendProgressCallbacks,
  SendResult,
  TradeRequest,
  WalletAccountInfo,
  WalletAdapter,
  WalletBalance,
} from '@/wallet/types';

const COSMOS_CHAIN_ID = 'cosmoshub-4';
const GAS_PRICE_STR = '0.0025uatom';

export class CosmosWalletAdapter implements WalletAdapter {
  readonly walletType = 'keplr' as const;
  private connectedAddress: string | null = null;

  isInstalled(): boolean {
    return getKeplrProvider() !== null;
  }

  async connect(silent = false): Promise<WalletAccountInfo> {
    const keplr = getKeplrProvider();
    if (!keplr) {
      throw new WalletError('PROVIDER_MISSING', 'Keplr wallet extension is not installed.', {
        installUrl: WALLET_INSTALL_URLS.keplr,
      });
    }

    try {
      if (!silent) {
        await keplr.enable(COSMOS_CHAIN_ID);
      }
      const signer = await keplr.getOfflineSignerAuto(COSMOS_CHAIN_ID);
      const accounts = await signer.getAccounts();
      const primary = accounts[0];
      if (!primary) {
        throw new WalletError('PROVIDER_MISSING', 'Keplr returned no Cosmos Hub accounts.');
      }
      this.connectedAddress = primary.address;
      return {
        walletType: 'keplr',
        chainKey: 'cosmos',
        family: 'cosmos',
        address: primary.address,
        providerName: 'Keplr',
        networkName: 'Cosmos Hub Mainnet',
        wrongNetwork: false,
      };
    } catch (err) {
      throw mapWalletError(err);
    }
  }

  async disconnect(): Promise<void> {
    this.connectedAddress = null;
    await Promise.resolve();
  }

  async getBalance(address: string, _chainKey: ChainKey): Promise<WalletBalance> {
    const { StargateClient } = await import('@cosmjs/stargate');
    const client = await StargateClient.connect(env.cosmosRpc);
    try {
      const coin = await client.getBalance(address, 'uatom');
      const smallest = BigInt(coin.amount);
      return {
        smallestUnit: smallest,
        formatted: `${formatSmallestUnits(smallest, 6, 4)} ATOM`,
        symbol: 'ATOM',
      };
    } finally {
      client.disconnect();
    }
  }

  private async connectSigningClient(expectedAddress?: string) {
    if (!env.cosmosRpc) {
      throw new WalletError('CHAIN_DISABLED', 'RPC not configured');
    }
    const keplr = getKeplrProvider();
    if (!keplr) {
      throw new WalletError('PROVIDER_MISSING', 'Keplr extension is not installed.', {
        installUrl: WALLET_INSTALL_URLS.keplr,
      });
    }

    await keplr.enable(COSMOS_CHAIN_ID);
    const signer = await keplr.getOfflineSignerAuto(COSMOS_CHAIN_ID);
    const accounts = await signer.getAccounts();
    const activeAddress = accounts[0]?.address;
    if (expectedAddress && activeAddress !== expectedAddress) {
      throw new WalletError('PROVIDER_MISSING', 'Wallet changed. Please reconnect.');
    }

    const { GasPrice, SigningStargateClient } = await import('@cosmjs/stargate');
    const client = await SigningStargateClient.connectWithSigner(env.cosmosRpc, signer, {
      gasPrice: GasPrice.fromString(GAS_PRICE_STR),
    });
    return client;
  }

  private buildMessages(request: TradeRequest, fromAddress: string) {
    const action =
      request.action === 'extend' || request.action === 'end-rental' ? 'rent' : request.action;
    const breakdown = calculateTradeBreakdownBigInt(action, request.amountSmallest, 'cosmos');

    const messages = [
      {
        typeUrl: '/cosmos.bank.v1beta1.MsgSend',
        value: {
          fromAddress,
          toAddress: request.recipientAddress,
          amount: [{ denom: 'uatom', amount: breakdown.sellerReceivesSmallest.toString() }],
        },
      },
    ];

    if (breakdown.feeSmallest > 0n) {
      messages.push({
        typeUrl: '/cosmos.bank.v1beta1.MsgSend',
        value: {
          fromAddress,
          toAddress: breakdown.feeRecipient,
          amount: [{ denom: 'uatom', amount: breakdown.feeSmallest.toString() }],
        },
      });
    }

    return { messages, breakdown };
  }

  async estimate(request: TradeRequest, fromAddress: string): Promise<EstimateResult> {
    assertChainCheckoutEnabled('cosmos');
    const feeValidation = validateCosmosAddress(FEE_RECIPIENTS.cosmos, 'cosmos');
    if (!feeValidation.valid) {
      throw new WalletError(
        'CHAIN_DISABLED',
        feeValidation.reason ?? 'Invalid Cosmos fee recipient.',
      );
    }

    const amountAtom = Number(formatSmallestUnits(request.amountSmallest, 6, 6));
    assertWithinTxCap('cosmos', amountAtom);

    const client = await this.connectSigningClient();
    try {
      const { messages, breakdown } = this.buildMessages(request, fromAddress);
      const gasUsed = await client.simulate(fromAddress, messages, `Coren ${request.action}`);
      const gasLimit = Math.ceil(gasUsed * 1.3);
      // 0.0025 uatom per gas unit
      const networkFeeSmallest = BigInt(Math.ceil(gasLimit * 0.0025));

      const balance = await this.getBalance(fromAddress, 'cosmos');
      const needed = breakdown.buyerPaysSmallest + networkFeeSmallest;
      if (balance.smallestUnit < needed) {
        throw new WalletError(
          'INSUFFICIENT_FUNDS',
          `Insufficient ATOM balance. Needed ${formatSmallestUnits(needed, 6, 4)} ATOM, available ${formatSmallestUnits(balance.smallestUnit, 6, 4)} ATOM.`,
        );
      }

      return {
        networkFeeSmallest,
        networkFeeFormatted: `${formatSmallestUnits(networkFeeSmallest, 6, 6)} ATOM`,
        platformFeeSmallest: breakdown.feeSmallest,
        platformFeeBps: breakdown.bps,
        feeRecipient: breakdown.feeRecipient,
        totalBuyerSmallest: breakdown.buyerPaysSmallest,
        parsedInstructions: [
          `MsgSend: ${formatSmallestUnits(breakdown.sellerReceivesSmallest, 6, 6)} ATOM -> ${request.recipientAddress}`,
          `MsgSend (Fee): ${formatSmallestUnits(breakdown.feeSmallest, 6, 6)} ATOM -> ${breakdown.feeRecipient}`,
        ],
      };
    } catch (err) {
      throw mapWalletError(err);
    } finally {
      client.disconnect();
    }
  }

  async send(
    request: TradeRequest,
    fromAddress: string,
    callbacks: SendProgressCallbacks,
  ): Promise<SendResult> {
    assertChainCheckoutEnabled('cosmos');
    if (this.connectedAddress && this.connectedAddress !== fromAddress) {
      throw new WalletError('PROVIDER_MISSING', 'Wallet changed. Please reconnect.');
    }
    const client = await this.connectSigningClient(fromAddress);
    try {
      const { messages } = this.buildMessages(request, fromAddress);
      const gasUsed = await client.simulate(fromAddress, messages, `Coren ${request.action}`);
      const gasLimit = Math.ceil(gasUsed * 1.3);

      const { calculateFee, GasPrice, assertIsDeliverTxSuccess } = await import('@cosmjs/stargate');
      const fee = calculateFee(gasLimit, GasPrice.fromString(GAS_PRICE_STR));
      const result = await client.signAndBroadcast(
        fromAddress,
        messages,
        fee,
        `Coren ${request.action}`,
      );
      callbacks.onPending(result.transactionHash);
      assertIsDeliverTxSuccess(result);
      callbacks.onConfirmations(1, `Included in block ${String(result.height)}`);

      return { txHash: result.transactionHash, confirmations: 1 };
    } catch (err) {
      throw mapWalletError(err);
    } finally {
      client.disconnect();
    }
  }

  subscribe(handlers: {
    onAccountChange: (address: string | null) => void;
    onChainChange: (chainKey: ChainKey) => void;
    onDisconnect: () => void;
  }): () => void {
    if (typeof window === 'undefined') return () => undefined;
    const onKeystoreChange = () => {
      void this.connect(true)
        .then((acct) => {
          handlers.onAccountChange(acct.address);
        })
        .catch(() => {
          handlers.onDisconnect();
        });
    };
    window.addEventListener('keplr_keystorechange', onKeystoreChange);
    return () => {
      window.removeEventListener('keplr_keystorechange', onKeystoreChange);
    };
  }
}

export async function connectCosmosWallet(): Promise<WalletAccountInfo> {
  return new CosmosWalletAdapter().connect(false);
}

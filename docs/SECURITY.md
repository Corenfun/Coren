# Coren Security Model & Audit Status

## Threat Model & Defenses

- **Atomic Fee Routing**:
  - **EVM (`CorenMarket.sol`)**: Buyer payment is split atomically in `buy` and `rent`; seller receives `price - sellFee`, `feeRecipient` receives `buyFee + sellFee`, and rental escrow stays locked in the contract until `endRental`. Failed ETH transfers fall back to `pendingWithdrawals` (`withdraw()`) so a reverting recipient cannot DoS settlement.
  - **Solana (`src/wallet/solana.ts`)**: Single atomic `VersionedTransaction` bundling seller payment (`SystemProgram.transfer`) + protocol fee `SystemProgram.transfer`.
  - **Cosmos (`src/wallet/cosmos.ts`)**: Single `signAndBroadcast` bundling two `MsgSend` messages (seller payment + protocol fee).
- **Governance & Caps**:
  - Fee BPS hard-capped at `MAX_FEE_BPS = 500` (`5.00%`) in `CorenMarket.sol`.
  - `feeRecipient` changes require a `48 hours` timelock (`proposeFeeRecipient` -> `acceptFeeRecipient`) and `Ownable2Step`.
  - Per-transaction spend caps enforced in UI (`src/wallet/guards.ts`) and on-chain (`maxTxCapWei` in `CorenMarket.sol`).
- **Pre-Sign Simulation & Mainnet Guards**:
  - EVM runs `staticCall` (`eth_call`) + `estimateGas` and re-verifies `chainId` immediately prior to signing; never executes on testnets.
  - Solana runs `connection.simulateTransaction` before signing and never falls back to rate-limited public RPC when `VITE_SOLANA_RPC` is unset.
  - Cosmos runs `client.simulate` prior to `signAndBroadcast`.
- **Client Hygiene**:
  - Never stores private keys, mnemonics, or raw signatures; `localStorage` persists only `{ walletType, address }` for non-popup silent reconnect.
  - Replay/double-click guarded via per-checkout idempotency key and button lock while pending.

## Recommended Content-Security-Policy (CSP) Header

```http
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self' <VITE_EVM_RPC_1> <VITE_SOLANA_RPC> <VITE_COSMOS_RPC> https://etherscan.io https://solscan.io https://www.mintscan.io; frame-ancestors 'none'; base-uri 'self';
```

## What Is NOT Yet Audited / Verified

1. **External Smart Contract Audit**: `CorenMarket.sol` has not yet undergone an independent third-party security audit.
2. **Slither Static Analysis**: `pip install slither-analyzer` failed locally on Windows (`ckzg` C-extension wheel build error on Python 3.15), so Slither static analysis has not yet been run against `CorenMarket.sol`.
3. **Live Mainnet Execution**: EVM contract deployment (`VITE_MARKETPLACE_CONTRACT_1`) and live Mainnet RPC broadcasts on Ethereum, Solana, and Cosmos Hub have not been executed in this environment. (Playwright smoke test `e2e/wallet-smoke.spec.ts` runs against a local `vite preview` server using a mocked EIP-1193 MetaMask provider.)

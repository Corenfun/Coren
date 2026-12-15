# Coren Mainnet Deployment & Verification Checklist

Complete every step below in order before raising spend caps or opening public traffic.

## 1. Deploy & Verify `CorenMarket`

- [ ] Confirm constructor parameters in `contracts/script/Deploy.s.sol`:
  - `initialOwner`: multisig / hardware owner (`COREN_OWNER_ADDRESS`)
  - `initialFeeRecipient`: `0xf7674b8997D45E483400A0c725d6FF75CCaA45Ca`
  - `buyFeeBps`: `100` (1.00%), `sellFeeBps`: `100` (1.00%), `rentFeeBps`: `250` (2.50%)
  - `maxTxCapWei`: `0.05 ether`
- [ ] Run `forge test --root contracts` and verify all tests pass.
- [ ] Run static analysis (`slither contracts/src/CorenMarket.sol`) in CI / Linux environment and resolve any findings.
- [ ] Deploy to Ethereum Mainnet (`chainId: 1`) and verify contract source on `etherscan.io`.
- [ ] Set `VITE_MARKETPLACE_CONTRACT_1`, dedicated `VITE_EVM_RPC_1` (e.g. Alchemy/Infura), dedicated `VITE_SOLANA_RPC` (e.g. Helius/QuickNode), `VITE_COSMOS_RPC`, and `VITE_PUBLIC_ORIGIN` in production environment before real traffic (public fallbacks are rate-limited).

## 2. Micro-Amount Live Smoke Tests

- [ ] **Buy**: Purchase a minimal test listing on Ethereum, Solana, and Cosmos Hub.
- [ ] **Sell**: Create and fill a minimal listing on Ethereum Mainnet.
- [ ] **Rent**: Start a 1-hour minimal rental on `CorenMarket`, then call `endRental` and verify pro-rata settlement.

## 3. Explorer Fee Verification

- [ ] Confirm on `etherscan.io` that atomic buy/sell/rent fees arrived at `0xf7674b8997D45E483400A0c725d6FF75CCaA45Ca`.
- [ ] Confirm on `solscan.io` that the second `SystemProgram.transfer` instruction arrived at `4LNxsnc3UEnsHi5BmYux3wr6tQsHZcqpSi7WN11tg86U`.
- [ ] Confirm on `mintscan.io/cosmos` that the second `MsgSend` arrived at `cosmos1llm7q80xmxl3hj6sqrlyne5hr4epaseme3cwe3`.

## 4. Failure Path Verification

- [ ] Verify wrong-network wallet prompt triggers `"Switch to Ethereum Mainnet"` without broadcasting.
- [ ] Verify user rejection (`4001` / Phantom `"User rejected"` / Keplr `"Request rejected"`) renders plain-English recovery and clears pending locks.
- [ ] Verify empty `VITE_MARKETPLACE_CONTRACT_1` pauses EVM Buy/Rent checkout with `"Marketplace contract isn’t deployed yet..."` while still allowing wallet connection and balance reading, and unset `VITE_SOLANA_RPC` blocks production Solana checkout.
- [ ] Verify amounts above `VITE_TX_CAP_*` are blocked by both UI guards and `CorenMarket.ExceedsTxCap`.

## 5. Cap Elevation

- [ ] Only after steps 1–4 are signed off, call `CorenMarket.setMaxTxCapWei(...)` and update `VITE_TX_CAP_EVM_ETH`, `VITE_TX_CAP_SOL`, and `VITE_TX_CAP_ATOM`.

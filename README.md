<div align="center">

<img src="public/brand/coren-mark-192.png" alt="Coren logo" width="96" />

# Coren

**A clean-energy marketplace interface with multi-chain wallets, an escrow contract and a hand-written WebGL2 stage.**

[![React 18](https://img.shields.io/badge/React-18-e7bd64?style=flat-square&labelColor=151210)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-e7bd64?style=flat-square&labelColor=151210)](https://www.typescriptlang.org)
[![Solidity](https://img.shields.io/badge/Solidity-0.8.24-e7bd64?style=flat-square&labelColor=151210)](contracts/src/CorenMarket.sol)
[![Built with Claude Code](https://img.shields.io/badge/Built%20with-Claude%20Code-d97757?style=flat-square&labelColor=151210)](https://claude.com/claude-code)

[X / Twitter](https://x.com/Coren_fun) · [Architecture](docs/ARCHITECTURE.md) · [Security](docs/SECURITY.md) · [Design notes](docs/DESIGN_NOTES.md)

</div>

> [!WARNING]
> **This is a demo, and buying is off by default.** Listings, facility names, yields, dashboard figures, portfolio history and news are fixtures in [`src/lib/data.ts`](src/lib/data.ts). They are not linked to real energy assets. Setting `VITE_CHECKOUT_ENABLED=true` makes checkout spend real funds on mainnet, and `CorenMarket.sol` settles payment only: it does not transfer an asset to the buyer. The contract has not had an independent audit.

## What is in here

- **Market, Sell, Rent and Portfolio** pages with filtering, listing creation and a checkout flow.
- **Three wallets**: MetaMask (EIP-6963 discovery), Phantom and Keplr, loaded only when needed.
- **Pre-sign checks**: chain verification, transaction simulation and per-transaction spend caps before a wallet is asked to sign.
- **`CorenMarket.sol`**: payment splitting, rental escrow with pro-rata refunds, a 5% fee ceiling and a 48-hour timelock on fee-recipient changes.
- **WebGL2 fibre stage**: a raw WebGL2 scene driven by scroll, with a static layout when WebGL2 is unavailable.

## Stack

| Layer     | Tools                                                              |
| --------- | ------------------------------------------------------------------ |
| Interface | React 18, TypeScript, Tailwind CSS 3, React Router 7, Zustand, Zod |
| Graphics  | WebGL2 and GLSL, no 3D library                                     |
| Wallets   | ethers 6, `@solana/web3.js`, CosmJS                                |
| Contract  | Solidity 0.8.24, OpenZeppelin, Foundry                             |
| Tooling   | Vite 7, Vitest, Playwright, ESLint, Prettier                       |

## Quick start

```bash
git clone https://github.com/Corenfun/Coren.git
cd Coren
npm install
cp .env.example .env.local
npm run dev
```

The app runs without any configuration. Checkout stays off unless `VITE_CHECKOUT_ENABLED=true`, and each chain also needs its contract or RPC set.

## Configuration

Every variable below has an entry in `.env.example`. `VITE_*` values are compiled into the public bundle, so never put a secret in one.

| Key                              | Required            | Purpose                                                                                                                              |
| -------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `VITE_CHECKOUT_ENABLED`          | Optional            | `"true"` turns on buying with real funds; defaults to off (demo mode)                                                                |
| `VITE_EVM_RPC_1`                 | Yes (prod)          | Ethereum Mainnet JSON-RPC (dedicated Alchemy/Infura recommended before traffic; falls back to `https://ethereum-rpc.publicnode.com`) |
| `VITE_EVM_RPC_8453`              | Optional            | Base Mainnet RPC (active only when `VITE_ENABLE_L2=true`)                                                                            |
| `VITE_EVM_RPC_137`               | Optional            | Polygon Mainnet RPC (active only when `VITE_ENABLE_L2=true`)                                                                         |
| `VITE_SOLANA_RPC`                | Yes (prod)          | Dedicated Solana Mainnet-Beta RPC (Helius/QuickNode recommended before traffic; public fallback allowed in dev only)                 |
| `VITE_COSMOS_RPC`                | Yes (prod)          | Cosmos Hub (`cosmoshub-4`) CometBFT RPC (falls back to `https://cosmos-rpc.publicnode.com:443`)                                      |
| `VITE_MARKETPLACE_CONTRACT_1`    | Yes (EVM)           | Deployed `CorenMarket.sol` mainnet address (pauses EVM Buy/Rent checkout if omitted; wallet connection stays open)                   |
| `VITE_MARKETPLACE_CONTRACT_4663` | For Robinhood Chain | Deployed `CorenMarket.sol` address on Robinhood Chain (needs `VITE_ENABLE_L2=true`)                                                  |
| `VITE_EVM_RPC_4663`              | Optional            | Robinhood Chain RPC (falls back to `https://rpc.mainnet.chain.robinhood.com`)                                                        |
| `VITE_PUBLIC_ORIGIN`             | Yes (prod)          | Expected HTTPS origin (e.g. `https://coren.fun`) verified in Select Wallet modal                                                     |
| `VITE_ENABLE_L2`                 | Optional            | `"true"` to enable Base, Polygon and Robinhood Chain routes; defaults to `"false"`                                                   |
| `VITE_TX_CAP_EVM_ETH`            | Guard               | Per-tx EVM spend cap (default `0.05` ETH)                                                                                            |
| `VITE_TX_CAP_SOL`                | Guard               | Per-tx Solana spend cap (default `2` SOL)                                                                                            |
| `VITE_TX_CAP_ATOM`               | Guard               | Per-tx Cosmos spend cap (default `20` ATOM)                                                                                          |
| `VITE_FEE_RECIPIENT_EVM`         | Optional            | Override default EVM fee recipient (checksum validated at startup)                                                                   |
| `VITE_FEE_RECIPIENT_SOL`         | Optional            | Override default Solana fee recipient (32-byte Base58 validated)                                                                     |
| `VITE_FEE_RECIPIENT_COSMOS`      | Optional            | Override default Cosmos fee recipient (`cosmos` bech32 validated)                                                                    |

## Scripts

| Command                  | What it does                             |
| ------------------------ | ---------------------------------------- |
| `npm run dev`            | Start the development server             |
| `npm run build`          | Type-check, then build to `dist/`        |
| `npm run preview`        | Serve the built `dist/`                  |
| `npm run test`           | Unit and component tests (Vitest)        |
| `npm run e2e`            | Browser tests; run `npm run build` first |
| `npm run contracts:test` | Solidity tests (needs Foundry)           |
| `npm run lint`           | ESLint with type-checked rules           |
| `npm run format:check`   | Prettier check                           |

## Project layout

```text
contracts/    CorenMarket.sol, deploy scripts and Foundry tests
docs/         Architecture, security model, design notes, mainnet checklist
e2e/          Playwright tests
src/
  components/ Shared interface components
  config/     Site copy, chains, fees and environment parsing
  gl/         WebGL2 engine, shaders and scroll story
  lib/        Demo data and utilities
  pages/      Route components
  sections/   Landing page sections
  wallet/     Wallet adapters, guards, fees and checkout
```

## Fees

| Action | Fee   | Paid by                    |
| ------ | ----- | -------------------------- |
| Buy    | 1.00% | Buyer, on top of the price |
| Sell   | 1.00% | Seller, from the proceeds  |
| Rent   | 2.50% | Renter, on top of the rent |

## How to Edit Copy, Fees, and Addresses

### 1. Brand & Marketing Copy (`src/config/site.ts`)

All navigation labels, Hero/Section B/Section C copy, dropdown descriptions, page titles/descriptions, legal route summaries, and footer strings are centralized in `SITE` inside `src/config/site.ts`. Edit copy there without touching section components.

### 2. Platform Fees & Recipient Addresses (`src/config/fees.ts` & `contracts/src/CorenMarket.sol`)

- Client fee percentages live in `FEE_BPS` (`buy: 100`, `sell: 100`, `rent: 250` basis points) in `src/config/fees.ts`.
- Platform recipient addresses (`DEFAULT_FEE_RECIPIENTS`) live in `src/config/fees.ts` and can also be overridden via `VITE_FEE_RECIPIENT_*`. Every recipient is validated at startup and again in chain-specific SDK validators before signing.
- For EVM settlement, matching fee bps and `feeRecipient` live on-chain in `contracts/src/CorenMarket.sol` (hard-capped at `MAX_FEE_BPS = 500`, with a 48-hour timelock on recipient updates). Update `contracts/script/Deploy.s.sol` or call owner setters to synchronize on-chain config with `src/config/fees.ts`.

### 3. Explorer URLs & Mainnet Chain Metadata (`src/config/chains.ts`)

Update RPC defaults, native currency decimals, or explorer URL formatters (`etherscan.io`, `solscan.io`, `mintscan.io/cosmos`) in `src/config/chains.ts`.

## Deployment & Security Headers

Both `vercel.json` and `netlify.toml` include SPA fallback rewrites (`/* -> /index.html`), immutable `/fonts/*` cache rules, and strict security headers (`Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Strict-Transport-Security`, `Referrer-Policy`, and `Permissions-Policy`). `connect-src` lists only the default public RPC hosts: whenever you set a `VITE_*_RPC` to another host, add that host to `connect-src` in both `vercel.json` and `netlify.toml` or the browser will block it. Before shipping to production, replace `https://coren.fun/` in `index.html`, and complete `docs/MAINNET_CHECKLIST.md`.

## Security

See [`docs/SECURITY.md`](docs/SECURITY.md) for the threat model and what has not been audited. Keep deployer keys out of the repository and out of `VITE_*` variables; Foundry's encrypted keystore (`cast wallet import`) is a safer place for them.

## Built with Claude Code

This project was developed with [Claude Code](https://claude.com/claude-code), Anthropic's agentic coding tool.

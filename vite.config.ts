import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (normalized.includes('/src/gl/')) {
            return 'gl';
          }
          if (normalized.includes('/src/pages/Portfolio')) {
            return 'dashboard';
          }
          if (
            normalized.includes('/src/wallet/evm.ts') ||
            normalized.includes('/src/wallet/evmValidators.ts') ||
            normalized.includes('/node_modules/ethers/')
          ) {
            return 'wallet-evm';
          }
          if (
            normalized.includes('/src/wallet/solana') ||
            normalized.includes('/node_modules/@solana/')
          ) {
            return 'wallet-solana';
          }
          if (
            normalized.includes('/src/wallet/cosmos') ||
            normalized.includes('/node_modules/@cosmjs/') ||
            normalized.includes('/node_modules/@keplr-wallet/')
          ) {
            return 'wallet-cosmos';
          }
          if (
            normalized.includes('/src/wallet/') &&
            !normalized.includes('/src/wallet/store') &&
            !normalized.includes('/src/wallet/fees') &&
            !normalized.includes('/src/wallet/FeePopover') &&
            !normalized.includes('/src/wallet/WalletNotDetected')
          ) {
            return 'wallet';
          }
          return undefined;
        },
      },
    },
  },
});

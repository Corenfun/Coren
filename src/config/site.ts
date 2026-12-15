export interface NavLinkItem {
  id: 'product' | 'features' | 'solutions' | 'pricing';
  label: string;
  to: string;
}

export interface FeatureDropdownItem {
  title: string;
  description: string;
  to: string;
}

export interface ExternalLinkItem {
  label: string;
  href: string;
}

export const SITE = {
  brand: {
    name: 'Coren',
    tagline: 'Buy, sell and rent clean energy assets',
    settlementNote: 'Demo with sample listings.',
    riskDisclaimer: 'Nothing here is an offer to sell real energy assets.',
    copyright: 'Coren',
  },
  nav: [
    { id: 'product', label: 'Product', to: '/market' },
    { id: 'features', label: 'Features', to: '/market' },
    { id: 'solutions', label: 'Solutions', to: '/rent' },
    { id: 'pricing', label: 'Pricing', to: '/portfolio' },
  ] satisfies readonly NavLinkItem[],
  featuresDropdown: [
    {
      title: 'Buy credits',
      description: 'Browse sample renewable energy credits.',
      to: '/market',
    },
    {
      title: 'Sell capacity',
      description: 'List metered generation or storage lots with transparent fees.',
      to: '/sell',
    },
    {
      title: 'Rent compute',
      description: 'Lease deterministic execution budgets by the hour.',
      to: '/rent',
    },
    {
      title: 'Yield-to-credit',
      description: 'Route realized energy yield into standing compute allocations.',
      to: '/portfolio',
    },
  ] satisfies readonly FeatureDropdownItem[],
  hero: {
    eyebrow: 'ENERGY MARKETPLACE',
    titleLines: ['Buy, Sell and Rent', 'Clean Energy Assets'] as const,
    subtitle:
      'One workspace for energy credits, storage capacity and agent budgets. A demo marketplace with every fee shown before you sign.',
    primaryCta: 'ENTER THE MARKET',
    secondaryCta: 'EXPLORE MARKET',
    scrollHint: 'SCROLL',
  },
  sectionB: {
    eyebrow: 'ABOUT COREN',
    headingLines: ['One Workspace.', 'Every Energy Asset.'] as const,
    body: 'Coren brings listings, rentals and yield into a single place, so you spend your time on decisions, not on reconciling wallets.',
  },
  sectionC: {
    eyebrow: 'THE MARKET',
    headingLines: ['Clean Power Has a', 'New Home'] as const,
  },
  dashboardCard: {
    eyebrow: 'WORKSPACE PREVIEW',
    heading: 'Realized yield to compute allocation.',
    metrics: [
      { label: 'Energy Credits', unit: 'MWh' },
      { label: 'Storage Capacity', unit: 'kWh' },
      { label: 'Compute Budget', unit: 'CU' },
    ],
  },
  pages: {
    market: {
      title: 'Market',
      description: 'Browse sample clean-energy credits, storage lots, and compute capacity.',
    },
    sell: {
      title: 'Sell',
      description: 'List energy credits or storage capacity for mainnet settlement.',
    },
    rent: {
      title: 'Rent',
      description: 'Lease grid storage windows and yield-backed compute allocations.',
    },
    portfolio: {
      title: 'Portfolio',
      description: 'Inspect settled balances, active leases, and realized yield allocations.',
    },
    notFound: {
      title: '404',
      description: 'The requested route does not exist.',
      cta: 'Return to Coren',
    },
    about: {
      title: 'About Coren',
      description:
        'Coren is a demo interface for a clean-energy marketplace. Its listings are sample data.',
    },
    terms: {
      title: 'Terms of Use',
      description: 'Mainnet marketplace participation terms and settlement rules.',
    },
    privacy: {
      title: 'Privacy Policy',
      description:
        'Client-side hygiene, zero cookies/analytics by default, and public ledger visibility.',
    },
    disclosures: {
      title: 'Risk Disclosure',
      description:
        'Irreversible mainnet execution, smart-contract, and digital asset risk factors.',
    },
    status: {
      title: 'System Status',
      description:
        'Client-side RPC, contract address, and fee validation readiness across supported mainnets.',
    },
    docs: {
      title: 'Documentation',
      description:
        'Settlement architecture, atomic fee routing, safety caps, and verification checklist.',
    },
    walletNotDetected: {
      title: 'Wallet Not Detected',
      description:
        'Supported browser signer extensions for Ethereum Mainnet, Solana, and Cosmos Hub.',
    },
  },
  socials: [
    { id: 'github', label: 'Coren on GitHub', href: 'https://github.com/Corenfun/Coren' },
    { id: 'x', label: 'Coren on X', href: 'https://x.com/Coren_fun' },
  ],
  legal: [
    { label: 'About', href: '/about' },
    { label: 'Terms', href: '/terms' },
    { label: 'Privacy', href: '/privacy' },
    { label: 'Risk disclosure', href: '/disclosures' },
    { label: 'Status', href: '/status' },
    { label: 'Docs', href: '/docs' },
  ] satisfies readonly ExternalLinkItem[],
} as const;

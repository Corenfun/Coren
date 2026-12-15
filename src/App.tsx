import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { CursorGlow } from '@/components/CursorGlow';
import { DemoNotice } from '@/components/DemoNotice';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ToastStack } from '@/components/Toast';
import { GlStageProvider } from '@/gl/GlStageContext';
import { Landing } from '@/pages/Landing';
import { useWalletStore } from '@/wallet/store';

const MarketPage = lazy(async () => {
  const mod = await import('@/pages/Market');
  return { default: mod.Market };
});
const SellPage = lazy(async () => {
  const mod = await import('@/pages/Sell');
  return { default: mod.Sell };
});
const RentPage = lazy(async () => {
  const mod = await import('@/pages/Rent');
  return { default: mod.Rent };
});
const PortfolioPage = lazy(() => import('@/pages/Portfolio'));
const StyleguidePage = lazy(() => import('@/pages/Styleguide'));
const TermsPage = lazy(async () => {
  const mod = await import('@/pages/Legal');
  return { default: mod.Terms };
});
const PrivacyPage = lazy(async () => {
  const mod = await import('@/pages/Legal');
  return { default: mod.Privacy };
});
const AboutPage = lazy(async () => {
  const mod = await import('@/pages/Legal');
  return { default: mod.About };
});
const DisclosuresPage = lazy(async () => {
  const mod = await import('@/pages/Legal');
  return { default: mod.Disclosures };
});
const StatusPage = lazy(async () => {
  const mod = await import('@/pages/Status');
  return { default: mod.Status };
});
const DocsPage = lazy(async () => {
  const mod = await import('@/pages/Docs');
  return { default: mod.Docs };
});
const WalletNotDetectedRoute = lazy(async () => {
  const mod = await import('@/pages/WalletNotDetectedPage');
  return { default: mod.WalletNotDetectedPage };
});
const NotFoundPage = lazy(async () => {
  const mod = await import('@/pages/NotFound');
  return { default: mod.NotFound };
});

const LazyConnectModal = lazy(async () => {
  const mod = await import('@/wallet/ConnectModal');
  return { default: mod.ConnectModal };
});
const LazyCheckoutModal = lazy(async () => {
  const mod = await import('@/wallet/CheckoutModal');
  return { default: mod.CheckoutModal };
});

export function AppRoutes() {
  const connectModalOpen = useWalletStore((state) => state.connectModalOpen);
  const checkoutOpen = useWalletStore((state) => state.checkout !== null);
  const toasts = useWalletStore((state) => state.toasts);
  const dismissToast = useWalletStore((state) => state.dismissToast);

  return (
    <GlStageProvider>
      <div aria-hidden="true" className="coren-grain-overlay" />
      <CursorGlow />
      <Suspense fallback={<div className="min-h-screen bg-transparent" />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/market" element={<MarketPage />} />
          <Route path="/sell" element={<SellPage />} />
          <Route path="/rent" element={<RentPage />} />
          <Route path="/portfolio" element={<PortfolioPage />} />
          <Route path="/styleguide" element={<StyleguidePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/disclosures" element={<DisclosuresPage />} />
          <Route path="/status" element={<StatusPage />} />
          <Route path="/docs" element={<DocsPage />} />
          <Route path="/wallet-not-detected" element={<WalletNotDetectedRoute />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
      {connectModalOpen ? (
        <Suspense fallback={null}>
          <LazyConnectModal />
        </Suspense>
      ) : null}
      {checkoutOpen ? (
        <Suspense fallback={null}>
          <LazyCheckoutModal />
        </Suspense>
      ) : null}
      <DemoNotice />
      <ToastStack items={toasts} onDismiss={dismissToast} />
    </GlStageProvider>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </ErrorBoundary>
  );
}

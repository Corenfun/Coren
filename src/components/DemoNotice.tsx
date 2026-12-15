import { Link } from 'react-router-dom';
import { env } from '@/config/env';

export function DemoNotice() {
  if (env.checkoutEnabled) return null;
  return (
    <aside
      aria-label="Demo notice"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[rgba(231,189,100,0.4)] bg-[#1b1713] px-4 py-2 text-center text-xs text-ink"
    >
      Demo: listings and figures are sample data, and buying is turned off.{' '}
      <Link to="/about" className="focus-ring rounded-sm text-gold underline">
        About this demo
      </Link>
    </aside>
  );
}

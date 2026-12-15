// Writes crawlable HTML per route, plus robots.txt, sitemap.xml, llms.txt and Markdown copies.
// The static content sits inside #root and React replaces it on load.
import { readFile, writeFile } from 'node:fs/promises';

const ORIGIN = 'https://coren.fun';
const DIST = new URL('../dist/', import.meta.url);
const template = await readFile(new URL('index.html', DIST), 'utf8');
const today = new Date().toISOString().slice(0, 10);

const DEMO =
  'Coren is a demo. Its listings, facilities, yields and dashboard figures are sample data, not real energy assets, and buying and renting are turned off.';
const FEES = [
  'Buy: 1.00%, added to the price and paid by the buyer.',
  'Sell: 1.00%, taken from the seller’s proceeds.',
  'Rent: 2.50%, added to the rent and paid by the renter.',
];

const PAGES = [
  {
    path: '/',
    file: 'index',
    title: 'Coren — Clean Energy Marketplace Demo',
    description:
      'Coren is a demo marketplace for buying, selling and renting clean-energy credits, storage capacity and compute budgets. All listings are sample data.',
    h1: 'Buy, Sell and Rent Clean Energy Assets',
    sections: [
      [
        'One workspace for every energy asset',
        'Coren brings listings, rentals and fees for energy credits, storage capacity and compute budgets into one place.',
      ],
      ['Demo status', DEMO],
      ['Fees', ...FEES],
    ],
  },
  {
    path: '/market',
    title: 'Market — Coren',
    description: 'Browse sample clean-energy credits, storage lots and compute capacity on Coren.',
    h1: 'Market',
    sections: [
      ['What you can do', 'Filter sample listings by asset type, energy source, price and yield.'],
      ['Demo status', DEMO],
    ],
  },
  {
    path: '/sell',
    title: 'Sell — Coren',
    description: 'See how listing energy credits or storage capacity works on Coren, with fees.',
    h1: 'Sell',
    sections: [
      ['How listing works', 'Choose the asset, set a price and terms, then review the fees.'],
      ['Fee', FEES[1]],
      ['Demo status', DEMO],
    ],
  },
  {
    path: '/rent',
    title: 'Rent — Coren',
    description: 'See how renting storage windows and compute allocations works on Coren.',
    h1: 'Rent',
    sections: [
      ['How renting works', 'Pick a listing and a duration to see the total cost and fee.'],
      ['Fee', FEES[2]],
      ['Demo status', DEMO],
    ],
  },
  {
    path: '/docs',
    title: 'Documentation — Coren',
    description: 'How Coren calculates fees, splits payments and checks transactions.',
    h1: 'Coren Documentation',
    sections: [
      ['Fees', ...FEES],
      [
        'Transaction checks',
        'When checkout is enabled, each transaction is simulated and checked against a spend cap before a wallet is asked to sign.',
      ],
      ['Audit status', 'The CorenMarket contract has not had an independent security audit.'],
    ],
  },
  {
    path: '/about',
    title: 'About Coren — Coren',
    description: 'What Coren is, which parts are sample data, and how to contact the project.',
    h1: 'About Coren',
    sections: [
      ['What is not real', DEMO],
      ['Contact', 'Open an issue at github.com/Corenfun/Coren/issues or message @Coren_fun on X.'],
    ],
  },
  {
    path: '/terms',
    title: 'Terms of Use — Coren',
    description: 'Terms for using the Coren interface.',
    h1: 'Terms of Use',
    sections: [
      ['Non-custodial interface', 'Coren never holds your private keys or recovery phrases.'],
      ['Demo status', DEMO],
    ],
  },
  {
    path: '/privacy',
    title: 'Privacy Policy — Coren',
    description: 'What Coren stores in your browser and what it does not collect.',
    h1: 'Privacy Policy',
    sections: [
      ['No tracking', 'Coren sets no tracking cookies and loads no third-party analytics.'],
      [
        'Local storage',
        'If you connect a wallet, your browser stores the wallet type and public address so it can reconnect.',
      ],
    ],
  },
  {
    path: '/disclosures',
    title: 'Risk Disclosure — Coren',
    description: 'Risks of digital assets and the audit status of the Coren contract.',
    h1: 'Risk Disclosure',
    sections: [
      ['Audit status', 'The CorenMarket contract has not had an independent security audit.'],
      ['Demo status', DEMO],
    ],
  },
  {
    path: '/status',
    title: 'System Status — Coren',
    description: 'Checkout availability for each network supported by Coren.',
    h1: 'System Status',
    sections: [['Checkout', 'Checkout is turned off because the listings are sample data.']],
  },
  {
    path: '/portfolio',
    title: 'Portfolio — Coren',
    description: 'A sample portfolio view with example rentals and transactions.',
    h1: 'Portfolio',
    sections: [['Demo status', DEMO]],
  },
];

const HIDDEN = ['/styleguide', '/wallet-not-detected'].map((path) => ({
  path,
  title: 'Coren',
  description: 'Coren demo page.',
  h1: 'Coren',
  sections: [['Demo status', DEMO]],
  noindex: true,
}));
const NOT_FOUND = {
  path: '/404',
  title: 'Page not found — Coren',
  description: 'This page does not exist.',
  h1: 'Page not found',
  sections: [['Where to go', 'Use the links below to find your way back.']],
  noindex: true,
};

const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const fileOf = (page) => page.file ?? page.path.slice(1);
const navLabel = (page) => (page.path === '/' ? 'Home' : page.h1);

function renderBody(page) {
  const sections = page.sections
    .map(
      ([h, ...ps]) =>
        `<section><h2>${esc(h)}</h2>${ps.map((p) => `<p>${esc(p)}</p>`).join('')}</section>`,
    )
    .join('');
  const links = PAGES.map((p) => `<li><a href="${p.path}">${esc(navLabel(p))}</a></li>`).join('');
  return `<div class="coren-static"><main><h1>${esc(page.h1)}</h1><p>${esc(page.description)}</p>${sections}</main><nav aria-label="Site"><ul>${links}<li><a href="https://github.com/Corenfun/Coren/issues">Contact</a></li></ul></nav></div>`;
}

function renderPage(page) {
  const url = `${ORIGIN}${page.path}`;
  let html = template
    .replace(/<title>.*?<\/title>/s, `<title>${esc(page.title)}</title>`)
    .replace(/(<meta\s+name="description"\s+content=")[^"]*/s, `$1${esc(page.description)}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${esc(page.title)}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${esc(page.description)}`)
    .replace(/(<meta name="twitter:title" content=")[^"]*/, `$1${esc(page.title)}`)
    .replace(/(<meta name="twitter:description" content=")[^"]*/, `$1${esc(page.description)}`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${url}`)
    .replace('<div id="root"></div>', `<div id="root">${renderBody(page)}</div>`);
  html = page.noindex
    ? html.replace(/<link rel="canonical"[^>]*>/, '<meta name="robots" content="noindex" />')
    : html.replace(/(<link rel="canonical" href=")[^"]*/, `$1${url}`);
  return html;
}

const renderMarkdown = (page) =>
  `# ${page.h1}\n\n${page.description}\n\n${page.sections
    .map(([h, ...ps]) => `## ${h}\n\n${ps.length > 1 ? ps.map((p) => `- ${p}`).join('\n') : ps[0]}`)
    .join('\n\n')}\n\nSource: ${ORIGIN}${page.path}\n`;

const out = (name, text) => writeFile(new URL(name, DIST), text);

if (!template.includes('<div id="root"></div>')) throw new Error('Empty #root not found in build');
for (const page of [...PAGES, ...HIDDEN, NOT_FOUND])
  await out(`${fileOf(page)}.html`, renderPage(page));
for (const page of PAGES) await out(`${fileOf(page)}.md`, renderMarkdown(page));

await out(
  'robots.txt',
  `User-agent: *\nContent-Signal: search=yes, ai-input=yes, ai-train=yes\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`,
);
await out(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PAGES.map(
    (p) => `  <url><loc>${ORIGIN}${p.path}</loc><lastmod>${today}</lastmod></url>`,
  ).join('\n')}\n</urlset>\n`,
);
const item = (p) => `- [${navLabel(p)}](${ORIGIN}/${fileOf(p)}.md): ${p.description}`;
const byPath = (...paths) =>
  PAGES.filter((p) => paths.includes(p.path))
    .map(item)
    .join('\n');
await out(
  'llms.txt',
  `# Coren\n\n> ${PAGES[0].description}\n\n${DEMO}\n\n## Product\n\n${byPath('/', '/market', '/sell', '/rent', '/portfolio')}\n\n## Reference\n\n${byPath('/docs', '/status', '/about')}\n\n## Legal\n\n${byPath('/terms', '/privacy', '/disclosures')}\n\n## Optional\n\n- [Source code](https://github.com/Corenfun/Coren): application, contract and tests.\n`,
);
console.log(
  `postbuild: wrote ${PAGES.length} pages, 404.html, sitemap.xml, robots.txt and llms.txt`,
);

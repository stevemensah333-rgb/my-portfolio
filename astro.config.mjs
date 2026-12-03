import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';

export default defineConfig({
  site: 'https://stephen-mensah-portfolio.vercel.app',
  // Chapters are MDX so footnote markers can sit inside the text (AGENTS.md §6).
  integrations: [mdx()],
  redirects: {
    '/about': '/profile/#about',
    '/contact': '/#contact',
    '/case-study': '/work/syncareer/',
    '/evidence/sat-score-report-full.jpg': '/evidence/sat-score-preview.jpg',
    '/evidence/sat-results.pdf': '/evidence/sat-score-preview.jpg',
  },
  server: {
    host: '0.0.0.0',
  },
  vite: {
    // Test hooks in src/scripts/cover.ts: compiled in only by `npm run build:test`.
    define: {
      __COVER_HOOKS__: JSON.stringify(process.env.COVER_HOOKS === '1'),
    },
    server: {
      host: '0.0.0.0',
      allowedHosts: true,
    },
    preview: {
      host: '0.0.0.0',
      allowedHosts: true,
    },
  },
});

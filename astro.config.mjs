import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';

export default defineConfig({
  site: 'https://stephen-mensah-portfolio.vercel.app',
  // Chapters are MDX so footnote markers can sit inside the text (AGENTS.md §6).
  integrations: [mdx()],
  // Old URLs, each to its nearest new page (AGENTS.md §4, docs/history/PHASE4_PLAN.md
  // Stage 6). tests/static.test.mjs checks every one lands on a built page,
  // and on its anchor.
  redirects: {
    '/work/syncareer': '/chapters/syncareer/',
    '/case-study': '/chapters/syncareer/',
    '/work/sessionbook': '/chapters/sessionbook/',
    '/work/koranco': '/author/#innovation-lab',
    '/work': '/#prologue',
    '/lab': '/#epilogue',
    '/profile': '/author/',
    '/about': '/author/',
    '/contact': '/#end',
    '/preview': '/',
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

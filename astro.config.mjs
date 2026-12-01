// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { SITE } from './src/config.ts';
import { codeBlockWrapper, SHIKI_THEMES } from './src/lib/shiki-transformers.ts';

export default defineConfig({
  site: SITE.url,
  output: 'static',
  trailingSlash: 'always',
  // No inline <style>/<script>: everything ships as files so the CSP can use
  // style-src 'self' and script-src 'self' without 'unsafe-inline'.
  build: { inlineStylesheets: 'never' },
  vite: { build: { assetsInlineLimit: 0 } },
  integrations: [
    sitemap({
      // The 404 page is never a landing page.
      filter: (page) => !/\/404\/?$/.test(new URL(page).pathname),
    }),
  ],
  markdown: {
    syntaxHighlight: 'shiki',
    shikiConfig: {
      // Both themes are emitted as CSS variables (--shiki-light / --shiki-dark);
      // src/styles/code.css picks one to match the site theme.
      themes: SHIKI_THEMES,
      defaultColor: false,
      wrap: false,
      langAlias: { pwsh: 'powershell', ps1: 'powershell' },
      transformers: [codeBlockWrapper],
    },
  },
});

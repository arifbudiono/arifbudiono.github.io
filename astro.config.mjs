// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { SITE } from './src/config.ts';
import { codeBlockWrapper, SHIKI_THEMES } from './src/lib/shiki-transformers.ts';

export default defineConfig({
  site: SITE.url,
  output: 'static',
  // Output is still /page/index.html and every link ends in "/". 'ignore' only
  // lets `astro dev`/`preview` serve /about like /about/ and show our own 404
  // for unknown URLs without a slash, instead of Astro's built-in error page.
  // GitHub Pages behaves the same way (it redirects /about -> /about/).
  trailingSlash: 'ignore',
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

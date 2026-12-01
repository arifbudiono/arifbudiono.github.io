// @ts-check
import { defineConfig } from 'astro/config';
import { SITE } from './src/config.ts';
import { codeBlockWrapper } from './src/lib/shiki-transformers.ts';

export default defineConfig({
  site: SITE.url,
  output: 'static',
  trailingSlash: 'always',
  markdown: {
    syntaxHighlight: 'shiki',
    shikiConfig: {
      // Both themes are emitted as CSS variables (--shiki-light / --shiki-dark);
      // src/styles/code.css picks one to match the site theme.
      themes: { light: 'github-light-default', dark: 'github-dark-default' },
      defaultColor: false,
      wrap: false,
      langAlias: { pwsh: 'powershell', ps1: 'powershell' },
      transformers: [codeBlockWrapper],
    },
  },
});

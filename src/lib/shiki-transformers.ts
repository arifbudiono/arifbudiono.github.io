/**
 * Shiki transformer that wraps each highlighted block in
 *   <figure class="code-block" data-lang="bash">
 *     <figcaption class="code-header"><span class="code-lang">bash</span></figcaption>
 *     <pre>…</pre>
 *   </figure>
 * The copy button is added client-side (src/scripts/copy-code.ts), so the
 * markup stays clean when JavaScript is unavailable.
 *
 * Minimal local types keep this file free of a direct `shiki`/`hast` import:
 * both are Astro internals, not dependencies of this project.
 */
// Shapes match hast's Text / Element / Root closely enough for Shiki's
// ShikiTransformer types (property values follow hast's `Properties`).
type HastPropertyValue = string | number | boolean | (string | number)[] | null | undefined;
interface HastText {
  type: 'text';
  value: string;
}
interface HastComment {
  type: 'comment';
  value: string;
}
interface HastDoctype {
  type: 'doctype';
}
interface HastElement {
  type: 'element';
  tagName: string;
  properties: Record<string, HastPropertyValue>;
  children: HastNode[];
}
/** What an element may contain (hast ElementContent). */
type HastNode = HastElement | HastText | HastComment;
interface HastRoot {
  type: 'root';
  children: (HastNode | HastDoctype)[];
}

const isElementContent = (node: HastNode | HastDoctype): node is HastNode => node.type !== 'doctype';

/** Shared by Markdown (astro.config.mjs) and the <Code> component (ProjectCard). */
export const SHIKI_THEMES = { light: 'github-light-default', dark: 'github-dark-default' } as const;

/** For short, non-scrolling snippets: drop Shiki's tabindex so they add no tab stop. */
export const noFocusablePre = {
  name: 'no-focusable-pre',
  pre(node: HastElement) {
    delete node.properties.tabindex;
  },
};

/** Display names for fence languages; anything else is shown as written. */
const LABELS: Record<string, string> = {
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  console: 'bash',
  yml: 'yaml',
  ps1: 'powershell',
  pwsh: 'powershell',
  ps: 'powershell',
  docker: 'dockerfile',
  conf: 'nginx',
  py: 'python',
  plaintext: 'text',
  txt: 'text',
  '': 'text',
};

export const languageLabel = (lang = '') => LABELS[lang.toLowerCase()] ?? lang.toLowerCase();

export const codeBlockWrapper = {
  name: 'code-block-wrapper',
  root(this: { options: { lang?: string } }, root: HastRoot) {
    const label = languageLabel(this.options.lang);
    const header: HastElement = {
      type: 'element',
      tagName: 'figcaption',
      properties: { className: ['code-header'] },
      children: [
        {
          type: 'element',
          tagName: 'span',
          properties: { className: ['code-lang'] },
          children: [{ type: 'text', value: label }],
        },
      ],
    };
    const figure: HastElement = {
      type: 'element',
      tagName: 'figure',
      properties: { className: ['code-block'], dataLang: label },
      children: [header, ...root.children.filter(isElementContent)],
    };
    return { type: 'root', children: [figure] } satisfies HastRoot;
  },
};

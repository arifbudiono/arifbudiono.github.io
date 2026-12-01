// Site identity. Single source for name, URLs, and social links.
// Placeholder: `url` (domain).

export const SITE = {
  url: 'https://example.com', // placeholder, also set in astro.config.mjs
  brand: '~/arif',
  author: 'Arif Budiono',
  title: 'Arif Budiono: System Administrator',
  description:
    'Notes and projects from a System Administrator: Linux servers, Python/Bash automation, Docker, Nginx, and Windows Server.',
  topics: ['linux', 'docker', 'nginx', 'automation'],
  lang: 'en', // UI language (nav, labels, pages)
  contentLang: 'id', // default language of posts; a post can override with `lang` in frontmatter
  // Home page hero
  role: 'System Administrator',
  company: 'IMIP', // empty = hidden
  location: 'Morowali, Indonesia', // empty = hidden
  intro:
    'I keep Linux and Windows servers boring: patched, backed up, and automated with Bash, Python and PowerShell.',
  // Default social preview image (1200x630). Source: og/og-default.html
  ogImage: '/og-default.png',
  ogImageAlt: 'Arif Budiono, System Administrator: notes on Linux, Docker, Nginx, automation and Windows Server',
};

/** "System Administrator, IMIP" (or just the role when no company is set). */
export const ROLE_LINE = [SITE.role, SITE.company].filter(Boolean).join(', ');

export const PROFILES = {
  github: 'arifbudiono',
  linkedin: 'arif-budionoo', // empty = link hidden
};

export const NAV = [
  { href: '/posts/', label: 'posts' },
  { href: '/projects/', label: 'projects' },
  { href: '/tags/', label: 'tags' },
  { href: '/about/', label: 'about' },
  { href: '/search/', label: 'search' },
] as const;

export const SOCIAL = [
  { href: `https://github.com/${PROFILES.github}`, label: 'github' },
  { href: PROFILES.linkedin && `https://www.linkedin.com/in/${PROFILES.linkedin}/`, label: 'linkedin' },
  { href: '/rss.xml', label: 'rss' },
].filter((link) => link.href);

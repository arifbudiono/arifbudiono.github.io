// Identitas situs. Nilai bertanda placeholder diganti setelah data asli tersedia.
export const SITE = {
  brand: '~/arif',
  author: 'Arif',
  title: 'Arif: System Administrator',
  description:
    'Catatan dan proyek seorang System Administrator: Linux server, automation Python/Bash, Docker, Nginx, dan Windows Server.',
  topics: ['linux', 'docker', 'nginx', 'automation'],
  lang: 'id',
};

export const NAV = [
  { href: '/posts/', label: 'posts' },
  { href: '/projects/', label: 'projects' },
  { href: '/tags/', label: 'tags' },
  { href: '/about/', label: 'about' },
  { href: '/search/', label: 'search' },
] as const;

// Placeholder: ganti dengan akun asli.
export const SOCIAL = [
  { href: 'https://github.com/', label: 'github' },
  { href: 'https://www.linkedin.com/', label: 'linkedin' },
  { href: '/rss.xml', label: 'rss' },
] as const;

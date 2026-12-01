import type { Post } from './posts';

export interface TagCount {
  tag: string;
  count: number;
}

/**
 * Normalises free text to the kebab-case form tags are stored in.
 * The schema already enforces this for frontmatter; use this for user input or URLs.
 */
export const slugifyTag = (tag: string) =>
  tag
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const tagUrl = (tag: string) => `/tags/${slugifyTag(tag)}/`;

/** Every tag used by the given posts with its post count, sorted alphabetically. */
export function getTagCounts(posts: Post[]): TagCount[] {
  const counts = new Map<string, number>();
  for (const post of posts) {
    for (const tag of post.data.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => a.tag.localeCompare(b.tag));
}

/** Posts carrying the given tag, in the order they were passed in. */
export const getPostsByTag = (posts: Post[], tag: string) =>
  posts.filter((post) => post.data.tags.includes(slugifyTag(tag)));

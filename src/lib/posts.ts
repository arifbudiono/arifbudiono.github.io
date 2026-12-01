import { getCollection, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'posts'>;

/** Drafts are visible in `astro dev` and excluded from production builds. */
const SHOW_DRAFTS = import.meta.env.DEV;

const byDateDesc = (a: Post, b: Post) =>
  b.data.date.valueOf() - a.data.date.valueOf() || a.data.title.localeCompare(b.data.title);

/** All publishable posts, newest first. */
export async function getPosts(): Promise<Post[]> {
  const posts = await getCollection('posts', ({ data }) => SHOW_DRAFTS || !data.draft);
  return posts.sort(byDateDesc);
}

/** Featured posts, newest first, optionally limited. */
export async function getFeaturedPosts(limit?: number): Promise<Post[]> {
  const featured = (await getPosts()).filter((p) => p.data.featured);
  return limit ? featured.slice(0, limit) : featured;
}

/** All posts in a series, ordered by part number. */
export async function getSeries(name: string): Promise<Post[]> {
  return (await getPosts())
    .filter((p) => p.data.series === name)
    .sort((a, b) => (a.data.seriesPart ?? 0) - (b.data.seriesPart ?? 0));
}

export const postUrl = (post: Post) => `/posts/${post.id}/`;

/** Date as YYYY-MM-DD, matching the monospace dates in the design. */
export const formatDate = (date: Date) => date.toISOString().slice(0, 10);

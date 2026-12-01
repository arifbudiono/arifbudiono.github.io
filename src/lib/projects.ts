import { getCollection, type CollectionEntry } from 'astro:content';

export type Project = CollectionEntry<'projects'>;

/** Projects by `order` (unset goes last), then by title. */
export async function getProjects(limit?: number): Promise<Project[]> {
  const projects = (await getCollection('projects')).sort(
    (a, b) =>
      (a.data.order ?? Infinity) - (b.data.order ?? Infinity) ||
      a.data.title.localeCompare(b.data.title),
  );
  return limit ? projects.slice(0, limit) : projects;
}

import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** Tags are stored as lowercase kebab-case slugs: "docker", "windows-server". */
const tag = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Tag must be kebab-case, e.g. "windows-server"');

const tags = z.array(tag).min(1, 'At least one tag is required');

const posts = defineCollection({
  loader: glob({ base: './src/content/posts', pattern: '**/*.md' }),
  schema: z
    .strictObject({
      // Required
      title: z.string().trim().min(1).max(120),
      description: z.string().trim().min(20).max(300),
      date: z.coerce.date(),
      tags,
      featured: z.boolean(),
      // Optional
      updated: z.coerce.date().optional(),
      draft: z.boolean().default(false),
      series: z.string().trim().min(1).optional(),
      seriesPart: z.number().int().positive().optional(),
      lang: z.string().regex(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/, 'lang must be a BCP 47 tag, e.g. "id"').optional(),
    })
    .superRefine((post, ctx) => {
      if (post.updated && post.updated < post.date) {
        ctx.addIssue({ code: 'custom', path: ['updated'], message: '"updated" cannot be earlier than "date"' });
      }
      if (post.seriesPart !== undefined && !post.series) {
        ctx.addIssue({ code: 'custom', path: ['seriesPart'], message: '"seriesPart" requires "series"' });
      }
      if (post.series && post.seriesPart === undefined) {
        ctx.addIssue({ code: 'custom', path: ['seriesPart'], message: '"series" requires "seriesPart"' });
      }
    }),
});

const projects = defineCollection({
  loader: glob({ base: './src/content/projects', pattern: '*.md' }),
  schema: z.strictObject({
    title: z.string().trim().min(1).max(60),
    description: z.string().trim().min(10).max(200),
    tags,
    repo: z
      .url({ protocol: /^https$/, hostname: /^github\.com$/ })
      .regex(/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/, 'repo must be https://github.com/<owner>/<name>'),
    snippet: z.strictObject({
      file: z.string().trim().min(1).max(40),
      lang: z.string().trim().optional(),
      code: z
        .string()
        .transform((s) => s.replace(/\s+$/, ''))
        .refine((s) => s.split('\n').length <= 8, 'snippet.code is limited to 8 lines'),
    }),
    order: z.number().int().nonnegative().optional(),
  }),
});

export const collections = { posts, projects };

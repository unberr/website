import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const findings = defineCollection({
  loader: glob({ pattern: "**/*.mdx", base: "./src/content/findings" }),
  schema: z.object({
    title: z.string(),
    titleHtml: z.string().regex(
      /^(?:[^<>]|<code>|<\/code>|&[a-zA-Z0-9#]+;)*$/,
      "titleHtml may only contain text and <code> tags with HTML entities",
    ),
    listTitle: z.string(),
    description: z.string(),
    tested: z.string(),
    published: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    illustration: z.enum(["stream", "template", "merge", "component", "tags"]),
    shortTitle: z.string(),
    order: z.number().int().positive(),
    toc: z.array(z.object({
      id: z.string(),
      label: z.string(),
    })),
  }),
});

export const collections = { findings };

import { readdir, readFile } from "node:fs/promises";
import { extname, join } from "node:path";

interface CompositionRow {
  label: string;
  count: number;
  length: number;
}

const groups: Record<string, string> = {
  ".astro": "ASTRO",
  ".mdx": "MDX",
  ".ts": "TS",
  ".tsx": "TS",
  ".css": "CSS",
  ".svg": "SVG",
};

async function countFile(path: string, counts: Record<string, number>): Promise<void> {
  const label = groups[extname(path).toLowerCase()];
  if (!label) return;
  try {
    const content = await readFile(path, "utf8");
    counts[label] = (counts[label] ?? 0) + content.replace(/\r\n?/g, "\n").trimEnd().split("\n").length;
  } catch {
    return;
  }
}

async function countDir(dir: string, counts: Record<string, number>): Promise<void> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      await countDir(path, counts);
    } else if (entry.isFile()) {
      await countFile(path, counts);
    }
  }
}

// Count authored source lines, excluding generated assets, tests and dependencies.
export async function composition(): Promise<CompositionRow[]> {
  const counts: Record<string, number> = { ASTRO: 0, MDX: 0, TS: 0, CSS: 0, SVG: 0 };
  await countDir("src", counts);
  await countDir("public", counts);
  await countFile("astro.config.ts", counts);
  const rows = Object.entries(counts)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);
  const max = rows[0]?.[1] ?? 1;
  return rows.map(([label, count]) => ({
    label,
    count,
    length: Math.round(count / max * 100),
  }));
}

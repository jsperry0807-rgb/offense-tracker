/**
 * Build the client-side search index for the static documentation site.
 *
 * Scans `docs/*.html`, extracts the page title/description and every `h2`/`h3`
 * with an `id`, and writes `docs/assets/search-index.json`. The Pages workflow
 * runs this before uploading, keeping search in sync with the HTML.
 *
 * Run locally with: node scripts/build-docs-search.mjs
 */
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const DOCS_DIR = path.join(process.cwd(), "docs");
const OUTPUT = path.join(DOCS_DIR, "assets", "search-index.json");

/** Preferred reading order; any additional pages are appended alphabetically. */
const PAGE_ORDER = [
  "index.html",
  "architecture.html",
  "development.html",
  "application.html",
  "data-model.html",
  "server-actions.html",
  "modules.html",
  "security.html",
  "deployment.html",
  "prototype.html",
  "roadmap.html",
];

const ENTITIES = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
  "&mdash;": "—",
  "&ndash;": "–",
  "&hellip;": "…",
  "&middot;": "·",
  "&rarr;": "→",
  "&larr;": "←",
};

/** Strip tags/entities and collapse whitespace for a searchable label. */
function clean(value) {
  return String(value)
    .replace(/<span[^>]*>.*?<\/span>/gis, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&[a-z#0-9]+;/gi, (entity) => ENTITIES[entity] ?? entity)
    .replace(/\s+/g, " ")
    .trim();
}

function firstMatch(source, pattern) {
  return source.match(pattern)?.[1] ?? "";
}

function headings(source) {
  const results = [];
  const pattern = /<h([23])\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/gi;
  let match;
  while ((match = pattern.exec(source))) {
    const text = clean(match[3]);
    if (!text) continue;
    results.push({ id: match[2], text, level: Number(match[1]) });
  }
  return results;
}

async function main() {
  const files = (await readdir(DOCS_DIR)).filter(
    (file) => file.endsWith(".html") && file !== "404.html",
  );
  files.sort((a, b) => {
    const ai = PAGE_ORDER.indexOf(a);
    const bi = PAGE_ORDER.indexOf(b);
    if (ai === -1 && bi === -1) return a.localeCompare(b);
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });

  const entries = [];

  for (const file of files) {
    const source = await readFile(path.join(DOCS_DIR, file), "utf8");
    const pageTitle =
      clean(firstMatch(source, /<title>([\s\S]*?)<\/title>/i)).replace(
        /\s*·\s*Offense Tracker Docs$/i,
        "",
      ) || file;
    const description = clean(
      firstMatch(source, /<meta\s+name="description"\s+content="([^"]*)"/i),
    );

    entries.push({
      title: pageTitle,
      context: "Offense Tracker documentation",
      description,
      url: file,
    });

    for (const heading of headings(source)) {
      entries.push({
        title: heading.text,
        context: pageTitle,
        description: "",
        url: `${file}#${heading.id}`,
      });
    }
  }

  await writeFile(OUTPUT, `${JSON.stringify(entries, null, 2)}\n`, "utf8");
  console.log(`Wrote ${entries.length} search entries to ${path.relative(process.cwd(), OUTPUT)}`);
}

await main();

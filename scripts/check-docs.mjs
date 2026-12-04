/**
 * Lightweight validation for the static documentation site.
 *
 * Checks that every local link and asset resolves, that in-page anchors point
 * at a real id, that ids are unique per page, and that the expected content
 * pages exist. Run with: node scripts/check-docs.mjs
 */
import { access, readdir, readFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const DOCS = path.join(ROOT, "docs");
const REQUIRED = [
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
  "404.html",
];

const errors = [];

function localTarget(raw, fromFile) {
  if (!raw) return null;
  if (/^(https?:|mailto:|tel:|data:|javascript:)/i.test(raw)) return null;
  if (raw.startsWith("#")) return { file: fromFile, anchor: raw.slice(1) };
  const [beforeHash, ...anchorParts] = raw.split("#");
  const [pathname] = beforeHash.split("?");
  if (!pathname) return null;
  const file = path.normalize(path.join(path.dirname(fromFile), decodeURIComponent(pathname)));
  return { file, anchor: anchorParts.join("#") || "" };
}

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const files = (await readdir(DOCS)).filter((file) => file.endsWith(".html"));

  for (const required of REQUIRED) {
    if (!files.includes(required)) errors.push(`Missing required page: docs/${required}`);
  }

  for (const file of files) {
    const absolute = path.join(DOCS, file);
    const source = await readFile(absolute, "utf8");
    const ids = new Set();
    for (const match of source.matchAll(/\bid="([^"]+)"/g)) {
      if (ids.has(match[1])) errors.push(`${file}: duplicate id "${match[1]}"`);
      ids.add(match[1]);
    }

    const links = [...source.matchAll(/\b(?:href|src)="([^"]+)"/g)].map((match) => match[1]);
    for (const raw of links) {
      const target = localTarget(raw, file);
      if (!target) continue;
      const absoluteTarget = path.join(DOCS, target.file);
      if (!(await exists(absoluteTarget))) {
        errors.push(`${file}: missing target "${raw}"`);
        continue;
      }
      if (target.anchor && target.file.endsWith(".html")) {
        const targetSource = await readFile(absoluteTarget, "utf8");
        const escaped = target.anchor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        if (!new RegExp(`\\bid="${escaped}"`).test(targetSource)) {
          errors.push(`${file}: missing anchor "${raw}"`);
        }
      }
    }
  }

  const searchIndex = path.join(DOCS, "assets", "search-index.json");
  if (!(await exists(searchIndex))) {
    errors.push("docs/assets/search-index.json is missing; run npm run docs:search");
  } else {
    const index = JSON.parse(await readFile(searchIndex, "utf8"));
    if (!Array.isArray(index) || !index.length) errors.push("Search index is empty");
  }

  if (errors.length) {
    console.error(`Documentation check failed with ${errors.length} issue(s):`);
    for (const error of errors) console.error(`  - ${error}`);
    process.exit(1);
  }

  console.log(`Documentation check passed: ${files.length} pages, all local links resolve.`);
}

await main();

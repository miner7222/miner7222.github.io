import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { access, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const metadataFile = path.join(root, "scripts", "site-metadata.json");
const checkOnly = process.argv.includes("--check");
const sidebarPattern = /    <aside class="docs-sidebar"[\s\S]*?^    <\/aside>/m;
const updatedMetaPattern = /\n  <meta name="document-updated" content="[^"]+">/;
const siteScriptPattern = /<script src="[^"]*assets\/site\.js"><\/script>/;
const themeButtonPattern = /(<button\s+class="theme-toggle"[^>]*)(>)/g;

const docsNavigation = {
  en: {
    asideLabel: "Pages",
    wikiTitle: "LTBox Wiki",
    linksTitle: "Links",
    repository: "Repository",
    latestRelease: "Latest release",
    pages: [
      ["index.html", "Home"],
      ["connecting-a-device.html", "Connecting a Device"],
      ["install-same-region-firmware.html", "Install Same Region Firmware"],
      ["install-other-region-firmware.html", "Install Other Region Firmware"],
      ["root-a-device.html", "Root a Device"],
      ["unroot-a-device.html", "Unroot a Device"],
      ["how-it-works.html", "How It Works"],
      ["troubleshooting.html", "Troubleshooting"],
    ],
  },
  ko: {
    asideLabel: "페이지",
    wikiTitle: "LTBox 위키",
    linksTitle: "링크",
    repository: "저장소",
    latestRelease: "최신 릴리스",
    pages: [
      ["index.html", "홈"],
      ["connecting-a-device.html", "기기 연결"],
      ["install-same-region-firmware.html", "같은 지역 펌웨어 설치"],
      ["install-other-region-firmware.html", "다른 지역 펌웨어 설치"],
      ["root-a-device.html", "기기 루팅"],
      ["unroot-a-device.html", "기기 언루팅"],
      ["how-it-works.html", "동작 원리"],
      ["troubleshooting.html", "문제 해결"],
    ],
  },
};

function toPosix(file) {
  return file.split(path.sep).join("/");
}

async function listHtml(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries
      .filter((entry) => entry.name !== ".git" && entry.name !== "node_modules")
      .map(async (entry) => {
        const entryPath = path.join(directory, entry.name);
        if (entry.isDirectory()) return listHtml(entryPath);
        return entry.isFile() && entry.name.endsWith(".html") ? [entryPath] : [];
      }),
  );
  return nested.flat().sort();
}

async function readMetadata() {
  try {
    return JSON.parse(await readFile(metadataFile, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return { version: 1, pages: {} };
    throw error;
  }
}

function relativeAssetPath(file, asset) {
  return toPosix(path.relative(path.dirname(file), path.join(root, asset)));
}

function renderSidebar(language, currentFile) {
  const labels = docsNavigation[language];
  const pageLinks = labels.pages
    .map(([file, title]) => {
      const current = file === currentFile;
      const attributes = current ? ' class="is-current" aria-current="page"' : "";
      return `        <a${attributes} href="${file}">${title}</a>`;
    })
    .join("\n");

  return `    <aside class="docs-sidebar" aria-label="${labels.asideLabel}">
      <p class="sidebar-title">${labels.wikiTitle}</p>
      <nav class="docs-nav">
${pageLinks}
      </nav>
      <p class="sidebar-title">${labels.linksTitle}</p>
      <nav class="docs-nav is-secondary">
        <a href="https://github.com/miner7222/LTBox">${labels.repository}</a>
        <a href="https://github.com/miner7222/LTBox/releases/latest">${labels.latestRelease}</a>
      </nav>
    </aside>`;
}

function addUpdatedMeta(html, updatedAt) {
  const meta = `\n  <meta name="document-updated" content="${updatedAt}">`;
  if (updatedMetaPattern.test(html)) return html.replace(updatedMetaPattern, meta);
  return html.replace(/(<meta name="description" content="[^"]+">)/, `$1${meta}`);
}

function normaliseGeneratedMarkup(html) {
  return html
    .replace(updatedMetaPattern, "")
    .replace(/ aria-pressed="(?:true|false)"/g, "")
    .replace(sidebarPattern, '    <aside class="docs-sidebar"></aside>')
    .replace(siteScriptPattern, '<script src="assets/site.js"></script>');
}

function contentHash(html) {
  return createHash("sha256").update(normaliseGeneratedMarkup(html)).digest("hex");
}

function gitUpdatedAt(relativeFile) {
  try {
    const value = execFileSync("git", ["log", "-1", "--format=%cI", "--", relativeFile], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (value) return new Date(value).toISOString();
  } catch {
    // A source archive has no Git history; the build time is the useful fallback.
  }
  return new Date().toISOString();
}

function isArticle(html) {
  return /class="[^"]*\bdoc-article\b/.test(html) || /class="[^"]*\bhero-copy\b/.test(html);
}

function generatePage(file, source, metadata) {
  const relativeFile = toPosix(path.relative(root, file));
  const docsMatch = relativeFile.match(/^ltbox\/(en|ko)\/([^/]+\.html)$/);
  let html = source;

  if (docsMatch) {
    html = html.replace(sidebarPattern, renderSidebar(docsMatch[1], docsMatch[2]));
  }

  const scriptPath = relativeAssetPath(file, "assets/site.js");
  if (siteScriptPattern.test(html)) {
    html = html.replace(siteScriptPattern, `<script src="${scriptPath}"></script>`);
  } else {
    html = html.replace("</body>", `  <script src="${scriptPath}"></script>\n</body>`);
  }

  html = html.replace(themeButtonPattern, (match, start, end) =>
    start.includes("aria-pressed=") ? match : `${start} aria-pressed="false"${end}`,
  );

  let nextEntry;
  if (isArticle(html)) {
    const hash = contentHash(html);
    const previous = metadata.pages[relativeFile];
    const updatedAt = previous?.contentHash === hash
      ? previous.updatedAt
      : previous
        ? new Date().toISOString()
        : gitUpdatedAt(relativeFile);
    html = addUpdatedMeta(html, updatedAt);
    nextEntry = { contentHash: hash, updatedAt };
  }

  return { html, relativeFile, nextEntry };
}

const sourceMetadata = await readMetadata();
const nextMetadata = { version: 1, pages: {} };
const changes = [];

for (const file of await listHtml(root)) {
  const source = await readFile(file, "utf8");
  const { html, relativeFile, nextEntry } = generatePage(file, source, sourceMetadata);
  if (nextEntry) nextMetadata.pages[relativeFile] = nextEntry;
  if (html !== source) changes.push({ file, relativeFile, html });
}

const metadataText = `${JSON.stringify(nextMetadata, null, 2)}\n`;
let metadataChanged = false;
try {
  metadataChanged = (await readFile(metadataFile, "utf8")) !== metadataText;
} catch (error) {
  if (error.code !== "ENOENT") throw error;
  metadataChanged = true;
}

if (checkOnly) {
  if (changes.length || metadataChanged) {
    for (const change of changes) console.error(`Out of date: ${change.relativeFile}`);
    if (metadataChanged) console.error("Out of date: scripts/site-metadata.json");
    process.exitCode = 1;
  } else {
    console.log("Generated site files are up to date.");
  }
} else {
  for (const change of changes) await writeFile(change.file, change.html);
  if (metadataChanged) await writeFile(metadataFile, metadataText);
  console.log(`Generated ${changes.length} HTML file(s); updated metadata for ${Object.keys(nextMetadata.pages).length} article(s).`);
}

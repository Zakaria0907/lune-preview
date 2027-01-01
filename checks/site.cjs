const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { lstatSync, readdirSync, readFileSync } = require("node:fs");
const { dirname, extname, join } = require("node:path/posix");
const { Script } = require("node:vm");

// The reviewed checksum list is also the complete public inventory. Never follow links.
const hashes = new Map();
for (const line of readFileSync("checks/site.sha256", "utf8").trimEnd().split("\n")) {
  const match = line.match(/^([a-f0-9]{64})  ([\w./-]+)$/);
  assert(match, `Invalid inventory line: ${line}`);
  const [, hash, file] = match;
  assert(!hashes.has(file), `Duplicate public path: ${file}`);
  hashes.set(file, hash);
}

function inventory(directory = "") {
  const contents = readdirSync(join("docs", directory), { withFileTypes: true });
  assert(contents.length, `Empty site directory: ${directory}`);
  return contents.flatMap(entry => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return inventory(path);
    assert(entry.isFile(), `Not a regular site file: ${path}`);
    return path;
  });
}
assert(lstatSync("docs").isDirectory(), "docs must be a directory");
assert.deepEqual(inventory().sort(), [...hashes.keys()].sort(), "Unexpected or missing site files");

const read = file => readFileSync(join("docs", file), "utf8");
const html = read("index.html");
const policy = `<meta http-equiv="Content-Security-Policy" content="form-action 'none'">`;
assert(html.slice(0, html.indexOf("<script")).includes(policy), "Block form submissions before scripts");
const scripts = [...html.matchAll(/<script src="([^"?]+)\?[^"]+" defer><\/script>/g)];
assert.deepEqual(scripts.map(match => match[1]), ["check-ins.js", "tab-store.js", "calendar.js"],
  "Keep the public classic scripts in dependency order");
assert(html.includes('rel="stylesheet" href="styles.css?') && html.includes('src="welcome-ribbon.png?'),
  "Keep the versioned stylesheet and welcome image in the page");

// Follow Loom's literal HTML, CSS and JS references from the published entry.
// Check every edge, including shared imports, not just the entry's version.
const references = {
  ".html": /(?:src|href)="([^"#]+)"/g,
  ".css": /(?:@import\s+|url\()["']?([^"')\s]+)/g,
  ".js": /\bimport\(["']([^"']+)["']\)/g,
  ".mjs": /\bfrom\s+["']([^"']+)["']/g
};
const reachable = new Set(["index.html"]);
for (const file of reachable) {
  const extension = extname(file);
  if (!references[extension]) continue;
  const source = read(file);
  // Classic defer scripts must still parse in an older, cached index.html.
  if (extension === ".js") new Script(source, { filename: file });
  if (extension === ".mjs") execFileSync(process.execPath, ["--check", join("docs", file)]);
  if (extension === ".mjs") {
    for (const [, image] of source.matchAll(/"(meowmoji\/[\w-]+\.webp)"/g)) reachable.add(image);
  }
  for (const [, url] of source.matchAll(references[extension])) {
    const [path] = url.split("?");
    const target = join(dirname(file), path);
    assert(hashes.has(target), `${file}: unknown asset ${url}`);
    if (/\.(m?js|css)$/.test(target) || target === "welcome-ribbon.png") {
      const expected = `${path}?v=${hashes.get(target).slice(0, 12)}`;
      assert.equal(url, expected, `${file}: expected ${expected}`);
    }
    reachable.add(target);
  }
}
assert.deepEqual([...reachable, "Inter-license.txt"].sort(), [...hashes.keys()].sort(), "Unlinked site files");

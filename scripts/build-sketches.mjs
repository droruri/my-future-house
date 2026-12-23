// Compile the 3D sketch pages (my-*-3d.html) into self-contained HTML files that open
// straight from disk (file://), with no local server.
//
// A page loads the shared engine as an ES module (./sketch3d/sketch3d.js) and its styles
// from ./sketch3d/sketch3d.css; browsers block both over file://. This inlines the CSS as
// a <style> block and maps the engine's URL to a data: module in the page's import map,
// so the page's own code is left as it is. three.js still comes from the CDN (needs internet).
//
//   node scripts/build-sketches.mjs        → sketches-standalone/my-*-3d.html
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT = join(ROOT, 'sketches-standalone');
const ENGINE_URL = './sketch3d/sketch3d.js';
const css = readFileSync(join(ROOT, 'sketch3d/sketch3d.css'), 'utf8');
const engine = readFileSync(join(ROOT, 'sketch3d/sketch3d.js'), 'utf8');
const engineData = `data:text/javascript;base64,${Buffer.from(engine).toString('base64')}`;

const CSS_LINK = /<link rel="stylesheet" href="sketch3d\/sketch3d\.css"\s*\/?>/;
const IMPORT_MAP = /(<script type="importmap">)([\s\S]*?)(<\/script>)/;

function compile(name, html) {
  if (!CSS_LINK.test(html)) throw new Error(`${name}: no sketch3d.css <link> found`);
  const map = IMPORT_MAP.exec(html);
  if (!map) throw new Error(`${name}: no import map found`);
  const parsed = JSON.parse(map[2]);
  if (typeof parsed !== 'object' || parsed === null || typeof parsed.imports !== 'object' || parsed.imports === null) {
    throw new Error(`${name}: import map has no "imports" object`);
  }
  if (!html.includes(`from '${ENGINE_URL}'`)) throw new Error(`${name}: does not import ${ENGINE_URL}`);
  parsed.imports[ENGINE_URL] = engineData;
  // Replacement functions, not strings: the CSS / base64 must not be read as $-patterns.
  return html
    .replace(CSS_LINK, () => `<style>\n${css}</style>`)
    .replace(IMPORT_MAP, (_, open, _body, close) => `${open}\n${JSON.stringify(parsed, null, 2)}\n${close}`);
}

mkdirSync(OUT, { recursive: true });
const pages = readdirSync(ROOT).filter((f) => /^my-.*-3d\.html$/.test(f));
if (pages.length === 0) throw new Error('no my-*-3d.html pages found');
for (const name of pages) {
  writeFileSync(join(OUT, name), compile(name, readFileSync(join(ROOT, name), 'utf8')));
  console.log(`sketches-standalone/${name}`);
}

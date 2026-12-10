// Builds ONE self-contained file: docs/index.html. Script, styles and
// fonts are inlined; the page loads nothing else. The same file is
// published as the Claude artifact and served by GitHub Pages.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(resolve(root, p), 'utf8');

const FONTS = [
  ['Archivo', 500, 'node_modules/@fontsource/archivo/files/archivo-latin-500-normal.woff2'],
  ['Archivo', 700, 'node_modules/@fontsource/archivo/files/archivo-latin-700-normal.woff2'],
  ['Archivo', 800, 'node_modules/@fontsource/archivo/files/archivo-latin-800-normal.woff2'],
  ['IBM Plex Mono', 500, 'node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2'],
];

const fontCss = FONTS.map(([family, weight, file]) => {
  const b64 = readFileSync(resolve(root, file)).toString('base64');
  return `@font-face{font-family:"${family}";font-style:normal;font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${b64}) format("woff2")}`;
}).join('\n');

const version = JSON.parse(read('package.json')).version;

const bundle = await build({
  entryPoints: [resolve(root, 'src/ui/app.js')],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify: false,
  write: false,
  legalComments: 'none',
  // The version shown on the start card and in the Menu comes from package.json.
  define: { __VERSION__: JSON.stringify(version) },
});
const js = bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

const html = read('src/ui/index.html')
  .replace('/*__FONTS__*/', () => fontCss)
  .replace('/*__CSS__*/', () => read('src/ui/styles.css'))
  .replace('/*__JS__*/', () => js);

mkdirSync(resolve(root, 'docs'), { recursive: true });
writeFileSync(resolve(root, 'docs/index.html'), html);
console.log(`docs/index.html ${(html.length / 1024).toFixed(1)} KB`);

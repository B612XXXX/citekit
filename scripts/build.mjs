import {readFile, writeFile} from 'node:fs/promises';
import {build} from 'esbuild';

await build({
  entryPoints: ['src/index.js'],
  outfile: 'dist/citekit.browser.js',
  bundle: true,
  format: 'iife',
  globalName: 'CiteKit',
  target: ['es2022'],
  minify: true,
  legalComments: 'linked',
});

// Keep the offline example self-contained even when it is shared without a server.
const notices = [
  ['Marked', 'node_modules/marked/LICENSE'],
  ['DOMPurify (Apache License 2.0 option)', 'node_modules/dompurify/LICENSE'],
];
const licenses = await Promise.all(notices.map(async ([label, file]) =>
  label + '\n\n' + await readFile(file, 'utf8')));
await writeFile('dist/THIRD_PARTY_LICENSES.txt', licenses.join('\n\n'));

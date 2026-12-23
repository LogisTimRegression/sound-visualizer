/* Baut die Offline-Fassung: eine einzige HTML-Datei mit allem darin, per Doppelklick in Chrome/Edge nutzbar.
   Aufruf: node tools/standalone.mjs [Zieldatei]   (Standard: dist/Sound-Visualizer.html) */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(process.argv[2] || join(root, 'dist', 'Sound-Visualizer.html'));
const read = p => readFileSync(join(root, p.split('?')[0]), 'utf8');

const icon = 'data:image/svg+xml;base64,' + Buffer.from(read('icon.svg')).toString('base64');
const html = read('index.html')
  .replace(/<link rel="(manifest|apple-touch-icon)"[^>]*>\n?/g, '')
  .replace(/(<link rel="icon" href=")[^"]+/, (_, a) => a + icon)
  .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, p) => '<style>\n' + read(p) + '\n</style>')
  .replace(/<script src="([^"]+)"><\/script>/g, (_, p) => {
    const js = read(p);
    if (/<\/script|<!--/i.test(js)) throw new Error(p + ': enthaelt </script oder <!--, laesst sich nicht einbetten');
    return '<script>\n' + js + '\n</script>';
  });

const rest = html.match(/<script[^>]+src=|<link[^>]+href="(?!data:)[^"]*"/g);
if (rest) throw new Error('Nicht eingebettet: ' + rest.join(', '));

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(out, Math.round(html.length / 1024) + ' KB, Build ' + (html.match(/name="sv-build" content="(\w+)"/) || [])[1]);

// Compile one standalone document. No module fetches, player assets or configured API.
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const html = await readFile('demo.html', 'utf8');
const result = await build({
  configFile: false,
  plugins: [react()],
  envFile: false,
  publicDir: false,
  css: { postcss: { plugins: [] } },
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    write: false,
    minify: 'esbuild',
    lib: { entry: 'src/demo/main.tsx', formats: ['iife'], name: 'CellDemo' },
  },
});
const { output } = Array.isArray(result) ? result[0] : result;
const js = output.find(e => e.type === 'chunk' && e.isEntry);
const css = output.find(e => e.type === 'asset' && e.fileName.endsWith('.css'));
if (!js || !css || output.length !== 2) throw new Error('Unexpected standalone assets');
const bundle = html
  .replace('</head>', () => '<style>' + css.source + '</style></head>')
  .replace('<script type="module" src="./src/demo/main.tsx"></script>', () =>
    '<script>' + js.code.replaceAll(/<\/script/gi, '<\\/script') + '</script>');
await mkdir('dist', { recursive: true });
await writeFile('dist/demo.html', bundle);
console.log('Wrote dist/demo.html');

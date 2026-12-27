import { defineConfig, type Plugin } from 'vite';
import { buildId } from './scripts/build-id.ts';

// One file with everything in it, so the same build runs on GitHub Pages, from a disk and inside Claude.
const oneFile: Plugin = {
  name: 'one-file', enforce: 'post',
  generateBundle(_, bundle) {
    const page = Object.values(bundle).find(f => f.fileName === 'index.html');
    if (page?.type !== 'asset') return;
    let html = String(page.source);
    for (const f of Object.values(bundle)) {
      if (f === page) continue;
      if (f.type === 'chunk') { html = html.replace(/<script type="module"[^>]*><\/script>\s*/, '').replace('</body>', () => `<script type="module">${f.code.replace(/<\/script/gi, '<\\/script')}</script>\n</body>`); delete bundle[f.fileName]; }
      else if (f.fileName.endsWith('.css')) { html = html.replace(/<link rel="stylesheet"[^>]*>\s*/, () => `<style>${String(f.source)}</style>\n`); delete bundle[f.fileName]; }
    }
    page.source = html.replace('</head>', `<meta name="build" content="${buildId()}">\n</head>`);
  },
};
export default defineConfig({
  base: './', define: { __BUILD__: JSON.stringify(buildId()) }, plugins: [oneFile],
  build: { target: 'es2022', assetsInlineLimit: 1e9, modulePreload: false, chunkSizeWarningLimit: 6000, rolldownOptions: { output: { codeSplitting: false } } },
});

import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import page from './page.json' with { type: 'json' };
import { buildId } from './scripts/build-id.ts';

// One file with everything in it, so the same build runs on GitHub Pages, from a disk and inside Claude.
const licenses = ['three', 'three-mesh-bvh', '@fontsource/schibsted-grotesk'].map(n => `${n}\n\n${readFileSync(new URL(`node_modules/${n}/LICENSE`, import.meta.url), 'utf8').trim()}`).join('\n\n\n').replace(/--+/g, '='); // they ask to travel with the code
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
    page.source = html.replace('</head>', `<meta name="build" content="${buildId()}">\n</head>`).trimEnd() + `\n<!--\nOther people's work in this page:\n\n${licenses}\n-->\n`;
  },
};
export default defineConfig({
  base: './', define: { __BUILD__: JSON.stringify(buildId()), __PAGE__: JSON.stringify(page.link) }, plugins: [oneFile],
  build: { target: 'es2022', assetsInlineLimit: 1e9, modulePreload: false, chunkSizeWarningLimit: 6000, rolldownOptions: { output: { codeSplitting: false } } },
});

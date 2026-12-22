import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/**
 * Emits the hand-written service worker into dist with the real precache list
 * of every built file, so the app is fully available offline after first load.
 */
// Single source of truth for the deploy path. GitHub Pages serves the app
// from /athar/; a root-domain host (Vercel) sets APP_BASE=/ at build time.
const APP_BASE = process.env.APP_BASE || '/athar/';

function basePlaceholderPlugin(): Plugin {
  return {
    name: 'athar-base-placeholder',
    transformIndexHtml(html: string) {
      return html.replace(/%APP_BASE%/g, APP_BASE);
    },
  };
}

function serviceWorkerPlugin(): Plugin {
  return {
    name: 'tasbeeh-service-worker',
    apply: 'build',
    closeBundle() {
      const dist = 'dist';
      const files: string[] = [];
      const walk = (dir: string) => {
        for (const name of readdirSync(dir)) {
          const path = join(dir, name);
          if (statSync(path).isDirectory()) walk(path);
          else {
            const rel = APP_BASE + relative(dist, path).split(sep).join('/');
            if (rel === '/sw.js' || rel.endsWith('.map')) continue;
            files.push(rel);
          }
        }
      };
      walk(dist);
      const template = readFileSync('src/pwa/sw-template.js', 'utf8');
      const version = Date.now().toString(36);
      writeFileSync(
        join(dist, 'sw.js'),
        template
          .replace('__PRECACHE_MANIFEST__', JSON.stringify(files, null, 0))
          .replace('__BUILD_VERSION__', version)
          .replace(/__BASE__/g, APP_BASE),
      );
      writeFileSync(join(dist, '404.html'), readFileSync(join(dist, 'index.html')));
      // eslint-disable-next-line no-console
      console.log(`[sw] precached ${files.length} files, version ${version}`);
    },
  };
}

export default defineConfig({
  base: APP_BASE,
  plugins: [react(), basePlaceholderPlugin(), serviceWorkerPlugin()],
  build: {
    target: 'es2020',
    assetsInlineLimit: 2048,
  },
});

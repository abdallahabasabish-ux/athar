import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/**
 * Emits the hand-written service worker into dist with the real precache list
 * of every built file, so the app is fully available offline after first load.
 */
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
            const rel = '/athar/' + relative(dist, path).split(sep).join('/');
            if (rel === '/sw.js' || rel.endsWith('.map')) continue;
            files.push(rel);
          }
        }
      };
      walk(dist);
      const base = '/athar/';
      const scoped = files.map((file) => `${base.replace(/\/$/, '')}${file}`);
      const template = readFileSync('src/pwa/sw-template.js', 'utf8');
      const version = Date.now().toString(36);
      writeFileSync(
        join(dist, 'sw.js'),
        template
          .replace('__PRECACHE_MANIFEST__', JSON.stringify(scoped, null, 0))
          .replace('__BUILD_VERSION__', version)
          .replace('__BASE__', base),
      );
      writeFileSync(join(dist, '404.html'), readFileSync(join(dist, 'index.html')));
      // eslint-disable-next-line no-console
      console.log(`[sw] precached ${files.length} files, version ${version}`);
    },
  };
}

export default defineConfig({
  base: '/athar/',
  plugins: [react(), serviceWorkerPlugin()],
  build: {
    target: 'es2020',
    assetsInlineLimit: 2048,
  },
});

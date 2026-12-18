import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

/* Manifesto de precache offline: lista TUDO que o build gerou
 * (HTML + JS/CSS com hash + ícones/manifest do public/) para o
 * service worker baixar e VERIFICAR na instalação. Sem isso o SW
 * só guardava o HTML e, sem rede, a casca abria sem JS/CSS
 * (tela morta no modo avião). O manifesto é gerado a cada build,
 * então nunca fica desatualizado em relação aos assets. */
function precacheManifestPlugin() {
  return {
    name: 'bi-precache-manifest',
    apply: 'build',
    writeBundle(options) {
      const outDir = options.dir || resolve(process.cwd(), 'dist');
      const files = [];
      const walk = dir => {
        for (const name of readdirSync(dir)) {
          const full = resolve(dir, name);
          if (statSync(full).isDirectory()) walk(full);
          else files.push(full.slice(outDir.length + 1).split('\\').join('/'));
        }
      };
      walk(outDir);
      const precache = files
        .filter(f => f !== 'sw.js' && f !== 'precache-manifest.json')
        .sort()
        .map(f => '/' + f);
      if (!precache.includes('/')) precache.unshift('/');
      const version = createHash('sha256')
        .update(precache.map(f => f + ':' + statSync(resolve(outDir, f.replace(/^\//, '') || 'index.html')).size).join('|'))
        .digest('hex').slice(0, 16);
      writeFileSync(resolve(outDir, 'precache-manifest.json'),
        JSON.stringify({ version, files: precache }));
      console.log('precache-manifest:', precache.length, 'arquivos, versão', version);
    }
  };
}

export default defineConfig({
  plugins: [precacheManifestPlugin()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(process.cwd(), 'index.html'),
        anuncio: resolve(process.cwd(), 'anuncio.html')
      }
    }
  }
});

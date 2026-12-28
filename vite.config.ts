import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function productionCspPlugin(): Plugin {
  // Strict CSP injected only in production builds so Vite HMR dev server still works.
  // connect-src 'self' permits local PDF.js assets/worker/font fetches while blocking external origins.
  const cspDirectives = [
    "default-src 'none'",
    "script-src 'self' 'wasm-unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
  ].join('; ');

  return {
    name: 'production-csp',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: {
            'http-equiv': 'Content-Security-Policy',
            content: cspDirectives,
          },
          injectTo: 'head-prepend',
        },
      ];
    },
  };
}

function localPdfStandardFontsPlugin(): Plugin {
  const rootDir = path.dirname(fileURLToPath(import.meta.url));
  const fontsDir = path.join(rootDir, 'node_modules', 'pdfjs-dist', 'standard_fonts');

  return {
    name: 'local-pdf-standard-fonts',
    configureServer(server) {
      server.middlewares.use('/standard_fonts', (req, res, next) => {
        const cleanName = path.basename((req.url ?? '').split('?')[0]);
        if (!cleanName || cleanName === 'standard_fonts') {
          next();
          return;
        }
        const filePath = path.join(fontsDir, cleanName);
        if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
          next();
          return;
        }
        res.setHeader('Content-Type', 'application/octet-stream');
        fs.createReadStream(filePath).pipe(res);
      });
    },
    generateBundle() {
      if (!fs.existsSync(fontsDir)) return;
      for (const entry of fs.readdirSync(fontsDir)) {
        if (!/\.(pfb|ttf)$/i.test(entry)) continue;
        const filePath = path.join(fontsDir, entry);
        this.emitFile({
          type: 'asset',
          fileName: `standard_fonts/${entry}`,
          source: fs.readFileSync(filePath),
        });
      }
    },
  };
}

function thirdPartyLicensesPlugin(): Plugin {
  const rootDir = path.dirname(fileURLToPath(import.meta.url));
  const licensesPath = path.join(rootDir, 'THIRD-PARTY-LICENSES');

  return {
    name: 'third-party-licenses-asset',
    configureServer(server) {
      server.middlewares.use('/THIRD-PARTY-LICENSES', (_req, res, next) => {
        if (!fs.existsSync(licensesPath)) {
          next();
          return;
        }
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        fs.createReadStream(licensesPath).pipe(res);
      });
    },
    generateBundle() {
      if (!fs.existsSync(licensesPath)) return;
      this.emitFile({
        type: 'asset',
        fileName: 'THIRD-PARTY-LICENSES',
        source: fs.readFileSync(licensesPath),
      });
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    productionCspPlugin(),
    localPdfStandardFontsPlugin(),
    thirdPartyLicensesPlugin(),
  ],
  optimizeDeps: {
    exclude: ['mupdf'],
  },
  build: {
    target: 'es2020',
  },
});

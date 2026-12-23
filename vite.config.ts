import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

// Grava no service worker a lista dos arquivos desta publicação, para o app abrir sem internet.
const semInternet = (): Plugin => {
  let pasta = '';
  let arquivos: string[] = [];
  return {
    name: 'sem-internet', apply: 'build',
    configResolved(c) { pasta = c.build.outDir; },
    generateBundle(_, b) { arquivos = Object.keys(b).filter((f) => f !== 'index.html' && !/latin-ext|vietnamese/.test(f)); },
    closeBundle() {
      const alvo = join(pasta, 'sw.js');
      const lista = ['./', ...arquivos, 'manifest.webmanifest', 'icone-192.png'];
      const versao = createHash('sha256').update(lista.join()).digest('hex').slice(0, 12);
      writeFileSync(alvo, readFileSync(alvo, 'utf8').replace('__VERSAO__', versao).replace('/*__ARQUIVOS__*/', lista.map((x) => JSON.stringify(x)).join(',')));
    },
  };
};
export default defineConfig({ base: './', plugins: [react(), semInternet()], test: { include: ['tests/**/*.test.ts', '.local/**/*.test.ts'] } } as Parameters<typeof defineConfig>[0]);

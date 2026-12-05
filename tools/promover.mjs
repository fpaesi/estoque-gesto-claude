#!/usr/bin/env node
// Promove a versão candidata (homolog/app/) para produção (raiz do repositório).
// Copia o app, o service worker, o manifesto e os ícones. Não faz commit nem push.
//
// Uso:  node tools/promover.mjs
import { cpSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const origem = join(raiz, 'homolog', 'app');
if (!existsSync(join(origem, 'index.html'))) { console.error('Não achei homolog/app/index.html.'); process.exit(1); }
for (const item of ['index.html', 'sw.js', 'manifest.webmanifest', 'icones']) {
  cpSync(join(origem, item), join(raiz, item), { recursive: true });
  console.log('copiado:', item);
}
console.log('Pronto. Agora rode "node tools/check.mjs" e publique como de costume.');

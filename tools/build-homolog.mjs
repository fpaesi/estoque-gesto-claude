#!/usr/bin/env node
// Empacota a homologação numa pasta fechada (index.html + scripts + ícones),
// para publicar onde não dá para buscar app/index.html nem o CDN de ícones.
//
// Uso:  node tools/build-homolog.mjs <pasta-de-saída> [pasta-com-tabler-icons/dist]
// No GitHub Pages não precisa disto: basta abrir /homolog/.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const { transformar, arquivos } = createRequire(import.meta.url)(join(raiz, 'homolog', 'transformar.js'));
const saida = process.argv[2];
const icones = process.argv[3];
if (!saida) { console.error('Informe a pasta de saída.'); process.exit(1); }
mkdirSync(saida, { recursive: true });
const html = transformar(readFileSync(join(raiz, 'homolog', 'app', 'index.html'), 'utf8'), { modo: 'exemplo', iconesLocais: !!icones });
writeFileSync(join(saida, 'index.html'), html);
for (const f of arquivos('exemplo')) copyFileSync(join(raiz, 'homolog', f), join(saida, f));
if (icones) {
  mkdirSync(join(saida, 'icones', 'fonts'), { recursive: true });
  copyFileSync(join(icones, 'tabler-icons.min.css'), join(saida, 'icones', 'tabler-icons.min.css'));
  for (const f of readdirSync(join(icones, 'fonts'))) if (f === 'tabler-icons.woff2') copyFileSync(join(icones, 'fonts', f), join(saida, 'icones', 'fonts', f));
}
console.log('homologação empacotada em', saida, existsSync(join(saida, 'index.html')) ? '(ok)' : '(falhou)');

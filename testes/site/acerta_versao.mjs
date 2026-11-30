// Acerta a VERSAO do service worker (sw.js) depois de mudar qualquer arquivo do app.
// A versão é o resumo (sha256, 12 letras) do conteúdo dos arquivos da lista ARQUIVOS_DO_APP; o teste
// testes/site/sw.test.mjs confere a mesma conta. Uso, da raiz do repositório:
//
//     node testes/site/acerta_versao.mjs
//
// Com a versão nova, quem já instalou o INFO recebe o app novo inteiro na próxima vez que abrir.

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { RAIZ } from './apoio.mjs';

const caminho = join(RAIZ, 'sw.js');
const sw = readFileSync(caminho, 'utf8');
const lista = JSON.parse(sw.match(/const ARQUIVOS_DO_APP = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"').replace(/,\s*\]/, ']'));
const resumo = createHash('sha256');
for (const a of lista) {
  if (a === './') continue;
  resumo.update(`${a}\n`);
  resumo.update(readFileSync(join(RAIZ, a)));
}
const versao = `info-${resumo.digest('hex').slice(0, 12)}`;
const antes = sw.match(/const VERSAO = '([^']+)';/)[1];
if (antes === versao) {
  console.log(`VERSAO já está certa: ${versao}`);
} else {
  writeFileSync(caminho, sw.replace(/const VERSAO = '[^']+';/, `const VERSAO = '${versao}';`));
  console.log(`VERSAO: ${antes} → ${versao}`);
}

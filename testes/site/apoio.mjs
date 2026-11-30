// Apoio dos testes do INFO: fixtures, fetch falso, app montado no DOM falso e buscas na árvore de nós.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { criarApp } from '../../assets/app.js';
import { documentoDoInfo, janelaFalsa } from './dom_falso.mjs';

export const PASTA = dirname(fileURLToPath(import.meta.url));
export const RAIZ = join(PASTA, '..', '..');
export const FIXTURES = join(PASTA, 'fixtures');

export function lerTexto(caminhoRelativoARaiz) {
  return readFileSync(join(RAIZ, caminhoRelativoARaiz), 'utf8');
}

export function fixture(caminho) {
  return JSON.parse(readFileSync(join(FIXTURES, caminho), 'utf8'));
}

/** Os dados de teste, frescos (cada chamada devolve cópias novas). */
export function dados() {
  return {
    indice: fixture('edicoes/indice.json'),
    regua: fixture('dados/regua.json'),
    catalogo: fixture('dados/indicadores.json'),
    veiculos: fixture('dados/veiculos.json'),
    ed: {
      real: fixture('edicoes/2026-11-23.json'),
      calma: fixture('edicoes/2026-11-24.json'),
      falha: fixture('edicoes/2026-11-25.json'),
      tensa: fixture('edicoes/2026-11-26.json'),
      exemplo: fixture('edicoes/2026-11-19.json'),
    },
  };
}

/** Índice só com as edições até `ate` (para fazer de conta que é outro dia). */
export function indiceAte(indice, ate) {
  const copia = JSON.parse(JSON.stringify(indice));
  copia.edicoes = copia.edicoes.filter((e) => e.data <= ate);
  return copia;
}

/** Um instante dado em hora de Brasília: brasilia('2026-11-24', 21, 0). */
export function brasilia(data, hora, minuto = 0) {
  const [a, m, d] = data.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d, hora + 3, minuto));
}

// ------------------------------------------------------------------ fetch falso

/** fetch falso: serve um mapa caminho → objeto (ou texto). `falhas` são caminhos que dão erro de rede. */
export function buscaFalsa(arquivos, { falhas = [], http404 = [] } = {}) {
  const pedidos = [];
  const buscar = async (caminho, opcoes) => {
    pedidos.push({ caminho, opcoes });
    if (falhas.includes(caminho)) throw new TypeError('rede falhou');
    if (http404.includes(caminho) || !(caminho in arquivos)) return { ok: false, status: 404, json: async () => null };
    const conteudo = arquivos[caminho];
    return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(conteudo)) };
  };
  buscar.pedidos = pedidos;
  return buscar;
}

/** Os arquivos do site de teste, como o fetch os veria. */
export function arquivosDoSite(d = dados(), { indice } = {}) {
  return {
    'edicoes/indice.json': indice ?? d.indice,
    'dados/regua.json': d.regua,
    'dados/indicadores.json': d.catalogo,
    'dados/veiculos.json': d.veiculos,
    'edicoes/2026-11-23.json': d.ed.real,
    'edicoes/2026-11-24.json': d.ed.calma,
    'edicoes/2026-11-25.json': d.ed.falha,
    'edicoes/2026-11-26.json': d.ed.tensa,
    'edicoes/2026-11-19.json': d.ed.exemplo,
  };
}

/** Monta e inicia o app no DOM falso. */
export async function abrirApp({ hash = '', agora = brasilia('2026-11-26', 21, 30), arquivos, falhas, http404 } = {}) {
  const doc = documentoDoInfo();
  const win = janelaFalsa(hash);
  const buscar = buscaFalsa(arquivos ?? arquivosDoSite(), { falhas, http404 });
  let relogio = agora;
  const app = criarApp({ doc, win, buscar, agora: () => relogio, registrarSW: false });
  await app.iniciar();
  return {
    doc, win, app, buscar,
    mudarRelogio(novo) { relogio = novo; },
    /** Muda o endereço e espera a vista nova. */
    async ir(novoHash) {
      win.location.hash = novoHash;
      await win.disparar('hashchange');
    },
    clicar(el) {
      return doc.disparar('click', el);
    },
    teclar(tecla) {
      return doc.disparar('keydown', doc.activeElement, { key: tecla });
    },
    texto() {
      return doc.getElementById('app').textContent.replace(/\s+/g, ' ');
    },
  };
}

// ------------------------------------------------------------------ árvore de nós (vistas puras)

export function todos(no, pred, saida = []) {
  if (!no || typeof no === 'string') return saida;
  if (pred(no)) saida.push(no);
  for (const f of no.filhos) todos(f, pred, saida);
  return saida;
}

export function um(no, pred) {
  return todos(no, pred)[0] ?? null;
}

export function temClasse(no, classe) {
  return typeof no === 'object' && String(no.attrs.class ?? '').split(/\s+/).includes(classe);
}

export function porClasse(no, classe) {
  return todos(no, (n) => temClasse(n, classe));
}

export function porId(no, id) {
  return um(no, (n) => n.attrs.id === id);
}

/**
 * O texto da árvore, com os espaços juntados. Ícones não têm texto, e a explicação de um termo só
 * aparece quando o leitor toca nele: fica de fora (use textoBruto para incluí-la).
 */
export function textoDe(no, { comExplicacoes = false } = {}) {
  const t = (n) => {
    if (typeof n === 'string') return n;
    if (!n || ['svg', 'use', 'path', 'title'].includes(n.tag)) return '';
    if (!comExplicacoes && temClasse(n, 'termo__explica')) return '';
    return n.filhos.map(t).join('');
  };
  return t(no).replace(/\s+/g, ' ').trim();
}

export function textoBruto(no) {
  return textoDe(no, { comExplicacoes: true });
}

/** Todos os botões de termo, com a explicação ligada a cada um. */
export function termosDe(no) {
  return porClasse(no, 'termo').map((t) => {
    const botao = um(t, (n) => n.tag === 'button');
    const explica = porClasse(t, 'termo__explica')[0];
    return { termo: textoDe(botao), explica: textoBruto(explica), botao, caixa: explica };
  });
}

/** Contexto completo para uma vista de edição. */
export function contextoDe(edicao, { d = dados(), indice, agora = brasilia('2026-11-26', 21, 30), ...resto } = {}) {
  return {
    edicao, indice: indice ?? d.indice, regua: d.regua, catalogo: d.catalogo, veiculos: d.veiculos, agora, ...resto,
  };
}

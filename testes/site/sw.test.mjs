// Testes do service worker (sw.js): roda numa máquina virtual do Node, com caches e rede falsos.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';

import { RAIZ, lerTexto } from './apoio.mjs';

const ESCOPO = 'https://leitor.github.io/INFO/';
const CODIGO = lerTexto('sw.js');
const VERSAO = CODIGO.match(/const VERSAO = '([^']+)';/)[1];
const ARQUIVOS = JSON.parse(CODIGO.match(/const ARQUIVOS_DO_APP = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"').replace(/,\s*\]/, ']'));

class Cabecalhos {
  constructor(outros) { this.m = new Map(outros instanceof Cabecalhos ? outros.m : []); }
  get(k) { return this.m.get(k.toLowerCase()) ?? null; }
  set(k, v) { this.m.set(k.toLowerCase(), String(v)); }
}

class Resposta {
  constructor(body, { status = 200, statusText = '', headers } = {}) {
    this.body = body;
    this.status = status;
    this.statusText = statusText;
    this.headers = headers instanceof Cabecalhos ? headers : new Cabecalhos();
    this.ok = status >= 200 && status < 300;
    this.type = 'default';
  }
  clone() {
    const r = new Resposta(this.body, { status: this.status, statusText: this.statusText, headers: new Cabecalhos(this.headers) });
    r.type = this.type;
    return r;
  }
}

class Pedido {
  constructor(url, init = {}) {
    this.url = new URL(url, ESCOPO).href;
    this.cache = init.cache ?? 'default';
    this.method = 'GET';
    this.mode = 'cors';
  }
}

function daRede(url, status = 200) {
  const r = new Resposta(`rede:${url}`, { status });
  r.type = 'basic';
  return r;
}

function montarSW({ prazoImediato = false } = {}) {
  const caixas = new Map();
  const ouvintes = {};
  const estado = { rede: 'ligada', status: 200, pedidosNaRede: [] };
  const chave = (r) => (typeof r === 'string' ? new URL(r, ESCOPO).href : r.url);
  const caixa = (mapa) => ({
    addAll: async (lista) => {
      for (const u of lista) {
        const r = await fetchFalso(typeof u === 'string' ? new Pedido(u) : u);
        if (!r.ok) throw new Error(`falhou ${chave(u)}`);
        mapa.set(chave(u), r);
      }
    },
    put: async (r, resp) => { mapa.set(chave(r), resp); },
    match: async (r) => mapa.get(chave(r)),
    keys: async () => [...mapa.keys()].map((url) => ({ url })),
    delete: async (r) => mapa.delete(chave(r)),
  });
  const caches = {
    open: async (nome) => {
      if (!caixas.has(nome)) caixas.set(nome, new Map());
      return caixa(caixas.get(nome));
    },
    keys: async () => [...caixas.keys()],
    delete: async (nome) => caixas.delete(nome),
  };
  async function fetchFalso(pedido) {
    estado.pedidosNaRede.push({ url: pedido.url, cache: pedido.cache });
    if (estado.rede === 'desligada') throw new TypeError('sem rede');
    if (estado.rede === 'parada') return new Promise(() => {});
    return daRede(pedido.url, estado.status);
  }
  const self = {
    registration: { scope: ESCOPO },
    location: { href: `${ESCOPO}sw.js` },
    addEventListener: (tipo, fn) => { ouvintes[tipo] = fn; },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
  };
  const contexto = vm.createContext({
    self, caches, fetch: fetchFalso, URL, Promise, console, Request: Pedido, Response: Resposta, Headers: Cabecalhos,
    setTimeout: prazoImediato ? (fn) => { queueMicrotask(fn); return 1; } : setTimeout,
    clearTimeout,
  });
  vm.runInContext(CODIGO, contexto, { filename: 'sw.js' });

  async function evento(tipo, extra = {}) {
    let espera = Promise.resolve();
    let resposta = null;
    const ev = { ...extra, waitUntil: (p) => { espera = p; }, respondWith: (p) => { resposta = p; } };
    ouvintes[tipo](ev);
    await espera;
    return resposta ? await resposta : null;
  }
  const pedir = (caminho, extra = {}) => evento('fetch', { request: { url: new URL(caminho, ESCOPO).href, method: 'GET', mode: 'cors', ...extra } });
  return { caixas, estado, evento, pedir };
}

test('VERSAO é o resumo do conteúdo do app: mudou um arquivo, muda a versão', () => {
  const resumo = createHash('sha256');
  for (const a of ARQUIVOS) {
    if (a === './') continue;
    resumo.update(`${a}\n`);
    resumo.update(readFileSync(join(RAIZ, a)));
  }
  const certa = `info-${resumo.digest('hex').slice(0, 12)}`;
  assert.equal(VERSAO, certa, `arquivos do app mudaram: em sw.js, ponha const VERSAO = '${certa}';`);
});

test('instalação: guarda o app inteiro, pedindo à rede sem o cache do navegador', async () => {
  const sw = montarSW();
  await sw.evento('install');
  const app = sw.caixas.get(`${VERSAO}-app`);
  for (const a of ARQUIVOS) assert.ok(app.has(new URL(a, ESCOPO).href), a);
  assert.ok(sw.estado.pedidosNaRede.every((p) => p.cache === 'reload'));
});

test('ativação: apaga as caixas velhas do app e guarda as edições do leitor', async () => {
  const sw = montarSW();
  for (const n of ['info-antiga-app', 'info-1-app', 'info-1-dados', 'outro-site', 'info-dados']) sw.caixas.set(n, new Map());
  await sw.evento('activate');
  assert.deepEqual([...sw.caixas.keys()].sort(), ['info-dados', 'outro-site']);
});

test('app: vem da caixa da versão, mesmo com rede, para não misturar módulo novo com velho', async () => {
  const sw = montarSW();
  await sw.evento('install');
  const antes = sw.estado.pedidosNaRede.length;
  const r = await sw.pedir('assets/vistas.js');
  assert.equal(r.body, `rede:${ESCOPO}assets/vistas.js`);
  assert.equal(sw.estado.pedidosNaRede.length, antes, 'nada foi pedido à rede');
  sw.estado.rede = 'desligada';
  assert.equal((await sw.pedir('assets/app.js')).body, `rede:${ESCOPO}assets/app.js`);
});

test('dados com rede: vêm da rede e ficam guardados', async () => {
  const sw = montarSW();
  const r = await sw.pedir('edicoes/indice.json');
  assert.equal(r.body, `rede:${ESCOPO}edicoes/indice.json`);
  assert.equal(r.headers.get('x-info-copia'), null);
  assert.ok(sw.caixas.get('info-dados').has(`${ESCOPO}edicoes/indice.json`));
});

test('dados sem rede: vale a cópia, marcada; sem cópia, o erro da rede', async () => {
  const sw = montarSW();
  await sw.pedir('edicoes/2026-11-23.json');
  sw.estado.rede = 'desligada';
  const r = await sw.pedir('edicoes/2026-11-23.json');
  assert.equal(r.body, `rede:${ESCOPO}edicoes/2026-11-23.json`);
  assert.equal(r.headers.get('x-info-copia'), '1');
  await assert.rejects(sw.pedir('edicoes/2026-11-24.json'));
});

test('servidor com erro (503): vale a cópia; sem cópia, o erro chega ao app', async () => {
  const sw = montarSW();
  await sw.pedir('dados/regua.json');
  sw.estado.status = 503;
  const r = await sw.pedir('dados/regua.json');
  assert.equal(r.ok, true);
  assert.equal(r.headers.get('x-info-copia'), '1');
  const sem = await sw.pedir('dados/indicadores.json');
  assert.equal(sem.status, 503);
});

test('rede parada: depois do prazo, vale a cópia guardada', async () => {
  const sw = montarSW({ prazoImediato: true });
  await sw.pedir('dados/regua.json');
  sw.estado.rede = 'parada';
  const r = await sw.pedir('dados/regua.json');
  assert.equal(r.headers.get('x-info-copia'), '1');
});

test('página do app: vem da caixa; abrir o feed ou o texto da edição não a substitui', async () => {
  const sw = montarSW();
  await sw.evento('install');
  assert.equal(await sw.pedir('feed.xml', { mode: 'navigate' }), null, 'o feed abre direto da rede');
  assert.equal(await sw.pedir('edicoes/2026-11-23.md', { mode: 'navigate' }), null);
  sw.estado.rede = 'desligada';
  const r = await sw.pedir('./', { mode: 'navigate' });
  assert.equal(r.body, `rede:${ESCOPO}`);
  const r2 = await sw.pedir('index.html?x=1', { mode: 'navigate' });
  assert.equal(r2.body, `rede:${ESCOPO}`);
});

test('pedido de fora e pedido que não é GET: o service worker não se mete', async () => {
  const sw = montarSW();
  assert.equal(await sw.evento('fetch', { request: { url: 'https://outro.site/x.js', method: 'GET', mode: 'cors' } }), null);
  assert.equal(await sw.pedir('edicoes/indice.json', { method: 'POST' }), null);
});

test('guarda no máximo 60 edições: as mais velhas saem', async () => {
  const sw = montarSW();
  const datas = [];
  for (let i = 0; i < 65; i++) {
    const d = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
    datas.push(d);
    await sw.pedir(`edicoes/${d}.json`);
    await new Promise((r) => setTimeout(r, 0));
  }
  await new Promise((r) => setTimeout(r, 5));
  const guardadas = [...sw.caixas.get('info-dados').keys()].filter((u) => /edicoes\/\d/.test(u)).sort();
  assert.equal(guardadas.length, 60);
  assert.ok(guardadas[0].endsWith(`${datas[5]}.json`));
});

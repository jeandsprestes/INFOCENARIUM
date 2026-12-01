// Testes dos arquivos parados: index.html, manifest, service worker, fontes, estilo e o código.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { h, montar } from '../../assets/dom.js';
import { semNeura } from '../../assets/nucleo.js';
import * as textos from '../../assets/textos.js';
import { RAIZ, lerTexto } from './apoio.mjs';
import { Documento } from './dom_falso.mjs';

const HTML = lerTexto('index.html');
const CSS = lerTexto('assets/estilo.css');
const JS = readdirSync(join(RAIZ, 'assets')).filter((n) => n.endsWith('.js')).map((n) => [n, lerTexto(`assets/${n}`)]);

test('index.html: português, política de conteúdo fechada, nada escrito dentro da página', () => {
  assert.match(HTML, /^<!doctype html>\n<html lang="pt-BR">/);
  const csp = HTML.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/)?.[1];
  assert.ok(csp, 'falta a política de conteúdo');
  for (const regra of ["default-src 'none'", "script-src 'self'", "style-src 'self'", "font-src 'self'", "connect-src 'self'",
    "manifest-src 'self'", "worker-src 'self'", "base-uri 'none'", "form-action 'none'"]) {
    assert.ok(csp.includes(regra), regra);
  }
  assert.ok(!csp.includes('unsafe'), 'nada de unsafe-inline nem unsafe-eval');
  assert.ok(!/<style/i.test(HTML), 'sem <style>');
  assert.ok(!/\sstyle=/i.test(HTML), 'sem atributo style');
  assert.ok(!/\son[a-z]+=/i.test(HTML), 'sem onclick e afins');
  for (const s of HTML.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    assert.match(s[1], /src="assets\/app\.js"/);
    assert.equal(s[2].trim(), '', 'sem script escrito dentro da página');
  }
  assert.match(HTML, /<meta name="referrer" content="no-referrer">/);
});

test('index.html: nada de fora, e todo arquivo citado existe', () => {
  const refs = [...HTML.matchAll(/\s(?:href|src)="([^"#][^"]*)"/g)].map((m) => m[1]);
  assert.ok(refs.length > 5);
  for (const r of refs) {
    assert.ok(!/^[a-z]+:/i.test(r) && !r.startsWith('//'), `endereço de fora: ${r}`);
    if (r === 'feed.xml') continue; // o feed é da rotina, não do app
    assert.ok(existsSync(join(RAIZ, r)), `não existe: ${r}`);
  }
});

test('index.html: o primeiro link pula para o conteúdo; o rodapé diz quem escreve e o que o INFO não é', () => {
  const corpo = HTML.split('<body>')[1];
  assert.match(corpo.trim(), new RegExp(`^<a class="pular" href="#app">${textos.T.pular}</a>`));
  assert.ok(HTML.includes(textos.T.semScript.replace('feed.', '<a href="feed.xml">feed</a>.')), 'aviso sem JavaScript igual ao dos textos');
  assert.ok(HTML.includes(textos.T.rodape.replace(/\.$/, '')), 'rodapé igual ao dos textos');
  assert.ok(HTML.includes(textos.T.naoERecomendacao));
  assert.ok(HTML.includes('<noscript>'));
  assert.ok(semNeura(HTML.replace(/<[^>]+>/g, ' ')), 'sem exclamação no texto da página');
});

test('manifest: instalável no celular, com ícones que existem e do tamanho certo', () => {
  const m = JSON.parse(lerTexto('manifest.webmanifest'));
  assert.equal(m.short_name, 'INFO');
  assert.equal(m.start_url, './');
  assert.equal(m.scope, './');
  assert.equal(m.display, 'standalone');
  assert.equal(m.lang, 'pt-BR');
  assert.equal(m.background_color, '#05060B');
  assert.equal(m.theme_color, '#05060B');
  const png = m.icons.filter((i) => i.type === 'image/png');
  assert.ok(png.some((i) => i.sizes === '192x192' && i.purpose === 'any'));
  assert.ok(png.some((i) => i.sizes === '512x512' && i.purpose === 'any'));
  assert.ok(png.some((i) => i.sizes === '512x512' && i.purpose === 'maskable'));
  for (const i of png) {
    const b = readFileSync(join(RAIZ, i.src));
    assert.equal(b.subarray(1, 4).toString(), 'PNG', i.src);
    const [w, a] = [b.readUInt32BE(16), b.readUInt32BE(20)];
    assert.equal(`${w}x${a}`, i.sizes, i.src);
  }
  assert.ok(existsSync(join(RAIZ, 'assets/icones/icone-180.png')), 'ícone do iPhone');
  assert.ok(semNeura(m.name + m.description));
});

test('service worker: a lista do app existe inteira e cobre todo módulo e toda fonte', () => {
  const sw = lerTexto('sw.js');
  const lista = JSON.parse(sw.match(/const ARQUIVOS_DO_APP = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"').replace(/,\s*\]/, ']'));
  for (const a of lista) {
    if (a === './') continue;
    assert.ok(existsSync(join(RAIZ, a)), `não existe: ${a}`);
  }
  for (const [nome] of JS) assert.ok(lista.includes(`assets/${nome}`), `fora do cache: assets/${nome}`);
  for (const f of readdirSync(join(RAIZ, 'assets/fontes')).filter((n) => n.endsWith('.woff2'))) {
    assert.ok(lista.includes(`assets/fontes/${f}`), `fonte fora do cache: ${f}`);
  }
  assert.ok(lista.includes('index.html') && lista.includes('./'));
});

test('fontes: vão junto, em woff2, com a licença OFL', () => {
  for (const f of ['IBMPlexSans-Regular.woff2', 'IBMPlexSans-Bold.woff2', 'IBMPlexMono-Regular.woff2']) {
    const b = readFileSync(join(RAIZ, 'assets/fontes', f));
    assert.equal(b.subarray(0, 4).toString(), 'wOF2', f);
    assert.ok(CSS.includes(`url("fontes/${f}")`), `o estilo não usa ${f}`);
  }
  const ofl = lerTexto('assets/fontes/OFL.txt');
  assert.ok(ofl.includes('SIL OPEN FONT LICENSE Version 1.1'));
  assert.ok(ofl.includes('IBM Corp.'));
  assert.ok(!/url\(["']?(https?:)?\/\//.test(CSS), 'nenhuma fonte ou imagem de fora');
});

test('código: sem innerHTML, sem eval, sem cookie, sem guardar nada no aparelho, sem pedir nada de fora', () => {
  const proibidos = [/\.innerHTML/, /\.outerHTML/, /insertAdjacentHTML/, /document\.write/, /\beval\(/, /new Function/,
    /document\.cookie/, /localStorage/, /sessionStorage/, /indexedDB/, /fetch\(\s*['"`]https?:/, /\bXMLHttpRequest\b/,
    /navigator\.sendBeacon/, /\(\?<[=!]/];
  // os comentários podem citar o que é proibido; o código, não
  const semComentarios = (c) => c.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
  for (const [nome, codigo] of [...JS, ['sw.js', lerTexto('sw.js')]]) {
    for (const re of proibidos) assert.ok(!re.test(semComentarios(codigo)), `${nome}: ${re}`);
  }
});

test('montar: atributo fora da lista não passa, e texto nunca vira elemento', () => {
  const doc = new Documento();
  assert.throws(() => montar(h('a', { onclick: 'x' }), doc), /não permitido/);
  assert.throws(() => montar(h('div', { style: 'color:red' }), doc), /não permitido/);
  assert.throws(() => montar(h('a', { srcdoc: 'x' }), doc), /não permitido/);
  const el = montar(h('p', null, '<img src=x onerror=alert(1)>'), doc);
  assert.equal(el.childNodes.length, 1);
  assert.equal(el.childNodes[0].nodeType, 3);
  assert.equal(el.textContent, '<img src=x onerror=alert(1)>');
});

test('textos fixos: nenhum com exclamação nem palavra de pânico', () => {
  const amostra = { veiculos_consultados: 1, paginas_lidas: 2, buscas: 3, minutos: 4 };
  const visitar = (v, onde) => {
    if (typeof v === 'string') assert.ok(semNeura(v), `${onde}: ${v}`);
    else if (typeof v === 'function') visitar(v(amostra, 'p1'), onde);
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) visitar(x, `${onde}.${k}`);
  };
  visitar(textos, 'textos');
});

// ------------------------------------------------------------------ cores e contraste

const PALETA = {
  '#05060B': 'vazio', '#0C0E18': 'superfície', '#131628': 'superfície alta', '#1E2238': 'linha', '#E6E8F0': 'texto',
  '#8A90A6': 'apagado', '#9DA9FF': 'portal', '#3ECF8E': 'feito', '#E3AA52': 'A', '#74ADF5': 'B', '#F2705F': 'S',
  '#209774': 'verde LOOMB', // a cor da marca desde 10/11/2026 (Estética): a luz da página
};
// Fora da tela: papel (impressão) e o modo de contraste alto do sistema.
const FORA_DA_TELA = ['#fff', '#111', '#999', '#444', '#B3B8C8', '#3A4060'];

test('estilo: só as cores da Estética (e as do papel e do contraste alto)', () => {
  const hexes = new Set([...CSS.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/#[0-9a-fA-F]{3,6}\b/g)].map((m) => m[0]));
  for (const c of hexes) {
    assert.ok(PALETA[c.toUpperCase()] || FORA_DA_TELA.includes(c), `cor nova: ${c}`);
  }
  for (const m of CSS.matchAll(/rgba\((\d+), (\d+), (\d+), [\d.]+\)/g)) {
    const hex = '#' + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0').toUpperCase()).join('');
    assert.ok(PALETA[hex], `rgba de cor nova: ${m[0]}`);
  }
});

function luminancia(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function contraste(a, b) {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

test('contraste: texto de 4,5 para 1 ou mais; cor de nível de 3 para 1 ou mais, nos três fundos', () => {
  for (const fundo of ['#05060B', '#0C0E18', '#131628']) {
    for (const texto of ['#E6E8F0', '#8A90A6', '#9DA9FF', '#209774']) {
      assert.ok(contraste(texto, fundo) >= 4.5, `${texto} sobre ${fundo}: ${contraste(texto, fundo).toFixed(2)}`);
    }
    for (const nivel of ['#3ECF8E', '#74ADF5', '#E3AA52', '#F2705F']) {
      assert.ok(contraste(nivel, fundo) >= 3, `${nivel} sobre ${fundo}`);
    }
  }
});

/** O bloco `@media (...) { ... }` que começa em `abertura`, com as chaves casadas. */
function blocoDe(css, abertura) {
  const inicio = css.indexOf(abertura);
  if (inicio < 0) return null;
  let fundo = 0;
  for (let i = css.indexOf('{', inicio); i < css.length; i++) {
    if (css[i] === '{') fundo++;
    if (css[i] === '}' && --fundo === 0) return { inicio, fim: i + 1, texto: css.slice(inicio, i + 1) };
  }
  return null;
}

test('movimento: só para quem não pediu menos movimento, curto, e nada pisca', () => {
  const css = CSS.replace(/\/\*[\s\S]*?\*\//g, '');
  // quem pede menos movimento não vê nenhum
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\*, \*::before, \*::after \{ transition: none !important; animation: none !important;/);
  // tudo que se mexe mora num bloco só
  const bloco = blocoDe(css, '@media (prefers-reduced-motion: no-preference)');
  assert.ok(bloco, 'falta o bloco do movimento');
  const reduz = blocoDe(css, '@media (prefers-reduced-motion: reduce)');
  const papel = blocoDe(css, '@media print');
  let fora = css.slice(0, bloco.inicio) + css.slice(bloco.fim);
  for (const b of [reduz, papel]) fora = fora.replace(b.texto, '');
  assert.ok(!/\b(animation|transition)(-[a-z-]+)?\s*:/.test(fora), 'animação ou transição fora do bloco do movimento');
  // transições: só de cor, sombra e da setinha, em até 0,3 s
  for (const m of bloco.texto.matchAll(/transition: ([^;]+);/g)) {
    for (const parte of m[1].split(',').map((x) => x.trim())) {
      assert.match(parte, /^(border-color|box-shadow|background-color|text-decoration-color|transform) 0\.(1|2|25|3)s ease$/, `transição: ${parte}`);
    }
  }
  // animações: uma vez e em até 1,2 s; a única que continua é a aurora, devagar (10 s ou mais)
  const animacoes = [...bloco.texto.matchAll(/animation: ([^;]+);/g)].map((m) => m[1]).filter((a) => a !== 'none');
  assert.ok(animacoes.length >= 3);
  const nomes = new Set([...css.matchAll(/@keyframes ([a-z]+)/g)].map((m) => m[1]));
  for (const a of animacoes) {
    const [nome, duracao] = a.split(' ');
    assert.ok(nomes.has(nome), `animação sem desenho: ${nome}`);
    if (nome === 'entra') { // ligada à rolagem: não tem relógio, anda com o dedo
      assert.equal(a, 'entra linear both');
      continue;
    }
    const segundos = Number(duracao.replace('s', ''));
    if (a.includes('infinite')) {
      assert.equal(nome, 'respira', `só a aurora continua: ${a}`);
      assert.ok(segundos >= 10, 'a aurora respira devagar');
    } else {
      assert.ok(segundos <= 1.2, `animação longa: ${a}`);
    }
  }
  // a animação da rolagem só existe onde o navegador sabe ligá-la à rolagem, e parte de meia-luz
  const rolagem = blocoDe(bloco.texto, '@supports (animation-timeline: view())');
  assert.ok(rolagem && rolagem.texto.includes('animation-timeline: view();'));
  assert.equal(css.split('animation-timeline').length - 1, 2, 'a rolagem só anima dentro do @supports');
  // nenhum cartão que abre (notícia, domínio, radar) entra nela: ao crescer, voltaria a esmaecer no meio da leitura
  const alvos = rolagem.texto.slice(rolagem.texto.indexOf('{') + 1, rolagem.texto.indexOf('animation:')).trim();
  assert.equal(alvos, '.ind, .linha-edicao, .escala__nivel {');
  // e parte de bastante luz: o texto de apoio, o mais fraco da ficha, continua acima de 3 para 1 sobre o cartão
  const de = Number(css.match(/@keyframes entra \{\s*from \{ opacity: ([\d.]+);/)[1]);
  assert.ok(de >= 0.6, `a ficha entra com ${de} de luz`);
  for (const fundo of ['#0C0E18', '#131628']) {
    const mistura = '#' + [1, 3, 5].map((i) => Math.round(parseInt('#8A90A6'.slice(i, i + 2), 16) * de + parseInt(fundo.slice(i, i + 2), 16) * (1 - de)).toString(16).padStart(2, '0')).join('');
    assert.ok(contraste(mistura, fundo) >= 3, `texto de apoio a ${de} sobre ${fundo}: ${contraste(mistura, fundo).toFixed(2)}`);
  }
  // espaço entre peças de linha flexível é margem: o Safari 14.0 não desenha `gap` em flex
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (/display: (inline-)?flex/.test(m[2])) assert.ok(!/(^|[\s;])(column-|row-)?gap:/.test(m[2]), `gap em flex: ${m[1].trim()}`);
  }
  // o sublinhado do termo vai em partes, que o Safari antigo entende
  assert.ok(!/text-decoration: underline (dotted|dashed|solid)/.test(css));
  // nenhum desenho pisca: opacidade só sobe até 1, e ninguém gira
  for (const m of css.matchAll(/@keyframes ([a-z]+) \{([\s\S]*?)\n\}/g)) {
    assert.ok(!/rotate|hue-rotate|blink/.test(m[2]), `${m[1]} gira ou pisca`);
  }
});

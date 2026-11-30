// Testes do app montado no DOM falso: carga, rotas, toques, teclado, falhas de rede e edição nova.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { criarApp } from '../../assets/app.js';
import { T } from '../../assets/textos.js';
import { abrirApp, arquivosDoSite, brasilia, buscaFalsa, dados, indiceAte } from './apoio.mjs';
import { documentoDoInfo, janelaFalsa } from './dom_falso.mjs';

function arquivosAte(ate) {
  const d = dados();
  return arquivosDoSite(d, { indice: indiceAte(d.indice, ate) });
}

test('carga: abre a edição mais recente, com título da aba, camada e foco na manchete', async () => {
  const s = await abrirApp();
  assert.equal(s.doc.title, 'INFO · 26/11 · nível 3 TENSÃO');
  assert.equal(s.doc.getElementById('camada').textContent, '/ hoje');
  assert.equal(s.doc.activeElement, s.doc.getElementById('manchete'));
  assert.equal(s.doc.getElementById('app').getAttribute('aria-busy'), 'false');
  const pedidos = s.buscar.pedidos.map((p) => p.caminho);
  assert.deepEqual(pedidos.sort(), ['dados/indicadores.json', 'dados/regua.json', 'dados/veiculos.json',
    'edicoes/2026-11-26.json', 'edicoes/indice.json']);
  assert.ok(s.buscar.pedidos.every((p) => p.opcoes.cache === 'no-cache'), 'tudo é conferido com o servidor');
});

test('dia calmo: o botão mostra e recolhe "O que vigiar" e "Radar"', async () => {
  const s = await abrirApp({ arquivos: arquivosAte('2026-11-24'), agora: brasilia('2026-11-24', 22, 0) });
  assert.equal(s.doc.getElementById('manchete').textContent, 'Hoje, nada muda o seu dia.');
  const botao = s.doc.querySelector('[data-acao="edicao-inteira"]');
  const parte = s.doc.getElementById('edicao-inteira');
  assert.ok(parte.hidden);
  s.clicar(botao);
  assert.equal(parte.hidden, false);
  assert.equal(botao.getAttribute('aria-expanded'), 'true');
  assert.equal(botao.textContent, T.recolherEdicao);
  assert.ok(parte.querySelector('#vigiar') && parte.querySelector('#radar'));
  s.clicar(botao);
  assert.equal(parte.hidden, true);
  assert.equal(botao.textContent, T.verEdicaoInteira);
});

test('termo: toque mostra a explicação; toque de novo ou Esc esconde', async () => {
  const s = await abrirApp();
  const botao = s.doc.querySelector('#nivel [data-acao="termo"]');
  const explica = s.doc.getElementById(botao.getAttribute('aria-controls'));
  assert.ok(explica.hidden);
  // o clique pode vir de dentro do botão (um texto ou ícone): vale o botão
  s.clicar(botao);
  assert.equal(explica.hidden, false);
  assert.equal(botao.getAttribute('aria-expanded'), 'true');
  s.clicar(botao);
  assert.equal(explica.hidden, true);
  // teclado: Enter e Espaço num botão viram clique no navegador; Esc fecha e devolve o foco
  s.clicar(botao);
  botao.focus();
  s.teclar('Escape');
  assert.equal(explica.hidden, true);
  assert.equal(botao.getAttribute('aria-expanded'), 'false');
  assert.equal(s.doc.activeElement, botao);
});

test('rota de item: abre a notícia, põe o foco no título e rola até ela', async () => {
  const s = await abrirApp({ hash: '#/edicao/2026-11-26/p2' });
  const item = s.doc.getElementById('item-p2');
  assert.ok(item.querySelector('details').open);
  assert.equal(s.doc.activeElement, s.doc.getElementById('titulo-p2'));
  assert.ok(s.doc.rolagens.includes(item));
});

test('rota de item do radar num dia calmo: abre a edição inteira e o item', async () => {
  const s = await abrirApp({ arquivos: arquivosAte('2026-11-24'), agora: brasilia('2026-11-24', 22, 0), hash: '#/edicao/2026-11-24/r3' });
  assert.equal(s.doc.getElementById('edicao-inteira').hidden, false);
  assert.equal(s.doc.querySelector('[data-acao="edicao-inteira"]').getAttribute('aria-expanded'), 'true');
  const r3 = s.doc.getElementById('item-r3');
  assert.ok(r3.querySelector('details').open);
  assert.equal(s.doc.activeElement.tagName, 'SUMMARY');
});

test('link para outra parte da mesma edição não refaz a página: o que estava aberto fica aberto', async () => {
  const s = await abrirApp();
  const botao = s.doc.querySelector('#indicadores [data-acao="termo"]');
  s.clicar(botao);
  const antes = s.buscar.pedidos.length;
  await s.ir('#/edicao/2026-11-26/alimentos');
  assert.equal(s.buscar.pedidos.length, antes, 'nada foi baixado de novo');
  assert.equal(botao.getAttribute('aria-expanded'), 'true', 'o termo aberto continua aberto');
  assert.ok(s.doc.querySelector('#dominio-alimentos details').open);
  assert.equal(s.doc.activeElement.tagName, 'SUMMARY');
});

test('link para o mesmo endereço em que a página está: volta a abrir o alvo', async () => {
  const s = await abrirApp({ hash: '#/edicao/2026-11-26/p1' });
  const dobra = s.doc.querySelector('#item-p1 details');
  dobra.removeAttribute('open'); // o leitor fechou a notícia
  const link = s.doc.querySelector('#dominio-energia a[href="#/edicao/2026-11-26/p1"]');
  assert.ok(link, 'o gatilho da energia leva à notícia 1');
  const seguiu = s.clicar(link);
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(seguiu, false, 'o app cuidou do clique');
  assert.ok(dobra.open);
  assert.equal(s.doc.activeElement, s.doc.getElementById('titulo-p1'));
});

test('endereço desconhecido: a edição mais recente, com um aviso calmo', async () => {
  const s = await abrirApp({ hash: '#/regua/players' });
  assert.ok(s.texto().includes(T.rotaDesconhecida));
  assert.equal(s.doc.getElementById('manchete').textContent, dados().ed.tensa.resumo);
});

test('edição que não existe leva ao Arquivo; item que não existe avisa', async () => {
  const s = await abrirApp({ hash: '#/edicao/2026-01-01' });
  assert.equal(s.doc.getElementById('manchete').textContent, 'Arquivo');
  assert.ok(s.texto().includes('Não há edição de 01/01. Veja as que existem.'));
  assert.equal(s.doc.getElementById('camada').textContent, '/ arquivo');
  await s.ir('#/edicao/2026-11-26/r9');
  assert.ok(s.texto().includes('A edição de 26/11 não tem o item r9.'));
});

test('edição antiga: camada com a data e link de volta para hoje', async () => {
  const s = await abrirApp({ hash: '#/edicao/2026-11-23' });
  assert.equal(s.doc.getElementById('camada').textContent, '/ edição de 23/11');
  assert.ok(s.texto().includes('Esta é a edição de 23/11/2026, guardada no'));
  await s.ir('#/');
  assert.equal(s.doc.getElementById('camada').textContent, '/ hoje');
});

test('endereço do site antigo (#/metodo/niveis) abre o Como ler na seção dos níveis', async () => {
  const s = await abrirApp({ hash: '#/metodo/niveis' });
  assert.equal(s.doc.getElementById('manchete').textContent, T.comoLer);
  assert.equal(s.doc.activeElement, s.doc.getElementById('t-niveis'));
  assert.equal(s.doc.getElementById('camada').textContent, '/ como ler');
  const links = s.doc.querySelectorAll('.topo__nav [data-vista]');
  assert.deepEqual(links.map((a) => a.getAttribute('aria-current')), [null, 'page']);
});

test('"Pular para o conteúdo" (#app) não troca a vista', async () => {
  const s = await abrirApp({ hash: '#/arquivo' });
  const antes = s.doc.getElementById('app').childNodes[0];
  await s.ir('#app');
  assert.equal(s.doc.getElementById('app').childNodes[0], antes);
  assert.equal(s.doc.getElementById('manchete').textContent, 'Arquivo');
});

test('sem rede no começo: mensagem e "Tentar de novo", que funciona quando a rede volta', async () => {
  const doc = documentoDoInfo();
  const win = janelaFalsa('');
  let rede = false;
  const certos = buscaFalsa(arquivosDoSite());
  const buscar = async (c, o) => {
    if (!rede) throw new TypeError('sem rede');
    return certos(c, o);
  };
  const app = criarApp({ doc, win, buscar, agora: () => brasilia('2026-11-26', 21, 30), registrarSW: false });
  await app.iniciar();
  assert.equal(doc.getElementById('manchete').textContent, 'O INFO não abriu');
  assert.ok(doc.getElementById('app').textContent.includes(T.erroIndice));
  rede = true;
  doc.disparar('click', doc.querySelector('[data-acao="tentar-de-novo"]'));
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(doc.getElementById('manchete').textContent, dados().ed.tensa.resumo);
});

test('edição que não baixa: mensagem com o Arquivo à mão', async () => {
  const s = await abrirApp({ http404: ['edicoes/2026-11-26.json'] });
  assert.equal(s.doc.getElementById('manchete').textContent, 'A edição não abriu');
  assert.ok(s.texto().includes('Não deu para carregar a edição de 26/11.'));
  assert.ok(s.doc.querySelector('a[href="#/arquivo"]'));
});

test('régua que não baixa: a edição sai mesmo assim, com nomes de reserva e um aviso', async () => {
  const s = await abrirApp({ falhas: ['dados/regua.json', 'dados/veiculos.json', 'dados/indicadores.json'] });
  assert.ok(s.texto().includes(T.reguaFaltou));
  assert.ok(s.texto().includes('TENSÃO'));
  assert.ok(s.texto().includes('Energia'));
});

test('edição nova: ao voltar à aba, avisa sem trocar o texto; "Abrir" carrega a nova', async () => {
  const d = dados();
  const arquivos = arquivosDoSite(d, { indice: indiceAte(d.indice, '2026-11-24') });
  const s = await abrirApp({ arquivos, agora: brasilia('2026-11-24', 22, 0) });
  assert.equal(s.doc.getElementById('manchete').textContent, 'Hoje, nada muda o seu dia.');
  // publicaram a de 26/11; o leitor volta à aba 2 dias depois
  arquivos['edicoes/indice.json'] = d.indice;
  s.mudarRelogio(brasilia('2026-11-26', 21, 0));
  await s.app.aoVoltar();
  const vivo = s.doc.getElementById('aviso-vivo');
  assert.ok(vivo.textContent.startsWith('Saiu a edição de 26/11.'));
  assert.equal(s.doc.getElementById('manchete').textContent, 'Hoje, nada muda o seu dia.', 'o texto não troca sozinho');
  s.clicar(vivo.querySelector('[data-acao="carregar-nova"]'));
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(s.doc.getElementById('manchete').textContent, d.ed.tensa.resumo);
  assert.equal(vivo.childNodes.length, 0);
});

test('ao voltar à aba no dia seguinte sem edição nova: o carimbo se acerta sem refazer a página', async () => {
  const s = await abrirApp({ arquivos: arquivosAte('2026-11-24'), agora: brasilia('2026-11-24', 22, 0) });
  const dobra = s.doc.querySelector('#item-p1 details');
  dobra.setAttribute('open', ''); // o leitor estava lendo a notícia 1
  const pagina = s.doc.getElementById('app').childNodes[0];
  assert.equal(s.doc.querySelector('.capa__proxima').textContent, 'A próxima sai amanhã às 18h.');
  s.mudarRelogio(brasilia('2026-11-25', 9, 0));
  await s.app.aoVoltar();
  assert.equal(s.doc.querySelector('.capa__proxima').textContent, 'A próxima sai hoje às 18h.');
  // à noite, sem a edição de 25/11: o atraso vem no aviso do topo, e a página continua a mesma
  s.mudarRelogio(brasilia('2026-11-25', 21, 0));
  await s.app.aoVoltar();
  assert.equal(s.doc.querySelector('.capa__proxima'), null);
  assert.ok(s.doc.getElementById('aviso-vivo').textContent.includes('A edição de 25/11 ainda não chegou.'));
  assert.equal(s.doc.getElementById('app').childNodes[0], pagina);
  assert.ok(dobra.open);
});

test('rota que chega atrasada não pinta por cima da que o leitor pediu depois', async () => {
  const d = dados();
  const arquivos = arquivosDoSite(d);
  let soltar;
  const presa = new Promise((r) => { soltar = r; });
  const doc = documentoDoInfo();
  const win = janelaFalsa('#/edicao/2026-11-23');
  const certos = buscaFalsa(arquivos);
  const buscar = async (c, o) => {
    if (c === 'edicoes/2026-11-23.json') await presa; // a edição demora
    return certos(c, o);
  };
  const app = criarApp({ doc, win, buscar, agora: () => brasilia('2026-11-26', 21, 30), registrarSW: false });
  const carga = app.iniciar();
  await new Promise((r) => setTimeout(r, 5));
  win.location.hash = '#/arquivo';
  await win.disparar('hashchange');
  assert.equal(doc.getElementById('manchete').textContent, 'Arquivo');
  soltar();
  await carga;
  assert.equal(doc.getElementById('manchete').textContent, 'Arquivo', 'a edição atrasada não pintou por cima');
  assert.equal(doc.getElementById('camada').textContent, '/ arquivo');
});

test('aviso de rota some ao sair dela; item que não existe na edição em tela também avisa', async () => {
  const s = await abrirApp({ hash: '#/regua/players' });
  assert.ok(s.texto().includes(T.rotaDesconhecida));
  await s.ir('#/');
  assert.ok(!s.texto().includes(T.rotaDesconhecida));
  await s.ir('#/edicao/2026-11-26/r9');
  assert.ok(s.texto().includes('A edição de 26/11 não tem o item r9.'));
});

test('"voltar" do navegador não joga o leitor para o topo; o toque num link joga', async () => {
  const s = await abrirApp({ hash: '#/edicao/2026-11-26/p1' });
  const antes = s.win.rolagens.length;
  await s.ir('#/'); // como o "voltar": muda o endereço sem toque
  assert.equal(s.win.rolagens.length, antes);
  await s.ir('#/edicao/2026-11-26/p1');
  const link = s.doc.querySelector('.topo a[href="#/"]');
  s.clicar(link);
  await s.ir('#/');
  assert.equal(s.win.rolagens.length, antes + 1);
  assert.equal(s.doc.activeElement, s.doc.getElementById('manchete'));
});

test('"Pular para o conteúdo" põe o foco na manchete sem trocar o endereço', async () => {
  const s = await abrirApp({ hash: '#/edicao/2026-11-23' });
  const pular = s.doc.querySelector('a.pular');
  s.doc.activeElement = null;
  const seguiu = s.clicar(pular);
  assert.equal(seguiu, false);
  assert.equal(s.win.location.hash, '#/edicao/2026-11-23');
  assert.equal(s.doc.activeElement, s.doc.getElementById('manchete'));
});

test('sem conexão (índice da cópia guardada): aviso neutro em vez de atraso, e edição não guardada explicada', async () => {
  const d = dados();
  const arquivos = arquivosDoSite(d, { indice: indiceAte(d.indice, '2026-11-24') });
  const certos = buscaFalsa(arquivos);
  const buscar = async (c, o) => {
    const r = await certos(c, o);
    return { ...r, headers: { get: (k) => (k === 'x-info-copia' ? '1' : null) } };
  };
  const doc = documentoDoInfo();
  const win = janelaFalsa('');
  const app = criarApp({ doc, win, buscar, agora: () => brasilia('2026-11-26', 21, 0), registrarSW: false });
  await app.iniciar();
  assert.equal(doc.querySelectorAll('.aviso--falta').length, 0);
  assert.ok(doc.getElementById('app').textContent.includes(T.semConexao));
  win.location.hash = '#/edicao/2026-11-26';
  await win.disparar('hashchange');
  assert.ok(doc.getElementById('app').textContent.includes('Sem conexão, e a edição de 26/11 não está guardada neste aparelho.'));
});

test('impressão: tudo aberto no papel, e depois volta como estava', async () => {
  const s = await abrirApp({ arquivos: arquivosAte('2026-11-24'), agora: brasilia('2026-11-24', 22, 0) });
  const fechadas = s.doc.querySelectorAll('details:not([open])').length;
  assert.ok(fechadas > 5);
  await s.win.disparar('beforeprint');
  assert.equal(s.doc.querySelectorAll('details:not([open])').length, 0);
  assert.equal(s.doc.getElementById('edicao-inteira').hidden, false);
  await s.win.disparar('afterprint');
  assert.equal(s.doc.querySelectorAll('details:not([open])').length, fechadas);
  assert.equal(s.doc.getElementById('edicao-inteira').hidden, true);
});

test('o service worker é registrado pelo caminho relativo sw.js', async () => {
  const doc = documentoDoInfo();
  const win = janelaFalsa('');
  const registrados = [];
  win.navigator.serviceWorker = { register: (url) => { registrados.push(url); return Promise.resolve(); } };
  const app = criarApp({ doc, win, buscar: buscaFalsa(arquivosDoSite()), agora: () => brasilia('2026-11-26', 21, 30) });
  await app.iniciar();
  assert.deepEqual(registrados, ['sw.js']);
});

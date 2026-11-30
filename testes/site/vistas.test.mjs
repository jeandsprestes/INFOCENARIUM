// Testes das vistas: o que o leitor vê em cada tipo de dia. As vistas são funções puras: o teste
// olha a árvore de nós que elas devolvem.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { contaPalavras, semNeura } from '../../assets/nucleo.js';
import { GLOSSARIO, T } from '../../assets/textos.js';
import { idDoAlvo, tituloDaAba, vistaArquivo, vistaComoLer, vistaEdicao } from '../../assets/vistas.js';
import {
  brasilia, contextoDe, dados, indiceAte, porClasse, porId, termosDe, textoDe, todos, um,
} from './apoio.mjs';

function dentroDe(raiz, alvo) {
  return todos(raiz, (n) => n === alvo).length > 0;
}

/** O nó `alvo` está dentro de um nó escondido (hidden) da árvore? */
function escondido(raiz, alvo) {
  return todos(raiz, (n) => n.attrs.hidden === true).some((h) => dentroDe(h, alvo));
}

function diaCalmo() {
  const d = dados();
  return vistaEdicao(contextoDe(d.ed.calma, { d, indice: indiceAte(d.indice, '2026-11-24'), agora: brasilia('2026-11-24', 21, 40) }));
}

function diaTenso() {
  const d = dados();
  return vistaEdicao(contextoDe(d.ed.tensa, { d, agora: brasilia('2026-11-26', 21, 30) }));
}

// ------------------------------------------------------------------ dia calmo

test('dia calmo: abre com "Hoje, nada muda o seu dia." e mantém nível, domínios e indicadores', () => {
  const v = diaCalmo();
  assert.equal(textoDe(porId(v, 'manchete')), 'Hoje, nada muda o seu dia.');
  for (const id of ['nivel', 'dominios', 'indicadores', 'principais']) {
    const s = porId(v, id);
    assert.ok(s, `falta a seção ${id}`);
    assert.equal(escondido(v, s), false, `${id} não pode ficar escondida`);
  }
  assert.equal(porClasse(porId(v, 'dominios'), 'dominio').length, 6, 'os seis domínios, com Cyber/IA');
  assert.equal(porClasse(porId(v, 'indicadores'), 'ind').length, 12);
});

test('dia calmo: principais em uma linha cada (categoria e título), abrindo a notícia', () => {
  const v = diaCalmo();
  const itens = porClasse(porId(v, 'principais'), 'curtas__item');
  assert.equal(itens.length, 3);
  for (const it of itens) {
    const dobra = um(it, (n) => n.tag === 'details');
    const resumo = um(dobra, (n) => n.tag === 'summary');
    assert.equal(porClasse(resumo, 'categoria').length, 1);
    assert.equal(porClasse(resumo, 'curtas__titulo').length, 1);
    assert.equal(todos(resumo, (n) => n.tag === 'button').length, 0, 'nada clicável dentro da linha');
    assert.ok(!dobra.attrs.open, 'a notícia começa fechada');
    assert.ok(textoDe(dobra).includes('Em 24/11, o fato'), 'abrindo, a notícia aparece');
  }
  assert.match(textoDe(itens[0]), /^Geopolítica Texto fictício de teste: reunião de chanceleres/);
});

test('dia calmo: "O que vigiar" e "Radar" ficam atrás do botão "Ver a edição inteira"', () => {
  const v = diaCalmo();
  const botao = um(v, (n) => n.attrs['data-acao'] === 'edicao-inteira');
  assert.equal(textoDe(botao), 'Ver a edição inteira');
  assert.equal(botao.tag, 'button');
  assert.equal(botao.attrs['aria-expanded'], 'false');
  assert.equal(botao.attrs['aria-controls'], 'edicao-inteira');
  const parte = porId(v, 'edicao-inteira');
  assert.equal(parte.attrs.hidden, true);
  assert.ok(porId(parte, 'vigiar'), 'o que vigiar fica atrás do botão');
  assert.ok(porId(parte, 'radar'), 'o radar fica atrás do botão');
  // os nomes das seções, na ordem do dono
  const titulos = porClasse(parte, 'secao__titulo').map(textoDe);
  assert.deepEqual(titulos.slice(0, 2), ['O que vigiar', 'Radar']);
});

test('dia calmo: o carimbo diz a hora do fecho e que a próxima sai às 18h', () => {
  const v = diaCalmo();
  const carimbo = textoDe(porId(v, 'carimbo'));
  assert.match(carimbo, /^Fechou às 18h32\. A próxima sai amanhã às 18h\. Horário de Brasília\./);
  assert.match(textoDe(porClasse(v, 'capa__linha')[0]), /^Edição nº 2 · terça-feira, 24\/11\/2026 · completa$/);
});

test('dia calmo noutro dia: a manchete diz o dia, não "hoje"', () => {
  const d = dados();
  const v = vistaEdicao(contextoDe(d.ed.calma, { d, agora: brasilia('2026-11-26', 21, 30) }));
  assert.equal(textoDe(porId(v, 'manchete')), 'Em 24/11, nada mudou o seu dia.');
  assert.ok(textoDe(v).includes('Esta é a edição de 24/11/2026, guardada no arquivo.'));
});

test('o limite do dia calmo é uma constante só: com 2, a edição de nível 2 vira dia calmo', () => {
  const d = dados();
  const ctx = contextoDe(d.ed.real, { d, indice: indiceAte(d.indice, '2026-11-23'), agora: brasilia('2026-11-23', 22, 0) });
  assert.equal(um(vistaEdicao(ctx), (n) => n.attrs['data-acao'] === 'edicao-inteira'), null);
  const calma = vistaEdicao({ ...ctx, nivelCalmo: 2 });
  assert.ok(um(calma, (n) => n.attrs['data-acao'] === 'edicao-inteira'));
});

// ------------------------------------------------------------------ dia tenso

test('dia tenso: manchete é o resumo; tudo à vista, sem botão', () => {
  const d = dados();
  const v = diaTenso();
  assert.equal(textoDe(porId(v, 'manchete')), d.ed.tensa.resumo);
  assert.equal(um(v, (n) => n.attrs['data-acao'] === 'edicao-inteira'), null);
  for (const id of ['nivel', 'dominios', 'indicadores', 'principais', 'vigiar', 'radar', 'errata', 'bastidores']) {
    assert.ok(porId(v, id), `falta a seção ${id}`);
  }
  assert.equal(todos(v, (n) => n.attrs.hidden === true && n.attrs.class !== 'termo__explica').length, 0);
});

test('dia tenso: o nível, o que mudou desde a anterior e o motivo', () => {
  const v = diaTenso();
  const nivel = porId(v, 'nivel');
  assert.equal(textoDe(porClasse(nivel, 'nivel__num')[0]), '3');
  assert.ok(textoDe(nivel).includes('TENSÃO'));
  assert.ok(textoDe(nivel).includes('subindo'));
  assert.ok(textoDe(nivel).includes('Antes: 1 ROTINA, em 24/11.'));
  assert.ok(textoDe(nivel).includes('Desde 24/11: energia, de 1 para 3; câmbio, de 1 para 2; cadeias de suprimento, de 1 para 2; risco de conflito, de 1 para 3; Cyber/IA, de 1 para 2.'));
  assert.ok(textoDe(nivel).includes('Por quê'));
});

test('dia tenso: domínios acima de 1 vêm abertos; os calmos, fechados', () => {
  const v = diaTenso();
  const abertos = porClasse(porId(v, 'dominios'), 'dominio').map((li) => [li.attrs.id, !!um(li, (n) => n.tag === 'details').attrs.open]);
  assert.deepEqual(abertos, [['dominio-energia', true], ['dominio-alimentos', false], ['dominio-cambio', true],
    ['dominio-suprimentos', true], ['dominio-conflito', true], ['dominio-cyber_ia', true]]);
  // Cyber/IA: nome, explicação da régua, gatilho que leva à notícia de IA
  const cyber = porId(v, 'dominio-cyber_ia');
  assert.ok(textoDe(cyber).startsWith('Cyber/IA'));
  assert.ok(textoDe(cyber).includes('Ataques hackers, vazamentos, panes de sistemas'));
  assert.ok(todos(cyber, (n) => n.tag === 'a' && /#\/edicao\/2026-11-26\/[pr]\d/.test(n.attrs.href)).length >= 1);
  const energia = porId(v, 'dominio-energia');
  assert.ok(textoDe(energia).includes('era 1'));
  assert.ok(textoDe(energia).includes('ver o indicador Petróleo Brent'));
  assert.ok(textoDe(energia).includes('ver a notícia 1'));
  const suprimentos = porId(v, 'dominio-suprimentos');
  assert.ok(termosDe(suprimentos).some((t) => t.termo === 'exceção'));
  const alimentos = porId(v, 'dominio-alimentos');
  assert.ok(textoDe(alimentos).includes('sem dado de preço de: Milho'));
});

test('dia tenso: fichas de indicador com número brasileiro, variação e fonte', () => {
  const v = diaTenso();
  const brent = porId(v, 'indicador-brent');
  assert.match(textoDe(brent), /78,40 US\$ por barril/);
  assert.match(textoDe(brent), /\+1,3% no dia/);
  assert.match(textoDe(brent), /\+6,1% em 7 dias/);
  assert.ok(termosDe(brent).some((t) => t.termo === 'gatilho'));
  const gas = porId(v, 'indicador-gas_natural');
  assert.ok(textoDe(gas).includes('sem dado'));
  assert.ok(textoDe(gas).includes('Fonte prevista:'));
  assert.equal(todos(gas, (n) => n.tag === 'a').length, 0, 'sem dado, a fonte prevista não vira link');
});

test('fichas: a vírgula do número grande cola nos algarismos, e "(31,1 g)" não quebra no meio', () => {
  const ouro = porId(diaTenso(), 'indicador-ouro');
  const numero = porClasse(ouro, 'ind__numero')[0];
  assert.equal(textoDe(numero), '2.650,0');
  assert.deepEqual(porClasse(numero, 'num__sep').map(textoDe), ['.', ',']);
  // o texto cru (sem juntar espaços): espaço fixo entre o número e o "g"
  assert.equal(porClasse(ouro, 'ind__unidade')[0].filhos.join(''), ' US$ por onça (31,1\u00A0g)');
});

test('separador " · ": espaço fixo antes do ponto, para ele nunca abrir a linha de baixo', () => {
  const linha = porClasse(diaCalmo(), 'capa__linha')[0];
  const seps = porClasse(linha, 'capa__sep');
  assert.equal(seps.length, 2);
  for (const sep of seps) assert.equal(sep.filhos.join(''), '\u00A0· ');
});

test('manchete: diminui com o resumo comprido; a da edição de exemplo não repete "[EXEMPLO]"', () => {
  const d = dados();
  const real = vistaEdicao(contextoDe(d.ed.real, { d, indice: indiceAte(d.indice, '2026-11-23'), agora: brasilia('2026-11-23', 22, 0) }));
  assert.ok(d.ed.real.resumo.length > 160);
  assert.equal(porId(real, 'manchete').attrs.class, 'manchete manchete--muito-longa');
  assert.equal(porId(diaTenso(), 'manchete').attrs.class, 'manchete manchete--longa');
  assert.equal(porId(diaCalmo(), 'manchete').attrs.class, 'manchete');
  const exemplo = vistaEdicao(contextoDe(d.ed.exemplo, { d }));
  assert.match(textoDe(porId(exemplo, 'manchete')), /^Edição fictícia: /);
});

test('dia tenso: notícia principal com fato à vista e o resto na dobra', () => {
  const v = diaTenso();
  const p1 = porId(v, 'item-p1');
  assert.equal(p1.tag, 'article');
  assert.ok(porClasse(p1, 'noticia__fato').length >= 1);
  const dobra = porClasse(p1, 'noticia__mais')[0];
  assert.equal(textoDe(um(dobra, (n) => n.tag === 'summary')), 'Ler a notícia inteira');
  const corpo = textoDe(dobra);
  for (const parte of ['O que está realmente acontecendo', 'Na prática', 'No Brasil', 'O que vigiar nesta notícia', 'Fontes (']) {
    assert.ok(corpo.includes(parte), parte);
  }
  // a primeira pergunta é a pergunta-chave
  const perguntas = porClasse(dobra, 'pergunta');
  assert.ok(porClasse(perguntas[0], 'termo').length === 1);
  assert.equal(textoDe(porClasse(perguntas[0], 'termo__botao')[0]), 'pergunta-chave');
});

test('dia tenso: conflito de interesse, continuação e fonte primária', () => {
  const v = diaTenso();
  const p2 = porId(v, 'item-p2');
  assert.ok(termosDe(p2).some((t) => t.termo === 'conflito de interesse'));
  assert.ok(textoDe(p2).includes(T.conflitoAviso));
  const cont = todos(p2, (n) => n.tag === 'a' && n.attrs.href === '#/edicao/2026-11-23/p1');
  assert.equal(cont.length, 1);
  assert.ok(termosDe(v).some((t) => t.termo === 'fonte primária'));
});

test('dia tenso: respostas às perguntas antigas e errata', () => {
  const v = diaTenso();
  const vigiar = porId(v, 'vigiar');
  assert.equal(porClasse(vigiar, 'resposta').length, 3);
  assert.ok(textoDe(vigiar).includes('perguntado em 23/11, notícia 1'));
  const errata = porId(v, 'errata');
  assert.equal(porClasse(errata, 'errata__item').length, 2);
  assert.ok(textoDe(errata).includes('Estava errado:'));
  assert.ok(textoDe(errata).includes('O certo:'));
  // o aviso de errata, no topo, leva até ela
  assert.ok(todos(v, (n) => n.tag === 'a' && n.attrs.href === '#/edicao/2026-11-26/errata').length >= 1);
});

test('"mantido desde" só quando o nível começou antes desta edição', () => {
  const d = dados();
  const v = diaTenso();
  assert.ok(!textoDe(porId(v, 'dominio-cambio')).includes('mantido desde'), 'subiu hoje: não é mantido');
  const ed = d.ed.tensa;
  const cambio = ed.alerta.dominios.find((x) => x.id === 'cambio');
  cambio.desde = '2026-11-17';
  cambio.tendencia = 'estavel';
  const v2 = vistaEdicao(contextoDe(ed, { d }));
  assert.ok(textoDe(porId(v2, 'dominio-cambio')).includes('mantido desde 17/11'));
  assert.ok(termosDe(porId(v2, 'dominio-cambio')).some((t) => t.termo === 'mantido desde 17/11'));
});

// ------------------------------------------------------------------ CENARIUM fica de fora

test('nada da análise de cenário: sem placar, sem ataques, sem vetores, sem eixo, sem players', () => {
  const d = dados();
  for (const [nome, ed] of Object.entries(d.ed)) {
    const v = vistaEdicao(contextoDe(ed, { d }));
    const texto = textoDe(v);
    const proibidos = [];
    for (const it of [...ed.principais, ...ed.radar]) {
      for (const a of [...(it.ataques ?? []), ...(it.ataque ? [it.ataque] : [])]) proibidos.push(a.enquadramento, a.omite);
      for (const p of it.placar ?? []) proibidos.push(p.porque);
      for (const vt of it.vetores ?? []) proibidos.push(vt.porque);
      if (it.sem_placar) proibidos.push(it.sem_placar);
      if (it.eixo) proibidos.push(it.eixo.porque);
    }
    for (const p of ed.placar_do_dia) proibidos.push(p.frase);
    for (const c of ed.bastidores.candidatos) proibidos.push(c.motivo);
    for (const s of ed.bastidores.veiculos_sugeridos) proibidos.push(s);
    for (const np of ed.novos_players) proibidos.push(np.justificativa, np.nota);
    for (const t of proibidos.filter(Boolean)) assert.ok(!texto.includes(t), `${nome}: apareceu "${t.slice(0, 60)}"`);
    for (const palavra of ['Placar', 'placar', 'Quem atirou', 'vetor', 'Régua']) {
      const fixos = porClasse(v, 'rotulo').concat(porClasse(v, 'secao__titulo')).map(textoDe).join(' ');
      assert.ok(!fixos.includes(palavra), `${nome}: título fixo com "${palavra}"`);
    }
  }
});

// ------------------------------------------------------------------ falha, atraso, arquivo, exemplo

test('falha: a faixa vermelha, a manchete, os níveis repetidos e o link para a última', () => {
  const d = dados();
  const v = vistaEdicao(contextoDe(d.ed.falha, { d, indice: indiceAte(d.indice, '2026-11-25'), agora: brasilia('2026-11-25', 21, 0) }));
  assert.equal(textoDe(porId(v, 'manchete')), 'Sem edição em 25/11.');
  const faixas = porClasse(v, 'aviso--falta');
  assert.equal(faixas.length, 1);
  const faixa = textoDe(faixas[0]);
  assert.ok(faixa.startsWith('A rotina de 25/11 não conseguiu fechar a edição. Texto fictício de teste: a coleta e a busca falharam.'));
  assert.ok(!faixa.includes('Sem edição hoje.'), 'o começo repetido sai');
  assert.ok(faixa.includes('Os níveis abaixo repetem os de 24/11.'));
  assert.ok(todos(faixas[0], (n) => n.tag === 'a' && n.attrs.href === '#/edicao/2026-11-24').length === 1);
  // sem notícias, a seção das principais diz por quê (e a frase não fica solta embaixo dos indicadores)
  assert.equal(textoDe(porClasse(porId(v, 'principais'), 'nota')[0]), T.semItens);
  assert.ok(textoDe(porId(v, 'nivel')).includes('Níveis repetidos de 24/11.'));
  assert.ok(textoDe(porId(v, 'bastidores')).includes('a rotina parou antes de fechar'));
  assert.equal(tituloDaAba('edicao', d.ed.falha, d.regua), 'INFO · 25/11 · sem edição');
});

test('atraso: a edição esperada não chegou; faixa vermelha e nada de "a próxima sai"', () => {
  const d = dados();
  const v = vistaEdicao(contextoDe(d.ed.calma, { d, indice: indiceAte(d.indice, '2026-11-24'), agora: brasilia('2026-11-25', 20, 30) }));
  const faixas = porClasse(v, 'aviso--falta');
  assert.equal(faixas.length, 1);
  assert.ok(textoDe(faixas[0]).startsWith('A edição de 25/11 ainda não chegou.'));
  assert.equal(porClasse(v, 'capa__proxima').length, 0);
  assert.equal(textoDe(porId(v, 'manchete')), 'Em 24/11, nada mudou o seu dia.');
  // dias seguidos sem edição
  const v2 = vistaEdicao(contextoDe(d.ed.calma, { d, indice: indiceAte(d.indice, '2026-11-24'), agora: brasilia('2026-11-30', 9, 0) }));
  assert.ok(textoDe(porClasse(v2, 'aviso--falta')[0]).startsWith('Não chegou edição depois de 24/11.'));
});

test('às 18h30 a edição de hoje ainda está saindo: sem faixa vermelha', () => {
  const d = dados();
  const v = vistaEdicao(contextoDe(d.ed.calma, { d, indice: indiceAte(d.indice, '2026-11-24'), agora: brasilia('2026-11-25', 18, 30) }));
  assert.equal(porClasse(v, 'aviso--falta').length, 0);
  assert.ok(textoDe(porId(v, 'carimbo')).includes('A de hoje está saindo: a rotina começa às 18h.'));
  const cedo = vistaEdicao(contextoDe(d.ed.calma, { d, indice: indiceAte(d.indice, '2026-11-24'), agora: brasilia('2026-11-25', 9, 0) }));
  assert.ok(textoDe(porId(cedo, 'carimbo')).includes('A próxima sai hoje às 18h.'));
});

test('sem conexão: a cópia guardada não é atraso; aviso neutro, sem faixa vermelha', () => {
  const d = dados();
  const v = vistaEdicao(contextoDe(d.ed.calma, { d, indice: indiceAte(d.indice, '2026-11-24'), agora: brasilia('2026-11-26', 21, 0), indiceCopia: true }));
  assert.equal(porClasse(v, 'aviso--falta').length, 0);
  assert.ok(textoDe(v).includes(T.semConexao));
});

test('os avisos vêm logo depois da manchete, que é onde o foco cai', () => {
  const d = dados();
  const v = vistaEdicao(contextoDe(d.ed.falha, { d, indice: indiceAte(d.indice, '2026-11-25'), agora: brasilia('2026-11-25', 21, 0) }));
  const ordem = v.filhos.map((n) => n.attrs?.class ?? n.attrs?.id ?? n.tag);
  assert.deepEqual(ordem.slice(0, 3), ['capa', 'manchete', 'avisos']);
});

test('termo em forma de etiqueta: a pílula é o botão, e a explicação abre fora dela', () => {
  const v = diaTenso();
  const conf = termosDe(porId(v, 'item-p1')).find((t) => t.termo === 'confiança alta');
  assert.ok(String(conf.botao.attrs.class).split(' ').includes('etiqueta'));
  const embrulho = porClasse(porId(v, 'item-p1'), 'termo').find((t) => todos(t, (n) => n === conf.botao).length);
  assert.ok(!String(embrulho.attrs.class).includes('etiqueta'));
});

test('edição de arquivo: aviso, link para a mais recente e aviso de correção posterior', () => {
  const d = dados();
  const v = vistaEdicao(contextoDe(d.ed.real, { d }));
  const t = textoDe(v);
  // "arquivo" faz parte da frase, e é termo explicado
  assert.ok(t.includes('Esta é a edição de 23/11/2026, guardada no arquivo.'));
  const arquivo = termosDe(porClasse(v, 'avisos')[0]).find((x) => x.termo === 'arquivo');
  assert.equal(arquivo.explica, GLOSSARIO.arquivo);
  assert.ok(todos(v, (n) => n.tag === 'a' && n.attrs.href === '#/').length >= 1);
  assert.ok(t.includes('Houve correção a esta edição depois que ela saiu: errata de 26/11.'));
  assert.ok(todos(v, (n) => n.tag === 'a' && n.attrs.href === '#/edicao/2026-11-26/errata').length === 1);
  assert.equal(porClasse(v, 'aviso--falta').length, 0, 'arquivo não é atraso');
  assert.equal(porClasse(v, 'capa__proxima').length, 0, 'edição de arquivo não diz quando sai a próxima');
});

test('edição real de 23/11: reduzida, preços sem medida numa linha só', () => {
  const d = dados();
  const v = vistaEdicao(contextoDe(d.ed.real, { d, indice: indiceAte(d.indice, '2026-11-23'), agora: brasilia('2026-11-23', 22, 0) }));
  const t = textoDe(v);
  assert.ok(t.includes('Edição reduzida: menos notícias que o normal.'));
  assert.ok(todos(v, (n) => n.tag === 'a' && n.attrs.href === '#/edicao/2026-11-23/bastidores').length === 1);
  const inds = porId(v, 'indicadores');
  assert.ok(textoDe(inds).includes('Os preços não foram medidos nesta edição.'));
  assert.equal(porClasse(inds, 'ind').length, 0, 'sem doze fichas vazias');
  assert.equal(todos(inds, (n) => n.tag === 'li').length, 12, 'a lista do que faltou');
  assert.ok(textoDe(porId(v, 'nivel')).includes('sem comparação'), 'primeira edição: sem comparação');
  assert.match(textoDe(porClasse(v, 'capa__linha')[0]), /^Edição nº 1 · segunda-feira, 23\/11\/2026 · reduzida$/);
  assert.match(textoDe(porId(v, 'carimbo')), /^Fechou às 14h05 de 24\/11\./);
});

test('edição de exemplo: aviso, sem número e título da aba marcado', () => {
  const d = dados();
  const v = vistaEdicao(contextoDe(d.ed.exemplo, { d }));
  const t = textoDe(v);
  assert.ok(t.includes(T.avisoExemplo));
  assert.match(textoDe(porClasse(v, 'capa__linha')[0]), /^Edição de exemplo · /);
  assert.ok(tituloDaAba('edicao', d.ed.exemplo, d.regua).startsWith('[EXEMPLO] INFO · 19/11 · nível 3 TENSÃO'));
});

// ------------------------------------------------------------------ vocabulário

function todasAsVistas() {
  const d = dados();
  return [
    ['calma', diaCalmo()],
    ['tensa', diaTenso()],
    ['real', vistaEdicao(contextoDe(d.ed.real, { d, indice: indiceAte(d.indice, '2026-11-23'), agora: brasilia('2026-11-23', 22, 0) }))],
    ['falha', vistaEdicao(contextoDe(d.ed.falha, { d, indice: indiceAte(d.indice, '2026-11-25'), agora: brasilia('2026-11-25', 21, 0) }))],
    ['exemplo', vistaEdicao(contextoDe(d.ed.exemplo, { d }))],
    ['arquivo', vistaArquivo({ indice: d.indice, regua: d.regua })],
    ['como-ler', vistaComoLer({ regua: d.regua, catalogo: d.catalogo })],
  ];
}

test('vocabulário: todo termo tem explicação de uma frase, até 15 palavras, sem neura', () => {
  for (const [nome, v] of todasAsVistas()) {
    for (const t of termosDe(v)) {
      assert.ok(t.explica.length > 0, `${nome}: "${t.termo}" sem explicação`);
      assert.ok(contaPalavras(t.explica) <= 15, `${nome}: "${t.termo}" explicado em ${contaPalavras(t.explica)} palavras`);
      assert.ok(semNeura(t.explica), `${nome}: "${t.explica}"`);
      assert.equal(t.botao.attrs['aria-expanded'], 'false');
      assert.equal(t.botao.attrs['aria-controls'], t.caixa.attrs.id);
      assert.equal(t.botao.attrs['aria-describedby'], t.caixa.attrs.id);
      assert.equal(t.caixa.attrs.hidden, true);
      assert.equal(t.botao.attrs.type, 'button');
    }
  }
});

test('vocabulário: os termos da lista do dono aparecem explicados onde são usados', () => {
  const vistas = Object.fromEntries(todasAsVistas());
  const termos = (nome) => new Set(termosDe(vistas[nome]).map((t) => t.termo));
  const tensa = termos('tensa');
  for (const t of ['Nível de alerta', 'TENSÃO', 'subindo', 'confiança alta', 'confiança média', 'não confirmado'.replace(/^./, 'N'),
    'fonte primária', 'pergunta-chave', 'Gatilhos desta edição', 'O que é errata', 'conflito de interesse', 'completa',
    'Próximo sinal']) {
    assert.ok(tensa.has(t), `dia tenso sem o termo "${t}"`);
  }
  assert.ok(termos('real').has('reduzida'));
  assert.ok(termos('falha').has('Sem edição'));
  assert.ok(termos('calma').has('ROTINA'));
  // os cinco nomes de nível e os cinco domínios, no glossário e no Como ler
  const comoLer = textoDe(vistas['como-ler']);
  for (const n of ['ROTINA', 'ATENÇÃO', 'TENSÃO', 'CRISE', 'EMERGÊNCIA', 'Energia', 'Alimentos', 'Câmbio', 'Cadeias de suprimento', 'Risco de conflito', 'Cyber/IA']) {
    assert.ok(comoLer.includes(n), n);
  }
  // cada domínio aberto mostra a explicação dele antes de tudo
  const energia = porId(vistas.tensa, 'dominio-energia');
  assert.equal(textoDe(porClasse(energia, 'dominio__explica')[0]), 'Petróleo, gás, combustíveis e eletricidade: preço e risco de falta.');
});

/** Uma frase só: começa com maiúscula, termina em ponto e não tem outro fim de frase no meio. */
function umaFrase(texto) {
  return /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9].*\.$/.test(texto) && !/[.?!]\s/.test(texto);
}

test('glossário: cada explicação tem até 15 palavras, uma frase só e nenhuma exclamação', () => {
  for (const [chave, frase] of Object.entries(GLOSSARIO)) {
    assert.ok(contaPalavras(frase) <= 15, `${chave}: ${contaPalavras(frase)} palavras`);
    assert.ok(semNeura(frase), chave);
    assert.ok(umaFrase(frase), `${chave}: "${frase}" não é uma frase só`);
  }
});

test('as explicações que vêm da régua também são uma frase só', () => {
  for (const [nome, v] of todasAsVistas()) {
    for (const t of termosDe(v)) assert.ok(umaFrase(t.explica), `${nome}: "${t.termo}" → "${t.explica}"`);
  }
});

// ------------------------------------------------------------------ sem neura, ids e links

test('sem neura: nenhum texto da página tem exclamação ou palavra de pânico', () => {
  for (const [nome, v] of todasAsVistas()) {
    assert.ok(semNeura(textoDe(v)), `${nome}: ${textoDe(v).match(/.{0,40}(!|urgente|corra|imediatamente|alerta m.ximo).{0,40}/i)?.[0]}`);
  }
});

test('ids únicos e referências de acessibilidade que existem', () => {
  for (const [nome, v] of todasAsVistas()) {
    const ids = todos(v, (n) => n.attrs.id !== undefined && n.attrs.id !== null).map((n) => n.attrs.id);
    assert.equal(new Set(ids).size, ids.length, `${nome}: id repetido`);
    for (const n of todos(v, (x) => x.attrs['aria-labelledby'] || x.attrs['aria-controls'])) {
      for (const ref of [n.attrs['aria-labelledby'], n.attrs['aria-controls']].filter(Boolean)) {
        assert.ok(ids.includes(ref), `${nome}: referência a "${ref}" que não existe`);
      }
    }
  }
});

test('links externos: só http e https, em nova aba, sem dizer de onde veio', () => {
  for (const [nome, v] of todasAsVistas()) {
    for (const a of todos(v, (n) => n.tag === 'a')) {
      const href = a.attrs.href;
      if (/^https?:/.test(href)) {
        assert.equal(a.attrs.target, '_blank', `${nome}: ${href}`);
        assert.equal(a.attrs.rel, 'noopener noreferrer');
        assert.equal(a.attrs.referrerpolicy, 'no-referrer');
      } else {
        assert.match(href, /^(#\/|edicoes\/\d{4}-\d{2}-\d{2}\.md$|feed\.xml$)/, `${nome}: link interno estranho ${href}`);
      }
    }
  }
});

test('endereço ruim vindo da edição vira texto, nunca link', () => {
  const d = dados();
  const ed = d.ed.tensa;
  ed.principais[0].fontes[0].url = 'javascript:alert(1)';
  ed.principais[0].fontes[1].url = 'https://usuario@exemplo.com/x';
  const v = vistaEdicao(contextoDe(ed, { d }));
  const hrefs = todos(v, (n) => n.tag === 'a').map((a) => a.attrs.href);
  assert.ok(!hrefs.some((h) => /javascript:|usuario@/.test(h)));
  assert.ok(textoDe(porId(v, 'item-p1')).includes(ed.principais[0].fontes[0].titulo));
});

test('edição torta não derruba a página: campos faltando ou de tipo errado', () => {
  const d = dados();
  const torta = {
    data: '2026-11-26', estado: 'completa', resumo: 42, alerta: { nivel: 'três', dominios: [null, { id: 'energia' }] },
    indicadores: 'nada', principais: [null, { id: 'p1' }], radar: [{}], errata: [{}], respostas: [{ item: 'p9' }],
    bastidores: null,
  };
  const v = vistaEdicao(contextoDe(torta, { d }));
  assert.ok(porId(v, 'manchete'));
  assert.equal(textoDe(porId(v, 'manchete')), 'Edição de 26/11/2026');
});

test('alvo da rota: item, domínio, indicador e seção', () => {
  const d = dados();
  assert.equal(idDoAlvo(d.ed.tensa, 'p2'), 'item-p2');
  assert.equal(idDoAlvo(d.ed.tensa, 'r6'), 'item-r6');
  assert.equal(idDoAlvo(d.ed.tensa, 'r9'), null);
  assert.equal(idDoAlvo(d.ed.tensa, 'energia'), 'dominio-energia');
  assert.equal(idDoAlvo(d.ed.tensa, 'brent'), 'indicador-brent');
  assert.equal(idDoAlvo(d.ed.tensa, 'errata'), 'errata');
  assert.equal(idDoAlvo(d.ed.tensa, 'nada'), null);
});

// ------------------------------------------------------------------ arquivo e como ler

test('arquivo: fita dos 30 dias com tabela gêmea e a lista por mês', () => {
  const d = dados();
  const v = vistaArquivo({ indice: d.indice, regua: d.regua });
  assert.equal(textoDe(porId(v, 'manchete')), 'Arquivo');
  // a fita é HTML (letra do eixo no tamanho do texto, em qualquer tela), com 30 dias
  const figura = porClasse(v, 'fita')[0];
  assert.equal(todos(figura, (n) => n.tag === 'svg').length, 0);
  const desenho = porClasse(figura, 'fita__quadro')[0];
  assert.equal(desenho.attrs['aria-hidden'], 'true', 'o leitor de tela fica com a legenda e a tabela');
  assert.equal(porClasse(desenho, 'fita__dia').length, 30);
  assert.match(textoDe(um(figura, (n) => n.tag === 'figcaption')), /^Nível geral de 23\/11 a 26\/11: entre 1 e 3; em 26\/11, 3\.$/);
  assert.deepEqual(porClasse(desenho, 'fita__barra').map((b) => b.attrs.class), [
    'fita__barra fita__barra--2', 'fita__barra fita__barra--1', 'fita__barra fita__barra--falha',
    'fita__barra fita__barra--3 fita__barra--ultima']);
  assert.deepEqual(todos(desenho, (n) => n.attrs.title).map((n) => n.attrs.title),
    ['23/11: nível 2, ATENÇÃO', '24/11: nível 1, ROTINA', '25/11: sem edição', '26/11: nível 3, TENSÃO']);
  assert.deepEqual(porClasse(desenho, 'fita__eixo-x')[0].filhos.map(textoDe), ['28/10', '26/11']);
  assert.deepEqual(porClasse(desenho, 'fita__eixo-y')[0].filhos.map(textoDe), ['5', '4', '3', '2', '1']);
  const tabela = um(v, (n) => n.tag === 'table');
  assert.equal(todos(tabela, (n) => n.tag === 'tr').length, 1 + 4);
  const linhas = porClasse(v, 'linha-edicao');
  assert.equal(linhas.length, 5);
  assert.match(textoDe(linhas[0]), /^quinta, 26\/11/);
  assert.ok(textoDe(linhas[1]).includes('sem edição'));
  assert.equal(porClasse(linhas[1], 'selo').length, 0, 'dia sem edição não mostra nível');
  assert.ok(textoDe(linhas[3]).includes('corrigida em 26/11'));
  assert.ok(textoDe(linhas[4]).includes('exemplo'));
  // a etiqueta já diz "exemplo" e "sem edição": o resumo não repete a marca
  assert.ok(!textoDe(linhas[4]).includes('[EXEMPLO]'), textoDe(linhas[4]));
  assert.ok(!textoDe(linhas[1]).includes('Sem edição hoje.'), textoDe(linhas[1]));
  // os estados da edição, explicados na legenda
  const legenda = termosDe(porId(v, 'edicoes')).map((t) => t.termo);
  assert.deepEqual(legenda, ['completa', 'reduzida', 'sem edição', 'exemplo']);
  // a fita não pinta coluna pelo nível: a altura já diz
  assert.equal(todos(desenho, (n) => /selo--n|nivel--n/.test(String(n.attrs.class ?? ''))).length, 0);
});

test('arquivo com uma edição só: a fita espera a segunda', () => {
  const d = dados();
  const v = vistaArquivo({ indice: indiceAte(d.indice, '2026-11-23'), regua: d.regua });
  assert.ok(textoDe(v).includes(T.historicoPoucas));
});

test('como ler: níveis, critérios, de onde vem cada número, conflito, limites e glossário', () => {
  const d = dados();
  const v = vistaComoLer({ regua: d.regua, catalogo: d.catalogo });
  for (const id of ['niveis', 'criterios', 'numeros', 'feitura', 'conflito', 'limites', 'glossario']) assert.ok(porId(v, id), id);
  const t = textoDe(v);
  assert.ok(t.includes(T.naoERecomendacao));
  assert.ok(t.includes('GLM-5.4'));
  assert.ok(t.includes('Petróleo Brent sobe 10% ou mais em 7 dias.'));
  assert.equal(porClasse(porId(v, 'numeros'), 'catalogo__item').length, 12);
  assert.ok(!t.includes('Partido da Ordem Global'), 'os partidos são do CENARIUM');
  assert.ok(t.includes('As edições são escritas pelo GLM-5.4, modelo de inteligência artificial da Z.ai'));
  assert.ok(!/por o /.test(t));
  // "player da régua", nos critérios, é termo explicado no lugar; "régua" solta não aparece
  assert.ok(termosDe(porId(v, 'criterios')).some((x) => x.termo === 'player da régua'));
  assert.ok(!textoDe(porId(v, 'criterios')).includes('tirada da régua'));
  // a abertura diz o que é o INFO, sem o apelido da Estética
  assert.equal(textoDe(um(v, (n) => n.attrs.class === 'lead')), T.comoLerAbertura);
  assert.ok(!t.includes('cosmo'));
  // cada termo definido uma vez só na página
  const definidos = todos(v, (n) => n.tag === 'dt').map(textoDe);
  assert.equal(new Set(definidos).size, definidos.length, definidos.join(' | '));
  assert.ok(definidos.includes('arquivo'));
});

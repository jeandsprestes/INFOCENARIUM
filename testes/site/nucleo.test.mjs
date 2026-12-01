// Testes do núcleo: datas, carimbo, índice, níveis, explicações, números, endereços e rotas.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  NIVEL_DIA_CALMO, anteriorA, caminhoDaEdicao, contaPalavras, dataCurta, dataLonga, diaCalmo, diaDaSemana,
  edicaoEsperada, ehData, explicacaoCurta, formataNumero, formataVariacao, historico, lerRota, maisRecente,
  noFuso, passoDaVariacao, topicosDoResumo, numeroDaEdicao, proximaEdicao, resumoSemMarca, rotuloDoNivel, semNeura, siteDe,
  somaDias, textoFechou, unidadeInteira, urlSegura, vizinhas,
} from '../../assets/nucleo.js';
import { brasilia, dados } from './apoio.mjs';

test('datas: só AAAA-MM-DD de calendário; cortes sem passar pelo fuso', () => {
  assert.equal(ehData('2026-11-23'), true);
  assert.equal(ehData('2026-02-30'), false);
  assert.equal(ehData('2026-11-23T00:00:00Z'), false);
  assert.equal(ehData(20261123), false);
  assert.equal(dataCurta('2026-11-03'), '03/11');
  assert.equal(dataLonga('2026-11-03'), '03/11/2026');
  assert.equal(somaDias('2026-12-31', 1), '2027-01-01');
  assert.equal(somaDias('2026-03-01', -1), '2026-02-28');
  assert.equal(diaDaSemana('2026-11-23'), 'segunda-feira');
  assert.equal(diaDaSemana('2026-11-29'), 'domingo');
});

test('fuso: hora de Brasília a partir do instante UTC', () => {
  assert.deepEqual(noFuso(new Date('2026-11-24T00:30:00Z')), { data: '2026-11-23', hora: 21, minuto: 30 });
  assert.deepEqual(noFuso(new Date('2026-11-24T03:00:00Z')), { data: '2026-11-24', hora: 0, minuto: 0 });
});

test('carimbo: a hora em que a edição fechou', () => {
  assert.equal(textoFechou({ data: '2026-11-23', gerada_em: '2026-11-23T21:41:00Z', estado: 'completa' }), 'Fechou às 18h41.');
  assert.equal(textoFechou({ data: '2026-11-23', gerada_em: '2026-11-23T21:00:00Z', estado: 'completa' }), 'Fechou às 18h.');
  // republicada no dia seguinte: a data entra
  assert.equal(textoFechou({ data: '2026-11-23', gerada_em: '2026-11-24T17:05:12Z', estado: 'reduzida' }), 'Fechou às 14h05 de 24/11.');
  // depois da meia-noite UTC, ainda é o mesmo dia em Brasília
  assert.equal(textoFechou({ data: '2026-11-23', gerada_em: '2026-11-24T01:10:00Z', estado: 'completa' }), 'Fechou às 22h10.');
  assert.equal(textoFechou({ data: '2026-11-25', gerada_em: '2026-11-25T22:40:00Z', estado: 'falha' }),
    'A rotina parou às 19h40, sem fechar a edição.');
  assert.equal(textoFechou({ data: '2026-11-25', gerada_em: 'ontem' }), null);
});

test('carimbo: quando sai a próxima, sempre às 18h', () => {
  // lida na mesma noite em que saiu
  assert.deepEqual(proximaEdicao('2026-11-24', brasilia('2026-11-24', 21, 0)),
    { atrasada: false, esperada: '2026-11-24', texto: 'A próxima sai amanhã às 18h.' });
  // lida na manhã seguinte
  assert.equal(proximaEdicao('2026-11-24', brasilia('2026-11-25', 9, 0)).texto, 'A próxima sai hoje às 18h.');
  // às 18h30 a de hoje está saindo: não é atraso, e o carimbo não promete uma hora que já passou
  assert.deepEqual(proximaEdicao('2026-11-24', brasilia('2026-11-25', 18, 30)),
    { atrasada: false, esperada: '2026-11-24', texto: 'A de hoje está saindo: a rotina começa às 18h.' });
  // às 20h, passou a folga: a de hoje atrasou
  const atrasada = proximaEdicao('2026-11-24', brasilia('2026-11-25', 20, 0));
  assert.equal(atrasada.atrasada, true);
  assert.equal(atrasada.esperada, '2026-11-25');
  assert.equal(atrasada.texto, null);
  // dias sem edição
  assert.equal(proximaEdicao('2026-11-23', brasilia('2026-11-30', 10, 0)).atrasada, true);
});

test('edição esperada: antes das 20h é a de ontem', () => {
  assert.equal(edicaoEsperada(brasilia('2026-11-25', 19, 59)), '2026-11-24');
  assert.equal(edicaoEsperada(brasilia('2026-11-25', 20, 0)), '2026-11-25');
});

test('índice: mais recente sem exemplo, anterior sem falha, vizinhas e número da edição', () => {
  const d = dados();
  assert.equal(maisRecente(d.indice).data, '2026-11-26');
  assert.equal(anteriorA(d.indice, '2026-11-26').data, '2026-11-24'); // pula a falha de 25/11
  assert.equal(anteriorA(d.indice, '2026-11-23'), null); // o exemplo de 19/11 não conta
  assert.deepEqual(Object.fromEntries(Object.entries(vizinhas(d.indice, '2026-11-25')).map(([k, v]) => [k, v?.data])),
    { antes: '2026-11-24', depois: '2026-11-26' });
  assert.equal(numeroDaEdicao(d.indice, '2026-11-23'), 1);
  assert.equal(numeroDaEdicao(d.indice, '2026-11-24'), 2);
  assert.equal(numeroDaEdicao(d.indice, '2026-11-25'), null); // falha não tem número
  assert.equal(numeroDaEdicao(d.indice, '2026-11-26'), 3);
  assert.equal(numeroDaEdicao(d.indice, '2026-11-19'), null); // exemplo não tem número
  // só exemplo no índice: a página mostra o exemplo
  assert.equal(maisRecente({ edicoes: [{ data: '2026-11-19', exemplo: true }] }).data, '2026-11-19');
  assert.equal(maisRecente({ edicoes: [] }), null);
  assert.equal(maisRecente(null), null);
});

test('índice: caminho do arquivo só na forma certa; senão, montado pela data', () => {
  assert.equal(caminhoDaEdicao({ data: '2026-11-23', arquivo: 'edicoes/2026-11-23.json' }), 'edicoes/2026-11-23.json');
  assert.equal(caminhoDaEdicao({ data: '2026-11-23', arquivo: '../segredo.json' }), 'edicoes/2026-11-23.json');
  assert.equal(caminhoDaEdicao({ data: '2026-11-23', texto: 'https://fora.com/x.md' }, 'md'), 'edicoes/2026-11-23.md');
  assert.equal(caminhoDaEdicao({ data: 'x' }), null);
});

test('níveis: histórico de 30 dias', () => {
  const d = dados();
  assert.deepEqual(historico(d.indice, '2026-11-26').map((e) => e.data), ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26']);
  assert.deepEqual(historico(d.indice, '2026-11-24', 2).map((e) => e.data), ['2026-11-23', '2026-11-24']);
});

test('dia calmo: nível geral até a constante única, que é 1', () => {
  const d = dados();
  assert.equal(NIVEL_DIA_CALMO, 1);
  assert.equal(diaCalmo(d.ed.calma), true);
  assert.equal(diaCalmo(d.ed.real), false); // nível 2
  assert.equal(diaCalmo(d.ed.falha), false); // falha não é dia calmo: é edição que faltou
  assert.equal(diaCalmo(d.ed.real, 2), true); // mudar a constante muda a regra
  assert.equal(diaCalmo(null), false);
});

test('rótulos dos níveis vêm da régua, com reserva', () => {
  const d = dados();
  assert.equal(rotuloDoNivel(d.regua, 3), 'TENSÃO');
  assert.equal(rotuloDoNivel(null, 5), 'EMERGÊNCIA');
  assert.equal(rotuloDoNivel(null, 9), 'NÍVEL 9');
});

test('explicação curta: uma frase só, tirada da régua, até 15 palavras', () => {
  assert.equal(explicacaoCurta('Nenhum gatilho cumprido. O mundo segue com os riscos de sempre: guerra antiga, sanção antiga e tarifa antiga, sem mudança, são nível 1.'),
    'Nenhum gatilho cumprido: o mundo segue com os riscos de sempre.');
  assert.equal(explicacaoCurta('Há ameaça, anúncio ou movimento de preço fora do comum. Nada mudou ainda no abastecimento.'),
    'Há ameaça, anúncio ou movimento de preço fora do comum; nada mudou ainda no abastecimento.');
  assert.equal(explicacaoCurta('Curta. EUA impõem tarifa nova.'), 'Curta; EUA impõem tarifa nova.', 'sigla não vira minúscula');
  assert.equal(explicacaoCurta('Dólar em reais, juros e saída de capital: o poder de compra de quem ganha em real e o preço de tudo que é importado.'),
    'Dólar em reais, juros e saída de capital.');
  assert.equal(explicacaoCurta('Uma frase comprida demais sem dois pontos que passa de quinze palavras e não tem onde cortar de jeito nenhum mesmo.'), null);
  assert.equal(explicacaoCurta(''), null);
  assert.equal(contaPalavras('De 1 a 5: quanto'), 5);
});

test('números no padrão brasileiro; variação com sinal tipográfico', () => {
  assert.equal(formataNumero(5.3412, 4), '5,3412');
  assert.equal(formataNumero(2650.5, 2), '2.650,50');
  assert.equal(formataNumero(null), null);
  assert.equal(formataVariacao(1.25), '+1,3%');
  assert.equal(formataVariacao(-0.6), '−0,6%');
  assert.equal(formataVariacao(0.04), '0,0%');
  assert.equal(formataVariacao(null), null);
});

test('unidade inteira: espaço fixo depois de número, e só ali', () => {
  assert.equal(unidadeInteira('US$ por onça (31,1 g)'), 'US$ por onça (31,1\u00A0g)');
  assert.equal(unidadeInteira('US$ por barril'), 'US$ por barril');
  assert.equal(unidadeInteira(undefined), undefined);
});

test('resumo sem marca: tira o "[EXEMPLO]" do exemplo e o "Sem edição hoje." da falha, e só deles', () => {
  assert.equal(resumoSemMarca({ exemplo: true, resumo: '[EXEMPLO] Edição fictícia.' }), 'Edição fictícia.');
  assert.equal(resumoSemMarca({ estado: 'falha', resumo: 'Sem edição hoje. A coleta falhou.' }), 'A coleta falhou.');
  assert.equal(resumoSemMarca({ estado: 'completa', resumo: '[EXEMPLO] fica, porque não é exemplo.' }), '[EXEMPLO] fica, porque não é exemplo.');
  assert.equal(resumoSemMarca({ resumo: 42 }), '');
});

test('endereços: só http e https, sem usuário, sem barra invertida, sem caractere invisível', () => {
  assert.equal(urlSegura('https://www.exemplo.com/a?b=1'), 'https://www.exemplo.com/a?b=1');
  for (const ruim of ['javascript:alert(1)', 'data:text/html,oi', 'https://alguem@exemplo.com/', 'https://exemplo.com\\@outro.com',
    'https://exemplo.com/a b', 'HTTPS://exemplo.com', 'https://exem\u200bplo.com', '//exemplo.com', 'ftp://exemplo.com', null, 42]) {
    assert.equal(urlSegura(ruim), null, String(ruim));
  }
  assert.equal(siteDe('https://www.reuters.com/world/'), 'reuters.com');
});

test('rotas: hoje, edição, item, arquivo, como ler, endereço do site antigo e âncora', () => {
  assert.deepEqual(lerRota(''), { vista: 'hoje', alvo: null });
  assert.deepEqual(lerRota('#/'), { vista: 'hoje', alvo: null });
  assert.deepEqual(lerRota('#/edicao/2026-11-23'), { vista: 'edicao', data: '2026-11-23', alvo: null });
  assert.deepEqual(lerRota('#/edicao/2026-11-23/p2'), { vista: 'edicao', data: '2026-11-23', alvo: 'p2' });
  assert.deepEqual(lerRota('#/edicao/2026-11-23/r4?cat=ia'), { vista: 'edicao', data: '2026-11-23', alvo: 'r4' });
  assert.deepEqual(lerRota('#/arquivo'), { vista: 'arquivo' });
  assert.deepEqual(lerRota('#/arquivo?nivel=3'), { vista: 'arquivo' });
  assert.deepEqual(lerRota('#/como-ler/niveis'), { vista: 'como-ler', secao: 'niveis' });
  assert.deepEqual(lerRota('#/metodo/conflito'), { vista: 'como-ler', secao: 'conflito' });
  assert.deepEqual(lerRota('#app'), { vista: 'ancora', ancora: 'app' });
  for (const ruim of ['#/edicao/2026-13-01', '#/edicao/23-11-2026', '#/edicao/2026-11-23/P1', '#/regua/players', '#/x/y/z/w',
    '#/edicao/2026-11-23/<b>']) {
    assert.equal(lerRota(ruim).vista, 'desconhecida', ruim);
  }
});

test('sem neura: exclamação e palavras de pânico são barradas', () => {
  assert.equal(semNeura('Hoje, nada muda o seu dia.'), true);
  assert.equal(semNeura('Atenção!'), false);
  assert.equal(semNeura('É urgente.'), false);
  assert.equal(semNeura('Corra ao mercado.'), false);
  assert.equal(semNeura('Saia imediatamente.'), false);
  assert.equal(semNeura('Alerta máximo no Golfo.'), false);
  assert.equal(semNeura('Que isso ocorra até sexta.'), true); // "ocorra" não é "corra"
});

test('tópicos do resumo: corta no ponto e vírgula, sem estragar frase nem nome', () => {
  assert.deepEqual(topicosDoResumo('a COP31 acabou sem acordo; xAI lança modelo; iPhone ganha IA local.'),
    ['A COP31 acabou sem acordo', 'xAI lança modelo', 'iPhone ganha IA local']);
  assert.deepEqual(topicosDoResumo('petroleiros, três ao todo, são atingidos; a trégua vale.'), ['Petroleiros, três ao todo, são atingidos', 'A trégua vale']);
  // um assunto só, ou nada: fica como está
  assert.deepEqual(topicosDoResumo('Um dia de uma notícia só.'), ['Um dia de uma notícia só.']);
  assert.deepEqual(topicosDoResumo(''), []);
  assert.deepEqual(topicosDoResumo(42), []);
  // ponto e vírgula dentro de parênteses ou de aspas não é fronteira de assunto: o resumo fica inteiro
  const comParenteses = 'Brent a US$ 78,40 (+6,1%; 7 dias); dólar parado.';
  assert.deepEqual(topicosDoResumo(comParenteses), [comParenteses]);
  const comAspas = 'Ministro diz "não cedemos; nunca"; bolsa cai.';
  assert.deepEqual(topicosDoResumo(comAspas), [comAspas]);
  // pedaço vazio ou curto demais, e assuntos demais: uma frase só
  assert.deepEqual(topicosDoResumo('Primeiro assunto;; terceiro assunto.'), ['Primeiro assunto;; terceiro assunto.']);
  assert.deepEqual(topicosDoResumo('Um assunto; ok.'), ['Um assunto; ok.']);
  const seis = 'um assunto; dois assuntos; três assuntos; quatro assuntos; cinco assuntos; seis assuntos.';
  assert.deepEqual(topicosDoResumo(seis), [seis]);
  assert.equal(topicosDoResumo('um assunto; dois assuntos; três assuntos; quatro assuntos; cinco assuntos.').length, 5);
});

test('fio da variação: 1 passo por ponto percentual, cheio com 10%', () => {
  assert.deepEqual([0, 0.04, -0.04, 0.3, 1, 1.01, 6.1, -3.8, 9.99, 10, 25, -40].map(passoDaVariacao),
    [0, 0, 0, 1, 1, 2, 7, 4, 10, 10, 10, 10]);
  for (const torto of [null, undefined, '3', NaN, Infinity]) assert.equal(passoDaVariacao(torto), 0);
});

// INFO · vistas.js
// Cada vista é uma função pura: recebe os dados e devolve a árvore de nós (dom.js, h).
// Nenhuma vista lê a rede, o relógio ou o documento: tudo entra pelo contexto.

import { h, icone, textoDe } from './dom.js';
import {
  DIAS_DE_HISTORICO, DOMINIOS, NIVEL_DIA_CALMO, anteriorA, caminhoDaEdicao, casasDoIndicador, dataCurta, dataLonga,
  diaCalmo, diaDaSemana, ehData, ehExemplo, ehFalha, ehId, ehObjeto, ehTexto, entradas,
  explicacaoCurta, formataNumero, formataVariacao, historico, indicadoresComGatilho, lerDataHora,
  lista, maisRecente, mesPorExtenso, nivelValido, noFuso, numeroDaEdicao, passoDaVariacao, proximaEdicao,
  resumoSemMarca, rotaDaEdicao, rotuloDoNivel, sentidoDaVariacao, siteDe, somaDias, textoFechou,
  topicosDoResumo, unidadeInteira, urlSegura, vizinhas, horaCurta,
} from './nucleo.js';
import {
  AUTORIA, DOMINIOS_RESERVA, GLOSSARIO, MARCA, NIVEIS_RESERVA, ROTULOS, T,
} from './textos.js';

// ---------------------------------------------------------------------------------------------
// Peças pequenas
// ---------------------------------------------------------------------------------------------

/** Gerador de ids únicos dentro de uma vista (para ligar termo e explicação). */
export function contador() {
  let n = 0;
  return (prefixo = 'x') => `${prefixo}-${++n}`;
}

function rotulo(tabela, valor) {
  return Object.prototype.hasOwnProperty.call(tabela, valor) ? tabela[valor] : String(valor ?? '');
}

/**
 * Termo técnico com explicação por toque e por teclado: um botão que mostra e esconde a frase,
 * logo depois dele. A frase também é a descrição do botão, para o leitor de tela. `depois` é a
 * pontuação que fecha a frase: fica colada no termo, antes da explicação aberta.
 */
export function termo(seq, texto, explica, classe = '', depois = null) {
  // As classes de etiqueta (a pílula) vão no botão: assim a explicação abre fora da pílula.
  const classes = classe.split(/\s+/).filter(Boolean);
  const daPilula = classes.filter((k) => k.startsWith('etiqueta'));
  const doEmbrulho = classes.filter((k) => !k.startsWith('etiqueta'));
  if (!ehTexto(explica)) return h('span', { class: classes.join(' ') || null }, texto, depois);
  const id = seq('termo');
  return h('span', { class: ['termo', ...doEmbrulho].join(' ') },
    h('button', {
      type: 'button', class: ['termo__botao', ...daPilula].join(' '), 'data-acao': 'termo',
      'aria-expanded': 'false', 'aria-controls': id, 'aria-describedby': id,
    }, texto),
    depois,
    h('span', { class: 'termo__explica', id, hidden: true }, explica));
}

/** Texto da régua com os termos do outro app explicados no lugar ("player da régua"). */
function comTermos(seq, texto) {
  const partes = [];
  const re = /player(es)? da régua/gi;
  let ultimo = 0;
  let m;
  while ((m = re.exec(texto)) !== null) {
    partes.push(texto.slice(ultimo, m.index), termo(seq, m[0], GLOSSARIO.ator_global));
    ultimo = re.lastIndex;
  }
  partes.push(texto.slice(ultimo));
  return partes;
}

function so(texto) {
  return h('span', { class: 'so-leitor' }, texto);
}

/**
 * O separador " · ", com espaço fixo antes do ponto: quando a linha quebra, o ponto fica no fim da
 * linha de cima e nunca abre a de baixo.
 */
const SEP = '\u00A0· ';

function sep(classe = 'sep') {
  return h('span', { class: classe, 'aria-hidden': 'true' }, SEP);
}

/** Junta as partes que existem com " · " entre elas. */
function juntar(partes) {
  const saida = [];
  for (const p of partes) {
    if (p === null || p === undefined || p === false) continue;
    if (saida.length) saida.push(sep());
    saida.push(p);
  }
  return saida;
}

/** Link externo: só http ou https, nova aba, sem dizer de onde veio. Endereço ruim vira texto. */
export function linkExterno(url, texto, classe) {
  const seguro = urlSegura(url);
  if (!seguro) return h('span', { class: classe || null }, texto);
  return h('a', {
    class: classe ? `externo ${classe}` : 'externo', href: seguro, target: '_blank',
    rel: 'noopener noreferrer', referrerpolicy: 'no-referrer',
  }, texto, icone('externo', 'ic ic--externo'), so(` ${T.abreEmNovaAba}`));
}

function tempo(data, texto) {
  return ehData(data) ? h('time', { datetime: data }, texto ?? dataCurta(data)) : String(texto ?? data ?? '');
}

function secao(id, titulo, ...conteudo) {
  return h('section', { class: `secao secao--${id}`, id, 'aria-labelledby': `t-${id}` },
    h('h2', { class: 'secao__titulo', id: `t-${id}` }, titulo),
    ...conteudo);
}

/** Explicação de um nível: a da régua, em até 15 palavras; senão, a de reserva. */
export function explicaNivel(regua, n) {
  const doArquivo = lista(regua?.niveis_alerta).find((x) => x?.nivel === n)?.significado;
  return explicacaoCurta(doArquivo) ?? NIVEIS_RESERVA[n] ?? null;
}

/** Nome e explicação de um domínio: os da régua; senão, os de reserva; senão, o id cru. */
export function infoDominio(regua, id) {
  const d = lista(regua?.dominios).find((x) => x?.id === id);
  const reserva = DOMINIOS_RESERVA[id];
  return {
    nome: ehTexto(d?.nome) ? d.nome : reserva?.nome ?? String(id),
    explica: explicacaoCurta(d?.descricao) ?? reserva?.explica ?? null,
    descricao: ehTexto(d?.descricao) ? d.descricao : null,
    canal: ehTexto(d?.canal) ? d.canal : null,
  };
}

function nomeDoIndicador(edicao, catalogo, id) {
  const daEdicao = lista(edicao?.indicadores).find((i) => i?.id === id)?.nome;
  if (ehTexto(daEdicao)) return daEdicao;
  const doCatalogo = lista(catalogo?.indicadores).find((i) => i?.id === id)?.nome;
  return ehTexto(doCatalogo) ? doCatalogo : String(id);
}

function medidor(n) {
  const aceso = nivelValido(n) ? n : 0; // nível torto não acende nada
  const segs = [];
  for (let i = 1; i <= 5; i++) {
    segs.push(h('span', { class: i <= aceso ? 'medidor__seg medidor__seg--aceso' : 'medidor__seg' }));
  }
  return h('span', { class: `medidor medidor--n${aceso}`, 'aria-hidden': 'true' }, segs);
}

const ICONE_TENDENCIA = { subindo: 'sobe', estavel: 'estavel', descendo: 'desce' };

function tendencia(seq, valor) {
  if (!ICONE_TENDENCIA[valor]) return null;
  return h('span', { class: `tendencia tendencia--${valor}` },
    icone(ICONE_TENDENCIA[valor], 'ic ic--tendencia'),
    termo(seq, rotulo(ROTULOS.tendencia, valor), GLOSSARIO.tendencia));
}

function etiquetaConfianca(seq, valor) {
  if (!['alta', 'media', 'baixa'].includes(valor)) return null;
  return termo(seq, rotulo(ROTULOS.confianca, valor), GLOSSARIO[`confianca_${valor}`], 'etiqueta etiqueta--confianca');
}

function etiquetaCategoria(valor) {
  return h('span', { class: 'categoria' }, rotulo(ROTULOS.categoria, valor));
}

/** Boa notícia: a marca que a rotina põe no item (`boa_noticia: true`). É a luz verde da página. */
function ehBoa(item) {
  return item?.boa_noticia === true;
}

function etiquetaBoa(seq) {
  if (!seq) return h('span', { class: 'boa' }, T.boaNoticia);
  return termo(seq, T.boaNoticia, GLOSSARIO.boa_noticia, 'etiqueta etiqueta--boa');
}

/** Um aviso de largura total. `tipo` "falta" é a faixa vermelha: só para edição que faltou. */
function aviso(tipo, ...conteudo) {
  return h('div', { class: `aviso aviso--${tipo}` }, icone(tipo === 'falta' ? 'relogio' : 'aviso', 'ic ic--aviso'),
    h('div', { class: 'aviso__corpo' }, ...conteudo));
}

function linkInterno(href, texto, classe) {
  return h('a', { href, class: classe || null }, texto);
}

/** Nome de quem publicou a fonte: o do mapa de veículos; fora do mapa, o nome escrito; senão, o site. */
function quemPublicou(fonte, veiculos) {
  if (fonte?.veiculo === 'outro' && ehTexto(fonte.nome)) return { nome: fonte.nome, lang: null };
  const v = veiculos?.get(fonte?.veiculo);
  if (v && ehTexto(v.nome)) {
    const idiomas = lista(v.idiomas);
    const lang = idiomas.length === 1 && /^[a-z]{2,3}(-[A-Z]{2})?$/.test(idiomas[0]) ? idiomas[0] : null;
    return { nome: v.nome, lang };
  }
  return { nome: siteDe(fonte?.url) ?? String(fonte?.veiculo ?? ''), lang: null };
}

// ---------------------------------------------------------------------------------------------
// Contexto da edição
// ---------------------------------------------------------------------------------------------

/** Mapa id → veículo, a partir de dados/veiculos.json. */
export function mapaDeVeiculos(veiculos) {
  const m = new Map();
  for (const v of lista(veiculos?.veiculos)) if (ehObjeto(v) && ehTexto(v.id)) m.set(v.id, v);
  return m;
}

function prepararContexto(ctx) {
  const ed = ctx.edicao;
  const recente = maisRecente(ctx.indice);
  const ehAMaisRecente = !!recente && recente.data === ed.data;
  const prox = ehAMaisRecente && !ehExemplo(ed) ? proximaEdicao(ed.data, ctx.agora) : null;
  const atrasada = !!prox?.atrasada;
  return {
    ...ctx,
    seq: ctx.seq ?? contador(),
    veiculosMapa: ctx.veiculosMapa ?? mapaDeVeiculos(ctx.veiculos),
    entrada: ctx.entrada ?? entradas(ctx.indice).find((e) => e.data === ed.data) ?? null,
    ehAMaisRecente,
    prox,
    atrasada,
    ehHoje: ehAMaisRecente && !atrasada && !ehExemplo(ed),
    calmo: diaCalmo(ed, ctx.nivelCalmo ?? NIVEL_DIA_CALMO),
    falha: ehFalha(ed),
    anterior: anteriorA(ctx.indice, ed.data),
  };
}

// ---------------------------------------------------------------------------------------------
// A edição
// ---------------------------------------------------------------------------------------------

/** O id do elemento que um alvo de rota abre: item, domínio, indicador ou seção. */
export function idDoAlvo(edicao, alvo) {
  if (!ehId(alvo)) return null;
  if (/^[pr]\d{1,2}$/.test(alvo)) {
    const existe = [...lista(edicao?.principais), ...lista(edicao?.radar)].some((i) => i?.id === alvo);
    return existe ? `item-${alvo}` : null;
  }
  if (lista(edicao?.alerta?.dominios).some((d) => d?.id === alvo)) return `dominio-${alvo}`;
  if (lista(edicao?.indicadores).some((i) => i?.id === alvo)) return `indicador-${alvo}`;
  if (['nivel', 'dominios', 'indicadores', 'principais', 'vigiar', 'radar', 'errata', 'bastidores'].includes(alvo)) {
    return alvo;
  }
  return null;
}

export function vistaEdicao(contexto) {
  const c = prepararContexto(contexto);
  const ed = c.edicao;
  const partesDoResto = [secaoVigiar(c), secaoRadar(c), secaoErrata(c), secaoBastidores(c)].filter(Boolean);
  const classe = ['edicao', c.calmo ? 'edicao--calma' : null, c.falha ? 'edicao--falha' : null,
    ehExemplo(ed) ? 'edicao--exemplo' : null].filter(Boolean).join(' ');
  let resto;
  if (c.falha) {
    resto = secaoBastidores(c);
  } else if (c.calmo) {
    resto = [
      h('div', { class: 'inteira' },
        h('button', {
          type: 'button', class: 'botao botao--portal', 'data-acao': 'edicao-inteira',
          'aria-expanded': 'false', 'aria-controls': 'edicao-inteira',
          'data-abrir': T.verEdicaoInteira, 'data-fechar': T.recolherEdicao,
        }, T.verEdicaoInteira),
        h('p', { class: 'inteira__nota' }, T.restoDaEdicao)),
      h('div', { class: 'edicao-inteira', id: 'edicao-inteira', hidden: true }, partesDoResto),
    ];
  } else {
    resto = partesDoResto;
  }
  // A ordem é a do leitor: o nível uma vez, no alto; a manchete; as notícias; depois o painel
  // (domínios e indicadores) e o resto. No computador, o painel vira a coluna da direita.
  return h('article', { class: classe, 'aria-labelledby': 'manchete', 'data-edicao': ed.data },
    capa(c),
    manchete(c),
    avisos(c),
    h('div', { class: 'edicao__corpo' },
      h('div', { class: 'edicao__noticias' },
        c.falha ? secao('principais', T.secaoPrincipais, h('p', { class: 'nota' }, T.semItens)) : secaoPrincipais(c)),
      h('div', { class: 'edicao__painel' }, secaoDominios(c), secaoIndicadores(c)),
      h('div', { class: 'edicao__resto' }, resto)),
    pe(c));
}

function capa(c) {
  const ed = c.edicao;
  const numero = numeroDaEdicao(c.indice, ed.data);
  let marca;
  if (ehExemplo(ed)) marca = termo(c.seq, T.edicaoExemplo, GLOSSARIO.estado_exemplo);
  else if (c.falha) marca = termo(c.seq, T.semEdicao, GLOSSARIO.estado_falha);
  else if (numero) marca = T.edicaoNumero(numero);
  else marca = T.edicaoNumero('—');
  const estado = ['completa', 'reduzida'].includes(ed.estado) && !ehExemplo(ed)
    ? h('span', { class: 'capa__estado' }, termo(c.seq, rotulo(ROTULOS.estado, ed.estado), GLOSSARIO[`estado_${ed.estado}`]))
    : null;
  const fechou = textoFechou(ed);
  return h('header', { class: 'capa' },
    h('div', { class: 'capa__texto' },
      h('p', { class: 'capa__linha' },
        h('span', { class: 'capa__numero' }, marca),
        sep('capa__sep'),
        ehData(ed.data) ? h('time', { class: 'capa__data', datetime: ed.data }, `${diaDaSemana(ed.data)}, ${dataLonga(ed.data)}`) : null,
        estado ? [sep('capa__sep'), estado] : null),
      h('p', { class: 'capa__carimbo', id: 'carimbo' },
        fechou ? h('span', null, fechou) : null,
        c.prox?.texto ? [' ', h('span', { class: 'capa__proxima' }, c.prox.texto)] : null,
        fechou || c.prox?.texto ? [' ', h('span', { class: 'capa__fuso' }, T.fusoNota)] : null)),
    faixaDoNivel(c));
}

/**
 * O nível do dia, dito uma vez só, no alto: a luz com o número, o nome, a tendência e o medidor. O
 * porquê fica com os domínios, mais abaixo; a página não repete o nível nem explica a conta. O rótulo
 * não é título: o primeiro título da página é a manchete.
 */
function faixaDoNivel(c) {
  const alerta = ehObjeto(c.edicao.alerta) ? c.edicao.alerta : {};
  const n = alerta.nivel;
  const valido = nivelValido(n);
  return h('section', { class: `alerta alerta--n${valido ? n : 0}`, id: 'nivel', 'aria-labelledby': 't-nivel' },
    h('p', { class: 'alerta__rotulo', id: 't-nivel' }, termo(c.seq, T.rotuloNivel, GLOSSARIO.nivel)),
    h('div', { class: 'alerta__linha' },
      h('span', { class: 'alerta__luz nivel__num', 'aria-hidden': 'true' }, valido ? String(n) : '—'),
      ' ',
      h('div', { class: 'alerta__texto' },
        h('p', { class: 'alerta__cabeca' },
          valido ? [so(`Nível ${n} de 5, `), termo(c.seq, rotuloDoNivel(c.regua, n), explicaNivel(c.regua, n), 'alerta__nome')] : null,
          c.falha || !c.anterior ? null : [' ', tendencia(c.seq, alerta.tendencia)]),
        medidor(n))));
}

function avisos(c) {
  const ed = c.edicao;
  const lista_ = [];
  for (const extra of lista(c.avisosExtras)) lista_.push(aviso('info', h('p', null, extra)));
  if (ehExemplo(ed)) lista_.push(aviso('info', h('p', null, T.avisoExemplo)));
  if (c.falha) {
    const resumo = resumoSemMarca(ed);
    lista_.push(aviso('falta',
      h('p', null, resumo || T.avisoFalha(dataCurta(ed.data))),
      h('p', null, c.anterior ? T.avisoFalhaNiveis(dataCurta(c.anterior.data)) : T.avisoFalhaSemBase),
      c.anterior ? h('p', null, linkInterno(rotaDaEdicao(c.anterior.data), T.verUltima(dataCurta(c.anterior.data)))) : null));
  }
  if (c.atrasada && c.indiceCopia) {
    lista_.push(aviso('info', h('p', null, T.semConexao)));
  } else if (c.atrasada) {
    const esperada = c.prox.esperada;
    const umDia = ehData(ed.data) && esperada === somaDias(ed.data, 1);
    lista_.push(aviso('falta',
      h('p', null, umDia ? T.avisoAtrasadaUma(dataCurta(esperada)) : T.avisoAtrasadaVarias(dataCurta(ed.data))),
      h('p', null, T.avisoAtrasadaFim)));
  }
  if (!c.ehAMaisRecente && !ehExemplo(ed)) {
    lista_.push(aviso('info',
      h('p', null, T.avisoArquivo(dataLonga(ed.data)), ' ', termo(c.seq, T.noArquivo, GLOSSARIO.arquivo, '', '.')),
      h('p', null, linkInterno('#/', T.irParaHoje))));
  }
  if (ed.estado === 'reduzida') {
    lista_.push(aviso('info', h('p', null, T.avisoReduzida, ' ',
      linkInterno(rotaDaEdicao(ed.data, 'bastidores'), T.verLimites))));
  }
  const corrigidaEm = lista(c.entrada?.corrigida_em).filter(ehData);
  if (corrigidaEm.length) {
    const links = [];
    corrigidaEm.forEach((d, i) => {
      if (i) links.push(i === corrigidaEm.length - 1 ? ' e ' : ', ');
      links.push(linkInterno(rotaDaEdicao(d, 'errata'), `errata de ${dataCurta(d)}`));
    });
    lista_.push(aviso('info', h('p', null, T.avisoCorrigidaAntes, ' ', termo(c.seq, T.avisoCorrigida, GLOSSARIO.corrigida), ' ', T.avisoCorrigidaDepois, ' ', links, '.')));
  }
  const errata = lista(ed.errata).filter(ehObjeto);
  if (errata.length) {
    lista_.push(aviso('info', h('p', null, T.avisoErrata(errata.length), ' ',
      linkInterno(rotaDaEdicao(ed.data, 'errata'), T.verErrata))));
  }
  if (ed.versao !== undefined && ed.versao !== 1) lista_.push(aviso('info', h('p', null, T.formatoNovo)));
  if (!c.regua) lista_.push(aviso('info', h('p', null, T.reguaFaltou)));
  return lista_.length ? h('div', { class: 'avisos' }, lista_) : null;
}

/** A manchete de uma frase só diminui com o tamanho do resumo, que pode ter até 240 letras (ESQUEMA). */
const MANCHETE_LONGA = 90;
const MANCHETE_MUITO_LONGA = 160;

/**
 * A manchete. Dia calmo e dia sem edição têm a frase deles. Nos outros, é o resumo do dia: quando a
 * rotina separa os assuntos com ponto e vírgula, cada um vira um tópico com a sua luz; senão, uma frase.
 * Os tópicos não levam número: os números da página são os das notícias.
 * O título continua um só (um `h1`): o leitor de tela ouve os tópicos em sequência.
 */
function manchete(c) {
  const ed = c.edicao;
  let texto;
  if (c.falha) texto = T.mancheteFalha(dataCurta(ed.data));
  else if (c.calmo) texto = c.ehHoje ? T.diaCalmo : T.diaCalmoOutroDia(dataCurta(ed.data));
  else texto = resumoSemMarca(ed) || `Edição de ${dataLonga(ed.data)}`;
  const topicos = c.calmo || c.falha ? [texto] : topicosDoResumo(texto);
  if (topicos.length > 1) {
    return h('h1', { class: 'manchete manchete--topicos', id: 'manchete', tabindex: '-1' },
      topicos.map((t, i) => [
        h('span', { class: 'topico' },
          h('span', { class: 'topico__luz', 'aria-hidden': 'true' }),
          h('span', { class: 'topico__texto' }, t)),
        so(i < topicos.length - 1 ? '; ' : '.'),
      ]));
  }
  let classe = 'manchete';
  if (c.calmo) classe += ' manchete--calma';
  else if (!c.falha && texto.length > MANCHETE_MUITO_LONGA) classe += ' manchete--muito-longa';
  else if (!c.falha && texto.length > MANCHETE_LONGA) classe += ' manchete--longa';
  return h('h1', { class: classe, id: 'manchete', tabindex: '-1' }, texto);
}

// ------------------------------------------------------------------ domínios

function secaoDominios(c) {
  const ed = c.edicao;
  const alerta = ehObjeto(ed.alerta) ? ed.alerta : {};
  const doms = lista(alerta.dominios).filter((d) => ehObjeto(d) && ehId(d.id)); // domínio sem id não tem nome nem lugar
  const porId = new Map(doms.map((d) => [d.id, d]));
  const ordem = [...DOMINIOS.filter((id) => porId.has(id)), ...doms.map((d) => d.id).filter((id) => !DOMINIOS.includes(id))];
  return secao('dominios', termo(c.seq, T.secaoDominios, GLOSSARIO.dominios),
    !c.falha && ehTexto(alerta.motivo) ? h('p', { class: 'motivo' }, h('span', { class: 'rotulo' }, T.motivo), ' ', alerta.motivo) : null,
    ordem.length
      ? h('ul', { class: 'dominios' }, ordem.map((id) => linhaDominio(c, porId.get(id))))
      : h('p', { class: 'nota' }, '—'));
}

/**
 * Um domínio: a luz com o número, o nome e, se o nível mudou, de onde veio. Fechado, é uma linha; o
 * toque abre o que chega ao Brasil, o que pesou e o próximo sinal. O nome do nível fica só no alto.
 */
function linhaDominio(c, d) {
  const info = infoDominio(c.regua, d.id);
  const n = d.nivel;
  const valido = nivelValido(n);
  const nivelAntes = c.anterior?.niveis?.[d.id];
  const mudou = nivelValido(nivelAntes) && valido && nivelAntes !== n && !c.falha;
  const gatilhos = c.falha ? [] : lista(d.gatilhos).filter(ehObjeto);
  const semPreco = lista(d.sem_preco).filter(ehTexto);
  const mantido = !gatilhos.length && valido && n > 1 && ehData(d.desde) && d.desde < c.edicao.data && !c.falha;
  const elementoId = ehId(d.id) ? `dominio-${d.id}` : null;
  const notas = juntar([
    mantido ? termo(c.seq, T.mantidoDesde(dataCurta(d.desde)), GLOSSARIO.mantido) : null,
    semPreco.length ? [termo(c.seq, T.semPrecoDe, GLOSSARIO.sem_preco), ' ',
      semPreco.map((id) => nomeDoIndicador(c.edicao, c.catalogo, id)).join(', ')] : null,
  ]);
  return h('li', { class: `dominio dominio--n${valido ? n : 0}`, id: elementoId },
    h('details', { class: 'dominio__dobra' },
      h('summary', { class: 'dominio__resumo' }, h('span', { class: 'dominio__cabeca' },
        h('span', { class: 'dominio__luz' },
          valido ? [so('Nível '), h('span', { class: 'selo__num' }, String(n)), so(` de 5, ${rotuloDoNivel(c.regua, n)}: `)] : '—'),
        h('span', { class: 'dominio__nome' }, info.nome),
        mudou ? ' ' : null,
        mudou ? h('span', { class: `dominio__mov dominio__mov--${n > nivelAntes ? 'sobe' : 'desce'}` },
          icone(n > nivelAntes ? 'sobe' : 'desce', 'ic ic--tendencia'), h('span', { class: 'dominio__era' }, T.era(nivelAntes))) : null)),
      h('div', { class: 'dominio__corpo' },
        info.explica ? h('p', { class: 'dominio__explica' }, info.explica) : null,
        ehTexto(d.leitura) ? [h('h3', { class: 'rotulo' }, T.leitura), h('p', { class: 'dominio__leitura' }, d.leitura)] : null,
        gatilhos.length ? [
          h('h3', { class: 'rotulo' }, termo(c.seq, T.oQuePesou, GLOSSARIO.gatilho)),
          h('ul', { class: 'gatilhos' }, gatilhos.map((g) => linhaGatilho(c, g))),
        ] : null,
        ehTexto(d.vigiar) ? [h('h3', { class: 'rotulo' }, termo(c.seq, T.proximoSinal, GLOSSARIO.proximo_sinal)),
          h('p', { class: 'dominio__vigiar' }, d.vigiar)] : null,
        notas.length ? h('p', { class: 'dominio__notas' }, notas) : null)));
}

function linhaGatilho(c, g) {
  const ed = c.edicao;
  let ref = null;
  if (ehId(g.ref)) {
    const item = [...lista(ed.principais), ...lista(ed.radar)].find((i) => i?.id === g.ref);
    const ind = lista(ed.indicadores).find((i) => i?.id === g.ref);
    if (item) {
      const num = g.ref.slice(1);
      ref = linkInterno(rotaDaEdicao(ed.data, g.ref), g.ref.startsWith('p') ? T.verNoticia(num) : T.verRadar(num));
    } else if (ind) {
      ref = linkInterno(rotaDaEdicao(ed.data, g.ref), T.verIndicador(nomeDoIndicador(ed, c.catalogo, g.ref)));
    } else {
      ref = h('span', { class: 'mono' }, g.ref);
    }
  }
  return h('li', { class: 'gatilho' },
    h('span', { class: 'gatilho__texto' }, ehTexto(g.texto) ? g.texto : ''),
    g.excecao === true ? [' ', termo(c.seq, T.excecao, GLOSSARIO.excecao, 'etiqueta')] : null,
    g.alivio === true ? [' ', termo(c.seq, T.alivio, GLOSSARIO.alivio, 'etiqueta')] : null,
    ref ? [' ', h('span', { class: 'gatilho__ref' }, ref)] : null);
}

// ------------------------------------------------------------------ indicadores

function secaoIndicadores(c) {
  const ed = c.edicao;
  const inds = lista(ed.indicadores).filter(ehObjeto);
  if (!inds.length) return secao('indicadores', T.secaoIndicadores, h('p', { class: 'nota' }, T.nenhumIndicador));
  const comValor = inds.filter((i) => typeof i.valor === 'number' && Number.isFinite(i.valor));
  if (!comValor.length) {
    return secao('indicadores', T.secaoIndicadores,
      h('p', { class: 'nota' }, termo(c.seq, T.nenhumPreco, GLOSSARIO.sem_preco)),
      h('details', { class: 'dobra-simples' },
        h('summary', null, T.quaisFaltaram, ` (${inds.length})`),
        h('ul', { class: 'lista-simples' }, inds.map((i) => h('li', { id: ehId(i.id) ? `indicador-${i.id}` : null },
          ehTexto(i.nome) ? i.nome : String(i.id ?? ''),
          ehObjeto(i.fonte) && ehTexto(i.fonte.nome) ? h('span', { class: 'apagado' }, `${SEP}${T.fontePrevista} ${i.fonte.nome}`) : null)))));
  }
  const comGatilho = indicadoresComGatilho(ed);
  return secao('indicadores', T.secaoIndicadores,
    h('ul', { class: 'indicadores' }, inds.map((i) => fichaIndicador(c, i, comGatilho.has(i.id)))));
}

/**
 * A variação: a cor fica na seta (quente quando sobe, fria quando desce), e o número fica na cor do
 * texto. Subir não é bom nem ruim por si: a cor diz o sentido, não o juízo.
 */
function variacao(valor, rotuloTexto) {
  const t = formataVariacao(valor);
  if (!t) return null;
  const s = sentidoDaVariacao(valor);
  return h('span', { class: `ind__var-item ind__var-item--${s}` },
    s !== 'igual' ? icone(s === 'sobe' ? 'sobe' : 'desce', 'ic ic--mini') : null,
    h('span', { class: 'mono' }, t), ' ', rotuloTexto);
}

/**
 * O fio da ficha: a variação de 7 dias desenhada a partir do meio, para a direita quando sobe e para
 * a esquerda quando desce. Enche com 10%, que é o limiar mais alto da tabela de critérios. Ao lado, o
 * prazo ("7 dias"), porque a luz do alto da ficha é a do dia. Repete o número escrito logo acima, e o
 * leitor de tela não o lê.
 */
function fioDaVariacao(valor) {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return null;
  const s = sentidoDaVariacao(valor);
  return h('span', { class: 'ind__prazo', 'aria-hidden': 'true' },
    h('span', { class: `ind__fio ind__fio--${s} ind__fio--p${passoDaVariacao(valor)}` }, h('span', { class: 'ind__fio-luz' })),
    h('span', { class: 'ind__prazo-nome' }, T.seteDias));
}

/**
 * Número grande, em mono como pede a Estética: o ponto e a vírgula chegam mais perto dos algarismos,
 * porque na letra mono cada sinal ocupa a casa inteira e fica com um vão em volta ("71 , 20").
 */
function numeroGrande(texto) {
  return String(texto).split(/([.,])/).filter(Boolean)
    .map((p) => (p === '.' || p === ',' ? h('span', { class: 'num__sep' }, p) : p));
}

function fichaIndicador(c, i, ehGatilho) {
  const temValor = typeof i.valor === 'number' && Number.isFinite(i.valor);
  const casas = casasDoIndicador(c.catalogo, i.id);
  const dom = ehTexto(i.dominio) ? infoDominio(c.regua, i.dominio).nome : null;
  const fonteNome = ehObjeto(i.fonte) && ehTexto(i.fonte.nome) ? i.fonte.nome : null;
  const classes = ['ind', temValor ? `ind--${sentidoDaVariacao(i.variacao_pct)}` : 'ind--sem-dado', ehGatilho ? 'ind--pesou' : null];
  return h('li', { class: classes.filter(Boolean).join(' '), id: ehId(i.id) ? `indicador-${i.id}` : null, tabindex: '-1' },
    h('p', { class: 'ind__nome' }, ehTexto(i.nome) ? i.nome : String(i.id ?? '')),
    temValor
      ? h('p', { class: 'ind__valor' }, h('span', { class: 'ind__numero' }, numeroGrande(formataNumero(i.valor, casas))),
        ehTexto(i.unidade) ? h('span', { class: 'ind__unidade' }, ` ${unidadeInteira(i.unidade)}`) : null)
      : h('p', { class: 'ind__valor ind__valor--sem' }, termo(c.seq, T.semDado, GLOSSARIO.sem_preco)),
    temValor && (formataVariacao(i.variacao_pct) || formataVariacao(i.variacao_7d_pct))
      ? h('p', { class: 'ind__var' }, variacao(i.variacao_pct, T.noDia), variacao(i.variacao_7d_pct, T.emSeteDias)) : null,
    temValor ? fioDaVariacao(i.variacao_7d_pct) : null,
    h('p', { class: 'ind__meta' }, juntar([
      dom ? h('span', null, dom) : null,
      temValor && i.defasado === true && ehData(i.data) ? termo(c.seq, T.deData(dataCurta(i.data)), GLOSSARIO.defasado) : null,
      ehGatilho ? termo(c.seq, T.gatilhoDePreco, GLOSSARIO.gatilho) : null,
    ])),
    fonteNome ? h('p', { class: 'ind__fonte' },
      temValor ? [T.fonte, ' ', linkExterno(i.fonte.url, fonteNome)] : [T.fontePrevista, ' ', fonteNome]) : null);
}

// ------------------------------------------------------------------ notícias

function secaoPrincipais(c) {
  const ps = lista(c.edicao.principais).filter(ehObjeto);
  const titulo = T.secaoPrincipais;
  if (!ps.length) return secao('principais', titulo, h('p', { class: 'nota' }, T.semPrincipais));
  if (c.calmo) {
    return secao('principais', titulo,
      h('ol', { class: 'curtas' }, ps.map((p) => h('li', { class: 'curtas__item', id: ehId(p.id) ? `item-${p.id}` : null },
        h('details', { class: classesDaNoticia(p, 'noticia--curta') },
          linhaCurta(p),
          h('div', { class: 'noticia__corpo' }, metaNoticia(c, p, { inteira: true }),
            corpoNoticia(c, p, { comFato: true, principal: true, rotulo: 'h3' })))))));
  }
  return secao('principais', titulo,
    h('ol', { class: 'principais' }, ps.map((p, i) => h('li', { class: 'principais__item' },
      h('article', {
        class: classesDaNoticia(p, i === 0 ? 'noticia--abre' : null), id: ehId(p.id) ? `item-${p.id}` : null,
        'aria-labelledby': ehId(p.id) ? `titulo-${p.id}` : null,
      },
        h('p', { class: 'noticia__num', 'aria-hidden': 'true' }, String(i + 1).padStart(2, '0')),
        metaNoticia(c, p),
        h('h3', { class: 'noticia__titulo', id: ehId(p.id) ? `titulo-${p.id}` : null, tabindex: '-1' }, ehTexto(p.titulo) ? p.titulo : '—'),
        ehTexto(p.fato) ? h('p', { class: 'noticia__fato' }, p.fato) : null,
        ehTexto(p.no_brasil) ? h('p', { class: 'noticia__brasil' }, h('span', { class: 'rotulo' }, T.noBrasil), ' ', p.no_brasil) : null,
        h('details', { class: 'noticia__mais' },
          h('summary', null, T.lerNoticia),
          h('div', { class: 'noticia__corpo' }, corpoNoticia(c, p, { comFato: false, comBrasil: false, comDominios: true, principal: true }))))))));
}

function classeConfianca(v) {
  return ['alta', 'media', 'baixa'].includes(v) ? `conf-${v}` : 'conf-media';
}

function classesDaNoticia(it, extra) {
  return ['noticia', extra, classeConfianca(it.confianca), ehBoa(it) ? 'noticia--boa' : null].filter(Boolean).join(' ');
}

/** A notícia numa linha: categoria e título. Nada clicável dentro da linha, que é o botão da dobra. */
function linhaCurta(it) {
  return h('summary', { class: 'curtas__linha' }, etiquetaCategoria(it.categoria), ' ',
    ehBoa(it) ? [etiquetaBoa(null), ' '] : null,
    h('span', { class: 'curtas__titulo', id: ehId(it.id) ? `titulo-${it.id}` : null }, ehTexto(it.titulo) ? it.titulo : '—'));
}

function dominiosDaNoticia(c, it) {
  const doms = lista(it.dominios).filter(ehTexto);
  if (!doms.length) return null;
  return h('span', { class: 'noticia__doms' }, T.pesaEm, ' ', doms.map((d, i) => [i ? ', ' : '',
    ehId(d) ? linkInterno(rotaDaEdicao(c.edicao.data, d), infoDominio(c.regua, d).nome.toLowerCase()) : d]));
}

/** A linha de cima da notícia: categoria, confiança e as marcas. `inteira` traz também os domínios. */
function metaNoticia(c, it, { inteira = false } = {}) {
  const cont = ehTexto(it.continuacao_de) ? /^(\d{4}-\d{2}-\d{2})\/([pr]\d{1,2})$/.exec(it.continuacao_de) : null;
  return h('p', { class: 'noticia__meta' },
    etiquetaCategoria(it.categoria),
    ehBoa(it) ? [' ', etiquetaBoa(c.seq)] : null,
    ' ', etiquetaConfianca(c.seq, it.confianca),
    it.conflito_de_interesse === true ? [' ', termo(c.seq, T.conflitoRotulo, GLOSSARIO.conflito, 'etiqueta etiqueta--conflito')] : null,
    inteira ? [' ', dominiosDaNoticia(c, it)] : null,
    cont && ehData(cont[1]) ? [' ', h('span', { class: 'noticia__cont' },
      termo(c.seq, T.continuacaoDe(dataCurta(cont[1])), GLOSSARIO.continuacao), ' ',
      linkInterno(rotaDaEdicao(cont[1], cont[2]), 'ler a anterior'))] : null);
}

/**
 * O miolo da notícia. `principal` traz as perguntas; `rotulo` é o degrau dos subtítulos: `h4` sob o
 * título `h3` do cartão, `h3` nas notícias de uma linha, que ficam direto sob o `h2` da seção.
 */
function corpoNoticia(c, it, { comFato, comBrasil = true, comDominios = false, principal = false, rotulo: hx = 'h4' }) {
  const naoConf = lista(it.nao_confirmado).filter(ehTexto);
  const pratica = lista(it.na_pratica).filter(ehTexto);
  const vigiar = lista(it.vigiar).filter(ehTexto);
  const fontes = lista(it.fontes).filter(ehObjeto);
  const doms = comDominios ? dominiosDaNoticia(c, it) : null;
  return [
    it.conflito_de_interesse === true ? h('p', { class: 'aviso-conflito' }, icone('aviso', 'ic ic--mini'), T.conflitoAviso) : null,
    comFato && ehTexto(it.fato) ? h('p', { class: 'noticia__fato' }, it.fato) : null,
    naoConf.length ? [h(hx, { class: 'rotulo' }, termo(c.seq, T.naoConfirmado, GLOSSARIO.nao_confirmado)),
      h('ul', { class: 'lista-simples nao-confirmado' }, naoConf.map((t) => h('li', null, t)))] : null,
    ehTexto(it.realmente) ? [h(hx, { class: 'rotulo' }, T.realmente), h('p', { class: 'leitura' }, it.realmente)] : null,
    pratica.length ? [h(hx, { class: 'rotulo' }, T.naPratica), h('ul', { class: 'lista-simples' }, pratica.map((t) => h('li', null, t)))] : null,
    comBrasil && ehTexto(it.no_brasil) ? [h(hx, { class: 'rotulo' }, T.noBrasil), h('p', { class: 'no-brasil' }, it.no_brasil)] : null,
    principal && vigiar.length ? [h(hx, { class: 'rotulo' }, T.vigiarItem), listaPerguntas(c, vigiar)] : null,
    fontes.length ? [h(hx, { class: 'rotulo' }, T.fontes(fontes.length)),
      h('ul', { class: 'fontes' }, fontes.map((f) => linhaFonte(c, f)))] : null,
    doms ? h('p', { class: 'noticia__pe' }, doms) : null,
  ];
}

function listaPerguntas(c, perguntas) {
  return h('ol', { class: 'perguntas' }, perguntas.map((q, i) => h('li', { class: i === 0 ? 'pergunta pergunta--chave' : 'pergunta' },
    i === 0 ? [termo(c.seq, T.perguntaChave, GLOSSARIO.pergunta_chave, 'etiqueta'), ' '] : null,
    q)));
}

function linhaFonte(c, f) {
  const quem = quemPublicou(f, c.veiculosMapa);
  return h('li', { class: 'fonte' },
    h('span', { class: 'fonte__quem' }, quem.nome),
    f.primaria === true ? [' ', termo(c.seq, T.fontePrimaria, GLOSSARIO.fonte_primaria, 'etiqueta')] : null,
    h('span', { class: 'fonte__titulo', translate: 'no', lang: quem.lang },
      linkExterno(f.url, ehTexto(f.titulo) ? f.titulo : (siteDe(f.url) ?? 'link'))),
    ehData(f.publicado_em) ? h('span', { class: 'fonte__data' }, T.publicadaEm(dataCurta(f.publicado_em))) : null);
}

// ------------------------------------------------------------------ o que vigiar

function secaoVigiar(c) {
  const ed = c.edicao;
  const doms = lista(ed.alerta?.dominios).filter((d) => ehObjeto(d) && ehTexto(d.vigiar));
  const ordenados = [...DOMINIOS.map((id) => doms.find((d) => d.id === id)).filter(Boolean),
    ...doms.filter((d) => !DOMINIOS.includes(d.id))];
  const ps = lista(ed.principais).filter((p) => ehObjeto(p) && lista(p.vigiar).some(ehTexto));
  const resp = lista(ed.respostas).filter(ehObjeto);
  const partes = [];
  if (ordenados.length) {
    partes.push(h('h3', { class: 'subtitulo' }, termo(c.seq, T.sinaisPorDominio, GLOSSARIO.proximo_sinal)),
      h('ul', { class: 'sinais' }, ordenados.map((d) => h('li', null,
        ehId(d.id) ? linkInterno(rotaDaEdicao(ed.data, d.id), infoDominio(c.regua, d.id).nome, 'sinais__dom') : h('span', { class: 'sinais__dom' }, String(d.id)),
        ' ', d.vigiar))));
  }
  if (ps.length) {
    partes.push(h('h3', { class: 'subtitulo' }, T.perguntasDoDia),
      h('ul', { class: 'perguntas-do-dia' }, ps.map((p) => {
        const num = String(p.id ?? '').replace(/^p/, '');
        return h('li', null,
          ehId(p.id) ? linkInterno(rotaDaEdicao(ed.data, p.id), `${T.perguntaDaNoticia(num)}: ${ehTexto(p.titulo) ? p.titulo : ''}`, 'perguntas-do-dia__noticia') : null,
          listaPerguntas(c, lista(p.vigiar).filter(ehTexto)));
      })));
  }
  partes.push(h('h3', { class: 'subtitulo' }, termo(c.seq, T.respostas, GLOSSARIO.resposta)),
    resp.length ? h('ul', { class: 'respostas' }, resp.map((r) => linhaResposta(c, r))) : h('p', { class: 'nota' }, T.nenhumaResposta));
  if (!ordenados.length && !ps.length && !resp.length) return secao('vigiar', T.secaoVigiar, h('p', { class: 'nota' }, T.nadaAVigiar));
  return secao('vigiar', T.secaoVigiar, partes);
}

function linhaResposta(c, r) {
  const num = String(r.item ?? '').replace(/^p/, '');
  const resposta = rotulo(ROTULOS.resposta, r.resposta);
  return h('li', { class: 'resposta' },
    h('p', { class: 'resposta__pergunta' }, h('span', { class: 'etiqueta etiqueta--resposta' }, resposta), ' ', ehTexto(r.pergunta) ? r.pergunta : ''),
    ehTexto(r.texto) ? h('p', { class: 'resposta__texto' }, r.texto) : null,
    h('p', { class: 'resposta__links' },
      urlSegura(r.url) ? [linkExterno(r.url, 'fonte'), SEP] : null,
      ehData(r.edicao) && ehId(r.item) ? linkInterno(rotaDaEdicao(r.edicao, r.item), T.perguntadoEm(dataCurta(r.edicao), num)) : null));
}

// ------------------------------------------------------------------ radar

function secaoRadar(c) {
  const rs = lista(c.edicao.radar).filter(ehObjeto);
  const intro = h('p', { class: 'secao__intro' }, termo(c.seq, 'O que é o radar', GLOSSARIO.radar));
  if (!rs.length) return secao('radar', T.secaoRadar, h('p', { class: 'nota' }, T.radarVazio));
  return secao('radar', T.secaoRadar, intro,
    h('ul', { class: 'radar' }, rs.map((r) => h('li', { class: 'radar__item', id: ehId(r.id) ? `item-${r.id}` : null },
      h('details', { class: classesDaNoticia(r, 'noticia--radar') },
        linhaCurta(r),
        h('div', { class: 'noticia__corpo' }, metaNoticia(c, r, { inteira: true }), corpoNoticia(c, r, { comFato: true, rotulo: 'h3' })))))));
}

// ------------------------------------------------------------------ errata

function secaoErrata(c) {
  const errata = lista(c.edicao.errata).filter(ehObjeto);
  if (!errata.length) return null;
  return secao('errata', T.secaoErrata,
    h('p', { class: 'secao__intro' }, termo(c.seq, 'O que é errata', GLOSSARIO.errata)),
    h('ul', { class: 'errata' }, errata.map((e) => {
      const item = ehId(e.item) ? e.item : null;
      const nomeItem = item ? (item.startsWith('p') ? `notícia ${item.slice(1)}` : `radar ${item.slice(1)}`) : null;
      const onde = ehData(e.edicao)
        ? linkInterno(rotaDaEdicao(e.edicao, item), item ? T.edicaoItem(dataCurta(e.edicao), nomeItem) : T.edicaoInteira(dataCurta(e.edicao)))
        : String(e.edicao ?? '');
      return h('li', { class: 'errata__item' },
        h('p', { class: 'errata__onde' }, onde),
        ehTexto(e.erro) ? h('p', null, h('span', { class: 'rotulo' }, T.estavaErrado), ' ', e.erro) : null,
        ehTexto(e.correcao) ? h('p', null, h('span', { class: 'rotulo' }, T.oCerto), ' ', e.correcao) : null,
        urlSegura(e.url) ? h('p', null, linkExterno(e.url, T.fonteDaCorrecao)) : null);
    })));
}

// ------------------------------------------------------------------ bastidores

function secaoBastidores(c) {
  const b = ehObjeto(c.edicao.bastidores) ? c.edicao.bastidores : null;
  if (!b) return null;
  const numeros = ['veiculos_consultados', 'paginas_lidas', 'buscas', 'minutos'].every((k) => Number.isInteger(b[k]));
  return secao('bastidores', T.secaoBastidores,
    !c.falha && b.modo ? h('p', null, rotulo(ROTULOS.modo, b.modo)) : null,
    !c.falha && numeros ? h('p', { class: 'apagado' }, T.numeros(b)) : null,
    !c.falha && Number.isInteger(b.injecoes_ignoradas) && b.injecoes_ignoradas > 0 ? h('p', { class: 'apagado' }, T.injecoes(b.injecoes_ignoradas)) : null,
    ehTexto(b.limites) ? [h('h3', { class: 'rotulo' }, T.limites), h('p', { class: 'leitura' }, b.limites)] : null);
}

// ------------------------------------------------------------------ pé da edição

function pe(c) {
  const ed = c.edicao;
  const viz = vizinhas(c.indice, ed.data);
  const texto = c.entrada ? caminhoDaEdicao(c.entrada, 'md') : null;
  return h('nav', { class: 'pe-edicao', 'aria-label': T.outrasEdicoes },
    h('p', { class: 'pe-edicao__vizinhas' },
      viz.antes ? linkInterno(rotaDaEdicao(viz.antes.data), T.anterior(dataCurta(viz.antes.data)), 'portal portal--pequeno') : null,
      viz.depois ? linkInterno(rotaDaEdicao(viz.depois.data), T.seguinte(dataCurta(viz.depois.data)), 'portal portal--pequeno') : null,
      linkInterno('#/arquivo', T.arquivo, 'portal portal--pequeno')),
    h('p', { class: 'pe-edicao__links' },
      texto ? h('a', { href: texto, target: '_blank', rel: 'noopener noreferrer' }, T.emTexto) : null,
      texto ? SEP : null,
      h('a', { href: 'feed.xml', target: '_blank', rel: 'noopener noreferrer' }, T.feed)));
}

// ---------------------------------------------------------------------------------------------
// Arquivo
// ---------------------------------------------------------------------------------------------

export function vistaArquivo(contexto) {
  const seq = contexto.seq ?? contador();
  const todas = entradas(contexto.indice);
  const recente = maisRecente(contexto.indice);
  const meses = new Map();
  for (const e of todas) {
    const chave = e.data.slice(0, 7);
    if (!meses.has(chave)) meses.set(chave, []);
    meses.get(chave).push(e);
  }
  const atualizado = lerDataHora(contexto.indice?.atualizado_em);
  let linhaAtualizado = null;
  if (atualizado) {
    const p = noFuso(atualizado);
    linhaAtualizado = h('p', { class: 'apagado' }, T.indiceAtualizado(dataLonga(p.data), horaCurta(p.hora, p.minuto)));
  }
  return h('article', { class: 'arquivo', 'aria-labelledby': 'manchete' },
    h('h1', { class: 'manchete manchete--vista', id: 'manchete', tabindex: '-1' }, T.arquivo),
    lista(contexto.avisosExtras).length ? h('div', { class: 'avisos' }, contexto.avisosExtras.map((t) => aviso('info', h('p', null, t)))) : null,
    secao('historico', T.historicoTitulo, fita(seq, contexto.regua, contexto.indice, recente?.data)),
    secao('edicoes', T.edicoes,
      todas.length ? h('p', { class: 'secao__intro' }, T.estadosDaEdicao, ' ', juntar([
        termo(seq, rotulo(ROTULOS.estado, 'completa'), GLOSSARIO.estado_completa),
        termo(seq, rotulo(ROTULOS.estado, 'reduzida'), GLOSSARIO.estado_reduzida),
        termo(seq, rotulo(ROTULOS.estado, 'falha'), GLOSSARIO.estado_falha),
        termo(seq, T.exemplo, GLOSSARIO.estado_exemplo),
      ])) : null,
      todas.length
        ? [...meses.entries()].map(([chave, es]) => h('section', { class: 'mes', 'aria-labelledby': `mes-${chave}` },
          h('h3', { class: 'mes__titulo', id: `mes-${chave}` }, mesPorExtenso(`${chave}-01`)),
          h('ol', { class: 'lista-edicoes' }, es.map((e) => linhaArquivo(seq, contexto, e)))))
        : h('p', { class: 'nota' }, T.nenhumaEdicao)),
    linhaAtualizado);
}

function linhaArquivo(seq, contexto, e) {
  const regua = contexto.regua;
  const falha = ehFalha(e);
  return h('li', { class: `linha-edicao${falha ? ' linha-edicao--falha' : ''}` },
    h('a', { class: 'linha-edicao__link', href: rotaDaEdicao(e.data) },
      h('span', { class: 'linha-edicao__data' }, h('time', { datetime: e.data }, `${diaDaSemana(e.data).replace('-feira', '')}, ${dataCurta(e.data)}`)),
      h('span', { class: 'linha-edicao__nivel' }, nivelValido(e.nivel) && !falha
        ? h('span', { class: `selo selo--n${e.nivel}` }, icone(`nivel-${e.nivel}`, 'ic ic--nivel'), so('Nível '),
          h('span', { class: 'selo__num' }, String(e.nivel)), so(' de 5,'), ' ', h('span', { class: 'selo__rotulo' }, rotuloDoNivel(regua, e.nivel)))
        : '—'),
      h('span', { class: 'linha-edicao__resumo' },
        falha ? h('span', { class: 'etiqueta' }, rotulo(ROTULOS.estado, 'falha')) : null,
        e.estado === 'reduzida' ? h('span', { class: 'etiqueta' }, rotulo(ROTULOS.estado, 'reduzida')) : null,
        ehExemplo(e) ? h('span', { class: 'etiqueta' }, T.exemplo) : null,
        ' ', resumoSemMarca(e))),
    lista(e.corrigida_em).filter(ehData).length
      ? h('p', { class: 'linha-edicao__corrigida' }, T.corrigidaEm(lista(e.corrigida_em).filter(ehData).map(dataCurta).join(', ')))
      : null);
}

/**
 * A fita do nível geral nos últimos 30 dias: uma coluna por dia, altura pelo nível, sem cor de nível
 * (a altura já diz). É feita de HTML e CSS, e não de SVG, para a letra dos eixos ter o tamanho do
 * texto em qualquer largura de tela. O leitor de tela fica com a legenda e a tabela gêmea.
 */
export function fita(seq, regua, indice, ate) {
  const dias = historico(indice, ate);
  const comNivel = dias.filter((e) => nivelValido(e.nivel) && !ehFalha(e));
  if (comNivel.length < 2) return h('p', { class: 'nota' }, T.historicoPoucas);
  const primeiroDia = somaDias(ate, -(DIAS_DE_HISTORICO - 1));
  const porData = new Map(dias.map((e) => [e.data, e]));
  const colunas = [];
  for (let k = 0; k < DIAS_DE_HISTORICO; k++) {
    const data = somaDias(primeiroDia, k);
    const e = porData.get(data);
    if (!e) {
      colunas.push(h('li', { class: 'fita__dia' }));
    } else if (ehFalha(e) || !nivelValido(e.nivel)) {
      colunas.push(h('li', { class: 'fita__dia', title: `${dataCurta(data)}: sem edição` },
        h('span', { class: 'fita__barra fita__barra--falha' })));
    } else {
      colunas.push(h('li', { class: 'fita__dia', title: `${dataCurta(data)}: nível ${e.nivel}, ${rotuloDoNivel(regua, e.nivel)}` },
        h('span', { class: `fita__barra fita__barra--${e.nivel}${data === ate ? ' fita__barra--ultima' : ''}` })));
    }
  }
  const niveis = comNivel.map((e) => e.nivel);
  const ultimo = comNivel[comNivel.length - 1];
  const resumo = `Nível geral de ${dataCurta(dias[0].data)} a ${dataCurta(ate)}: entre ${Math.min(...niveis)} e ${Math.max(...niveis)}; em ${dataCurta(ultimo.data)}, ${ultimo.nivel}.`;
  return h('figure', { class: 'fita' },
    h('div', { class: 'fita__quadro', 'aria-hidden': 'true' },
      h('ol', { class: 'fita__eixo-y' }, [5, 4, 3, 2, 1].map((n) => h('li', null, String(n)))),
      h('ol', { class: 'fita__dias' }, colunas),
      h('p', { class: 'fita__eixo-x' }, h('span', null, dataCurta(primeiroDia)), h('span', null, dataCurta(ate)))),
    h('figcaption', { class: 'apagado' }, resumo),
    h('details', { class: 'dobra-simples' },
      h('summary', null, T.verTabela),
      h('table', { class: 'tabela' },
        h('caption', { class: 'so-leitor' }, T.historicoTitulo),
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, T.tabelaData), h('th', { scope: 'col' }, T.tabelaNivel), h('th', { scope: 'col' }, T.tabelaEstado))),
        h('tbody', null, [...dias].reverse().map((e) => h('tr', null,
          h('td', null, tempo(e.data, dataLonga(e.data))),
          h('td', null, nivelValido(e.nivel) && !ehFalha(e) ? `${e.nivel} ${rotuloDoNivel(regua, e.nivel)}` : '—'),
          h('td', null, rotulo(ROTULOS.estado, e.estado))))))));
}

// ---------------------------------------------------------------------------------------------
// Como ler
// ---------------------------------------------------------------------------------------------

export function vistaComoLer(contexto) {
  const seq = contexto.seq ?? contador();
  const regua = contexto.regua;
  const catalogo = contexto.catalogo;
  const niveis = [1, 2, 3, 4, 5];
  return h('article', { class: 'como-ler', 'aria-labelledby': 'manchete' },
    h('h1', { class: 'manchete manchete--vista', id: 'manchete', tabindex: '-1' }, T.comoLer),
    h('p', { class: 'lead' }, T.comoLerAbertura),

    secao('niveis', 'Os níveis de alerta',
      h('p', null, 'O nível vai de 1 a 5 e só muda com um fato ou um preço que cumpre a tabela de critérios: é o gatilho. O nível geral é o maior entre os domínios. Sem gatilho novo, o domínio se mantém por duas edições e depois desce um degrau por vez; dia sem dado de preço não entra nessa conta. Um nível 4 ou 5 também desce quando acaba o que o sustentava: é o alívio. Ameaça não é fato consumado.'),
      h('ol', { class: 'escala' }, niveis.map((n) => {
        const nv = lista(regua?.niveis_alerta).find((x) => x?.nivel === n);
        return h('li', { class: `escala__nivel selo--n${n}` },
          h('p', { class: 'escala__cabeca' }, icone(`nivel-${n}`, 'ic ic--nivel'), h('span', { class: 'selo__num' }, String(n)), ' ', h('span', { class: 'selo__rotulo' }, rotuloDoNivel(regua, n))),
          h('p', null, ehTexto(nv?.significado) ? nv.significado : NIVEIS_RESERVA[n]),
          ehTexto(nv?.prova_minima) ? h('p', { class: 'apagado' }, `O que prova: ${nv.prova_minima}`) : null);
      }))),

    secao('criterios', 'O que faz cada domínio subir',
      h('p', null, 'A tabela de critérios de cada domínio. Um critério cumprido é um gatilho.'),
      DOMINIOS.map((id) => tabelaDoDominio(seq, regua, id))),

    secao('numeros', 'De onde vem cada número',
      h('p', null, 'Os preços vêm de fontes públicas e gratuitas. Cada ficha da edição traz o link da fonte usada no dia. Número antigo aparece com a data; número que não veio aparece como "sem dado", com o nome da fonte prevista.'),
      lista(catalogo?.indicadores).length
        ? h('ul', { class: 'catalogo' }, lista(catalogo.indicadores).filter(ehObjeto).map((i) => h('li', { class: 'catalogo__item' },
          h('p', { class: 'catalogo__nome' }, ehTexto(i.nome) ? i.nome : String(i.id ?? ''),
            ehTexto(i.unidade) ? h('span', { class: 'apagado' }, `${SEP}${unidadeInteira(i.unidade)}`) : null,
            ehTexto(i.dominio) ? h('span', { class: 'apagado' }, `${SEP}${infoDominio(regua, i.dominio).nome}`) : null,
            ehTexto(i.frequencia) ? h('span', { class: 'apagado' }, `${SEP}${rotulo(ROTULOS.frequencia, i.frequencia)}`) : null),
          h('ul', { class: 'lista-simples' }, lista(i.fontes).filter(ehObjeto).map((f) => h('li', null,
            linkExterno(f.url, ehTexto(f.nome) ? f.nome : 'fonte'),
            ehTexto(f.nota) ? h('span', { class: 'apagado' }, `${SEP}${f.nota}`) : null))))))
        : h('p', { class: 'nota' }, 'O catálogo de indicadores não carregou.')),

    secao('feitura', 'Como a edição é feita',
      h('p', null, `Todo dia, às 18h de Brasília, uma rotina de IA (o ${AUTORIA.modelo}, ${AUTORIA.descricao}) lê as notícias do dia em veículos de vários lados, mede os preços e escreve a edição. Um programa calcula os níveis de alerta e confere a edição antes de publicar. Nenhuma pessoa revisa antes de sair.`),
      h('dl', { class: 'definicoes' },
        def('completa', GLOSSARIO.estado_completa),
        def('reduzida', GLOSSARIO.estado_reduzida),
        def('sem edição', GLOSSARIO.estado_falha),
        def('confiança alta', GLOSSARIO.confianca_alta),
        def('confiança média', GLOSSARIO.confianca_media),
        def('confiança baixa', GLOSSARIO.confianca_baixa))),

    secao('conflito', 'Conflito de interesse',
      h('p', null, `As edições são escritas pelo ${AUTORIA.modelo}, ${AUTORIA.descricao}. Empresas de IA aparecem nas notícias, e algumas são concorrentes de quem escreve. Por isso, toda notícia de IA, ou que envolve uma empresa de IA, leva a marca "conflito de interesse" e fica com a confiança no máximo em média. O programa liga a marca sozinho, e ninguém a desliga. Leia essas notícias com mais desconfiança e confira as fontes.`)),

    secao('limites', 'Limites',
      h('p', { class: 'aviso-fixo' }, T.naoERecomendacao),
      h('p', null, 'A IA pode errar. Edição publicada não muda: a correção sai na errata de uma edição seguinte, e a edição corrigida ganha um aviso. Quando vence a data de uma pergunta-chave, a edição do dia responde se a leitura se confirmou.'),
      h('p', null, 'O INFO não usa cookies, não tem rastreador e não carrega nada de fora: as letras vêm junto com o app. Para abrir sem rede, o aparelho guarda uma cópia das páginas e das edições lidas. Nada sobre você é guardado ou enviado.')),

    secao('glossario', 'Glossário',
      h('dl', { class: 'definicoes' },
        def('nível de alerta', GLOSSARIO.nivel),
        niveis.map((n) => def(`${n} ${rotuloDoNivel(regua, n)}`, explicaNivel(regua, n))),
        DOMINIOS.map((id) => def(infoDominio(regua, id).nome, infoDominio(regua, id).explica)),
        def('tendência', GLOSSARIO.tendencia),
        def('gatilho', GLOSSARIO.gatilho),
        def('próximo sinal', GLOSSARIO.proximo_sinal),
        def('exceção', GLOSSARIO.excecao),
        def('alívio', GLOSSARIO.alivio),
        def('mantido desde', GLOSSARIO.mantido),
        def('sem dado', GLOSSARIO.sem_preco),
        def('de DD/MM, num preço', GLOSSARIO.defasado),
        def('confiança', GLOSSARIO.confianca),
        def('não confirmado', GLOSSARIO.nao_confirmado),
        def('fonte primária', GLOSSARIO.fonte_primaria),
        def('pergunta-chave', GLOSSARIO.pergunta_chave),
        def('errata', GLOSSARIO.errata),
        def('conflito de interesse', GLOSSARIO.conflito),
        def('boa notícia', GLOSSARIO.boa_noticia),
        def('radar', GLOSSARIO.radar),
        def('arquivo', GLOSSARIO.arquivo))));
}

function def(termoTexto, explica) {
  return [h('dt', null, termoTexto), h('dd', null, explica ?? '—')];
}

function tabelaDoDominio(seq, regua, id) {
  const info = infoDominio(regua, id);
  const linhas = [2, 3, 4, 5].map((n) => {
    const cel = lista(regua?.niveis_alerta).find((x) => x?.nivel === n)?.criterios?.[id];
    const eventos = lista(cel?.eventos).filter(ehTexto);
    const precos = lista(cel?.precos).filter((p) => ehObjeto(p) && ehTexto(p.texto)).map((p) => p.texto);
    return h('tr', null,
      h('th', { scope: 'row' }, h('span', { class: `selo selo--n${n}` }, icone(`nivel-${n}`, 'ic ic--nivel'), h('span', { class: 'selo__num' }, String(n)), ' ', h('span', { class: 'selo__rotulo' }, rotuloDoNivel(regua, n)))),
      h('td', null, eventos.length || precos.length
        ? h('ul', { class: 'lista-simples' }, [...precos, ...eventos].map((t) => h('li', null, comTermos(seq, t))))
        : '—'));
  });
  return h('details', { class: 'dobra-simples criterios', id: `criterios-${id}` },
    h('summary', null, info.nome),
    info.descricao ? h('p', null, info.descricao) : null,
    info.canal ? h('p', null, h('span', { class: 'rotulo' }, 'Como chega ao Brasil'), ' ', info.canal) : null,
    lista(regua?.niveis_alerta).length
      ? h('table', { class: 'tabela' },
        h('caption', { class: 'so-leitor' }, `Critérios de ${info.nome}`),
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Nível'), h('th', { scope: 'col' }, 'O que faz o nível chegar aqui'))),
        h('tbody', null, linhas))
      : h('p', { class: 'nota' }, T.reguaFaltou));
}

// ---------------------------------------------------------------------------------------------
// Estados da página
// ---------------------------------------------------------------------------------------------

export function vistaMensagem(titulo, texto, { tentar = false, links = [] } = {}) {
  return h('article', { class: 'mensagem', 'aria-labelledby': 'manchete' },
    h('h1', { class: 'manchete manchete--vista', id: 'manchete', tabindex: '-1' }, titulo),
    texto ? h('p', null, texto) : null,
    tentar ? h('p', null, h('button', { type: 'button', class: 'botao botao--portal', 'data-acao': 'tentar-de-novo' }, T.tentarDeNovo)) : null,
    links.length ? h('p', null, links.map(([href, t], i) => [i ? SEP : '', linkInterno(href, t)])) : null);
}

/** O título da aba do navegador. */
export function tituloDaAba(vista, edicao, regua) {
  if (vista === 'arquivo') return `${MARCA} · ${T.arquivo}`;
  if (vista === 'como-ler') return `${MARCA} · ${T.comoLer}`;
  if (!edicao) return MARCA;
  const prefixo = ehExemplo(edicao) ? '[EXEMPLO] ' : '';
  if (ehFalha(edicao)) return `${prefixo}${MARCA} · ${dataCurta(edicao.data)} · sem edição`;
  const n = edicao.alerta?.nivel;
  return `${prefixo}${MARCA} · ${dataCurta(edicao.data)} · nível ${nivelValido(n) ? n : '—'} ${nivelValido(n) ? rotuloDoNivel(regua, n) : ''}`.trim();
}

export { textoDe };

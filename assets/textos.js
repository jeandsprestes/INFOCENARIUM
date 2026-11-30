// INFO · textos.js
// Todo texto fixo que o leitor vê. Regras do dono, conferidas pelos testes:
// - informar sem neura: nenhum ponto de exclamação, nada de "urgente", "corra", "imediatamente"
//   nem "alerta máximo";
// - cada termo técnico tem explicação de uma frase só, em até 15 palavras, no português do Brasil.
// Quando a régua (dados/regua.json) já explica um termo, vale a explicação da régua (nucleo.js,
// explicacaoCurta); as daqui são a reserva para quando a régua não vier.

/** Quem escreve as edições. Se a rotina trocar de modelo, troque só aqui. */
export const AUTORIA = {
  modelo: 'GLM-5.4',
  empresa: 'Z.ai',
  descricao: 'modelo de inteligência artificial da Z.ai, empresa chinesa',
};

export const MARCA = 'INFO';

/** Explicações dos termos técnicos: uma frase, até 15 palavras. */
export const GLOSSARIO = {
  nivel: 'De 1 a 5: quanto o mundo de hoje pode mexer na sua rotina.',
  nivel_geral: 'O maior nível entre os domínios.',
  dominios: 'As áreas por onde o mundo chega ao seu dia a dia.',
  tendencia: 'Compara o nível de hoje com o da edição anterior.',
  tendencia_primeira: 'Primeira edição: ainda não há com o que comparar.',
  confianca: 'Quanto as fontes lidas confirmam o fato: alta, média ou baixa.',
  confianca_alta: 'Fontes de lados opostos e uma fonte forte confirmam o fato.',
  confianca_media: 'Duas fontes independentes, ou uma fonte forte, confirmam o fato.',
  confianca_baixa: 'Uma fonte só, sem documento oficial: leia com cautela.',
  nao_confirmado: 'Versão de uma das partes que ninguém de fora confirmou ainda.',
  fonte_primaria: 'Documento da própria origem: lei, comunicado oficial ou dado de mercado.',
  pergunta_chave: 'A pergunta que derruba esta leitura; o INFO responde quando a data vencer.',
  gatilho: 'Fato ou preço da tabela de critérios que faz um nível subir.',
  proximo_sinal: 'O que faria o nível deste domínio mudar.',
  excecao: 'Fato fora da tabela, tratado como equivalente a este nível.',
  alivio: 'Acabou o que sustentava o nível alto, por isso ele desce um degrau.',
  mantido: 'Sem sinal novo, o nível se mantém e desce depois de duas edições calmas.',
  sem_preco: 'O INFO não conseguiu medir este preço nesta edição.',
  defasado: 'Número antigo: a fonte ainda não trouxe a cotação do dia.',
  errata: 'Correção de um erro publicado numa edição anterior.',
  corrigida: 'Uma edição posterior corrigiu algo publicado aqui.',
  conflito: 'O INFO é escrito por IA, e empresas de IA podem ser parte aqui.',
  estado_completa: 'Edição normal: três notícias principais e o radar do dia.',
  estado_reduzida: 'Menos notícias que o normal: faltou tempo, rede ou assunto.',
  estado_falha: 'A rotina não conseguiu fechar a edição deste dia.',
  estado_exemplo: 'Edição fictícia, só para mostrar como o INFO funciona.',
  arquivo: 'As edições de outros dias, guardadas como saíram.',
  radar: 'Notícias menores do dia, em poucas linhas.',
  continuacao: 'Esta notícia continua uma história de edição anterior.',
  resposta: 'Resposta a uma pergunta-chave cuja data já venceu.',
  ator_global: 'Um dos grandes atores globais que o sistema acompanha: governos, instituições e empresas.',
};

/** Reserva para os cinco níveis, se a régua não vier. A régua manda. */
export const NIVEIS_RESERVA = {
  1: 'Nenhum gatilho cumprido: o mundo segue com os riscos de sempre.',
  2: 'Há ameaça, anúncio ou movimento de preço fora do comum.',
  3: 'Houve fato consumado: ataque, medida em vigor ou alta forte de preço.',
  4: 'Ruptura em curso numa rota, num mercado ou entre potências.',
  5: 'Efeito direto no Brasil, confirmado por autoridade, ou guerra entre potências nucleares.',
};

/** Reserva para os domínios, se a régua não vier. A régua manda. */
export const DOMINIOS_RESERVA = {
  energia: { nome: 'Energia', explica: 'Petróleo, gás, combustíveis e eletricidade: preço e risco de falta.' },
  alimentos: { nome: 'Alimentos', explica: 'Grãos, fertilizantes e comida na prateleira: preço e risco de falta.' },
  cambio: { nome: 'Câmbio', explica: 'Dólar em reais, juros e saída de capital.' },
  suprimentos: { nome: 'Cadeias de suprimento', explica: 'Rotas marítimas, portos e insumos importados.' },
  conflito: { nome: 'Risco de conflito', explica: 'Guerra entre Estados, escalada militar e risco nuclear.' },
  cyber_ia: { nome: 'Cyber/IA', explica: 'Ataques hackers, vazamentos, panes de sistemas e o comportamento dos modelos de IA.' },
};

export const ROTULOS = {
  categoria: { geopolitica: 'Geopolítica', ia: 'IA' },
  tendencia: { subindo: 'subindo', estavel: 'estável', descendo: 'descendo' },
  confianca: { alta: 'confiança alta', media: 'confiança média', baixa: 'confiança baixa' },
  estado: { completa: 'completa', reduzida: 'reduzida', falha: 'sem edição' },
  resposta: { sim: 'sim', nao: 'não', sem_dado: 'sem dado' },
  modo: {
    feeds: 'Coleta normal, pelos canais de notícia dos veículos.',
    busca: 'A coleta automática falhou: a edição foi feita por busca.',
  },
  frequencia: { diaria: 'diária', mensal: 'mensal' },
};

/** Textos fixos da interface. Entre chaves, o que o app preenche. */
export const T = {
  pular: 'Pular para o conteúdo',
  semScript: 'O INFO precisa de JavaScript para montar a edição. Sem ele, acompanhe pelo feed.',
  carregando: 'Carregando a edição…',
  demorando: 'Está demorando. A conexão pode estar lenta.',
  tentarDeNovo: 'Tentar de novo',
  erroIndice: 'Não deu para carregar a lista de edições. Confira a conexão.',
  erroEdicao: (data) => `Não deu para carregar a edição de ${data}. Confira a conexão.`,
  vazio: 'Ainda não há edição. A primeira sai às 18h, horário de Brasília.',
  rotaDesconhecida: 'Este endereço não existe no INFO. Abrimos a edição mais recente.',
  semEdicaoNaData: (data) => `Não há edição de ${data}. Veja as que existem.`,
  itemNaoEncontrado: (data, id) => `A edição de ${data} não tem o item ${id}.`,
  formatoNovo: 'Esta edição usa um formato mais novo que o app. Alguma parte pode não aparecer.',
  reguaFaltou: 'Não deu para carregar a tabela de níveis: alguns nomes aparecem como identificadores.',
  semConexao: 'Sem conexão: esta é a última edição guardada neste aparelho.',
  semEdicaoNaDataSemRede: (data) => `Sem conexão, e a edição de ${data} não está guardada neste aparelho.`,

  // capa e carimbo
  edicaoNumero: (n) => `Edição nº ${n}`,
  edicaoExemplo: 'Edição de exemplo',
  semEdicao: 'Sem edição',
  fusoNota: 'Horário de Brasília.',

  // manchete
  diaCalmo: 'Hoje, nada muda o seu dia.',
  diaCalmoOutroDia: (data) => `Em ${data}, nada mudou o seu dia.`,
  mancheteFalha: (data) => `Sem edição em ${data}.`,

  // avisos
  avisoExemplo: 'Edição de exemplo: dados fictícios. Nada aqui aconteceu.',
  avisoFalha: (data) => `A rotina de ${data} não conseguiu fechar a edição.`,
  avisoFalhaNiveis: (data) => `Os níveis abaixo repetem os de ${data}.`,
  avisoFalhaSemBase: 'Ainda não houve edição: os níveis ficam em 1.',
  verUltima: (data) => `Ler a última edição, de ${data}`,
  avisoAtrasadaUma: (data) => `A edição de ${data} ainda não chegou.`,
  avisoAtrasadaVarias: (data) => `Não chegou edição depois de ${data}.`,
  avisoAtrasadaFim: 'Esta é a mais recente. A rotina sai todo dia às 18h, horário de Brasília.',
  avisoReduzida: 'Edição reduzida: menos notícias que o normal.',
  verLimites: 'Ver o que não deu para conferir',
  // "Esta é a edição de 23/11/2026, guardada no arquivo.", com "arquivo" explicado no toque
  avisoArquivo: (data) => `Esta é a edição de ${data}, guardada no`,
  noArquivo: 'arquivo',
  irParaHoje: 'Ir para a mais recente',
  avisoCorrigida: 'Houve correção a esta edição depois que ela saiu:',
  avisoErrata: (n) => (n === 1
    ? 'Esta edição corrige 1 ponto de edição anterior.'
    : `Esta edição corrige ${n} pontos de edições anteriores.`),
  verErrata: 'Ver a errata',
  novaEdicao: (data) => `Saiu a edição de ${data}.`,
  carregarNova: 'Abrir a edição nova',

  // seções
  secaoNivel: 'O nível de hoje',
  secaoNivelOutroDia: 'O nível neste dia',
  secaoDominios: 'Os domínios',
  secaoIndicadores: 'Indicadores',
  secaoPrincipais: 'As principais',
  secaoVigiar: 'O que vigiar',
  secaoRadar: 'Radar',
  secaoErrata: 'Errata',
  secaoBastidores: 'Como esta edição foi feita',

  // nível
  rotuloNivel: 'Nível de alerta',
  antes: (n, rotulo, data) => `Antes: ${n} ${rotulo}, em ${data}.`,
  mudouDesde: (data) => `Desde ${data}:`,
  nadaMudou: (data) => `Desde ${data}, nenhum domínio mudou de nível.`,
  motivo: 'Por quê',
  niveisRepetidos: (data) => `Níveis repetidos de ${data}.`,

  // domínios
  era: (n) => `era ${n}`,
  semPrecoDe: 'sem dado de preço de:',
  leitura: 'Como chega ao Brasil',
  gatilhosDeHoje: 'Gatilhos desta edição',
  nenhumGatilho: 'Nenhum gatilho nesta edição.',
  mantidoDesde: (data) => `mantido desde ${data}`,
  nesteNivelDesde: (data) => `Neste nível desde ${data}.`,
  proximoSinal: 'Próximo sinal',
  gatilhoNivel: (n) => `nível ${n}`,
  excecao: 'exceção',
  alivio: 'alívio',
  verNoticia: (n) => `ver a notícia ${n}`,
  verRadar: (n) => `ver o radar ${n}`,
  verIndicador: (nome) => `ver o indicador ${nome}`,

  // indicadores
  semDado: 'sem dado',
  deData: (data) => `de ${data}`,
  noDia: 'no dia',
  emSeteDias: 'em 7 dias',
  fonte: 'Fonte:',
  fontePrevista: 'Fonte prevista:',
  nenhumPreco: 'Os preços não foram medidos nesta edição.',
  quaisFaltaram: 'Quais faltaram',
  gatilhoDePreco: 'gatilho',
  nenhumIndicador: 'Nenhum indicador nesta edição.',

  // principais e radar
  lerNoticia: 'Ler a notícia inteira',
  naoConfirmado: 'Não confirmado',
  realmente: 'O que está realmente acontecendo',
  naPratica: 'Na prática',
  noBrasil: 'No Brasil',
  vigiarItem: 'O que vigiar nesta notícia',
  perguntaChave: 'pergunta-chave',
  fontes: (n) => `Fontes (${n})`,
  fontePrimaria: 'fonte primária',
  publicadaEm: (data) => `publicada em ${data}`,
  continuacaoDe: (data) => `continuação de ${data}`,
  conflitoRotulo: 'conflito de interesse',
  conflitoAviso: `Aviso: o INFO é escrito por IA (${AUTORIA.modelo}, da ${AUTORIA.empresa}). Empresas de IA podem ser parte ou concorrentes nesta notícia. Por isso a confiança não passa de média.`,
  semPrincipais: 'Nenhuma notícia principal nesta edição.',
  semItens: 'Sem notícias: a rotina não fechou a edição deste dia.',
  radarVazio: 'Nenhum item no radar nesta edição.',
  abreEmNovaAba: '(abre em nova aba)',

  // dia calmo
  verEdicaoInteira: 'Ver a edição inteira',
  recolherEdicao: 'Recolher a edição',
  restoDaEdicao: 'O que vigiar, o radar e como a edição foi feita.',

  // o que vigiar
  sinaisPorDominio: 'Os sinais que mudariam o nível',
  perguntasDoDia: 'As perguntas das notícias',
  perguntaDaNoticia: (n) => `Notícia ${n}`,
  respostas: 'Perguntas antigas que venceram',
  perguntadoEm: (data, n) => `perguntado em ${data}, notícia ${n}`,
  nenhumaResposta: 'Nenhuma pergunta antiga venceu nesta edição.',
  nadaAVigiar: 'Nada a vigiar nesta edição.',

  // errata
  estavaErrado: 'Estava errado:',
  oCerto: 'O certo:',
  fonteDaCorrecao: 'fonte da correção',
  edicaoInteira: (data) => `Edição de ${data}, inteira.`,
  edicaoItem: (data, item) => `Edição de ${data}, ${item}.`,

  // bastidores
  limites: 'O que não deu para conferir',
  numeros: (b) => `${b.veiculos_consultados} veículos citados, ${b.paginas_lidas} páginas lidas, ${b.buscas} buscas, ${b.minutos} minutos de trabalho.`,
  injecoes: (n) => (n === 1
    ? '1 página trazia ordens escondidas para a IA e foi ignorada.'
    : `${n} páginas traziam ordens escondidas para a IA e foram ignoradas.`),

  // rodapé da edição
  outrasEdicoes: 'Outras edições',
  anterior: (data) => `Anterior, ${data}`,
  seguinte: (data) => `Seguinte, ${data}`,
  emTexto: 'Esta edição em texto',
  feed: 'Feed das edições',

  // arquivo
  arquivo: 'Arquivo',
  historicoTitulo: 'Nível geral nos últimos 30 dias',
  historicoPoucas: 'O desenho aparece a partir da segunda edição.',
  verTabela: 'Ver em tabela',
  tabelaData: 'Data',
  tabelaNivel: 'Nível',
  tabelaEstado: 'Estado',
  edicoes: 'Edições',
  estadosDaEdicao: 'Estados da edição:',
  nenhumaEdicao: 'Nenhuma edição no arquivo.',
  corrigidaEm: (datas) => `corrigida em ${datas}`,
  exemplo: 'exemplo',
  indiceAtualizado: (data, hora) => `Lista atualizada em ${data}, às ${hora}.`,

  // como ler
  comoLer: 'Como ler o INFO',
  comoLerAbertura: 'O INFO é um jornal diário de geopolítica e de inteligência artificial: uma edição por dia, às 18h de Brasília, com as notícias que podem chegar à vida de quem se prepara. Diz o que aconteceu, o que muda e o que vigiar, com um nível de alerta de 1 a 5. Lê-se em 10 a 15 minutos, sem alarde.',

  // rodapé geral
  rodape: `Escrito por IA (${AUTORIA.modelo}, da ${AUTORIA.empresa}). Sem cookies, sem rastreador, nada de fora.`,
  naoERecomendacao: 'O INFO não é recomendação de investimento, nem orientação de saúde ou de segurança.',
};

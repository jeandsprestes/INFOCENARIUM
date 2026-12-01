// INFO · nucleo.js
// A lógica do INFO, sem DOM e sem rede: datas, carimbo, níveis, rotas, números e endereços.
// Tudo aqui é função pura (a hora entra como argumento), para os testes rodarem no Node.

// ---------------------------------------------------------------------------------------------
// Constantes do produto. Cada decisão do dono mora numa constante só.
// ---------------------------------------------------------------------------------------------

/** Dia calmo: edição cujo nível geral vai até este número. O dono decidiu: nível 1 (ROTINA). */
export const NIVEL_DIA_CALMO = 1;

/** A edição sai todo dia a esta hora de Brasília. */
export const HORA_DA_EDICAO = 18;

/** Depois das 18h, o INFO espera este tanto (em minutos) antes de dizer que a edição atrasou. */
export const FOLGA_ANTES_DE_ATRASO_MIN = 120;

/** Fuso de Brasília. Sem horário de verão desde 2019: UTC−3 o ano inteiro. */
export const FUSO = 'America/Sao_Paulo';

/** Os domínios, na ordem da régua. Cyber/IA entrou em 30/11/2026: edição de antes dele traz só os cinco primeiros. */
export const DOMINIOS = ['energia', 'alimentos', 'cambio', 'suprimentos', 'conflito', 'cyber_ia'];

/** Tamanho máximo de uma explicação de termo, em palavras. */
export const LIMITE_PALAVRAS = 15;

/** Quantos dias o histórico do Arquivo cobre. */
export const DIAS_DE_HISTORICO = 30;

const RE_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;
const RE_DATA_HORA = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/;
export const RE_ID = /^[a-z0-9_-]{1,64}$/;

// ---------------------------------------------------------------------------------------------
// Tipos simples
// ---------------------------------------------------------------------------------------------

export function ehTexto(v) {
  return typeof v === 'string' && v.trim() !== '';
}

export function ehObjeto(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

export function lista(v) {
  return Array.isArray(v) ? v : [];
}

export function ehId(v) {
  return typeof v === 'string' && RE_ID.test(v);
}

// ---------------------------------------------------------------------------------------------
// Datas. Data é texto AAAA-MM-DD e nunca passa por Date no fuso do aparelho.
// ---------------------------------------------------------------------------------------------

export function ehData(v) {
  if (typeof v !== 'string') return false;
  const m = RE_DATA.exec(v);
  if (!m) return false;
  const t = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return t.getUTCFullYear() === +m[1] && t.getUTCMonth() === +m[2] - 1 && t.getUTCDate() === +m[3];
}

/** "2026-11-23" → "23/11". */
export function dataCurta(v) {
  return ehData(v) ? v.slice(8, 10) + '/' + v.slice(5, 7) : String(v ?? '');
}

/** "2026-11-23" → "23/11/2026". */
export function dataLonga(v) {
  return ehData(v) ? dataCurta(v) + '/' + v.slice(0, 4) : String(v ?? '');
}

/** Soma dias a uma data, sem fuso. */
export function somaDias(v, n) {
  const [a, m, d] = v.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Dias corridos de `de` até `ate` (positivo quando `ate` vem depois). */
export function diasEntre(de, ate) {
  const t = (v) => {
    const [a, m, d] = v.split('-').map(Number);
    return Date.UTC(a, m - 1, d);
  };
  return Math.round((t(ate) - t(de)) / 86400000);
}

const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro',
  'outubro', 'novembro', 'dezembro'];

/** "2026-11-23" → "segunda-feira". */
export function diaDaSemana(v) {
  if (!ehData(v)) return '';
  const [a, m, d] = v.split('-').map(Number);
  return SEMANA[new Date(Date.UTC(a, m - 1, d)).getUTCDay()];
}

/** "2026-11-23" → "novembro de 2026". */
export function mesPorExtenso(v) {
  if (!ehData(v)) return '';
  return MESES[Number(v.slice(5, 7)) - 1] + ' de ' + v.slice(0, 4);
}

export function lerDataHora(v) {
  if (typeof v !== 'string' || !RE_DATA_HORA.test(v)) return null;
  const t = new Date(v);
  return Number.isNaN(t.getTime()) ? null : t;
}

/** Um instante em Brasília: {data: "AAAA-MM-DD", hora, minuto}. */
export function noFuso(instante) {
  try {
    const partes = new Intl.DateTimeFormat('en-CA', {
      timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(instante);
    const v = {};
    for (const p of partes) v[p.type] = p.value;
    if (!v.year || !v.month || !v.day) throw new Error('sem fuso');
    return { data: `${v.year}-${v.month}-${v.day}`, hora: Number(v.hour) % 24, minuto: Number(v.minute) };
  } catch {
    // Aparelho sem a tabela de fusos: Brasília é UTC−3 o ano inteiro desde 2019.
    const t = new Date(instante.getTime() - 3 * 3600000);
    return { data: t.toISOString().slice(0, 10), hora: t.getUTCHours(), minuto: t.getUTCMinutes() };
  }
}

/** 18, 5 → "18h05"; 18, 0 → "18h". */
export function horaCurta(hora, minuto) {
  return minuto ? `${hora}h${String(minuto).padStart(2, '0')}` : `${hora}h`;
}

// ---------------------------------------------------------------------------------------------
// Carimbo: quando a edição fechou e quando sai a próxima.
// ---------------------------------------------------------------------------------------------

/** A data da edição que já devia ter saído a esta hora: antes das 18h mais a folga, é a de ontem. */
export function edicaoEsperada(agora) {
  const { data, hora, minuto } = noFuso(agora);
  const limite = HORA_DA_EDICAO * 60 + FOLGA_ANTES_DE_ATRASO_MIN;
  return hora * 60 + minuto >= limite ? data : somaDias(data, -1);
}

/** "Fechou às 18h41." ou, quando fechou noutro dia, "Fechou às 14h05 de 24/11." */
export function textoFechou(edicao) {
  const t = lerDataHora(edicao?.gerada_em);
  if (!t) return null;
  const { data, hora, minuto } = noFuso(t);
  const quando = data === edicao.data
    ? `às ${horaCurta(hora, minuto)}`
    : `às ${horaCurta(hora, minuto)} de ${dataCurta(data)}`;
  if (edicao.estado === 'falha') return `A rotina parou ${quando}, sem fechar a edição.`;
  return `Fechou ${quando}.`;
}

/**
 * A próxima edição, vista da mais recente. Devolve {atrasada, esperada, texto}.
 * `texto` diz quando sai a próxima ("A próxima sai hoje às 18h."); é nulo quando a esperada atrasou.
 */
export function proximaEdicao(dataDaMaisRecente, agora) {
  const esperada = edicaoEsperada(agora);
  if (!ehData(dataDaMaisRecente) || dataDaMaisRecente < esperada) {
    return { atrasada: true, esperada, texto: null };
  }
  const { data: hoje, hora: h } = noFuso(agora);
  const proxima = somaDias(dataDaMaisRecente, 1);
  const hora = `${HORA_DA_EDICAO}h`;
  // Entre as 18h e o fim da folga, a de hoje está saindo: "sai hoje às 18h" já teria passado.
  if (proxima === hoje && h >= HORA_DA_EDICAO) {
    return { atrasada: false, esperada, texto: `A de hoje está saindo: a rotina começa às ${hora}.` };
  }
  let quando;
  if (proxima === hoje) quando = `hoje às ${hora}`;
  else if (proxima === somaDias(hoje, 1)) quando = `amanhã às ${hora}`;
  else quando = `às ${hora} de ${dataCurta(proxima)}`;
  return { atrasada: false, esperada, texto: `A próxima sai ${quando}.` };
}

// ---------------------------------------------------------------------------------------------
// Índice de edições
// ---------------------------------------------------------------------------------------------

/** As entradas do índice com data válida, sem repetir data, da mais nova para a mais velha. */
export function entradas(indice) {
  const vistas = new Set();
  const saida = [];
  for (const e of lista(indice?.edicoes)) {
    if (!ehObjeto(e) || !ehData(e.data) || vistas.has(e.data)) continue;
    vistas.add(e.data);
    saida.push(e);
  }
  return saida.sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0));
}

export function ehExemplo(e) {
  return e?.exemplo === true;
}

export function ehFalha(e) {
  return e?.estado === 'falha';
}

/**
 * O resumo sem a marca que a página já mostra em etiqueta ou aviso: o "[EXEMPLO]" da edição de
 * exemplo e o "Sem edição hoje." da edição que falhou. Sem resumo, texto vazio.
 */
export function resumoSemMarca(e) {
  if (!ehTexto(e?.resumo)) return '';
  let t = e.resumo;
  if (ehExemplo(e)) t = t.replace(/^\s*\[EXEMPLO\]\s*/i, '');
  if (ehFalha(e)) t = t.replace(/^\s*Sem edição hoje\.\s*/i, '');
  return t.trim();
}

/** Uma manchete tem no máximo este tanto de tópicos; resumo com mais pedaços fica inteiro, numa frase só. */
export const MAXIMO_DE_TOPICOS = 5;

/** Parêntese, colchete ou aspa que abre e não fecha no mesmo pedaço: sinal de que o corte caiu no meio de uma frase. */
function semPar(texto) {
  let fundo = 0;
  for (const letra of texto) {
    if (letra === '(' || letra === '[') fundo++;
    if (letra === ')' || letra === ']') fundo--;
    if (fundo < 0) return true;
  }
  if (fundo !== 0) return true;
  if ((texto.match(/"/g) ?? []).length % 2) return true;
  return (texto.match(/“/g) ?? []).length !== (texto.match(/”/g) ?? []).length;
}

/** Maiúscula no começo, só quando a primeira palavra é toda minúscula: "a COP31" sobe, "xAI" e "iPhone" ficam. */
function comInicialMaiuscula(texto) {
  const primeira = /^[^\s,.:;!?()]+/.exec(texto)?.[0] ?? '';
  if (!/^[a-zà-öø-ÿ]+$/.test(primeira)) return texto;
  return texto[0].toLocaleUpperCase('pt-BR') + texto.slice(1);
}

/**
 * A manchete em tópicos: o resumo do dia, que a rotina escreve numa frase com os assuntos separados
 * por ponto e vírgula, vira uma lista curta. Cada tópico começa com maiúscula e perde o ponto final.
 * Fica como está, num tópico só, o resumo sem ponto e vírgula, com pedaço vazio, com mais pedaços que
 * o máximo, ou com ponto e vírgula dentro de parênteses ou de aspas (o corte cairia no meio da frase).
 */
export function topicosDoResumo(texto) {
  if (!ehTexto(texto)) return [];
  const inteiro = texto.trim();
  const partes = inteiro.split(';').map((p) => p.trim().replace(/\.$/, ''));
  if (partes.length < 2 || partes.length > MAXIMO_DE_TOPICOS) return [inteiro];
  if (partes.some((p) => p.length < 3 || semPar(p))) return [inteiro];
  return partes.map(comInicialMaiuscula);
}

/** A edição que a página Hoje mostra: a mais nova que não é de exemplo; só havendo exemplo, ele. */
export function maisRecente(indice) {
  const todas = entradas(indice);
  return todas.find((e) => !ehExemplo(e)) ?? todas[0] ?? null;
}

/** Edição anterior (definição do ESQUEMA): a mais nova antes de `data` que não é falha nem exemplo. */
export function anteriorA(indice, data) {
  return entradas(indice).find((e) => e.data < data && !ehFalha(e) && !ehExemplo(e)) ?? null;
}

/** Vizinhas no índice, contando a falha e pulando o exemplo. */
export function vizinhas(indice, data) {
  const todas = entradas(indice).filter((e) => !ehExemplo(e));
  const i = todas.findIndex((e) => e.data === data);
  if (i < 0) return { antes: null, depois: null };
  return { antes: todas[i + 1] ?? null, depois: todas[i - 1] ?? null };
}

/** Número da edição: quantas edições de verdade (sem falha e sem exemplo) saíram até esta. */
export function numeroDaEdicao(indice, data) {
  const todas = entradas(indice);
  const esta = todas.find((e) => e.data === data);
  if (!esta || ehExemplo(esta) || ehFalha(esta)) return null;
  return todas.filter((e) => !ehExemplo(e) && !ehFalha(e) && e.data <= data).length;
}

/** Caminho do arquivo da edição: o do índice, se tem a forma certa; senão, montado pela data. */
export function caminhoDaEdicao(entrada, extensao = 'json') {
  const campo = extensao === 'json' ? entrada?.arquivo : entrada?.texto;
  const certo = `edicoes/${entrada?.data}.${extensao}`;
  if (typeof campo === 'string' && campo === certo) return campo;
  return ehData(entrada?.data) ? certo : null;
}

/** Entradas do histórico: os `dias` corridos que terminam em `ate`, sem exemplo, da mais velha à mais nova. */
export function historico(indice, ate, dias = DIAS_DE_HISTORICO) {
  if (!ehData(ate)) return [];
  const inicio = somaDias(ate, -(dias - 1));
  return entradas(indice)
    .filter((e) => !ehExemplo(e) && e.data >= inicio && e.data <= ate)
    .reverse();
}

// ---------------------------------------------------------------------------------------------
// Níveis e dia calmo
// ---------------------------------------------------------------------------------------------

export function nivelValido(n) {
  return Number.isInteger(n) && n >= 1 && n <= 5;
}

const ROTULOS_DE_RESERVA = ['ROTINA', 'ATENÇÃO', 'TENSÃO', 'CRISE', 'EMERGÊNCIA'];

/** O rótulo do nível: o da régua, ou o de reserva se a régua não veio. */
export function rotuloDoNivel(regua, n) {
  const doArquivo = lista(regua?.niveis_alerta).find((x) => x?.nivel === n)?.rotulo;
  if (ehTexto(doArquivo)) return doArquivo;
  return nivelValido(n) ? ROTULOS_DE_RESERVA[n - 1] : `NÍVEL ${n}`;
}

/** Dia calmo: edição de verdade com nível geral até NIVEL_DIA_CALMO. */
export function diaCalmo(edicao, limite = NIVEL_DIA_CALMO) {
  if (!ehObjeto(edicao) || ehFalha(edicao)) return false;
  const n = edicao.alerta?.nivel;
  return nivelValido(n) && n <= limite;
}

// ---------------------------------------------------------------------------------------------
// Explicação curta tirada da régua
// ---------------------------------------------------------------------------------------------

export function contaPalavras(texto) {
  return ehTexto(texto) ? texto.trim().split(/\s+/).length : 0;
}

// Sem "lookbehind" na expressão: o Safari só o entende a partir da versão 16.4.
function frases(texto) {
  return texto.trim()
    .replace(/([.?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9"“])/g, '$1\n')
    .split('\n')
    .map((f) => f.trim())
    .filter(Boolean);
}

/** Tira o ponto do fim. */
function semPonto(frase) {
  return frase.replace(/[.?]+$/, '');
}

/** Começo de frase que vai para o meio de outra: "Nada mudou" vira "nada mudou" (sigla fica como está). */
function emendada(frase) {
  const [primeira] = frase.split(/\s/);
  if (/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõçà]*$/.test(primeira)) return frase[0].toLowerCase() + frase.slice(1);
  return frase;
}

function ateDoisPontos(frase) {
  const i = frase.indexOf(':');
  if (i < 0) return null;
  const parte = frase.slice(0, i).trim().replace(/[,;]$/, '');
  return parte ? parte + '.' : null;
}

/**
 * A explicação de um termo a partir de um texto da régua: uma frase só, em até `limite` palavras.
 * 1. frases inteiras, enquanto couberem, emendadas com ponto e vírgula;
 * 2. se nem a primeira cabe, o trecho dela até os dois-pontos;
 * 3. se ficou curta demais (menos de 6 palavras), o começo da frase seguinte até os dois-pontos, emendado
 *    com dois-pontos, se couber.
 * Devolve null quando nada serve: aí vale a explicação de reserva do INFO.
 */
export function explicacaoCurta(texto, limite = LIMITE_PALAVRAS) {
  if (!ehTexto(texto)) return null;
  const todas = frases(texto);
  const escolhidas = [];
  let usadas = 0;
  let i = 0;
  for (; i < todas.length; i++) {
    const n = contaPalavras(todas[i]);
    if (usadas + n > limite) break;
    escolhidas.push(semPonto(todas[i]));
    usadas += n;
  }
  if (!escolhidas.length) {
    const trecho = ateDoisPontos(todas[0] ?? '');
    const n = contaPalavras(trecho);
    if (!trecho || n < 3 || n > limite) return null;
    return trecho;
  }
  let frase = escolhidas.map((f, k) => (k ? emendada(f) : f)).join('; ');
  if (usadas < 6 && i < todas.length) {
    const trecho = ateDoisPontos(todas[i]);
    const n = contaPalavras(trecho);
    if (trecho && n >= 3 && usadas + n <= limite) frase += ': ' + emendada(semPonto(trecho));
  }
  return frase + '.';
}

// ---------------------------------------------------------------------------------------------
// Números
// ---------------------------------------------------------------------------------------------

/** Número no padrão brasileiro, com `casas` casas decimais. */
export function formataNumero(v, casas = 2) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  const c = Number.isInteger(casas) && casas >= 0 && casas <= 6 ? casas : 2;
  return v.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c });
}

/** Unidade que não quebra entre o número e o que vem depois dele: "(31,1 g)" fica numa linha só. */
export function unidadeInteira(texto) {
  return ehTexto(texto) ? texto.replace(/(\d) (?=\S)/g, '$1\u00A0') : texto;
}

/** Variação em porcentagem, com sinal e uma casa: "+1,3%", "−0,6%", "0,0%". */
export function formataVariacao(p) {
  if (typeof p !== 'number' || !Number.isFinite(p)) return null;
  const abs = Math.abs(p).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  if (abs === '0,0') return '0,0%';
  return (p > 0 ? '+' : '−') + abs + '%';
}

/** Sentido da variação, para o ícone: "sobe", "desce" ou "igual". */
export function sentidoDaVariacao(p) {
  if (typeof p !== 'number' || !Number.isFinite(p) || Math.abs(p) < 0.05) return 'igual';
  return p > 0 ? 'sobe' : 'desce';
}

/** A variação que enche o fio do indicador até a ponta, em pontos percentuais: o limiar mais alto da tabela. */
export const VARIACAO_DO_FIO_CHEIO = 10;

/** O tamanho do fio da variação, de 0 a 10: 1 passo por ponto percentual, até VARIACAO_DO_FIO_CHEIO. */
export function passoDaVariacao(p) {
  if (typeof p !== 'number' || !Number.isFinite(p)) return 0;
  const passo = Math.ceil((Math.abs(p) / VARIACAO_DO_FIO_CHEIO) * 10 - 1e-9);
  return Math.max(0, Math.min(10, sentidoDaVariacao(p) === 'igual' ? 0 : passo));
}

/** Casas decimais do indicador no catálogo; sem catálogo, 2. */
export function casasDoIndicador(catalogo, id) {
  const c = lista(catalogo?.indicadores).find((i) => i?.id === id)?.casas;
  return Number.isInteger(c) && c >= 0 && c <= 6 ? c : 2;
}

// ---------------------------------------------------------------------------------------------
// Endereços
// ---------------------------------------------------------------------------------------------

const RE_PROIBIDO_EM_URL = /[\s\\"'`$\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/;

/** O endereço, se for seguro virar link (http ou https, sem usuário, sem barra invertida); senão, null. */
export function urlSegura(u) {
  if (typeof u !== 'string' || u.length > 2000) return null;
  if (!/^https?:\/\//.test(u) || RE_PROIBIDO_EM_URL.test(u)) return null;
  let p;
  try {
    p = new URL(u);
  } catch {
    return null;
  }
  if ((p.protocol !== 'http:' && p.protocol !== 'https:') || p.username || p.password || !p.hostname) return null;
  return p.href;
}

/** O nome do site de um endereço, sem "www.": "https://www.exemplo.com/a" → "exemplo.com". */
export function siteDe(u) {
  const seguro = urlSegura(u);
  if (!seguro) return null;
  return new URL(seguro).hostname.replace(/^www\./, '');
}

// ---------------------------------------------------------------------------------------------
// Rotas
// ---------------------------------------------------------------------------------------------

/**
 * Lê o endereço depois do "#".
 *   #/                         → hoje
 *   #/edicao/AAAA-MM-DD        → edição daquele dia (é o endereço do feed)
 *   #/edicao/AAAA-MM-DD/p1     → a edição, com o item (p1, r4, um domínio ou um indicador) aberto
 *   #/arquivo                  → arquivo
 *   #/como-ler e #/como-ler/x  → como ler (os endereços #/metodo do site antigo também levam lá)
 *   #app (sem barra)           → âncora da página, não muda a vista
 */
export function lerRota(hash) {
  let h = typeof hash === 'string' ? hash : '';
  if (h.startsWith('#')) h = h.slice(1);
  h = h.split('?')[0];
  if (h === '' || h === '/') return { vista: 'hoje', alvo: null };
  // "#app" e outros sem barra são âncoras da própria página (o link "Pular para o conteúdo"), não rotas.
  if (!h.startsWith('/')) return { vista: 'ancora', ancora: h };
  const partes = h.split('/');
  const [, a, b, c, ...resto] = partes;
  if (resto.length) return { vista: 'desconhecida' };
  if (a === 'hoje' && b === undefined) return { vista: 'hoje', alvo: null };
  if (a === 'edicao' && ehData(b) && (c === undefined || ehId(c))) {
    return { vista: 'edicao', data: b, alvo: c ?? null };
  }
  if (a === 'arquivo' && b === undefined) return { vista: 'arquivo' };
  if ((a === 'como-ler' || a === 'metodo') && c === undefined && (b === undefined || ehId(b))) {
    return { vista: 'como-ler', secao: b ?? null };
  }
  return { vista: 'desconhecida' };
}

export function rotaDaEdicao(data, alvo) {
  return alvo ? `#/edicao/${data}/${alvo}` : `#/edicao/${data}`;
}

// ---------------------------------------------------------------------------------------------
// Edição
// ---------------------------------------------------------------------------------------------

/** O item (principal ou radar) com este id, ou null. */
export function itemPorId(edicao, id) {
  for (const it of [...lista(edicao?.principais), ...lista(edicao?.radar)]) {
    if (ehObjeto(it) && it.id === id) return it;
  }
  return null;
}

/** Os indicadores que são `ref` de algum gatilho de preço. */
export function indicadoresComGatilho(edicao) {
  const ids = new Set(lista(edicao?.indicadores).map((i) => i?.id));
  const saida = new Set();
  for (const d of lista(edicao?.alerta?.dominios)) {
    for (const g of lista(d?.gatilhos)) if (ids.has(g?.ref)) saida.add(g.ref);
  }
  return saida;
}

/** Texto que o leitor vê sem ponto de exclamação e sem as palavras de pânico. */
const PALAVRAS_DE_PANICO = [/\burgente\b/i, /\bcorra\b/i, /\bimediatamente\b/i, /\balerta\s+m[aá]ximo\b/i];

export function semNeura(texto) {
  if (typeof texto !== 'string') return true;
  if (texto.includes('!') || texto.includes('¡')) return false;
  return !PALAVRAS_DE_PANICO.some((re) => re.test(texto));
}

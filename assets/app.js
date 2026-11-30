// INFO · app.js
// Liga as peças: lê os arquivos do repositório, escolhe a vista pela rota, monta a página e
// cuida dos toques (termos, "Ver a edição inteira", itens abertos pelo endereço).
// Recebe documento, janela, fetch e relógio de fora: assim os testes rodam no Node.

import { montar } from './dom.js';
import {
  caminhoDaEdicao, dataCurta, ehObjeto, entradas, lerRota, maisRecente, proximaEdicao,
} from './nucleo.js';
import { T } from './textos.js';
import {
  contador, idDoAlvo, mapaDeVeiculos, tituloDaAba, vistaArquivo, vistaComoLer, vistaEdicao, vistaMensagem,
} from './vistas.js';

const ESPERA_ANTES_DE_AVISAR_MS = 8000;
const INTERVALO_MINIMO_DE_CHECAGEM_MS = 5 * 60 * 1000;

export function criarApp({ doc, win, buscar, agora = () => new Date(), registrarSW = true }) {
  const estado = {
    indice: null,
    indiceCopia: false, // o índice veio da cópia guardada no aparelho (sem conexão)
    regua: null,
    catalogo: null,
    veiculos: null,
    veiculosMapa: new Map(),
    edicoes: new Map(),
    mostrada: null, // {vista, data, comAvisos}
    ultimaChecagem: 0,
    indiceNovo: null,
    navegacao: 0, // cada rota nova ganha um número; a que chega atrasada não pinta por cima
    cliqueEm: null, // endereço do último link tocado: distingue o toque do "voltar" do navegador
  };

  // ------------------------------------------------------------------ leitura dos arquivos

  async function lerJSON(caminho) {
    try {
      const r = await buscar(caminho, { cache: 'no-cache' });
      if (!r || !r.ok) return { erro: true };
      const dados = await r.json();
      // O service worker marca a resposta que saiu da cópia guardada, quando a rede falhou.
      const copia = typeof r.headers?.get === 'function' && r.headers.get('x-info-copia') === '1';
      return { dados, copia };
    } catch {
      return { erro: true };
    }
  }

  async function carregarBase() {
    const [indice, regua, catalogo, veiculos] = await Promise.all([
      lerJSON('edicoes/indice.json'),
      lerJSON('dados/regua.json'),
      lerJSON('dados/indicadores.json'),
      lerJSON('dados/veiculos.json'),
    ]);
    if (indice.erro || !ehObjeto(indice.dados)) return false;
    estado.indice = indice.dados;
    estado.indiceCopia = !!indice.copia;
    estado.regua = ehObjeto(regua.dados) ? regua.dados : null;
    estado.catalogo = ehObjeto(catalogo.dados) ? catalogo.dados : null;
    estado.veiculos = ehObjeto(veiculos.dados) ? veiculos.dados : null;
    estado.veiculosMapa = mapaDeVeiculos(estado.veiculos);
    return true;
  }

  async function edicaoDe(entrada) {
    if (estado.edicoes.has(entrada.data)) return estado.edicoes.get(entrada.data);
    const caminho = caminhoDaEdicao(entrada, 'json');
    if (!caminho) return null;
    const r = await lerJSON(caminho);
    if (r.erro || !ehObjeto(r.dados)) return null;
    estado.edicoes.set(entrada.data, r.dados);
    return r.dados;
  }

  // ------------------------------------------------------------------ pintura

  function raiz() {
    return doc.getElementById('app');
  }

  /** A camada no topo ("/ arquivo") e o portal aceso na navegação. */
  function marcarCamada(camada, vista) {
    const el = doc.getElementById('camada');
    if (el) el.replaceChildren(doc.createTextNode(`/ ${camada}`));
    for (const a of doc.querySelectorAll('.topo__nav [data-vista]')) {
      if (a.getAttribute('data-vista') === vista) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
  }

  function pintar(no, titulo, { alvo = null, focar = true, camada = 'hoje', vista = 'hoje' } = {}) {
    const el = raiz();
    if (!el) return;
    el.replaceChildren(montar(no, doc));
    el.setAttribute('aria-busy', 'false');
    doc.title = titulo;
    marcarCamada(camada, vista);
    if (alvo && irAoAlvo(alvo)) return;
    if (focar) voltarAoTopo();
  }

  /**
   * Vai até um item, domínio, indicador ou seção: abre o que estiver fechado em volta (dobras e a
   * edição inteira do dia calmo), abre a dobra do próprio item e põe o foco no título dele.
   */
  function irAoAlvo(id) {
    const el = id ? doc.getElementById(id) : null;
    if (!el) return false;
    for (let p = el.parentNode; p && p !== raiz(); p = p.parentNode) {
      if (p.tagName === 'DETAILS') p.setAttribute('open', '');
      if (p.id === 'edicao-inteira' && p.hasAttribute('hidden')) abrirEdicaoInteira(true);
    }
    let foco;
    if (el.tagName === 'SECTION') {
      foco = el.querySelector('h2') ?? el;
    } else {
      const dobra = el.tagName === 'DETAILS' ? el : el.querySelector('details');
      if (dobra) dobra.setAttribute('open', '');
      foco = el.querySelector('.noticia__titulo') ?? el.querySelector('summary') ?? el;
    }
    if (foco.tagName !== 'SUMMARY' && !foco.hasAttribute('tabindex')) foco.setAttribute('tabindex', '-1');
    if (typeof foco.focus === 'function') foco.focus({ preventScroll: true });
    if (typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'start' });
    return true;
  }

  function voltarAoTopo() {
    const h1 = doc.getElementById('manchete');
    if (h1 && typeof h1.focus === 'function') h1.focus({ preventScroll: true });
    if (typeof win.scrollTo === 'function') win.scrollTo(0, 0);
  }

  function mensagem(titulo, texto, opcoes) {
    pintar(vistaMensagem(titulo, texto, opcoes), 'INFO');
  }

  // ------------------------------------------------------------------ rotas

  async function rotear({ inicio = false } = {}) {
    const minha = ++estado.navegacao;
    const vigente = () => minha === estado.navegacao; // outra rota começou depois desta?
    const hash = win.location.hash;
    const veioDeToque = estado.cliqueEm !== null && estado.cliqueEm === hash;
    estado.cliqueEm = null;
    let rota = lerRota(hash);
    if (rota.vista === 'ancora') {
      if (!inicio && estado.mostrada) return; // o navegador já levou até a âncora
      rota = { vista: 'hoje', alvo: null };
    }
    const avisosExtras = [];
    if (!estado.indice) {
      const ok = await carregarBase();
      if (!vigente()) return;
      if (!ok) {
        estado.mostrada = { vista: 'erro' };
        mensagem('O INFO não abriu', T.erroIndice, { tentar: true });
        return;
      }
    }
    const recente = maisRecente(estado.indice);
    const ctxBase = {
      indice: estado.indice, regua: estado.regua, catalogo: estado.catalogo, veiculos: estado.veiculos,
      veiculosMapa: estado.veiculosMapa, indiceCopia: estado.indiceCopia, agora: agora(), seq: contador(),
    };

    if (rota.vista === 'arquivo') {
      estado.mostrada = { vista: 'arquivo' };
      pintar(vistaArquivo({ ...ctxBase, avisosExtras }), tituloDaAba('arquivo'), { camada: 'arquivo', vista: 'arquivo' });
      return;
    }
    if (rota.vista === 'como-ler') {
      estado.mostrada = { vista: 'como-ler' };
      pintar(vistaComoLer(ctxBase), tituloDaAba('como-ler'), { alvo: rota.secao, camada: 'como ler', vista: 'como-ler' });
      return;
    }
    if (!recente) {
      estado.mostrada = { vista: 'vazio' };
      pintar(vistaMensagem(T.vazio, null, { links: [['#/como-ler', T.comoLer]] }), 'INFO');
      return;
    }
    let data = recente.data;
    let alvo = null;
    if (rota.vista === 'desconhecida') avisosExtras.push(T.rotaDesconhecida);
    if (rota.vista === 'edicao') {
      const existe = entradas(estado.indice).find((e) => e.data === rota.data);
      if (!existe) {
        const texto = estado.indiceCopia ? T.semEdicaoNaDataSemRede(dataCurta(rota.data)) : T.semEdicaoNaData(dataCurta(rota.data));
        estado.mostrada = { vista: 'arquivo' };
        pintar(vistaArquivo({ ...ctxBase, avisosExtras: [texto] }), tituloDaAba('arquivo'), { camada: 'arquivo', vista: 'arquivo' });
        return;
      }
      data = rota.data;
      alvo = rota.alvo;
    }

    // Mesma edição já na tela, sem aviso para pôr ou tirar: só vai até o alvo, sem refazer a página
    // (o que estava aberto fica aberto). Sem alvo, só sobe ao topo quando foi um toque num link; no
    // "voltar" do navegador, a rolagem fica onde o navegador a pôs.
    const naTela = estado.mostrada;
    if (!inicio && naTela?.vista === 'edicao' && naTela.data === data && !naTela.comAvisos && !avisosExtras.length) {
      const id = alvo ? idDoAlvo(estado.edicoes.get(data), alvo) : null;
      if (id) {
        irAoAlvo(id);
        return;
      }
      if (!alvo) {
        if (veioDeToque) voltarAoTopo();
        return;
      }
      // alvo que não existe: pinta de novo, com o aviso
    }

    const entrada = entradas(estado.indice).find((e) => e.data === data);
    const el = raiz();
    if (el) el.setAttribute('aria-busy', 'true');
    const ed = await edicaoDe(entrada);
    if (!vigente()) return;
    if (!ed) {
      estado.mostrada = { vista: 'erro' };
      mensagem('A edição não abriu', T.erroEdicao(dataCurta(data)), {
        tentar: true, links: [['#/arquivo', T.arquivo]],
      });
      return;
    }
    let idAlvo = null;
    if (alvo) {
      idAlvo = idDoAlvo(ed, alvo);
      if (!idAlvo) avisosExtras.push(T.itemNaoEncontrado(dataCurta(data), alvo));
    }
    estado.mostrada = { vista: 'edicao', data, comAvisos: avisosExtras.length > 0 };
    const camada = data === recente.data ? 'hoje' : `edição de ${dataCurta(data)}`;
    pintar(vistaEdicao({ ...ctxBase, edicao: ed, entrada, avisosExtras }), tituloDaAba('edicao', ed, estado.regua),
      { alvo: idAlvo, camada, vista: data === recente.data ? 'hoje' : 'edicao' });
  }

  /** Primeira carga lenta: depois de 8 segundos sem nada na tela, diz que está demorando. */
  function avisarDemora() {
    if (estado.mostrada) return;
    pintar(vistaMensagem(T.carregando, T.demorando, { tentar: true }), 'INFO', { focar: false });
  }

  // ------------------------------------------------------------------ toques e teclado

  function alternarTermo(botao, abrir) {
    const id = botao.getAttribute('aria-controls');
    const explica = id ? doc.getElementById(id) : null;
    if (!explica) return;
    const aberto = abrir ?? botao.getAttribute('aria-expanded') !== 'true';
    botao.setAttribute('aria-expanded', aberto ? 'true' : 'false');
    if (aberto) explica.removeAttribute('hidden');
    else explica.setAttribute('hidden', '');
  }

  function abrirEdicaoInteira(abrir) {
    const botao = doc.querySelector('[data-acao="edicao-inteira"]');
    const parte = doc.getElementById('edicao-inteira');
    if (!botao || !parte) return;
    const aberto = abrir ?? botao.getAttribute('aria-expanded') !== 'true';
    botao.setAttribute('aria-expanded', aberto ? 'true' : 'false');
    botao.replaceChildren(doc.createTextNode(botao.getAttribute(aberto ? 'data-fechar' : 'data-abrir') ?? ''));
    if (aberto) parte.removeAttribute('hidden');
    else parte.setAttribute('hidden', '');
  }

  function aoClicar(ev) {
    // "Pular para o conteúdo": põe o foco na manchete sem trocar o endereço (que guarda a edição lida).
    if (ev.target?.closest?.('a.pular')) {
      ev.preventDefault?.();
      const alvo = doc.getElementById('manchete') ?? raiz();
      if (alvo && typeof alvo.focus === 'function') alvo.focus();
      return;
    }
    const link = ev.target?.closest?.('a[href^="#/"]');
    if (link) {
      const href = link.getAttribute('href');
      estado.cliqueEm = href;
      // Link para o endereço em que a página já está: o navegador não avisa, então o app vai até o alvo.
      if (href === win.location.hash) {
        ev.preventDefault?.();
        rotear();
      }
      return;
    }
    const alvo = ev.target?.closest?.('[data-acao]');
    if (!alvo) return;
    const acao = alvo.getAttribute('data-acao');
    if (acao === 'termo') {
      ev.preventDefault?.();
      alternarTermo(alvo);
    } else if (acao === 'edicao-inteira') {
      ev.preventDefault?.();
      abrirEdicaoInteira();
    } else if (acao === 'tentar-de-novo') {
      ev.preventDefault?.();
      estado.mostrada = null;
      rotear({ inicio: true });
    } else if (acao === 'carregar-nova') {
      ev.preventDefault?.();
      if (estado.indiceNovo) {
        estado.indice = estado.indiceNovo;
        estado.indiceCopia = false;
        estado.indiceNovo = null;
        estado.edicoes.clear();
      }
      limparAvisoVivo();
      estado.mostrada = null;
      if (win.location.hash && win.location.hash !== '#/') win.location.hash = '#/';
      else rotear({ inicio: true });
    }
  }

  function aoTeclar(ev) {
    if (ev.key !== 'Escape') return;
    const foco = doc.activeElement;
    const termo = foco?.closest?.('.termo');
    const botao = termo?.querySelector?.('[data-acao="termo"]');
    if (botao && botao.getAttribute('aria-expanded') === 'true') {
      alternarTermo(botao, false);
      botao.focus?.();
    }
  }

  // ------------------------------------------------------------------ edição nova

  function limparAvisoVivo() {
    const vivo = doc.getElementById('aviso-vivo');
    if (vivo) vivo.replaceChildren();
  }

  function mostrarAvisoVivo(texto, comBotao) {
    const vivo = doc.getElementById('aviso-vivo');
    if (!vivo) return;
    const p = doc.createElement('p');
    p.setAttribute('class', 'aviso-vivo__texto');
    p.appendChild(doc.createTextNode(comBotao ? texto + ' ' : texto));
    if (comBotao) {
      const b = doc.createElement('button');
      b.setAttribute('type', 'button');
      b.setAttribute('class', 'botao botao--portal');
      b.setAttribute('data-acao', 'carregar-nova');
      b.appendChild(doc.createTextNode(T.carregarNova));
      p.appendChild(b);
    }
    vivo.replaceChildren(p);
  }

  async function aoVoltar() {
    if (doc.visibilityState && doc.visibilityState !== 'visible') return;
    if (!estado.indice) return;
    const agoraMs = agora().getTime();
    if (agoraMs - estado.ultimaChecagem < INTERVALO_MINIMO_DE_CHECAGEM_MS) return;
    estado.ultimaChecagem = agoraMs;
    const r = await lerJSON('edicoes/indice.json');
    if (r.erro || !ehObjeto(r.dados) || r.copia) return;
    const antes = maisRecente(estado.indice);
    const depois = maisRecente(r.dados);
    const mudou = depois && (!antes || depois.data !== antes.data || depois.gerada_em !== antes.gerada_em);
    if (mudou) {
      estado.indiceNovo = r.dados;
      mostrarAvisoVivo(T.novaEdicao(dataCurta(depois.data)), true);
      return;
    }
    // Sem edição nova, mas o relógio andou: o carimbo se acerta no lugar, sem refazer a página
    // (o leitor pode estar no meio de uma notícia aberta).
    if (estado.mostrada?.vista === 'edicao' && antes && estado.mostrada.data === antes.data) {
      const prox = proximaEdicao(antes.data, agora());
      const carimbo = doc.querySelector('.capa__proxima');
      if (prox.atrasada) {
        if (carimbo) {
          carimbo.parentNode.removeChild(carimbo);
          const umDia = prox.esperada === dataSeguinte(antes.data);
          mostrarAvisoVivo(umDia ? T.avisoAtrasadaUma(dataCurta(prox.esperada)) : T.avisoAtrasadaVarias(dataCurta(antes.data)), false);
        }
      } else if (carimbo && carimbo.textContent !== prox.texto) {
        carimbo.replaceChildren(doc.createTextNode(prox.texto));
      }
    }
  }

  function dataSeguinte(data) {
    const [a, m, d] = data.split('-').map(Number);
    return new Date(Date.UTC(a, m - 1, d + 1)).toISOString().slice(0, 10);
  }

  // ------------------------------------------------------------------ impressão

  /** No papel vai tudo aberto: as dobras e a parte de trás do dia calmo. Depois, volta como estava. */
  const abertasParaImprimir = [];
  function antesDeImprimir() {
    abertasParaImprimir.length = 0;
    for (const d of doc.querySelectorAll('details:not([open])')) {
      d.setAttribute('open', '');
      abertasParaImprimir.push(d);
    }
    const parte = doc.getElementById('edicao-inteira');
    if (parte && parte.hasAttribute('hidden')) {
      parte.removeAttribute('hidden');
      abertasParaImprimir.push(parte);
    }
  }
  function depoisDeImprimir() {
    for (const el of abertasParaImprimir) {
      if (el.tagName === 'DETAILS') el.removeAttribute('open');
      else el.setAttribute('hidden', '');
    }
    abertasParaImprimir.length = 0;
  }

  // ------------------------------------------------------------------ início

  async function iniciar() {
    doc.addEventListener('click', aoClicar);
    doc.addEventListener('keydown', aoTeclar);
    doc.addEventListener('visibilitychange', aoVoltar);
    win.addEventListener('hashchange', () => rotear());
    win.addEventListener('beforeprint', antesDeImprimir);
    win.addEventListener('afterprint', depoisDeImprimir);
    if (registrarSW && win.navigator?.serviceWorker && typeof win.navigator.serviceWorker.register === 'function') {
      win.navigator.serviceWorker.register('sw.js').catch(() => {});
    }
    estado.ultimaChecagem = agora().getTime();
    const temporizador = typeof win.setTimeout === 'function' ? win.setTimeout(avisarDemora, ESPERA_ANTES_DE_AVISAR_MS) : null;
    await rotear({ inicio: true });
    if (temporizador !== null && typeof win.clearTimeout === 'function') win.clearTimeout(temporizador);
  }

  return { iniciar, rotear, estado, aoVoltar, irAoAlvo };
}

// No navegador, começa sozinho. No Node (testes), quem importa chama criarApp.
if (typeof window !== 'undefined' && typeof document !== 'undefined' && document.getElementById('app')) {
  criarApp({ doc: document, win: window, buscar: (u, o) => window.fetch(u, o) }).iniciar();
}

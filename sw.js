// INFO · sw.js
// O "service worker" do INFO: guarda no aparelho o app e as edições lidas, para abrir sem rede.
// Regras:
// - só arquivos deste site; pedido para fora nem passa por aqui;
// - o app (página, estilo, módulos, letras, ícones) vem da caixa da versão: todos os arquivos de uma
//   versão juntos, nunca um módulo novo com um velho. Versão nova chega quando este arquivo muda;
// - os dados (edições, índice, régua, feed) vêm da rede primeiro; se a rede falha, responde com erro
//   ou demora mais de 4 segundos, vale a cópia guardada, marcada com o cabeçalho x-info-copia;
// - só a página do app é guardada como página: abrir o feed ou o texto de uma edição não a substitui;
// - nada sobre o leitor é guardado: só cópias dos arquivos públicos do site.
//
// VERSAO é o resumo (sha256, 12 letras) do conteúdo dos arquivos do app. Mudou um arquivo do app, muda
// a VERSAO: o teste testes/site/sw.test.mjs calcula o valor certo e avisa.

const VERSAO = 'info-aa5db158d368';
const CAIXA_APP = `${VERSAO}-app`;
const CAIXA_DADOS = 'info-dados';
const ESPERA_DA_REDE_MS = 4000;
const EDICOES_GUARDADAS = 60;

const ARQUIVOS_DO_APP = [
  './',
  'index.html',
  'manifest.webmanifest',
  'assets/estilo.css',
  'assets/app.js',
  'assets/dom.js',
  'assets/nucleo.js',
  'assets/textos.js',
  'assets/vistas.js',
  'assets/fontes/IBMPlexSans-Regular.woff2',
  'assets/fontes/IBMPlexSans-Bold.woff2',
  'assets/fontes/IBMPlexMono-Regular.woff2',
  'assets/fontes/Syne-Bold.woff2',
  'assets/icones/icone.svg',
  'assets/icones/icone-32.png',
  'assets/icones/icone-180.png',
  'assets/icones/icone-192.png',
  'assets/icones/icone-512.png',
  'assets/icones/icone-mascara-512.png',
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(CAIXA_APP)
      // cache: 'reload' pula o cache do navegador: a caixa nova recebe os arquivos novos, não os de 10 minutos atrás
      .then((caixa) => caixa.addAll(ARQUIVOS_DO_APP.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes
        .filter((n) => n.startsWith('info-') && n !== CAIXA_APP && n !== CAIXA_DADOS)
        .map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

function escopo() {
  return self.registration ? self.registration.scope : self.location.href.replace(/[^/]*$/, '');
}

/** O caminho do pedido dentro do site ("edicoes/2026-11-23.json"), ou null se é de fora. */
function caminhoNoSite(url) {
  const base = escopo();
  if (!url.startsWith(base)) return null;
  return url.slice(base.length).split('#')[0].split('?')[0];
}

function ehDado(caminho) {
  return caminho.startsWith('edicoes/') || caminho.startsWith('dados/') || caminho === 'feed.xml';
}

function comPrazo(promessa, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('prazo')), ms);
    promessa.then((r) => { clearTimeout(t); resolve(r); }, (e) => { clearTimeout(t); reject(e); });
  });
}

/** A cópia guardada, com a marca de que não veio da rede agora. */
function marcarCopia(resposta) {
  const cabecalhos = new Headers(resposta.headers);
  cabecalhos.set('x-info-copia', '1');
  return new Response(resposta.body, { status: resposta.status, statusText: resposta.statusText, headers: cabecalhos });
}

async function podarEdicoes(caixa) {
  const pedidos = await caixa.keys();
  const edicoes = pedidos
    .map((p) => ({ p, c: caminhoNoSite(p.url) }))
    .filter((x) => x.c && /^edicoes\/\d{4}-\d{2}-\d{2}\.json$/.test(x.c))
    .sort((a, b) => (a.c < b.c ? 1 : -1));
  await Promise.all(edicoes.slice(EDICOES_GUARDADAS).map((x) => caixa.delete(x.p)));
}

/** Dados: rede primeiro; cópia guardada se a rede falha, erra ou demora. */
async function dadoDaRede(pedido, chave) {
  const caixa = await caches.open(CAIXA_DADOS);
  const daRede = fetch(pedido).then(async (resposta) => {
    if (resposta && resposta.ok && resposta.type === 'basic') {
      await caixa.put(chave, resposta.clone());
      podarEdicoes(caixa).catch(() => {});
    }
    return resposta;
  });
  daRede.catch(() => {}); // a falha de rede é tratada abaixo; não vira erro solto
  let resposta = null;
  try {
    resposta = await comPrazo(daRede, ESPERA_DA_REDE_MS);
  } catch {
    resposta = null;
  }
  if (resposta && resposta.ok) return resposta;
  const guardada = await caixa.match(chave);
  if (guardada) return marcarCopia(guardada);
  if (resposta) return resposta; // erro do servidor e nenhuma cópia: o app mostra a mensagem dele
  return daRede; // rede lenta e nenhuma cópia: espera a rede (ou devolve o erro dela)
}

/** App: a caixa da versão primeiro; o que faltar nela vem da rede e entra na caixa. */
async function doApp(pedido, chave) {
  const caixa = await caches.open(CAIXA_APP);
  const guardada = await caixa.match(chave);
  if (guardada) return guardada;
  const resposta = await fetch(pedido);
  if (resposta && resposta.ok && resposta.type === 'basic') await caixa.put(chave, resposta.clone());
  return resposta;
}

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request;
  if (pedido.method !== 'GET') return;
  const caminho = caminhoNoSite(pedido.url);
  if (caminho === null) return; // de fora: o INFO não pede nada de fora, e não intercepta
  if (pedido.mode === 'navigate') {
    // Só a página do app. O feed e o texto de uma edição abrem direto da rede, sem tocar na cópia.
    if (caminho === '' || caminho === 'index.html') evento.respondWith(doApp(pedido, './'));
    return;
  }
  const chave = new URL(caminho, escopo()).href;
  if (ehDado(caminho)) {
    evento.respondWith(dadoDaRede(pedido, chave));
  } else if (ARQUIVOS_DO_APP.includes(caminho)) {
    evento.respondWith(doApp(pedido, chave));
  }
});

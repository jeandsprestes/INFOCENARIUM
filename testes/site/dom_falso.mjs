// Um DOM falso, pequeno, só com o que o INFO usa. Sem biblioteca: os testes rodam no Node 18 puro.
// Seletores aceitos: tag, #id, .classe, [atributo], [atributo="valor"], [atributo^="começo"], :not(simples), descendente
// (espaço) e listas com vírgula.

class No {
  constructor(doc) {
    this.ownerDocument = doc;
    this.parentNode = null;
    this.childNodes = [];
  }

  appendChild(n) {
    if (n.parentNode) n.parentNode.removeChild(n);
    n.parentNode = this;
    this.childNodes.push(n);
    return n;
  }

  removeChild(n) {
    const i = this.childNodes.indexOf(n);
    if (i >= 0) this.childNodes.splice(i, 1);
    n.parentNode = null;
    return n;
  }

  replaceChildren(...nos) {
    for (const c of [...this.childNodes]) this.removeChild(c);
    for (const n of nos) this.appendChild(n);
  }

  get textContent() {
    return this.childNodes.map((c) => c.textContent).join('');
  }

  set textContent(v) {
    this.replaceChildren(this.ownerDocument.createTextNode(String(v)));
  }
}

class Texto extends No {
  constructor(doc, dado) {
    super(doc);
    this.nodeType = 3;
    this.data = String(dado);
  }

  get textContent() {
    return this.data;
  }
}

class Elemento extends No {
  constructor(doc, tag, ns = 'http://www.w3.org/1999/xhtml') {
    super(doc);
    this.nodeType = 1;
    this.localName = tag;
    this.tagName = ns === 'http://www.w3.org/1999/xhtml' ? tag.toUpperCase() : tag;
    this.namespaceURI = ns;
    this.atributos = new Map();
    this.ouvintes = {};
  }

  setAttribute(n, v) { this.atributos.set(n, String(v)); }
  getAttribute(n) { return this.atributos.has(n) ? this.atributos.get(n) : null; }
  hasAttribute(n) { return this.atributos.has(n); }
  removeAttribute(n) { this.atributos.delete(n); }
  get id() { return this.getAttribute('id') ?? ''; }
  get hidden() { return this.hasAttribute('hidden'); }
  get open() { return this.hasAttribute('open'); }
  get children() { return this.childNodes.filter((n) => n.nodeType === 1); }
  get classList() {
    const el = this;
    const lista = () => (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean);
    return {
      contains: (c) => lista().includes(c),
      add: (c) => { if (!lista().includes(c)) el.setAttribute('class', [...lista(), c].join(' ')); },
      remove: (c) => el.setAttribute('class', lista().filter((x) => x !== c).join(' ')),
    };
  }

  querySelectorAll(sel) {
    const grupos = lerLista(sel);
    const saida = [];
    const andar = (el) => {
      for (const f of el.children) {
        if (grupos.some((g) => casaComplexo(f, g))) saida.push(f);
        andar(f);
      }
    };
    andar(this);
    return saida;
  }

  querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
  matches(sel) { return lerLista(sel).some((g) => casaComplexo(this, g)); }
  closest(sel) {
    for (let e = this; e && e.nodeType === 1; e = e.parentNode) if (e.matches(sel)) return e;
    return null;
  }

  focus() { this.ownerDocument.activeElement = this; }
  scrollIntoView() { this.ownerDocument.rolagens.push(this); }
  addEventListener(tipo, fn) { (this.ouvintes[tipo] ??= []).push(fn); }
}

class Documento extends No {
  constructor() {
    super(null);
    this.ownerDocument = this;
    this.nodeType = 9;
    this.title = '';
    this.activeElement = null;
    this.visibilityState = 'visible';
    this.rolagens = [];
    this.ouvintes = {};
    this.documentElement = new Elemento(this, 'html');
    this.appendChild(this.documentElement);
    this.body = new Elemento(this, 'body');
    this.documentElement.appendChild(this.body);
  }

  createElement(tag) { return new Elemento(this, tag); }
  createElementNS(ns, tag) { return new Elemento(this, tag, ns); }
  createTextNode(t) { return new Texto(this, t); }
  getElementById(id) { return this.documentElement.querySelector(`#${id}`); }
  querySelector(sel) { return this.documentElement.querySelector(sel); }
  querySelectorAll(sel) { return this.documentElement.querySelectorAll(sel); }
  addEventListener(tipo, fn) { (this.ouvintes[tipo] ??= []).push(fn); }

  /** Dispara um evento no documento, como se viesse de `alvo` (o INFO escuta tudo no documento). */
  disparar(tipo, alvo, extra = {}) {
    let cancelado = false;
    const ev = { type: tipo, target: alvo, preventDefault: () => { cancelado = true; }, ...extra };
    for (const fn of this.ouvintes[tipo] ?? []) fn(ev);
    return !cancelado;
  }
}

// ------------------------------------------------------------------ seletores

function lerLista(sel) {
  return dividir(sel, ',').map((s) => s.trim()).filter(Boolean).map(lerComplexo);
}

function dividir(texto, separador) {
  const partes = [];
  let nivel = 0;
  let aspas = null;
  let atual = '';
  for (const ch of texto) {
    if (aspas) {
      if (ch === aspas) aspas = null;
      atual += ch;
      continue;
    }
    if (ch === '"' || ch === "'") aspas = ch;
    if (ch === '(' || ch === '[') nivel++;
    if (ch === ')' || ch === ']') nivel--;
    if (ch === separador && nivel === 0) {
      partes.push(atual);
      atual = '';
    } else {
      atual += ch;
    }
  }
  partes.push(atual);
  return partes;
}

function lerComplexo(sel) {
  return dividir(sel.trim().replace(/\s+/g, ' '), ' ').filter(Boolean).map(lerComposto);
}

function lerComposto(texto) {
  const c = { tag: null, id: null, classes: [], atributos: [], nao: [] };
  const re = /^(\*|[a-zA-Z][a-zA-Z0-9-]*)|#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:(\^?)="([^"]*)")?\]|:not\(([^)]*)\)/g;
  let m;
  let usado = 0;
  while ((m = re.exec(texto)) !== null) {
    if (m.index !== usado) throw new Error(`seletor que o DOM falso não lê: ${texto}`);
    usado = re.lastIndex;
    if (m[1]) c.tag = m[1] === '*' ? null : m[1].toLowerCase();
    else if (m[2]) c.id = m[2];
    else if (m[3]) c.classes.push(m[3]);
    else if (m[4]) c.atributos.push([m[4], m[6], m[5] === '^']);
    else if (m[7]) c.nao.push(lerComposto(m[7]));
  }
  if (usado !== texto.length) throw new Error(`seletor que o DOM falso não lê: ${texto}`);
  return c;
}

function casaComposto(el, c) {
  if (c.tag && el.localName.toLowerCase() !== c.tag) return false;
  if (c.id && el.getAttribute('id') !== c.id) return false;
  for (const k of c.classes) if (!el.classList.contains(k)) return false;
  for (const [nome, valor, prefixo] of c.atributos) {
    if (!el.hasAttribute(nome)) return false;
    if (valor === undefined) continue;
    const atual = el.getAttribute(nome);
    if (prefixo ? !atual.startsWith(valor) : atual !== valor) return false;
  }
  for (const n of c.nao) if (casaComposto(el, n)) return false;
  return true;
}

function casaComplexo(el, partes) {
  let i = partes.length - 1;
  if (!casaComposto(el, partes[i])) return false;
  let atual = el.parentNode;
  i--;
  while (i >= 0) {
    while (atual && atual.nodeType === 1 && !casaComposto(atual, partes[i])) atual = atual.parentNode;
    if (!atual || atual.nodeType !== 1) return false;
    atual = atual.parentNode;
    i--;
  }
  return true;
}

// ------------------------------------------------------------------ a página do INFO

/** Documento com o esqueleto do index.html que o app usa: camada, navegação, aviso vivo e a área do app. */
export function documentoDoInfo() {
  const doc = new Documento();
  const el = (tag, attrs = {}, ...filhos) => {
    const e = doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    for (const f of filhos) e.appendChild(typeof f === 'string' ? doc.createTextNode(f) : f);
    return e;
  };
  doc.body.appendChild(el('a', { class: 'pular', href: '#app' }, 'Pular para o conteúdo'));
  doc.body.appendChild(el('header', { class: 'topo' },
    el('p', { class: 'topo__caminho' }, el('a', { class: 'portal portal--marca', href: '#/' }, 'INFO'), el('span', { id: 'camada' }, '/ hoje')),
    el('nav', { class: 'topo__nav' },
      el('a', { class: 'portal', href: '#/arquivo', 'data-vista': 'arquivo' }, 'Arquivo'),
      el('a', { class: 'portal', href: '#/como-ler', 'data-vista': 'como-ler' }, 'Como ler'))));
  doc.body.appendChild(el('div', { id: 'aviso-vivo', role: 'status' }));
  doc.body.appendChild(el('main', { id: 'app', class: 'pagina', tabindex: '-1' }, el('p', { class: 'carregando' }, 'Carregando a edição…')));
  return doc;
}

/** Janela falsa: endereço, eventos, rolagem e relógios. */
export function janelaFalsa(hash = '') {
  const ouvintes = {};
  const win = {
    location: { hash },
    navigator: {},
    rolagens: [],
    addEventListener: (tipo, fn) => { (ouvintes[tipo] ??= []).push(fn); },
    scrollTo: (x, y) => win.rolagens.push([x, y]),
    setTimeout: () => 0,
    clearTimeout: () => {},
    disparar: async (tipo) => {
      for (const fn of ouvintes[tipo] ?? []) await fn({ type: tipo });
    },
    ouvintes,
  };
  return win;
}

export { Documento, Elemento };

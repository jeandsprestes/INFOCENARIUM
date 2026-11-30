// INFO · dom.js
// As vistas descrevem a página com nós simples ({tag, attrs, filhos}); aqui eles viram elementos.
// Texto vindo de JSON só entra como nó de texto ou como valor de atributo da lista abaixo.
// Este app não usa innerHTML, outerHTML, insertAdjacentHTML nem document.write.

const NS_SVG = 'http://www.w3.org/2000/svg';
const TAGS_SVG = new Set(['svg', 'use', 'path', 'circle', 'rect', 'line', 'polyline', 'g', 'title', 'text']);

/** Atributos que o app escreve. Qualquer outro é erro de programação, e não passa. */
const ATRIBUTOS = new RegExp('^(' + [
  'class', 'id', 'href', 'target', 'rel', 'role', 'tabindex', 'datetime', 'lang', 'translate', 'title',
  'type', 'hidden', 'open', 'disabled', 'scope', 'colspan', 'referrerpolicy', 'viewBox', 'width',
  'height', 'd', 'x', 'y', 'x1', 'x2', 'y1', 'y2', 'cx', 'cy', 'r', 'rx', 'points', 'fill', 'stroke',
  'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'font-size', 'text-anchor', 'focusable', 'aria-[a-z]+',
  'data-[a-z-]+',
].join('|') + ')$');

function achatar(filhos, saida = []) {
  for (const f of filhos) {
    if (f === null || f === undefined || f === false || f === '') continue;
    if (Array.isArray(f)) achatar(f, saida);
    else if (typeof f === 'number') saida.push(String(f));
    else saida.push(f);
  }
  return saida;
}

/** Um nó: h('p', {class: 'x'}, 'texto', h('b', null, 'mais')). */
export function h(tag, attrs, ...filhos) {
  return { tag, attrs: attrs || {}, filhos: achatar(filhos) };
}

/** Transforma o nó em elemento do documento `doc`. */
export function montar(no, doc) {
  if (typeof no === 'string') return doc.createTextNode(no);
  const el = TAGS_SVG.has(no.tag) ? doc.createElementNS(NS_SVG, no.tag) : doc.createElement(no.tag);
  for (const [nome, valor] of Object.entries(no.attrs)) {
    if (valor === null || valor === undefined || valor === false) continue;
    if (!ATRIBUTOS.test(nome)) throw new Error(`atributo não permitido: ${nome}`);
    el.setAttribute(nome, valor === true ? '' : String(valor));
  }
  for (const f of no.filhos) el.appendChild(montar(f, doc));
  return el;
}

/** O texto de um nó, como o leitor o veria (sem os ícones). Serve aos testes e ao título da aba. */
export function textoDe(no) {
  if (typeof no === 'string') return no;
  if (!no || TAGS_SVG.has(no.tag)) return '';
  return no.filhos.map(textoDe).join('');
}

/** Ícone do conjunto de símbolos do index.html. Sempre escondido do leitor de tela. */
export function icone(nome, classe = 'ic') {
  return h('svg', { class: classe, 'aria-hidden': 'true', focusable: 'false', viewBox: '0 0 16 16' },
    h('use', { href: `#i-${nome}` }));
}

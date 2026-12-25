import createDOMPurify from 'dompurify';
import {Marked} from 'marked';
import {createPreview, sourceAnchor} from './preview.js';

const citationPattern = /\[([1-9][0-9]*)\]/g;
const defaultLabels = {
  citation: 'Citation',
  sources: 'Sources',
  source: 'Source',
  openSource: 'Open source',
  close: 'Close citation',
};

/**
 * Render Markdown and numbered sources into DOM elements owned by the caller.
 * Pass {id, title, publisher?, quote?, url?, links?} records to render or addSources.
 */
export function createCitations(root, {sourcesTarget, labels: customLabels} = {}) {
  const doc = root.ownerDocument;
  const view = doc.defaultView;
  const labels = {...defaultLabels, ...customLabels};
  const purifier = createDOMPurify(view);
  const markdown = new Marked({
    gfm: true,
    breaks: true,
    renderer: {
      html({text}) {
        const literal = doc.createElement('span');
        literal.textContent = text;
        return literal.innerHTML;
      },
    },
  });
  const records = new Map();
  const originalNodes = [];
  const preview = createPreview(root, labels, id => records.get(id));
  let listed = [];
  let content = '';
  let frame;
  let destroyed = false;
  root.classList.add('citekit-answer');
  sourcesTarget?.classList.add('citekit-sources');

  function register(sources) {
    for (const source of sources ?? []) {
      const id = source?.id;
      if (!Number.isSafeInteger(id) || id <= 0) continue;
      const record = normalizeSource(source, labels.source + ' ' + id);
      records.set(id, record);
    }
  }

  function makeMarker(id) {
    const wrapper = doc.createElement('sup');
    wrapper.className = 'citekit-marker';
    const button = doc.createElement('button');
    button.type = 'button';
    button.dataset.citekitId = id;
    button.setAttribute('aria-label', labels.citation + ' ' + id);
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-expanded', 'false');
    button.textContent = '[' + id + ']';
    wrapper.append(button);
    return wrapper;
  }

  function insertMarkers(fragment) {
    const cited = new Set();
    const walker = doc.createTreeWalker(fragment, view.NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      if (!node.data.includes('[') || node.parentElement?.closest('a, pre, code, kbd, samp')) continue;
      let offset = 0;
      const result = doc.createDocumentFragment();
      for (const match of node.data.matchAll(citationPattern)) {
        const id = Number(match[1]);
        if (!records.has(id)) continue;
        cited.add(records.get(id));
        result.append(node.data.slice(offset, match.index), makeMarker(id));
        offset = match.index + match[0].length;
      }
      if (offset) {
        result.append(node.data.slice(offset));
        node.replaceWith(result);
      }
    }
    return [...cited];
  }

  function paintSourceList(cited) {
    if (!sourcesTarget || (listed.length === cited.length && listed.every((item, i) => item === cited[i]))) return;
    listed = cited;
    const list = doc.createElement('ol');
    list.setAttribute('aria-label', labels.sources);
    for (const source of cited) {
      const item = doc.createElement('li');
      const number = doc.createElement('span');
      number.className = 'citekit-source-number';
      number.textContent = '[' + source.id + ']';
      const details = doc.createElement('div');
      const title = source.links[0]
        ? sourceAnchor(doc, source.links[0].url, source.title)
        : doc.createElement('strong');
      title.textContent = source.title;
      details.append(title);
      if (source.publisher) {
        const publisher = doc.createElement('span');
        publisher.className = 'citekit-source-publisher';
        publisher.textContent = source.publisher;
        details.append(publisher);
      }
      item.append(number, details);
      list.append(item);
    }
    sourcesTarget.replaceChildren(...(cited.length ? [list] : []));
  }

  function paint() {
    const fragment = purifier.sanitize(markdown.parse(content), {
      USE_PROFILES: {html: true},
      FORBID_TAGS: ['img', 'button', 'form', 'input', 'iframe', 'video', 'audio', 'style'],
      FORBID_ATTR: ['class', 'style', 'id', 'name', 'role', 'target'],
      ALLOW_DATA_ATTR: false,
      ALLOW_ARIA_ATTR: false,
      RETURN_DOM_FRAGMENT: true,
    });
    for (const table of fragment.querySelectorAll('table')) {
      const wrap = doc.createElement('div');
      wrap.className = 'citekit-table';
      table.before(wrap);
      wrap.append(table);
    }
    const cited = insertMarkers(fragment);
    const next = [...fragment.childNodes];
    // Keep completed blocks and their focused citation buttons during streaming.
    let shared = 0;
    while (originalNodes[shared]?.isEqualNode(next[shared])) shared++;
    while (root.childNodes.length > shared) root.lastChild.remove();
    const newNodes = next.slice(shared);
    originalNodes.splice(shared, originalNodes.length - shared, ...newNodes.map(node => node.cloneNode(true)));
    root.append(...newNodes);
    paintSourceList(cited);
    preview.refresh();
  }

  function cancelPaint() {
    if (frame !== undefined) view.cancelAnimationFrame(frame);
    frame = undefined;
  }

  function schedulePaint() {
    if (frame !== undefined) return;
    frame = view.requestAnimationFrame(() => {
      frame = undefined;
      paint();
    });
  }

  function render({content: text = '', sources = []} = {}) {
    if (destroyed) return;
    cancelPaint();
    preview.close();
    records.clear();
    register(sources);
    content = text;
    paint();
  }

  function addSources(sources) {
    if (destroyed) return;
    register(sources);
    schedulePaint();
  }

  function append(chunk) {
    if (destroyed || typeof chunk !== 'string' || !chunk) return;
    content += chunk;
    schedulePaint();
  }

  function destroy() {
    if (destroyed) return;
    render();
    destroyed = true;
    preview.destroy();
    root.classList.remove('citekit-answer');
    sourcesTarget?.classList.remove('citekit-sources');
  }

  root.replaceChildren();
  sourcesTarget?.replaceChildren();
  return {render, addSources, append, reset: () => render(), destroy};
}

function httpUrl(text) {
  if (typeof text !== 'string') return '';
  try {
    const url = new URL(text);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

function string(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeSource(source, fallback) {
  const title = string(source.title) || fallback;
  const publisher = string(source.publisher);
  const quote = string(source.quote);
  const links = new Map();
  const options = [source, ...(Array.isArray(source.links) ? source.links : [])];
  for (const option of options) {
    const url = httpUrl(option?.url);
    if (url && !links.has(url)) links.set(url, {title: string(option.title) || title, url});
  }
  return {id: source.id, title, publisher, quote, links: [...links.values()]};
}

const markerSelector = 'button[data-citekit-id]';
let previewSequence = 0;

export function sourceAnchor(doc, url, text) {
  const anchor = doc.createElement('a');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.textContent = text;
  return anchor;
}

export function createPreview(root, labels, sourceFor) {
  const doc = root.ownerDocument;
  const view = doc.defaultView;
  const listeners = new view.AbortController();
  const panel = doc.createElement('div');
  do {
    panel.id = 'citekit-preview-' + ++previewSequence;
  } while (doc.getElementById(panel.id));
  panel.className = 'citekit-preview';
  panel.hidden = true;
  panel.tabIndex = -1;
  const title = doc.createElement('strong');
  title.id = panel.id + '-title';
  const publisher = doc.createElement('p');
  publisher.className = 'citekit-publisher';
  const excerpt = doc.createElement('p');
  excerpt.className = 'citekit-excerpt';
  const links = doc.createElement('div');
  links.className = 'citekit-links';
  const dismiss = doc.createElement('button');
  dismiss.className = 'citekit-close';
  dismiss.type = 'button';
  dismiss.textContent = labels.close;
  panel.append(title, publisher, excerpt, links, dismiss);
  doc.body.append(panel);

  let active;
  let shownSource;
  let pinned = false;
  let restoringFocus = false;
  let closeTimer;

  function listen(target, type, handler, options = {}) {
    target?.addEventListener(type, handler, {...options, signal: listeners.signal});
  }

  function findMarker(target) {
    const button = target?.closest?.(markerSelector);
    return button && root.contains(button) ? button : null;
  }

  function close(returnFocus = false) {
    view.clearTimeout(closeTimer);
    if (!active) return;
    const previous = active;
    previous.removeAttribute('aria-describedby');
    previous.removeAttribute('aria-controls');
    previous.setAttribute('aria-expanded', 'false');
    panel.hidden = true;
    active = shownSource = undefined;
    pinned = false;
    if (returnFocus && previous.isConnected) {
      restoringFocus = true;
      previous.focus({preventScroll: true});
      restoringFocus = false;
    }
  }

  function place() {
    if (!active) return;
    if (!root.contains(active)) {
      close();
      return;
    }
    const marker = active.getBoundingClientRect();
    const viewport = view.visualViewport;
    const left = viewport?.offsetLeft ?? 0;
    const top = viewport?.offsetTop ?? 0;
    const right = left + (viewport?.width ?? doc.documentElement.clientWidth);
    const bottom = top + (viewport?.height ?? doc.documentElement.clientHeight);
    if (marker.bottom <= top || marker.top >= bottom || marker.right <= left || marker.left >= right) {
      close();
      return;
    }
    const margin = 12;
    const gap = 8;
    panel.style.maxWidth = Math.max(0, right - left - margin * 2) + 'px';
    const cap = Math.max(0, Math.min(340, bottom - top - margin * 2));
    panel.style.maxHeight = cap + 'px';
    const height = panel.getBoundingClientRect().height;
    const below = bottom - marker.bottom - gap - margin;
    const above = marker.top - top - gap - margin;
    const openBelow = below >= height || below >= above;
    panel.style.maxHeight = Math.max(Math.min(120, cap), Math.min(cap, openBelow ? below : above)) + 'px';
    const bounds = panel.getBoundingClientRect();
    const x = Math.max(left + margin, Math.min(marker.left, right - margin - bounds.width));
    const y = openBelow ? marker.bottom + gap : marker.top - bounds.height - gap;
    panel.style.left = x + 'px';
    panel.style.top = Math.max(top + margin, Math.min(y, bottom - margin - bounds.height)) + 'px';
  }

  function fill(source) {
    shownSource = source;
    title.textContent = source.title;
    publisher.textContent = source.publisher;
    publisher.hidden = !source.publisher;
    excerpt.textContent = source.quote;
    excerpt.hidden = !source.quote;
    links.hidden = !pinned || !source.links.length;
    if (!pinned) {
      links.replaceChildren();
      return;
    }
    const existing = [...links.children];
    const anchors = source.links.map(({title, url}, i) => {
      const label = source.links.length === 1 ? labels.openSource : title;
      const anchor = existing[i]?.href === url ? existing[i] : sourceAnchor(doc, url, label);
      anchor.textContent = label;
      return anchor;
    });
    if (anchors.length !== existing.length || anchors.some((anchor, i) => anchor !== existing[i])) {
      const restore = links.contains(doc.activeElement);
      links.replaceChildren(...anchors);
      if (restore) dismiss.focus({preventScroll: true});
    }
  }

  function open(marker, pin = false) {
    if (!marker || restoringFocus || (pinned && !pin)) return;
    view.clearTimeout(closeTimer);
    if (active === marker && pinned === pin) return;
    const source = sourceFor(Number(marker.dataset.citekitId));
    if (!source) return;
    close();
    active = marker;
    pinned = pin;
    panel.setAttribute('role', pin ? 'dialog' : 'tooltip');
    if (pin) {
      panel.setAttribute('aria-labelledby', title.id);
      marker.setAttribute('aria-controls', panel.id);
      marker.setAttribute('aria-expanded', 'true');
    } else {
      panel.removeAttribute('aria-labelledby');
      marker.setAttribute('aria-describedby', panel.id);
    }
    dismiss.hidden = !pin;
    fill(source);
    panel.hidden = false;
    panel.scrollTop = 0;
    place();
    if (pin && active) panel.focus({preventScroll: true});
  }

  function scheduleClose() {
    view.clearTimeout(closeTimer);
    closeTimer = view.setTimeout(() => {
      if (!pinned && active && doc.activeElement !== active && !active.matches(':hover') && !panel.matches(':hover')) close();
    }, 180);
  }

  listen(root, 'pointerover', event => {
    if (event.pointerType !== 'touch') open(findMarker(event.target));
  });
  listen(root, 'pointerout', event => {
    if (active && findMarker(event.target) === active) scheduleClose();
  });
  listen(root, 'focusin', event => open(findMarker(event.target)));
  listen(root, 'focusout', scheduleClose);
  listen(root, 'click', event => {
    const marker = findMarker(event.target);
    if (marker === active && pinned) close(true);
    else open(marker, true);
  });
  listen(panel, 'pointerenter', () => view.clearTimeout(closeTimer));
  listen(panel, 'pointerleave', scheduleClose);
  listen(dismiss, 'click', () => close(true));
  listen(doc, 'keydown', event => {
    if (event.key === 'Escape' && active && !event.defaultPrevented) {
      // Leave Escape available to enclosing controls when only a hovered preview is active.
      if (panel.contains(doc.activeElement) || doc.activeElement === active) event.preventDefault();
      close(pinned);
    }
  });
  listen(doc, 'pointerdown', event => {
    if (active && !active.contains(event.target) && !panel.contains(event.target)) close();
  });
  listen(doc, 'focusin', event => {
    if (pinned && !panel.contains(event.target) && event.target !== active) close();
  });
  listen(doc, 'scroll', place, {capture: true, passive: true});
  listen(view, 'resize', place);
  listen(view.visualViewport, 'resize', place);
  listen(view.visualViewport, 'scroll', place);

  return {
    close,
    refresh() {
      if (!active) return;
      const source = sourceFor(Number(active.dataset.citekitId));
      if (!source || !root.contains(active)) {
        close();
        return;
      }
      if (source !== shownSource) fill(source);
      place();
    },
    destroy() {
      close();
      listeners.abort();
      panel.remove();
    },
  };
}

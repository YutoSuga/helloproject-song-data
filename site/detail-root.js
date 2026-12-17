const mounted = new WeakMap();
let sequence = 0;

// Each mount owns its subtree. Replacing a detail first invalidates its old requests.
export function createDetailRoot(container, markup, { preserveIds = false, onNavigate } = {}) {
  mounted.get(container)?.();
  const controller = new AbortController();
  const root = document.createElement('div');
  root.innerHTML = markup;
  root.className = 'detail-body';
  const prefix = `detail-${++sequence}-`;
  const nodes = new Map([...root.querySelectorAll('[id]')].map(node => [node.id, node]));
  for (const [id, node] of nodes) node.classList.add(`detail-${id}`);
  if (!preserveIds) {
    for (const [id, node] of nodes) node.id = prefix + id;
    for (const node of root.querySelectorAll('[aria-controls], [aria-labelledby], [aria-describedby], [for]')) {
      for (const attribute of ['aria-controls', 'aria-labelledby', 'aria-describedby', 'for']) {
        if (node.hasAttribute(attribute)) node.setAttribute(attribute, node.getAttribute(attribute).split(' ').map(id => nodes.has(id) ? prefix + id : id).join(' '));
      }
    }
  }
  const click = event => {
    const anchor = event.target.closest('a');
    if (!anchor || !root.contains(anchor) || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (onNavigate?.(anchor, event) === true) event.preventDefault();
  };
  root.addEventListener('click', click);
  container.replaceChildren(root);
  let cleanup = () => {};
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    controller.abort();
    cleanup();
    root.querySelectorAll('*').forEach(node => { node.onclick = null; });
    root.removeEventListener('click', click);
    root.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
    root.remove();
    if (mounted.get(container) === dispose) mounted.delete(container);
  };
  mounted.set(container, dispose);
  return { signal: controller.signal, root, find: id => nodes.get(id), dispose, onDispose: callback => { cleanup = callback; } };
}

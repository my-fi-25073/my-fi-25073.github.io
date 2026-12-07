const editor = '.catalog-editor-actions, [data-studio-layout-tools]';
const keys = new WeakMap();
function segment(element) {
  const href = element.getAttribute('href') || element.querySelector(':scope > a.kl-card-link')?.getAttribute('href');
  const image = element.getAttribute('data-full') || element.querySelector(':scope > button[data-full]')?.getAttribute('data-full');
  const identity = element.dataset.layoutKey || element.dataset.field || element.id ||
    (href && href.replace(/^\/site(?=\/)/, '')) || (image && 'photo') || element.getAttribute('aria-label');
  if (identity) return element.localName + ':' + identity;
  let index = 0;
  for (let prev = element.previousElementSibling; prev; prev = prev.previousElementSibling) {
    if (prev.localName === element.localName && !prev.matches(editor)) index++;
  }
  return element.localName + ':' + index;
}
export async function layoutKey(element, root) {
  if (!keys.has(element)) {
    const parts = [];
    for (let node = element; node && node !== root; node = node.parentElement) {
      parts.unshift(segment(node));
      if (node.hasAttribute('data-layout-key')) break;
    }
    keys.set(element, crypto.subtle.digest('SHA-256', new TextEncoder().encode(parts.join('\n')))
      .then(bytes => Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('')));
  }
  return keys.get(element);
}
export function layoutLabel(element) {
  return element.getAttribute('aria-label') || element.getAttribute('alt') || element.title ||
    element.querySelector(':scope > header h2, :scope > dt, :scope > h2, .kl-card-title')?.textContent?.trim() ||
    element.textContent?.trim().slice(0, 64) || element.localName;
}
export async function applyPageLayout(root, rules) {
  const nodes = root.querySelectorAll('*');
  await Promise.all(Array.from(nodes, async element => {
    if (element.closest(editor) || ['SCRIPT','STYLE','TEMPLATE'].includes(element.tagName)) return;
    const key = await layoutKey(element, root);
    element.toggleAttribute('data-layout-removed', rules[key] === false);
    if (element.hasAttribute('data-layout-default-hidden')) element.hidden = rules[key] !== true;
  }));
}

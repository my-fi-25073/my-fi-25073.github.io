// Shared by controls and galleries without initializing a document during server-side rendering.
const busyButtons = new WeakMap();
export function setButtonBusy(button, busy) {
  if (busy) {
    if (busyButtons.has(button)) return;
    busyButtons.set(button, { disabled: button.disabled, minWidth: button.style.minWidth });
    button.style.minWidth = button.getBoundingClientRect().width + 'px';
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
  } else {
    const previous = busyButtons.get(button);
    if (!previous) return;
    button.disabled = previous.disabled;
    button.style.minWidth = previous.minWidth;
    button.removeAttribute('aria-busy');
    busyButtons.delete(button);
  }
}

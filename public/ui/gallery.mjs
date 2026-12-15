import { galleryProfile, galleryAspectRatio, galleryRoles } from './gallery-profiles.mjs';
import { setButtonBusy } from './button-state.mjs';
export { galleryAspectRatio } from './gallery-profiles.mjs';
// Studio caches these URLs as immutable, including per-photo framing changes.
export const galleryPreviewFrame = '6x5-preview-v7';
/**
 * @typedef {{src:string,width:number,height:number}} ImageVariant
 * @typedef {{src?:string,url?:string,thumbnailUrl?:string,galleryUrl?:string,frameUrl?:string,srcset?:string,sizes?:string,width?:number,height?:number,alt?:string,presentation?:'icon'|'photo'|'render',mode?:'icon'|'photo'|'render',eager?:boolean,framed?:boolean,fillFrame?:boolean,preserveColor?:boolean,brandLabel?:string,springLabel?:{series:string,force:string},variants?:ImageVariant[],galleryVariants?:ImageVariant[]}} GalleryImage
 * @typedef {{title:string,href?:string,image?:GalleryImage|null,placeholderLogo?:GalleryImage|null,kind?:string,metadata?:Array<{label?:string,value:unknown}>,attributes?:Record<string,unknown>,headingLevel?:number,previewImage?:GalleryImage|null,insetImage?:GalleryImage|null,linkAttributes?:Record<string,unknown>}} GalleryCard
 */
const icons = {
  keycap: '<path d="m7 7 18 0 4 20H3L7 7Zm0 0 3 12h12l3-12M10 19 3 27m19-8 7 8"/>',
  keyboard: '<rect x="2" y="7" width="28" height="18" rx="2"/><path d="M6 11h2m4 0h2m4 0h2m4 0h2M6 15h2m4 0h2m4 0h2m4 0h2M6 20h2m4 0h10m3 0h1"/>',
  spring: '',
  lubricant: '<path d="M12 3h8v6l5 7v12H7V16l5-7V3Zm-1 16h10M12 7h8"/>',
  vendor: '<path d="M3 13h26L26 5H6l-3 8Zm2 0v15h22V13M12 28V18h8v10M3 13c0 4 6 4 6 0 0 4 7 4 7 0 0 4 7 4 7 0 0 4 6 4 6 0"/>',
};

// The same list contract is used by Astro markup and dynamically created Studio lists.
export function galleryAttributes(role, className = '', layout = '') {
  if (!Object.hasOwn(galleryRoles, role)) throw new Error('Unknown gallery role: ' + role);
  if (layout && !['rows', 'picker', 'pair', 'three-columns'].includes(layout)) {
    throw new Error('Unknown gallery layout: ' + layout);
  }
  return {
    class: className ? 'kl-gallery ' + className : 'kl-gallery',
    'data-gallery-role': role,
    ...(layout && { 'data-gallery-layout': layout }),
    ...(role === 'media' && { 'data-image-gallery': '' }),
  };
}

function galleryButton(label, text, className, activate) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'k-button ' + className;
  button.dataset.iconOnly = '';
  button.title = button.ariaLabel = label;
  button.textContent = text;
  button.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    if (className !== 'kl-gallery-remove' || event.detail < 2) activate(button);
  });
  return button;
}

// A gallery accepts a complete edit contract or renders a read-only list.
// Callbacks receive stable member keys, never DOM indices or display names.
export function createGallery(tag, role, { items = [], edit = null, layout } = {}) {
  const list = document.createElement(tag);
  for (const [name, value] of Object.entries(galleryAttributes(role, '', layout))) list.setAttribute(name, value);
  for (const item of items) list.append(item.element);
  if (!edit) return list;
  const { key, onReorder, onRemove, onError } = edit;
  if (!key || [onReorder, onRemove, onError].some(callback => typeof callback !== 'function')) {
    throw new Error('Editable galleries require a key, reorder, remove and error handlers.');
  }
  const editable = items.filter(item => !item.readOnly);
  const ids = editable.map(item => item.id);
  if (new Set(ids).size !== ids.length || editable.some(item => item.id == null || item.id === '' || !item.removeLabel)) {
    throw new Error('Each editable item needs a unique key and a removal label.');
  }
  list.dataset.galleryEditor = key;
  let pending = false;
  const locked = () => pending || !list.isConnected || Boolean(list.closest('[inert], fieldset:disabled'));
  let source = null;
  let highlighted = null;
  function clearTarget() {
    highlighted?.classList.remove('kl-drop-target');
    highlighted = null;
  }
  async function commit(index, destination, button) {
    if (locked() || destination === index) return;
    const removing = destination === null;
    const focusAfter = list.contains(document.activeElement);
    pending = true;
    list.setAttribute('aria-busy', 'true');
    if (button) setButtonBusy(button, true);
    try {
      if (removing) {
        await onRemove(ids[index]);
      } else {
        const order = ids.slice();
        const [moved] = order.splice(index, 1);
        order.splice(destination, 0, moved);
        await onReorder(order);
      }
      if (focusAfter && document.activeElement === document.body) {
        const current = document.querySelector('[data-gallery-editor="' + CSS.escape(key) + '"]');
        const cards = current?.querySelectorAll('[data-gallery-editable]') ?? [];
        const next = cards[removing ? Math.min(index, cards.length - 1) : destination];
        const target = next?.querySelector('.kl-card-link, [data-ui="media"], a[href], input, button:not(.kl-gallery-remove):not(.kl-gallery-move)')
          ?? next ?? current?.parentElement.querySelector('button:not(:disabled)');
        target?.focus({ preventScroll: true });
      }
    } catch (error) {
      onError(error);
    } finally {
      pending = false;
      list.removeAttribute('aria-busy');
      if (button) setButtonBusy(button, false);
    }
  }

  for (const [index, item] of editable.entries()) {
    const card = item.element.querySelector(':scope > .kl-card') ?? item.element;
    card.dataset.galleryEditable = '';
    if (!card.hasAttribute('tabindex')) card.tabIndex = -1;
    const remove = galleryButton(item.removeLabel, '×', 'kl-gallery-remove', button => commit(index, null, button));
    if (ids.length === 1) {
      card.append(remove);
      continue;
    }
    card.draggable = true;
    card.querySelectorAll('img, a').forEach(child => { child.draggable = false; });
    let fromControl = false;
    card.addEventListener('pointerdown', event => {
      fromControl = Boolean(event.target.closest('button:not([data-ui="media"]), input, select, textarea, [contenteditable="true"]'));
    });
    card.addEventListener('dragstart', event => {
      if (fromControl || locked() || !event.dataTransfer) {
        event.preventDefault();
        return;
      }
      source = index;
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('application/x-keylog-gallery', 'move');
    });
    card.addEventListener('dragover', event => {
      if (source === null) return;
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = 'move';
      if (highlighted !== card) {
        clearTarget();
        if (source !== index) {
          highlighted = card;
          card.classList.add('kl-drop-target');
        }
      }
    });
    card.addEventListener('dragleave', event => {
      if (highlighted === card && !card.contains(event.relatedTarget)) clearTarget();
    });
    card.addEventListener('drop', event => {
      if (source === null) return;
      event.preventDefault();
      event.stopPropagation();
      const from = source;
      source = null;
      clearTarget();
      void commit(from, index);
    });
    card.addEventListener('dragend', () => { source = null; clearTarget(); });
    const actions = document.createElement('div');
    actions.className = 'kl-order-actions';
    for (const step of [-1, 1]) {
      const to = index + step;
      const button = galleryButton(step < 0 ? 'Move earlier' : 'Move later', step < 0 ? '←' : '→',
        'kl-gallery-move', control => commit(index, to, control));
      button.disabled = to < 0 || to >= ids.length;
      actions.append(button);
    }
    card.append(actions, remove);
  }
  return list;
}

export function bindGalleryLink(link, open) {
  link.addEventListener('click', event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    event.stopPropagation();
    open();
  });
}

// Selection adds an existing record. A selected result stays visible and cannot be added twice.
export function createGalleryChoice(properties, { label, selected, action, selectedText, onSelect, onError, returnFocus }) {
  function render(status) {
    const template = document.createElement('template');
    template.innerHTML = renderGalleryCard({
      ...properties, metadata: [...(properties.metadata ?? []), { value: status }],
    });
    return template.content.firstElementChild;
  }
  if (selected) return render(selectedText);
  const card = render(action);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'k-button kl-gallery-select';
  button.dataset.variant = 'quiet';
  button.ariaLabel = label + ' ' + action;
  button.addEventListener('click', async () => {
    const list = card.closest('.kl-gallery');
    if (!list || list.ariaBusy === 'true') return;
    const focused = document.activeElement === button;
    list.ariaBusy = 'true';
    setButtonBusy(button, true);
    try {
      await onSelect();
      const next = card.nextElementSibling?.querySelector('button, a');
      if (card.isConnected) card.replaceWith(render(selectedText));
      if (focused && document.activeElement === document.body) {
        (next?.isConnected ? next : returnFocus)?.focus({ preventScroll: true });
      }
    } catch (error) {
      onError(error);
    } finally {
      list.removeAttribute('aria-busy');
      setButtonBusy(button, false);
    }
  });
  card.append(button);
  return card;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/gu, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function safeUrl(value) {
  const url = String(value ?? '').trim();
  if (!url || /[\u0000-\u001f]/u.test(url) || /^(?:javascript|data|vbscript):/iu.test(url)) return '';
  if (/^(?:https?:\/\/|\/|#|\.\.?\/)/u.test(url)) return url;
  return '';
}

function attributesHtml(attributes) {
  return Object.entries(attributes ?? {}).map(([name, value]) => {
    if (!/^(?:data-[a-z0-9-]+|aria-[a-z0-9-]+|id|title|tabindex|role)$/u.test(name) || value == null || value === false) return '';
    return ` ${name}="${escapeHtml(value === true ? '' : value)}"`;
  }).join('');
}

function iconKind(kind) {
  if(kind==='material')return 'material';
  if (kind === 'pcb') return 'pcb';
  if (kind.startsWith('keycap') || kind === 'kit') return 'keycap';
  if (kind.startsWith('switch')) return 'switch';
  return Object.hasOwn(icons, kind) ? kind : 'switch';
}

function iconMarkup(kind) {
  const type = iconKind(kind);
  if (type === 'switch' || type === 'keycap' || type === 'pcb' || type === 'material') return '';
  if (type === 'spring') return '<img class="kl-placeholder-icon kl-spring-illustration" src="/ui/spring-illustration.webp" alt="" loading="lazy" decoding="async">';
  return `<svg class="kl-placeholder-icon" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[type]}</svg>`;
}

/** Convert a published or Studio image to the shared card image contract.
 * @param {GalleryImage|null|undefined} image
 * @returns {GalleryImage|null}
 */
export function galleryImage(image, kind = 'switch') {
  if (!image) return null;
  const variants = (image.galleryVariants ?? image.variants ?? []).toSorted((a, b) => a.width - b.width);
  const first = variants[0];
  let src = image.galleryUrl ?? image.frameUrl ?? first?.src ?? image.url ?? image.thumbnailUrl ?? image.src;
  if (src?.startsWith('/media/')) {
    const url = new URL(src, 'http://keylog.local');
    if (url.searchParams.get('frame') === 'gallery') {
      url.searchParams.set('frame', 'gallery');
      if (!url.searchParams.has('w')) url.searchParams.set('w', '720');
      url.searchParams.set('aspect', galleryAspectRatio(kind));
      if (kind === 'keyboard') url.searchParams.set('frame', galleryPreviewFrame + '-card');
      src = url.pathname + url.search + url.hash;
    }
  }
  return {
    src,
    srcset: variants.map((variant) => `${safeUrl(variant.src)} ${Number(variant.width)}w`).join(', ') || image.srcset,
    sizes: image.sizes ?? '(min-width: 1200px) 25vw, (min-width: 700px) 33vw, 50vw',
    width: first?.width ?? image.width,
    height: first?.height ?? image.height,
    alt: image.alt ?? '',
    presentation: image.presentation ?? image.mode ?? (kind === 'vendor' ? 'icon' : kind === 'keyboard' ? 'photo' : 'render'),
    eager: image.eager === true,
    framed: image.framed === true || Boolean(image.galleryUrl || image.galleryVariants?.length || src?.includes('frame=gallery')),
    preserveColor: image.preserveColor === true,
    brandLabel: image.brandLabel,
    springLabel: image.springLabel,
  };
}

// Keep these reviewed series covers whole and extend their edges into the frame.
export const wholeSeriesArtwork = new Set([
  '48b65f00a22b', // Signature Plastics
  '58e96f5eaffc',
  'e24346e0b48a',
  '30c949fe9393', // KBDfans
  'e073080fad33', // PFU
  'aec04dc6ca7b', // Kailh
  '522c8e25edfa', // Chosfox
  '35b95939862c', // KLP diagram
  'fa65c9d06fe2', // CLP diagram
  '87cca4665ad1', // Cherry Vintage
  'cb41e66d0952', // PFF Verdant Retro
  '73dd0fbeb7b3', // LCK Retro
  '5e31feedfdc7', // NuPhy Coast
  '8ce065b18235', // MBK Engage
]);

/** Apply the series-list crop to the primary photo only. */
export function keycapSeriesCover(image, manufacturer, sleeveStatus) {
  if (!image || (manufacturer === 'GMK' && sleeveStatus === '슬리브 있음')) {
    return galleryImage(image, 'keycap');
  }
  const original = galleryImage({ ...image, galleryUrl: undefined, frameUrl: undefined, galleryVariants: undefined }, 'keycap');
  const digest = original.src?.match(/(?:\/media\/|-)([a-f0-9]{12})(?:[a-f0-9]{52}\?|-[0-9]+\.)/u)?.[1];
  if (wholeSeriesArtwork.has(digest) || image.galleryVariants?.[0]?.src.includes('-6x5-extended-')) {
    const framed = galleryImage(image, 'keycap');
    if (image.galleryUrl) {
      const url = new URL(image.galleryUrl, 'http://keylog.local');
      url.searchParams.set('frame', galleryPreviewFrame + '-card');
      framed.src = url.pathname + url.search;
    }
    framed.presentation = 'photo';
    return framed;
  }
  return { ...original, fillFrame: true };
}

/** A manufacturer mark uses the approved source image without a gallery frame.
 * The adjacent heading owns its accessible name.
 * @param {GalleryImage|null|undefined} logo
 */
export function renderBrandMark(logo) {
  if (!logo) return '';
  const image = galleryImage({ ...logo, galleryUrl: undefined, galleryVariants: undefined }, 'vendor');
  const src = safeUrl(image?.src);
  if (!src) return '';
  const displayKey = logo.galleryUrl?.match(/[?&]display=([a-f0-9]+)/u)?.[1];
  const brandSrc = /^\/media\/[a-f0-9]{64}\?/u.test(src)
    ? `${src}&frame=brand&v=1${displayKey ? `&display=${displayKey}` : ''}` : src;
  return `<img class="k-brand-mark" src="${escapeHtml(brandSrc)}" alt="" aria-hidden="true"${image.width ? ` width="${Number(image.width)}"` : ''}${image.height ? ` height="${Number(image.height)}"` : ''} loading="lazy" decoding="async">`;
}

/**
 * @param {GalleryImage|null|undefined} image
 * @param {string} kind
 * @param {GalleryImage|null|undefined} placeholderLogo
 * @param {GalleryImage|null|undefined} insetImage
 */
export function renderGalleryMedia(image, kind = 'switch', placeholderLogo = null, insetImage = null) {
  const aspect = galleryAspectRatio(kind);
  const value = galleryImage(image, kind);
  const src = safeUrl(value?.src);
  const mode = src && ['icon', 'photo', 'render'].includes(value.presentation) ? value.presentation : 'icon';
  const fit = image?.fillFrame ? ' data-fit="cover"' : '';
  const imageHtml = src ? `<img${fit} src="${escapeHtml(src)}"${value.srcset ? ` srcset="${escapeHtml(value.srcset)}" sizes="${escapeHtml(value.sizes)}"` : ''}${value.width ? ` width="${Number(value.width)}"` : ''}${value.height ? ` height="${Number(value.height)}"` : ''} alt="${escapeHtml(value.alt)}" loading="${value.eager ? 'eager' : 'lazy'}" decoding="async">` : '';
  const logo = !src && iconKind(kind) !== 'switch' && placeholderLogo
    ? galleryImage({ ...placeholderLogo, galleryUrl: undefined, galleryVariants: undefined }, 'vendor') : null;
  const logoSrc = safeUrl(logo?.src);
  const logoHtml = logoSrc ? `<img class="kl-placeholder-logo" src="${escapeHtml(logoSrc)}" alt="${escapeHtml(logo.alt)}" loading="lazy" decoding="async"${logo.preserveColor ? ' data-preserve-color="true"' : ''}>` : '';
  const insetSrc = safeUrl(galleryImage(insetImage, kind)?.src);
  const inset = insetSrc ? `<img class="kl-tuning-inset" src="${escapeHtml(insetSrc)}" alt="Tuning photo" loading="lazy" decoding="async">` : '';
  const forceParts = String(value?.springLabel?.force ?? '').match(/^(\d+(?:\.\d+)?)\s*(.*)$/u);
  const forceLabel = forceParts ? `${escapeHtml(forceParts[1])}<small class="kl-spring-unit">${escapeHtml(forceParts[2])}</small>` : escapeHtml(value?.springLabel?.force);
  const label = src && value.springLabel
    ? `<div class="kl-spring-label"><span class="kl-spring-series">${escapeHtml(value.springLabel.series).replace(/ (\d+)$/u, '\u00a0$1')}</span><strong class="kl-spring-force">${forceLabel}</strong></div>`
    : src && value.brandLabel ? `<span class="kl-brand-label">${escapeHtml(value.brandLabel)}</span>` : '';
  return `<div class="kl-media" data-gallery-profile="${galleryProfile(kind)}" data-gallery-kind="${iconKind(kind)}" data-gallery-aspect="${aspect}" data-media-kind="${mode}"${value?.framed ? ' data-preframed="true"' : ''}${value?.preserveColor ? ' data-preserve-color="true"' : ''}${value?.springLabel ? ' data-spring-label="true"' : ''}${label ? ' data-brand-label="true"' : ''}${src ? '' : ' data-placeholder="true"'} data-placeholder-kind="${iconKind(kind)}">${imageHtml}${src ? label : iconMarkup(kind) + logoHtml}${inset}</div>`;
}

/** One card structure for Astro output and the editable Studio gallery.
 * @param {GalleryCard} options
 */
export function renderGalleryCard({ title, href = '', image = null, placeholderLogo = null, kind = 'switch', metadata = [], attributes = {}, headingLevel = 3, previewImage = null, insetImage = null, linkAttributes = {} }) {
  const tag = headingLevel === 2 ? 'h2' : headingLevel === 3 ? 'h3' : 'strong';
  const metadataHtml = metadata.map(({ label, value }) => {
    const values = (Array.isArray(value) ? value : [value]).filter((item) => item != null && String(item).trim());
    if (!values.length) return '';
    const definitions = values.map((item) => `<dd>${escapeHtml(item)}</dd>`).join('');
    return `<div${Array.isArray(value) ? ' data-field-layout="stacked"' : ''}>${label ? `<dt>${escapeHtml(label)}</dt>` : ''}${definitions}</div>`;
  }).join('');
  const preview = previewImage ? `<template data-gallery-preview>${renderGalleryMedia(previewImage, kind)}</template>` : '';
  const body = `${renderGalleryMedia(image, kind, placeholderLogo, insetImage)}${preview}<div class="kl-card-copy"><${tag} class="kl-card-title">${escapeHtml(title)}</${tag}>${metadataHtml ? `<dl class="kl-card-fields">${metadataHtml}</dl>` : ''}</div>`;
  const destination = safeUrl(href);
  const link = destination ? `<a class="kl-card-link" href="${escapeHtml(destination)}"${attributesHtml(linkAttributes)}>${body}</a>` : `<div class="kl-card-link"${attributesHtml(linkAttributes)}>${body}</div>`;
  return `<article class="kl-card"${attributesHtml(attributes)}>${link}</article>`;
}

// The full-size source is supplied by the media owner. Opening a photo never starts an edit.
export function photoAttributes(src, alt, label) {
  return /** @type {const} */ ({ type: 'button', 'data-ui': 'media', 'data-lightbox-open': '', 'data-full': src,
    'data-alt': alt, 'aria-label': label });
}

export function createGalleryPhoto(item, kind, label, alt, preview = item) {
  const src = item.extendedDisplayUrl || item.cutoutDisplayUrl || (['image/heic', 'image/heif', 'image/tiff'].includes(item.mime)
    ? item.displayUrl : item.originalUrl || item.displayUrl);
  const button = document.createElement('button');
  button.className = 'image-gallery-button';
  for (const [name, value] of Object.entries(photoAttributes(src, alt, label))) button.setAttribute(name, value);
  button.innerHTML = renderGalleryMedia(preview, kind);
  return button;
}

function bindAlbums(root) {
  for (const album of root.querySelectorAll('.post-album')) {
    const controls = album.querySelector('.album-controls');
    if (!controls) continue;
    const track = album.querySelector('.album-track');
    const [previous, next] = controls.querySelectorAll('button');
    const count = track.children.length;
    const index = () => Math.round(track.scrollLeft / Math.max(track.clientWidth, 1));
    function show(position) {
      track.scrollTo({ left: Math.max(0, Math.min(position, count - 1)) * track.clientWidth });
    }
    function sync() {
      const current = index();
      previous.disabled = current === 0;
      next.disabled = current === count - 1;
      controls.querySelector('output').value = `${current + 1} / ${count}`;
    }
    previous.onclick = () => show(index() - 1);
    next.onclick = () => show(index() + 1);
    track.onkeydown = event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      show(index() + (event.key === 'ArrowRight' ? 1 : -1));
    };
    track.addEventListener('scroll', sync, { passive: true });
    new ResizeObserver(sync).observe(track);
    controls.hidden = false;
    sync();
  }
}

function bindLightbox(root, dialog) {
  dialog.innerHTML = `
    <button class="lightbox-close k-button" data-icon-only data-variant="quiet" type="button" aria-label="Close">×</button>
    <button class="lightbox-nav is-prev k-button" data-icon-only data-variant="quiet" type="button" data-lightbox-prev aria-label="Previous photo">←</button>
    <figure>
      <img data-lightbox-image alt="">
      <figcaption><span data-lightbox-count></span><span data-lightbox-caption></span></figcaption>
    </figure>
    <button class="lightbox-nav is-next k-button" data-icon-only data-variant="quiet" type="button" data-lightbox-next aria-label="Next photo">→</button>`;
  const image = dialog.querySelector('[data-lightbox-image]');
  const close = dialog.querySelector('.lightbox-close');
  const previous = dialog.querySelector('[data-lightbox-prev]');
  const next = dialog.querySelector('[data-lightbox-next]');
  const caption = dialog.querySelector('[data-lightbox-caption]');
  const count = dialog.querySelector('[data-lightbox-count]');
  let current = 0;
  let photos = [];
  let origin;

  function show(index) {
    current = Math.max(0, Math.min(photos.length - 1, index));
    const photo = photos[current];
    image.alt = photo.dataset.alt;
    image.src = photo.dataset.full;
    caption.textContent = photo.dataset.caption ?? '';
    count.textContent = photos.length > 1 ? (current + 1) + ' / ' + photos.length : '';
    previous.disabled = current === 0;
    next.disabled = current + 1 === photos.length;
  }
  function open(trigger) {
    const group = trigger.closest('[data-image-gallery]');
    origin = trigger;
    photos = !group || trigger.hasAttribute('data-single-photo') ? [trigger]
      : [...group.querySelectorAll('[data-lightbox-open]:not([data-single-photo])')];
    show(photos.indexOf(trigger));
    dialog.showModal();
    document.documentElement.classList.add('has-lightbox');
    close.focus();
  }
  root.addEventListener('click', event => {
    const trigger = event.target.closest('[data-lightbox-open]');
    if (!trigger) return;
    event.preventDefault();
    open(trigger);
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog || event.target.matches('figure')) dialog.close();
  });
  previous.addEventListener('click', () => show(current - 1));
  next.addEventListener('click', () => show(current + 1));
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      show(current + (event.key === 'ArrowLeft' ? -1 : 1));
    }
    if (event.key === 'Escape') event.stopPropagation();
  });
  let touchStart;
  dialog.addEventListener('touchstart', event => { touchStart = event.changedTouches[0].clientX; }, { passive: true });
  dialog.addEventListener('touchend', event => {
    const delta = event.changedTouches[0].clientX - touchStart;
    if (Math.abs(delta) > 50) show(current + (delta > 0 ? -1 : 1));
  }, { passive: true });
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('has-lightbox');
    const url = new URL(location.href);
    if (url.searchParams.has('photo')) {
      url.searchParams.delete('photo');
      history.replaceState(history.state, '', url);
    }
    if (origin?.isConnected) origin.focus();
    photos = [];
    origin = null;
  });
  const requested = new URL(location.href).searchParams.get('photo');
  const initial = requested && [...root.querySelectorAll('[data-lightbox-open]')].find(
    trigger => trigger.dataset.full.split('/media/').at(-1) === requested);
  if (initial) open(initial);
}

const boundRoots = new WeakSet();
export function bindGalleryInteractions(root) {
  if (boundRoots.has(root)) return;
  boundRoots.add(root);
  const dialog = root.querySelector('[data-lightbox]');
  if (dialog) bindLightbox(root, dialog);
  bindAlbums(root);
  // The containing scope follows dynamic Studio lists as well as server-rendered lists.
  const scopes = () => root.querySelectorAll('.kl-gallery').forEach((list) => list.parentElement.classList.add('kl-gallery-scope'));
  scopes();
  new MutationObserver(scopes).observe(root, { childList: true, subtree: true });
  const cardFrom = (target) => target instanceof Element ? target.closest('.kl-card') : null;
  function loadPreview(card) {
    const template = card.querySelector('template[data-gallery-preview]');
    if (!template) return;
    const media = template.content.firstElementChild.cloneNode(true);
    media.classList.add('kl-preview');
    const image = media.querySelector('img');
    if (image) {
      image.addEventListener('load', () => media.classList.add('is-loaded'), { once: true });
      image.loading = 'eager';
    }
    card.querySelector('.kl-media').append(media);
    template.remove();
    if (image?.complete && image.naturalWidth > 0) media.classList.add('is-loaded');
  }
  root.addEventListener('pointerover', (event) => {
    if (event.pointerType === 'touch') return;
    const card = cardFrom(event.target);
    if (!card || card === cardFrom(event.relatedTarget)) return;
    card.dataset.galleryHovered = '';
    loadPreview(card);
  });
  root.addEventListener('pointerout', (event) => {
    const card = cardFrom(event.target);
    if (card && card !== cardFrom(event.relatedTarget)) delete card.dataset.galleryHovered;
  });
  root.addEventListener('focusin', (event) => {
    const card = cardFrom(event.target);
    if (card && event.target.matches(':focus-visible')) loadPreview(card);
  });
  function showImageFailure(image) {
    if (!(image instanceof HTMLImageElement) || !image.parentElement?.matches('.kl-media')) return;
    const media = image.parentElement;
    if (media.dataset.mediaError) return;
    image.remove();
    media.dataset.mediaError = 'true';
    const error = document.createElement('span');
    error.className = 'kl-media-error';
    error.setAttribute('role', 'status');
    error.textContent = 'Image unavailable';
    media.append(error);
    if (media.classList.contains('kl-preview')) media.classList.add('is-loaded');
  }
  root.addEventListener('error', (event) => showImageFailure(event.target), true);
  for (const image of root.querySelectorAll('.kl-media > img')) {
    if (image.complete && image.naturalWidth === 0) showImageFailure(image);
  }

}

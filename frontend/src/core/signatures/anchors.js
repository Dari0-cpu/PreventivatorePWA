/**
 * A quale punto del documento è attaccato un timbro o una firma.
 *
 * Il documento è una pagina che scorre: in stampa i salti pagina spostano tutto. Per questo
 * la posizione non è "x,y del foglio" ma "x,y in mm rispetto a un elemento": un riquadro
 * firma (`sign`) o il blocco di testo più vicino (`leaf`). L'elemento si ritrova dal suo
 * testo, e se il testo è cambiato dalla sua posizione nell'elenco.
 */

export const PX_PER_MM = 96 / 25.4;
/** Entro questa distanza da un riquadro firma, ci si attacca a quello. */
const SIGN_REACH_MM = 12;

const SIGN = '.dico-sign-box, .pk-signature, .pq-sign-box, [data-sign-box]';
const BLOCK = 'p, li, td, th, h1, h2, h3, h4, div';

function candidates(root, kind) {
  if (kind === 'sign') return [...root.querySelectorAll(SIGN)];
  return [...root.querySelectorAll(BLOCK)].filter(
    (el) => !el.querySelector(BLOCK) && !el.closest(SIGN) && !el.closest('svg'),
  );
}

function labelOf(el, kind) {
  const source = kind === 'sign' ? el.querySelector('.pk-label, .pq-sign-label') || el.firstElementChild || el : el;
  return (source.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);
}

/** Elemento -> riferimento da salvare nel documento. */
export function describeAnchor(root, el, kind) {
  const list = candidates(root, kind);
  const label = labelOf(el, kind);
  const index = list.indexOf(el);
  const nth = list.slice(0, index).filter((item) => labelOf(item, kind) === label).length;
  return { kind, label, nth, index };
}

/** Riferimento salvato -> elemento, oppure null se nel documento non c'è più. */
export function resolveAnchor(root, anchor) {
  if (!anchor) return null;
  const list = candidates(root, anchor.kind);
  const same = list.filter((el) => labelOf(el, anchor.kind) === anchor.label);
  return same[anchor.nth] || list[anchor.index] || null;
}

function distance(rect, x, y) {
  const dx = Math.max(rect.left - x, 0, x - rect.right);
  const dy = Math.max(rect.top - y, 0, y - rect.bottom);
  return Math.hypot(dx, dy);
}

function nearest(list, x, y) {
  let best = null;
  for (const el of list) {
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) continue;
    const d = distance(rect, x, y);
    if (!best || d < best.d) best = { el, d };
  }
  return best;
}

/** px a schermo per ogni px del documento (l'anteprima può essere rimpicciolita). */
export function scaleOf(el) {
  return (el.offsetWidth && el.getBoundingClientRect().width / el.offsetWidth) || 1;
}

/** Punto dello schermo -> { anchor, x, y }: mm dal centro orizzontale e dal bordo alto dell'elemento. */
export function locate(root, clientX, clientY) {
  const signBox = nearest(candidates(root, 'sign'), clientX, clientY);
  const kind = signBox && signBox.d <= SIGN_REACH_MM * PX_PER_MM * scaleOf(signBox.el) ? 'sign' : 'leaf';
  const el = kind === 'sign' ? signBox.el : (nearest(candidates(root, 'leaf'), clientX, clientY) || signBox)?.el;
  if (!el) return null;

  const rect = el.getBoundingClientRect();
  const unit = scaleOf(el) * PX_PER_MM;
  const centerX = el.clientLeft + (el.clientWidth || el.offsetWidth) / 2;
  return {
    anchor: describeAnchor(root, el, el === signBox?.el ? 'sign' : 'leaf'),
    x: (clientX - rect.left) / unit - centerX / PX_PER_MM,
    y: (clientY - rect.top) / unit - el.clientTop / PX_PER_MM,
  };
}

import { resolveAnchor } from './anchors';
import { dataUrlToBlob } from '../data/attachments';
import { boundsOf } from './marks';

/**
 * Disegna timbri e firme dentro il documento già montato, attaccandoli al loro elemento.
 * I nodi si gestiscono a mano (niente portali): React può riscrivere il testo di un
 * elemento o toglierlo senza inciampare in figli che non conosce; `syncMarks` li rimette.
 *
 * - modifica: un nodo per elemento, con le maniglie
 * - anteprima e stampa: gli elementi dello stesso punto fusi in UNA immagine, alla
 *   risoluzione di una scansione. Nel PDF non c'è il timbro originale da estrarre.
 */

const SCAN_DPI = 240;
const NODE = 'sm-node';

const images = new Map(); // id allegato -> Promise<HTMLImageElement|null>
const baked = new Map(); // chiave del gruppo -> data URL
const pending = new Set();

function track(promise) {
  pending.add(promise);
  promise.finally(() => pending.delete(promise));
  return promise;
}

/** Aspetta le immagini di timbri e firme ancora in caricamento. */
export async function marksSettled() {
  while (pending.size) await Promise.allSettled([...pending]);
}

/** Uscita dall'account: niente immagini in memoria. */
export function clearMarkImages() {
  images.forEach((promise) => promise.then((img) => img && URL.revokeObjectURL(img.src)));
  images.clear();
  baked.clear();
}

export function loadMarkImage(ref, attachments) {
  if (!images.has(ref.id)) {
    const promise = (async () => {
      const blob = ref.src ? dataUrlToBlob(ref.src) : await attachments.getBlob(ref);
      if (!blob) return null;
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = URL.createObjectURL(blob);
      });
      return img;
    })().catch(() => null);
    images.set(ref.id, promise);
    // Non trovata (es. offline): si ritenta la prossima volta
    promise.then((img) => !img && images.delete(ref.id));
  }
  return images.get(ref.id);
}

const keyOf = (marks) => JSON.stringify(marks.map((m) => [m.image.id, m.x, m.y, m.w, m.ratio, m.angle, m.opacity]));

/** Più elementi in una sola immagine (data URL) grande `boundsOf(marks)`; null se ne manca una. */
export async function bakeMarks(marks, attachments) {
  const key = keyOf(marks);
  if (baked.has(key)) return baked.get(key);
  const loaded = await Promise.all(marks.map((mark) => loadMarkImage(mark.image, attachments)));
  if (loaded.some((img) => !img)) return null;

  const box = boundsOf(marks);
  const unit = SCAN_DPI / 25.4;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(box.width * unit));
  canvas.height = Math.max(1, Math.ceil(box.height * unit));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingQuality = 'high';
  marks.forEach((mark, index) => {
    const h = mark.w * mark.ratio;
    ctx.save();
    ctx.globalAlpha = mark.opacity;
    ctx.translate((mark.x - box.left) * unit, (mark.y - box.top) * unit);
    ctx.rotate((mark.angle * Math.PI) / 180);
    ctx.drawImage(loaded[index], (-mark.w / 2) * unit, (-h / 2) * unit, mark.w * unit, h * unit);
    ctx.restore();
  });
  const src = canvas.toDataURL('image/png');
  if (baked.size > 40) baked.clear();
  baked.set(key, src);
  return src;
}

const mm = (value) => `${Math.round(value * 100) / 100}mm`;

/** Posizione e aspetto di un nodo in modifica (usata anche mentre si trascina). */
export function placeNode(node, mark) {
  const h = mark.w * mark.ratio;
  node.style.left = `calc(50% + ${mm(mark.x - mark.w / 2)})`;
  node.style.top = mm(mark.y - h / 2);
  node.style.width = mm(mark.w);
  node.style.height = mm(h);
  node.style.transform = `rotate(${mark.angle}deg)`;
  node.firstChild.style.opacity = mark.opacity;
}

function createNode(alt) {
  const node = document.createElement('span');
  node.className = NODE;
  const img = document.createElement('img');
  img.alt = alt;
  img.draggable = false;
  node.append(img);
  return node;
}

function show(node, promise) {
  node.dataset.state = 'loading';
  track(
    promise.then((src) => {
      node.dataset.state = src ? 'ready' : 'missing';
      if (src) node.firstChild.src = src;
    }),
  );
}

const nameOf = (kind) => ({ timbro: 'Timbro', firma: 'Firma', data: 'Data' })[kind];

function attach(anchorEl, node) {
  if (getComputedStyle(anchorEl).position === 'static') anchorEl.style.position = 'relative';
  if (node.parentNode !== anchorEl) anchorEl.append(node);
}

/** Allinea i nodi in `root` all'elenco. Ritorna gli id degli elementi senza più un punto d'appoggio. */
export function syncMarks(root, marks, { attachments, editing = false, selectedId = null }) {
  const existing = new Map([...root.querySelectorAll(`.${NODE}`)].map((node) => [node.dataset.key, node]));
  const lost = [];
  const groups = new Map(); // elemento -> marks

  marks.forEach((mark) => {
    const el = resolveAnchor(root, mark.anchor);
    if (!el) lost.push(mark.id);
    else groups.set(el, [...(groups.get(el) || []), mark]);
  });

  const take = (key, make) => {
    const old = existing.get(key);
    if (old && old.dataset.state !== 'missing') {
      existing.delete(key);
      return old;
    }
    const node = make();
    node.dataset.key = key;
    return node;
  };

  groups.forEach((group, el) => {
    if (editing) {
      group.forEach((mark) => {
        const node = take(`edit:${mark.id}:${mark.image.id}`, () => {
          const created = createNode(nameOf(mark.kind));
          created.dataset.markId = mark.id;
          ['resize', 'rotate'].forEach((action) => {
            const handle = document.createElement('i');
            handle.className = `sm-handle is-${action}`;
            handle.dataset.action = action;
            created.append(handle);
          });
          show(created, loadMarkImage(mark.image, attachments).then((img) => img?.src));
          return created;
        });
        node.classList.toggle('is-selected', mark.id === selectedId);
        placeNode(node, mark);
        el.append(node); // l'ordine dell'elenco è l'ordine di sovrapposizione
        attach(el, node);
      });
      return;
    }

    const node = take(`${group.map((m) => m.id).join()}|${keyOf(group)}`, () => {
      const created = createNode([...new Set(group.map((mark) => nameOf(mark.kind)))].join(' e '));
      const box = boundsOf(group);
      created.style.left = `calc(50% + ${mm(box.left)})`;
      created.style.top = mm(box.top);
      created.style.width = mm(box.width);
      created.style.height = mm(box.height);
      show(created, bakeMarks(group, attachments));
      return created;
    });
    attach(el, node);
  });

  existing.forEach((node) => node.remove());
  return lost;
}

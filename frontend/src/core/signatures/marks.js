import { makeId } from '../id';

/**
 * Timbri e firme messi su un documento: `doc.sign_marks`.
 *
 * { id, kind: 'timbro'|'firma'|'data', image: {id,path,caption} (data: {id,src}), anchor, x, y, w, ratio, angle, opacity }
 *   x, y   centro, in mm rispetto all'elemento `anchor` (vedi anchors.js)
 *   w      larghezza in mm; ratio = altezza / larghezza
 *
 * Il documento tiene il riferimento all'immagine usata quel giorno: cambiare il timbro
 * non tocca i documenti già timbrati.
 */

export const MARKS_FIELD = 'sign_marks';
export const MIN_W = 10;
export const MAX_W = 160;

export const marksOf = (doc) => (Array.isArray(doc?.[MARKS_FIELD]) ? doc[MARKS_FIELD] : []);

const round = (n) => Math.round(n * 100) / 100;
export const clampWidth = (w) => round(Math.min(MAX_W, Math.max(MIN_W, w)));

/** Gradi tra -180 e 180, con aggancio alla posizione dritta. */
export function snapAngle(degrees) {
  const angle = ((((degrees + 180) % 360) + 360) % 360) - 180;
  return Math.abs(angle) < 3 ? 0 : Math.round(angle);
}

/** Larghezza di partenza: sta in un riquadro firma. */
function startWidth(kind, ratio) {
  if (kind === 'data') return 26;
  return kind === 'timbro' ? Math.min(52, 26 / ratio) : Math.min(42, 24 / ratio);
}

const ORDER = ['timbro', 'firma', 'data'];

/** Elementi creati da un clic. Con timbro e firma insieme, la firma va un po' sopra il timbro; la data sotto. */
export function createMarks(assets, spot) {
  const both = assets.length > 1;
  return [...assets]
    .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))
    .map((asset) => {
      const shift = both && asset.kind === 'firma' ? 5 : 0;
      return {
        id: makeId(),
        kind: asset.kind,
        image: asset.image,
        ratio: asset.ratio,
        anchor: spot.anchor,
        x: round(spot.x + shift),
        y: round(spot.y + (both && asset.kind === 'data' ? 18 : shift / 2)),
        w: clampWidth(startWidth(asset.kind, asset.ratio)),
        angle: 0,
        opacity: 0.96,
      };
    });
}

export const updateMark = (marks, id, patch) => marks.map((mark) => (mark.id === id ? { ...mark, ...patch } : mark));
export const removeMark = (marks, id) => marks.filter((mark) => mark.id !== id);

/** Copia leggermente spostata, davanti alle altre. */
export function duplicateMark(marks, id) {
  const source = marks.find((mark) => mark.id === id);
  if (!source) return { marks, copy: null };
  const copy = { ...source, id: makeId(), x: round(source.x + 6), y: round(source.y + 6) };
  return { marks: [...marks, copy], copy };
}

/** Rettangolo (mm) che contiene gli elementi, rotazioni comprese. */
export function boundsOf(marks) {
  const boxes = marks.map((mark) => {
    const rad = (mark.angle * Math.PI) / 180;
    const cos = Math.abs(Math.cos(rad));
    const sin = Math.abs(Math.sin(rad));
    const hw = mark.w / 2;
    const hh = (mark.w * mark.ratio) / 2;
    const ex = cos * hw + sin * hh;
    const ey = sin * hw + cos * hh;
    return [mark.x - ex, mark.y - ey, mark.x + ex, mark.y + ey];
  });
  const left = Math.min(...boxes.map((b) => b[0]));
  const top = Math.min(...boxes.map((b) => b[1]));
  return {
    left,
    top,
    width: Math.max(...boxes.map((b) => b[2])) - left,
    height: Math.max(...boxes.map((b) => b[3])) - top,
  };
}

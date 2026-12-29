import { PDFDocument, radians } from '@cantoo/pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.min.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { boundsOf } from '../core/signatures/marks';
import { bakeMarks } from '../core/signatures/render';

/** PDF esterni: pdf.js li mostra, pdf-lib ci scrive sopra. Il file non lascia mai il dispositivo. */

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

// Decodificatori delle scansioni (JBIG2, JPEG 2000) e caratteri di serie, che pdf.js chiede per nome
const ASSETS = import.meta.glob(
  ['/node_modules/pdfjs-dist/wasm/{jbig2,openjpeg,qcms_bg}.wasm', '/node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}'],
  { query: '?url', import: 'default', eager: true },
);

class BundledAssets {
  async fetch({ filename }) {
    const path = Object.keys(ASSETS).find((key) => key.endsWith(`/${filename}`));
    if (!path) throw new Error(`Risorsa PDF non disponibile: ${filename}`);
    const response = await fetch(ASSETS[path]);
    if (!response.ok) throw new Error(`Risorsa PDF non scaricata: ${filename}`);
    return new Uint8Array(await response.arrayBuffer());
  }
}

export const PT_PER_MM = 72 / 25.4;

/** File -> { bytes, pdf, pages: [{ width, height }] in mm }. Errori già leggibili. */
export async function openPdf(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  try {
    // Subito, non al momento di scaricare: se non si può riscrivere, meglio saperlo prima di firmare
    await PDFDocument.load(bytes);
  } catch (err) {
    throw new Error(
      /encrypt/i.test(`${err?.name} ${err?.message}`)
        ? 'Questo PDF è protetto: chiedi una copia senza protezione.'
        : 'File non leggibile: scegli un PDF valido.',
      { cause: err },
    );
  }
  const pdf = await pdfjs.getDocument({ data: bytes.slice(), BinaryDataFactory: BundledAssets }).promise;
  const pages = [];
  for (let n = 1; n <= pdf.numPages; n += 1) {
    const { width, height } = (await pdf.getPage(n)).getViewport({ scale: 1 });
    pages.push({ width: width / PT_PER_MM, height: height / PT_PER_MM });
  }
  return { bytes, pdf, pages };
}

/**
 * Rettangolo in mm sulla pagina come si vede -> posizione nelle coordinate del PDF.
 * `viewport` (pdf.js) conosce rotazione della pagina e margini tagliati.
 */
export function placement(viewport, { left, top, width, height }) {
  const at = (x, y) => viewport.convertToPdfPoint(x * PT_PER_MM, y * PT_PER_MM);
  const [x, y] = at(left, top + height);
  const [rx, ry] = at(left + width, top + height);
  const [tx, ty] = at(left, top);
  return {
    x,
    y,
    width: Math.hypot(rx - x, ry - y),
    height: Math.hypot(tx - x, ty - y),
    angle: Math.atan2(ry - y, rx - x),
  };
}

/** PDF finale: per ogni pagina, timbri e firme fusi in una sola immagine. */
export async function signPdf({ bytes, pdf, pages }, marks, attachments) {
  const out = await PDFDocument.load(bytes);
  for (let index = 0; index < pages.length; index += 1) {
    const group = marks.filter((mark) => mark.anchor.index === index);
    if (!group.length) continue;
    const src = await bakeMarks(group, attachments);
    if (!src) throw new Error('Timbro o firma non disponibili: controlla la connessione e riprova.');
    const box = boundsOf(group);
    const viewport = (await pdf.getPage(index + 1)).getViewport({ scale: 1 });
    // La x degli elementi parte dal centro della pagina (vedi anchors.js)
    const { angle, ...spot } = placement(viewport, { ...box, left: box.left + pages[index].width / 2 });
    out.getPage(index).drawImage(await out.embedPng(src), { ...spot, rotate: radians(angle) });
  }
  return out.save();
}

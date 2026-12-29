// @vitest-environment jsdom
import { PDFDocument } from '@cantoo/pdf-lib';
import { describe, expect, it, vi } from 'vitest';

vi.mock('pdfjs-dist/legacy/build/pdf.min.mjs', () => ({ GlobalWorkerOptions: {}, getDocument: vi.fn() }));
vi.mock('../core/signatures/render', () => ({ bakeMarks: vi.fn() }));
const { bakeMarks } = await import('../core/signatures/render');
const { openPdf, placement, signPdf } = await import('./pdf');

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const MM = 72 / 25.4;
const box = { left: 10, top: 20, width: 40, height: 10 };
const near = (actual, expected) => Object.entries(expected).forEach(([key, value]) => expect(actual[key]).toBeCloseTo(value, 5));

describe('PDF esterni', () => {
  it('mm sulla pagina -> punti del PDF, anche su pagina ruotata', () => {
    // A4 dritta: y dal basso
    near(placement({ convertToPdfPoint: (x, y) => [x, 842 - y] }, box), { x: 10 * MM, y: 842 - 30 * MM, width: 40 * MM, height: 10 * MM, angle: 0 });
    // Ruotata di 90°: il lato lungo del timbro sale lungo la y del PDF
    near(placement({ convertToPdfPoint: (x, y) => [y, x] }, box), { x: 30 * MM, y: 10 * MM, width: 40 * MM, height: 10 * MM, angle: Math.PI / 2 });
  });

  it('file che non è un PDF: errore leggibile', async () => {
    await expect(openPdf(new File(['ciao'], 'x.pdf'))).rejects.toThrow('scegli un PDF valido');
  });

  it('scrive sulle sole pagine firmate; immagine mancante -> niente file a metà', async () => {
    const source = await PDFDocument.create();
    source.addPage([595, 842]);
    source.addPage([595, 842]);
    const file = {
      bytes: await source.save(),
      pages: [{ width: 210, height: 297 }, { width: 210, height: 297 }],
      pdf: { getPage: async () => ({ getViewport: () => ({ convertToPdfPoint: (x, y) => [x, 842 - y] }) }) },
    };
    const marks = [{ x: 0, y: 50, w: 40, ratio: 0.5, angle: 0, anchor: { kind: 'sign', index: 1 } }];
    bakeMarks.mockResolvedValueOnce(PNG);
    const out = await PDFDocument.load(await signPdf(file, marks, null));
    const images = out.getPages().map((page) => page.node.Resources()?.toString().includes('/Image') || false);
    expect(images).toEqual([false, true]);
    bakeMarks.mockResolvedValueOnce(null);
    await expect(signPdf(file, marks, null)).rejects.toThrow('non disponibili');
  });
});

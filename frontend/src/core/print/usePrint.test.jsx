// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ASSET_TIMEOUT_MS, TITLE_RESTORE_MS, buildPrintFileName, runPrint, usePrint, waitForPrintAssets } from './usePrint';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  document.body.innerHTML = '';
  document.title = '';
});

beforeEach(() => {
  document.title = 'PreventivatorePWA';
});

describe('buildPrintFileName', () => {
  it('unisce le parti e pulisce i caratteri vietati', () => {
    expect(buildPrintFileName('Preventivo', '12/2026', 'Rossi Srl')).toBe('Preventivo_12-2026_Rossi_Srl');
    expect(buildPrintFileName('DiCo', '', 'Bianchi')).toBe('DiCo_Bianchi');
    expect(buildPrintFileName('', '')).toBe('Documento');
  });
});

describe('runPrint', () => {
  it('salva, poi imposta il titolo, stampa e ripristina il titolo su afterprint', async () => {
    const order = [];
    const printFn = vi.fn(() => {
      order.push(`print:${document.title}`);
    });
    const save = vi.fn(async () => {
      order.push('save');
    });

    const result = await runPrint({ fileName: 'Preventivo 12/2026 Rossi', save, printFn });

    expect(result).toEqual({ ok: true });
    expect(order).toEqual(['save', 'print:Preventivo_12-2026_Rossi']);
    // finché la stampa non è finita il titolo resta quello del file
    expect(document.title).toBe('Preventivo_12-2026_Rossi');
    window.dispatchEvent(new Event('afterprint'));
    expect(document.title).toBe('PreventivatorePWA');
  });

  it('accetta il nome file come funzione', async () => {
    await runPrint({ fileName: () => 'Mio nome', printFn: () => {} });
    expect(document.title).toBe('Mio_nome');
    window.dispatchEvent(new Event('afterprint'));
  });

  it('se il salvataggio fallisce non stampa e non cambia il titolo', async () => {
    const printFn = vi.fn();
    const result = await runPrint({
      fileName: 'X',
      save: async () => {
        throw new Error('Rete assente');
      },
      printFn,
    });
    expect(result).toEqual({ ok: false, error: 'Rete assente' });
    expect(printFn).not.toHaveBeenCalled();
    expect(document.title).toBe('PreventivatorePWA');
  });

  it('esegue prepare() prima di stampare', async () => {
    const order = [];
    await runPrint({
      fileName: 'X',
      prepare: () => order.push('prepare'),
      printFn: () => order.push('print'),
    });
    expect(order).toEqual(['prepare', 'print']);
    window.dispatchEvent(new Event('afterprint'));
  });

  it('ripristina il titolo anche se la stampa lancia un errore', async () => {
    const result = await runPrint({
      fileName: 'X',
      printFn: () => {
        throw new Error('bloccata');
      },
    });
    expect(result).toEqual({ ok: false, error: 'bloccata' });
    expect(document.title).toBe('PreventivatorePWA');
  });

  it('il titolo torna normale anche se afterprint non arriva mai (rete di sicurezza)', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const done = runPrint({ fileName: 'X', printFn: () => {}, win: null });
    await vi.advanceTimersByTimeAsync(0);
    await done;
    expect(document.title).toBe('X');
    await vi.advanceTimersByTimeAsync(TITLE_RESTORE_MS);
    expect(document.title).toBe('PreventivatorePWA');
  });

  it('un solo ripristino: afterprint ripetuto non tocca un titolo cambiato dopo', async () => {
    await runPrint({ fileName: 'X', printFn: () => {} });
    window.dispatchEvent(new Event('afterprint'));
    document.title = 'Altro';
    window.dispatchEvent(new Event('afterprint'));
    expect(document.title).toBe('Altro');
  });
});

describe('waitForPrintAssets', () => {
  it('aspetta le immagini del documento e i font', async () => {
    document.body.innerHTML = '<div class="print-area"><img id="a"></div>';
    const img = document.getElementById('a');
    let decoded = false;
    img.decode = () => new Promise((resolve) => setTimeout(() => { decoded = true; resolve(); }, 10));
    await waitForPrintAssets(document);
    expect(decoded).toBe(true);
  });

  it('non resta bloccata da un\'immagine che non carica mai', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    document.body.innerHTML = '<div class="pk-doc"><img id="a"></div>';
    document.getElementById('a').decode = () => new Promise(() => {});
    const waiting = waitForPrintAssets(document, ASSET_TIMEOUT_MS);
    await vi.advanceTimersByTimeAsync(ASSET_TIMEOUT_MS);
    await expect(waiting).resolves.toBeUndefined();
  });

  it('ignora le immagini già caricate', async () => {
    document.body.innerHTML = '<div class="print-area"><img id="a"></div>';
    const img = document.getElementById('a');
    Object.defineProperty(img, 'complete', { value: true });
    Object.defineProperty(img, 'naturalWidth', { value: 100 });
    img.decode = vi.fn();
    await waitForPrintAssets(document);
    expect(img.decode).not.toHaveBeenCalled();
  });
});

describe('usePrint', () => {
  it('espone lo stato "in stampa" e ignora un secondo clic durante la stampa', async () => {
    let finishSave;
    const save = vi.fn(() => new Promise((resolve) => { finishSave = resolve; }));
    const printFn = vi.fn();
    const { result } = renderHook(() => usePrint({ printFn }));

    let first;
    act(() => {
      first = result.current.print({ fileName: 'Doc', save });
    });
    expect(result.current.isPrinting).toBe(true);

    let second;
    await act(async () => {
      second = await result.current.print({ fileName: 'Doc', save });
    });
    expect(second).toBe(false);
    expect(save).toHaveBeenCalledTimes(1);

    await act(async () => {
      finishSave();
      await first;
    });
    expect(printFn).toHaveBeenCalledTimes(1);
    expect(result.current.isPrinting).toBe(false);
    window.dispatchEvent(new Event('afterprint'));
  });

  it('segnala l\'errore di salvataggio e permette di ripetere', async () => {
    const printFn = vi.fn();
    const { result } = renderHook(() => usePrint({ printFn }));

    await act(async () => {
      const ok = await result.current.print({
        fileName: 'Doc',
        save: async () => {
          throw new Error('Disco pieno');
        },
      });
      expect(ok).toBe(false);
    });
    expect(result.current.error).toBe('Disco pieno');
    expect(printFn).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.print({ fileName: 'Doc', save: async () => {} });
    });
    expect(result.current.error).toBe('');
    expect(printFn).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new Event('afterprint'));
  });

  it('le opzioni della chiamata hanno la precedenza sui valori di default', async () => {
    const { result } = renderHook(() => usePrint({ fileName: 'Predefinito', printFn: () => {} }));
    await act(async () => {
      await result.current.print({ fileName: 'Specifico' });
    });
    expect(document.title).toBe('Specifico');
    window.dispatchEvent(new Event('afterprint'));
  });
});

// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { sanitizeHtml, sanitizeQuoteDoc } from './sanitize';

describe('sanitizeHtml', () => {
  it('rende innocuo <img onerror> di un JSON importato', () => {
    const out = sanitizeHtml('<p>Ciao</p><img src="x" onerror="alert(1)">');
    expect(out).toContain('<p>Ciao</p>');
    expect(out).not.toMatch(/onerror/i);
  });

  it('toglie script, iframe, javascript: e stili', () => {
    const out = sanitizeHtml(
      '<script>alert(1)</script><iframe src="//evil"></iframe><a href="javascript:alert(1)">x</a><b style="position:fixed">b</b>',
    );
    expect(out).not.toMatch(/<script|<iframe|javascript:|style=/i);
    expect(out).toContain('<b>b</b>');
  });

  it('conserva la formattazione dell\'editor', () => {
    const html = '<div><b>Grassetto</b> <i>corsivo</i> <u>sott.</u></div><ul><li>uno</li></ul><br>';
    expect(sanitizeHtml(html)).toBe(html);
  });

  it('gestisce valori vuoti', () => {
    expect(sanitizeHtml('')).toBe('');
    expect(sanitizeHtml(null)).toBe('');
    expect(sanitizeHtml(undefined)).toBe('');
  });
});

describe('sanitizeQuoteDoc', () => {
  it('ripulisce il body di ogni sezione senza toccare il resto', () => {
    const quote = {
      id: 'q',
      sections: [
        { id: 's1', body: '<img src=x onerror=alert(1)>ok', title: 'A' },
        { id: 's2', lines: [] },
      ],
    };
    const out = sanitizeQuoteDoc(quote);
    expect(out.sections[0].body).not.toMatch(/onerror/);
    expect(out.sections[0].title).toBe('A');
    expect(out.sections[1]).toEqual({ id: 's2', lines: [] });
    expect(quote.sections[0].body).toMatch(/onerror/); // originale intatto
  });

  it('lascia passare input non validi', () => {
    expect(sanitizeQuoteDoc(null)).toBeNull();
    expect(sanitizeQuoteDoc({ a: 1 })).toEqual({ a: 1 });
  });
});

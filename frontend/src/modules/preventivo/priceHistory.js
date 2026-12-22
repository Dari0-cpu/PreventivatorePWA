import { makeId } from '../../core/id';
import { parseAmount } from '../../core/money';
import { computeSectionAmount, createEmptyLine, createEmptySection } from './model';

/**
 * Listino ricavato dai preventivi in archivio: ogni voce con prezzo diventa riutilizzabile,
 * con l'ultimo prezzo applicato. Nessun archivio in più da tenere aggiornato, e siccome i
 * preventivi si sincronizzano, le voci sono le stesse su tutti i dispositivi.
 */

const norm = (value) => String(value ?? '').toLowerCase().replace(/\s+/g, ' ').trim();

export function htmlToText(html) {
  return String(html ?? '')
    .replace(/<(br|\/p|\/div|\/li)[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildPriceHistory(quotes = []) {
  const recent = [...quotes].sort((a, b) =>
    String(b.date || b.updated_at || '').localeCompare(String(a.date || a.updated_at || '')),
  );
  const lines = new Map();
  const works = new Map();

  // Dal più recente: la prima volta che si incontra una voce è il prezzo più aggiornato
  const collect = (map, key, build) => {
    const known = map.get(key);
    if (known) known.count += 1;
    else map.set(key, { key, count: 1, ...build() });
  };

  recent.forEach((quote) => {
    const source = { date: quote.date || '', client: quote.client?.name || '' };
    (quote.sections || []).forEach((section) => {
      const hasLines = section.type === 'boq' || section.pricing_mode === 'single';
      if (hasLines) {
        (section.lines || []).forEach((line) => {
          const price = parseAmount(line.unit_price);
          if (!norm(line.description) || price <= 0) return;
          const unit = line.unit || 'a corpo';
          collect(lines, `${norm(line.description)}|${norm(unit)}`, () => ({
            ...source,
            description: line.description.trim(),
            code: line.code || '',
            unit,
            price,
            unit_price: line.unit_price,
          }));
        });
        return;
      }
      const text = htmlToText(section.body);
      if (!text) return;
      collect(works, `${norm(section.title)}|${norm(text)}`, () => ({
        ...source,
        title: section.title || 'Senza titolo',
        text,
        price: computeSectionAmount(section),
        section,
      }));
    });
  });

  const byUse = (a, b) => b.count - a.count || String(b.date).localeCompare(String(a.date));
  return { lines: [...lines.values()].sort(byUse), works: [...works.values()].sort(byUse) };
}

export function filterHistory(items, query) {
  const tokens = norm(query).split(' ').filter(Boolean);
  if (!tokens.length) return items;
  return items.filter((item) => {
    const text = norm([item.description, item.title, item.text, item.code, item.client].join(' '));
    return tokens.every((token) => text.includes(token));
  });
}

const isBlankLine = (line) => !norm(line.description) && !norm(line.unit_price) && !norm(line.code);

/** Accoda la voce alla sezione (o riempie la riga vuota iniziale). */
export function insertHistoryLine(doc, sectionId, item) {
  const line = {
    ...createEmptyLine(),
    code: item.code,
    description: item.description,
    unit: item.unit,
    unit_price: item.unit_price,
  };
  return {
    ...doc,
    sections: doc.sections.map((section) => {
      if (section.id !== sectionId) return section;
      const lines = section.lines || [];
      const last = lines[lines.length - 1];
      return { ...section, lines: last && isBlankLine(last) ? [...lines.slice(0, -1), line] : [...lines, line] };
    }),
  };
}

/** Aggiunge una lavorazione già scritta; prende il posto dell'unica sezione ancora vuota. */
export function insertHistoryWork(doc, item) {
  const section = {
    ...createEmptySection(item.title),
    ...item.section,
    id: makeId(),
    lines: (item.section.lines || []).map((line) => ({ ...line, id: makeId() })),
  };
  const only = doc.sections.length === 1 ? doc.sections[0] : null;
  const replace =
    only && !htmlToText(only.body) && !norm(only.amount) && !norm(only.section_notes) && (only.lines || []).every(isBlankLine);
  return { ...doc, sections: replace ? [section] : [...doc.sections, section] };
}

/**
 * Misure tecniche (kg di gas, kW, ore): punto e virgola sono SEMPRE
 * separatori decimali, mai delle migliaia. "1.250" e "1,250" valgono 1,25
 * (1 kg e 250 g). Per gli importi in euro usare `parseAmount` (core/money.js).
 */

const NUMBER_TOKEN = /-?(?:\d[\d.,]*|[.,]\d+)/;

export function parseMeasure(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (value === null || value === undefined || typeof value === 'object') return 0;
  const match = NUMBER_TOKEN.exec(String(value));
  if (!match) return 0;

  let token = match[0].replace(/[.,]+$/, '');
  const lastDot = token.lastIndexOf('.');
  const lastComma = token.lastIndexOf(',');
  const last = Math.max(lastDot, lastComma);

  if (last !== -1) {
    const hasBoth = lastDot !== -1 && lastComma !== -1;
    const sep = token[last];
    const sepCount = token.split(sep).length - 1;
    // Un solo separatore (o entrambi: l'ultimo è il decimale) -> decimale.
    // Lo stesso separatore ripetuto ("1.250.000") -> migliaia.
    if (hasBoth || sepCount === 1) {
      const intPart = token.slice(0, last).replace(/[.,]/g, '');
      token = `${intPart}.${token.slice(last + 1)}`;
    } else {
      token = token.replace(/[.,]/g, '');
    }
  }

  const parsed = Number(token);
  return Number.isFinite(parsed) ? parsed : 0;
}

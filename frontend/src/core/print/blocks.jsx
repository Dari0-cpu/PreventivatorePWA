import React from 'react';
import { sanitizeHtml } from '../sanitize';
import { AttachmentImage } from '../forms/AttachmentImage';
import { formatDateIt } from '../forms/datetime';
import './print.css';

const BLANK = <span className="pk-blank" aria-hidden="true" />;

/** Larghezza 1/3, 1/2, 1... -> colonne su 12. */
function spanOf(width) {
  const w = Number(width);
  if (!Number.isFinite(w) || w <= 0 || w > 1) return 12;
  return Math.max(1, Math.round(w * 12));
}

/** Testata del documento: emittente a sinistra, titolo / numero / data a destra. */
export function DocHeader({ title, subtitle, number, date, issuer = {}, logo }) {
  const contact = [issuer.address, issuer.vat ? `P.IVA ${issuer.vat}` : '', issuer.phone, issuer.email]
    .filter(Boolean)
    .join(' · ');
  return (
    <header className="pk-header">
      <div className="pk-header-issuer">
        {logo ? <img className="pk-logo" src={logo} alt="" /> : null}
        <div>
          <div className="pk-issuer-name">{issuer.name || ''}</div>
          {contact ? <div className="pk-issuer-contact">{contact}</div> : null}
        </div>
      </div>
      <div className="pk-header-doc">
        <h1 className="pk-title">{title}</h1>
        {subtitle ? <div className="pk-subtitle">{subtitle}</div> : null}
        <div className="pk-header-meta">
          {number ? <span>N° {number}</span> : null}
          {date ? <span>del {formatDateIt(date)}</span> : null}
        </div>
      </div>
    </header>
  );
}

/**
 * Coppie etichetta / valore su una griglia a 12 colonne.
 * item: { label, value, width?: 1/3|1/2|1, hideEmpty?, multiline? }
 * Un valore vuoto lascia una riga da compilare a mano (a meno di `hideEmpty`).
 */
export function FieldGrid({ items, hideEmpty = false }) {
  const visible = items.filter((item) => {
    const empty = item.value === undefined || item.value === null || String(item.value).trim() === '';
    return !(empty && (item.hideEmpty ?? hideEmpty));
  });
  if (visible.length === 0) return null;
  return (
    <dl className="pk-grid">
      {visible.map((item, index) => {
        const empty = item.value === undefined || item.value === null || String(item.value).trim() === '';
        return (
          <div className="pk-cell" key={item.key ?? `${item.label}-${index}`} style={{ gridColumn: `span ${spanOf(item.width)}` }}>
            <dt className="pk-label">{item.label}</dt>
            <dd className={`pk-value${empty ? ' is-blank' : ''}`}>{empty ? BLANK : item.value}</dd>
          </div>
        );
      })}
    </dl>
  );
}

/** Una casella da sola (spuntata o no), per tabelle e righe personalizzate. */
export function CheckBox({ checked = false }) {
  return (
    <span
      className={`pk-box${checked ? ' is-checked' : ''}`}
      role="img"
      aria-label={checked ? 'Spuntato' : 'Non spuntato'}
    />
  );
}

/** Paragrafo di testo corrente (giustificato) o, con `small`, nota in corpo ridotto. */
export function Paragraph({ children, small = false }) {
  return <p className={small ? 'pk-note' : 'pk-text'}>{children}</p>;
}

/** Caselle spuntabili: item { label, checked }. Le caselle sono disegnate in CSS (nessun font necessario). */
export function CheckboxGrid({ items, columns = 3, title }) {
  if (!items.length) return null;
  return (
    <div className="pk-checks">
      {title ? <div className="pk-label">{title}</div> : null}
      <ul className="pk-check-list" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {items.map((item, index) => (
          <li className="pk-check" key={item.key ?? `${item.label}-${index}`}>
            <CheckBox checked={item.checked} />
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Tabella dati. columns: [{ id, label, align?, width?, render?(row, index) }].
 * L'intestazione si ripete su ogni pagina; `minRows` aggiunge righe vuote da compilare a mano.
 */
export function DataTable({ columns, rows, minRows = 0, emptyText = '', footer = null }) {
  const blanks = Math.max(0, minRows - rows.length);
  return (
    <table className="pk-table">
      <thead>
        <tr>
          {columns.map((col) => (
            <th key={col.id} style={{ width: col.width, textAlign: col.align || 'left' }}>
              {col.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 && blanks === 0 ? (
          <tr>
            <td colSpan={columns.length} className="pk-table-empty">
              {emptyText}
            </td>
          </tr>
        ) : null}
        {rows.map((row, index) => (
          <tr key={index}>
            {columns.map((col) => (
              <td key={col.id} style={{ textAlign: col.align || 'left' }}>
                {col.render ? col.render(row, index) : row[col.id] ?? ''}
              </td>
            ))}
          </tr>
        ))}
        {Array.from({ length: blanks }, (_, i) => (
          <tr key={`blank-${i}`} className="pk-table-blank">
            {columns.map((col) => (
              <td key={col.id}>&nbsp;</td>
            ))}
          </tr>
        ))}
      </tbody>
      {footer ? <tfoot>{footer}</tfoot> : null}
    </table>
  );
}

/** Firme: item { label, image?, name?, date? } (image = riferimento allegato o data URL). */
export function SignatureBlock({ items }) {
  if (!items.length) return null;
  return (
    <div className="pk-signatures pk-avoid-break" style={{ gridTemplateColumns: `repeat(${Math.min(items.length, 3)}, minmax(0, 1fr))` }}>
      {items.map((item, index) => (
        <div className="pk-signature" key={item.key ?? `${item.label}-${index}`}>
          <div className="pk-signature-box">
            {item.image ? <AttachmentImage value={item.image} alt={item.label} className="pk-signature-img" /> : null}
          </div>
          <div className="pk-label">{item.label}</div>
          {item.name ? <div className="pk-signature-name">{item.name}</div> : null}
          {item.date ? <div className="pk-signature-name">{formatDateIt(item.date)}</div> : null}
        </div>
      ))}
    </div>
  );
}

/** Note e testi lunghi: testo semplice (a capo rispettati) o HTML sanificato. */
export function NotesBlock({ title, text, html, minHeight }) {
  const hasContent = html ? String(html).trim() !== '' : text && String(text).trim() !== '';
  return (
    <div className="pk-notes">
      {title ? <div className="pk-label">{title}</div> : null}
      {html ? (
        <div className="pk-notes-body" dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />
      ) : (
        <div className={`pk-notes-body pk-pre${hasContent ? '' : ' is-blank'}`} style={{ minHeight }}>
          {hasContent ? text : BLANK}
        </div>
      )}
    </div>
  );
}

/** Foto del documento con didascalia. photos: [{ id, path, caption }]. */
export function PhotoGrid({ photos, title, columns = 2 }) {
  if (!photos.length) return null;
  return (
    <div className="pk-photos">
      {title ? <div className="pk-label">{title}</div> : null}
      <ul className="pk-photo-list" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {photos.map((photo, index) => (
          <li className="pk-photo pk-avoid-break" key={photo.id ?? index}>
            <AttachmentImage value={photo.id ? photo : photo.src || photo} alt={photo.caption || `Foto ${index + 1}`} className="pk-photo-img" />
            {photo.caption ? <span className="pk-photo-caption">{photo.caption}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Salto pagina forzato. */
export function PageBreak() {
  return <div className="pk-page-break" aria-hidden="true" />;
}

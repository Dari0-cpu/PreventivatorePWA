import React, { useState } from 'react';
import { formatEuro } from '../../core/money';
import { mailtoUrl, whatsappUrl } from '../../core/share';
import { Modal } from '../../core/ui/Modal';
import { formatDate } from '../../lib/format';
import { computeQuoteTotals } from './model';

export function buildSendMessage(doc, reminder = false) {
  const client = doc.client?.name?.trim();
  const object = doc.object_title?.trim().replace(/\s+/g, ' ');
  const total = computeQuoteTotals(doc.sections).total;
  const reference = `preventivo N° ${doc.quote_number || '—'} del ${formatDate(doc.date)}${object ? ` relativo a: ${object}` : ''}`;
  return [
    client ? `Buongiorno ${client},` : 'Buongiorno,',
    reminder
      ? `Le scrivo per sapere se ha potuto valutare il nostro ${reference}.`
      : `in allegato trova il nostro ${reference}.`,
    // L'importo si scrive solo se il preventivo stesso mostra il totale
    !reminder && doc.show_total && total > 0 ? `Importo totale: ${formatEuro(total)}.` : '',
    'Resto a disposizione per qualsiasi chiarimento.',
    ['Cordiali saluti', doc.issuer?.name, doc.issuer?.phone].filter(Boolean).join('\n'),
  ]
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Invio o sollecito del preventivo. I link di WhatsApp ed email non possono allegare file:
 * il PDF si salva al passo 1 e si allega nella chat.
 */
export function SendDialog({ doc, reminder = false, onPrint, isPrinting = false, onSent, onClose }) {
  const [message, setMessage] = useState(() => buildSendMessage(doc, reminder));
  const subject = `${reminder ? 'Sollecito p' : 'P'}reventivo N° ${doc.quote_number || ''}`.trim();
  const { phone, email } = doc.client || {};

  return (
    <Modal title={reminder ? 'Sollecita risposta' : 'Invia al cliente'} onClose={onClose}>
      <div className="stack-md">
        {reminder ? null : (
          <div className="send-step">
            <div>
              <strong>1. Salva il PDF</strong>
              <div className="small muted">Nella finestra di stampa scegli “Salva come PDF”.</div>
            </div>
            <button type="button" className="btn btn-ghost" onClick={onPrint} disabled={isPrinting}>
              {isPrinting ? 'Preparazione…' : 'Salva PDF'}
            </button>
          </div>
        )}
        <div className="field">
          <label className="field-label" htmlFor="send-message">
            {reminder ? 'Messaggio' : '2. Scrivi e allega il PDF nella chat o nell’email'}
          </label>
          <textarea
            id="send-message"
            className="textarea"
            rows={9}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
        </div>
        <div className="send-actions">
          <a
            className="btn btn-primary"
            href={whatsappUrl(phone, message)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onSent}
          >
            WhatsApp
          </a>
          <a className="btn btn-primary" href={mailtoUrl(email, subject, message)} onClick={onSent}>
            Email
          </a>
          <button type="button" className="btn btn-ghost" onClick={onSent}>
            {reminder ? 'Già sollecitato' : 'Già inviato'}
          </button>
        </div>
        <div className="small muted">
          {phone ? `Telefono: ${phone}` : 'Nessun telefono: WhatsApp ti chiederà a chi scrivere.'}
          {' · '}
          {email ? `Email: ${email}` : 'Nessuna email in anagrafica.'}
        </div>
      </div>
    </Modal>
  );
}

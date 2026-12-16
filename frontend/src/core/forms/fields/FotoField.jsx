import React, { useRef, useState } from 'react';
import { AttachmentImage } from '../AttachmentImage';
import { useFormServices } from '../services';

/**
 * Foto del documento (una o più). Ogni foto viene compressa, salvata come allegato
 * (Blob in IndexedDB, upload in coda) e il documento tiene `[{ id, path, caption }]`.
 * Rimuovere una foto dal documento NON cancella il file: potrebbe servire a una
 * versione già salvata del documento.
 */
export function FotoField({ id, field, value, onChange, readOnly }) {
  const { getAttachments, compressImage } = useFormServices();
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const photos = Array.isArray(value) ? value : [];
  const room = field.max === undefined ? Infinity : Math.max(0, field.max - photos.length);

  const handleFiles = async (event) => {
    const files = Array.from(event.target.files || []).slice(0, room);
    event.target.value = '';
    if (!files.length) return;
    setBusy(true);
    setError('');
    try {
      const added = [];
      for (const file of files) {
        const blob = await compressImage(file, { maxSize: field.maxSize || 1600 });
        added.push(await getAttachments().add(blob, { caption: '' }));
      }
      onChange([...photos, ...added]);
    } catch (err) {
      setError(err?.message || 'Impossibile salvare la foto.');
    } finally {
      setBusy(false);
    }
  };

  const setCaption = (index, caption) =>
    onChange(photos.map((photo, i) => (i === index ? { ...photo, caption } : photo)));
  const removePhoto = (index) => onChange(photos.filter((_, i) => i !== index));

  return (
    <div className="sf-foto" id={id} role="group" aria-labelledby={`${id}-label`}>
      {photos.length > 0 ? (
        <ul className="sf-foto-list">
          {photos.map((photo, index) => (
            <li className="sf-foto-item" key={photo.id || index}>
              <AttachmentImage
                value={photo.id ? photo : photo.src || photo}
                alt={photo.caption || `Foto ${index + 1}`}
                className="sf-foto-thumb"
              />
              <input
                className="input"
                type="text"
                aria-label={`Didascalia foto ${index + 1}`}
                placeholder="Didascalia"
                value={photo.caption || ''}
                readOnly={readOnly}
                onChange={(event) => setCaption(index, event.target.value)}
              />
              {!readOnly ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm btn-danger"
                  aria-label={`Rimuovi foto ${index + 1}`}
                  onClick={() => removePhoto(index)}
                >
                  Rimuovi
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted small">{field.emptyText || 'Nessuna foto.'}</p>
      )}

      {!readOnly && room > 0 ? (
        <>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            capture={field.capture || undefined}
            multiple={room > 1}
            hidden
            data-testid={`${field.id}-input`}
            onChange={handleFiles}
          />
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            {busy ? 'Salvataggio…' : field.addLabel || '+ Aggiungi foto'}
          </button>
        </>
      ) : null}
      {error ? <span className="field-hint sf-error" role="alert">{error}</span> : null}
    </div>
  );
}

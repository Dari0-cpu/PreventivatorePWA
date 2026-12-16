import React, { useContext, useId, useRef } from 'react';
import { useFormServices } from '../../core/forms/services';
import {
  PHOTO_BATCH_SIZE,
  applyClientToLibretto,
  computeLibrettoTotals,
  createEmptyResponsabile,
} from './model';
import { NameplateContext } from './useNameplateQueue';

/** Campi su misura del libretto: committente da rubrica, scorciatoie e foto targhette. */

const norm = (text) => String(text || '').trim().toLowerCase();

export function CommittenteField({ id, value, onChange, doc, onDocChange }) {
  const { loadClients } = useFormServices();
  const listId = useId();
  const directory = loadClients();
  return (
    <>
      <label className="field-label" htmlFor={id}>
        Committente / Utente (pesca dalla rubrica)
      </label>
      <input
        id={id}
        className="input"
        autoComplete="off"
        list={listId}
        value={value ?? ''}
        placeholder="Es. Mario Rossi"
        onChange={(e) => {
          const known = directory.find((c) => norm(c.name) === norm(e.target.value));
          if (known) onDocChange(applyClientToLibretto(doc, known));
          else onChange(e.target.value);
        }}
      />
      <datalist id={listId}>
        {directory.map((c) => (
          <option key={c.name} value={c.name} />
        ))}
      </datalist>
    </>
  );
}

export function ResponsabileActions({ doc, onDocChange }) {
  const ub = doc.ubicazione || {};
  const resp = doc.responsabile || {};
  const copyAddress = () =>
    onDocChange({
      ...doc,
      responsabile: {
        ...resp,
        indirizzo: [ub.indirizzo, ub.civico].filter(Boolean).join(' '),
        cap: ub.cap || '',
        comune: ub.comune || '',
        provincia: ub.provincia || 'RM',
      },
    });
  const clear = () => {
    const q = resp.qualifica === 'terzo_responsabile' ? 'proprietario' : resp.qualifica || 'proprietario';
    onDocChange({ ...doc, responsabile: createEmptyResponsabile(q) });
  };
  return (
    <div className="chip-row">
      <button type="button" className="btn btn-ghost btn-sm" onClick={copyAddress}>
        Copia indirizzo impianto
      </button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={clear}>
        Svuota responsabile
      </button>
    </div>
  );
}

export function PowerTotals({ doc }) {
  const totals = computeLibrettoTotals(doc);
  return (
    <p className="panel-sub">
      Potenza totale: <strong>{totals.totFrigoKw} kW</strong> raffr. · <strong>{totals.totRiscKw} kW</strong> risc. ·{' '}
      <strong>{totals.totGasKg} kg</strong> refrigerante
    </p>
  );
}

const STATUS = { pending: 'In coda', processing: 'Lettura…', done: 'Letta ✓', error: 'Errore' };

/** Foto delle targhette -> Gemini -> schede 4.4 e 7. Le foto non si salvano nel libretto. */
export function NameplatePhotos() {
  const queue = useContext(NameplateContext);
  const inputRef = useRef(null);
  if (!queue) return null;
  const { photos, isAnalyzing } = queue;
  const pending = photos.filter((p) => p.status === 'pending' || p.status === 'error').length;

  return (
    <div>
      <p className="panel-sub">
        Puoi selezionare 10 o più foto insieme e aggiungerne altre in seguito. Ogni foto viene compressa ed elaborata a
        blocchi di {PHOTO_BATCH_SIZE} per compilare Scheda 4.4 e Scheda 7.
      </p>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        data-testid="nameplate-input"
        onChange={(e) => {
          queue.addFiles(Array.from(e.target.files || []));
          e.target.value = '';
        }}
      />
      <div className="chip-row">
        <button type="button" className="btn btn-ghost btn-sm" disabled={isAnalyzing} onClick={() => inputRef.current?.click()}>
          + Aggiungi foto targhette
        </button>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={isAnalyzing || pending === 0}
          onClick={() => queue.run({ onlyPending: true })}
        >
          {isAnalyzing ? 'Analisi in corso…' : `Analizza ${pending > 0 ? `(${pending}) ` : ''}con Gemini`}
        </button>
        {photos.length > 0 ? (
          <>
            <button type="button" className="btn btn-ghost btn-sm" disabled={isAnalyzing} onClick={() => queue.run({ onlyPending: false })}>
              Rianalizza tutte
            </button>
            <button type="button" className="btn btn-ghost btn-sm btn-danger" disabled={isAnalyzing} onClick={queue.clear}>
              Svuota lista foto
            </button>
          </>
        ) : null}
      </div>

      {queue.progress ? <div className="lib-ai-banner is-info">{queue.progress}</div> : null}
      {queue.error ? (
        <div className="note-alert" role="alert">
          <span>{queue.error}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={queue.dismissError}>
            Chiudi
          </button>
        </div>
      ) : null}
      {queue.summary ? <div className="lib-ai-banner is-success">{queue.summary}</div> : null}

      {photos.length > 0 ? (
        <div className="dico-photos-grid" style={{ marginTop: 10 }}>
          {photos.map((photo, idx) => (
            <div key={photo.id} className="dico-photo-card">
              <img src={photo.previewUrl} alt={photo.name || `Targhetta ${idx + 1}`} />
              <div className="row-between">
                <span className="small">{photo.name || `Foto ${idx + 1}`}</span>
                <span className={`lib-photo-badge is-${photo.status}`}>{STATUS[photo.status]}</span>
              </div>
              {photo.error ? <div className="small" style={{ color: 'var(--danger)' }}>{photo.error}</div> : null}
              <button type="button" className="btn btn-ghost btn-sm btn-danger" disabled={isAnalyzing} onClick={() => queue.remove(photo.id)}>
                Rimuovi
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { LoadingPlaceholder, useConfirm, useToast } from '../../core/feedback';
import { SchemaForm } from '../../core/forms';
import { SchemaPrint } from '../../core/print';
import { createCalendario, openCalendario } from './calendario';
import { calendarioSchema } from './calendarioSchema';

const SignatureStudio = lazy(() => import('../../core/signatures/SignatureStudio'));

/**
 * Calendario di un contratto: dati e visite, poi anteprima con timbro e firma, poi PDF.
 * `onPreview` tiene l'area di stampa dell'app sempre uguale a ciò che si vede qui.
 */
export function CalendarioEditor({ contratto, issuer, onSave, onPreview, onPrint, onClose, isPrinting }) {
  const confirm = useConfirm();
  const toast = useToast();
  const [doc, setDoc] = useState(() => openCalendario(contratto));
  const [tab, setTab] = useState('dati');
  const latest = useRef(doc);
  const saved = useRef(doc);
  useEffect(() => {
    latest.current = doc;
  });

  const save = useCallback(async () => {
    const sent = latest.current;
    await onSave(sent);
    saved.current = sent;
  }, [onSave]);

  // Uscita dalla schermata, o app messa da parte: le modifiche si tengono
  const saveRef = useRef(null);
  useEffect(() => {
    saveRef.current = () =>
      latest.current === saved.current
        ? undefined
        : save().catch((err) => toast.error(`Calendario non salvato: ${err?.message || 'errore'}`));
  });
  useEffect(() => {
    const onHide = () => document.hidden && saveRef.current();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      saveRef.current();
    };
  }, []);

  useEffect(() => {
    onPreview(<SchemaPrint schema={calendarioSchema} doc={doc} issuer={issuer} />);
  }, [doc, issuer, onPreview]);
  useEffect(() => () => onPreview(null), [onPreview]);

  const rebuild = async () => {
    const ok = await confirm({
      message: `Rifare il calendario ${doc.anno} dai dati del contratto? Le modifiche fatte qui, firme comprese, andranno perse.`,
      confirmLabel: 'Rifai',
      danger: true,
    });
    if (ok) setDoc(openCalendario({ ...contratto, calendario: createCalendario(contratto, { anno: doc.anno, giorno: doc.giorno }) }));
  };

  return (
    <div className="dico-workspace">
      <div className="panel dico-header-bar">
        <div className="row-between">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            ← Contratto N° {contratto.contratto_number || '—'}
          </button>
          <div className="chip-row">
            <button type="button" className="btn btn-ghost btn-sm" onClick={rebuild}>
              Rifai dal contratto
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => onPrint(doc, save)} disabled={isPrinting}>
              {isPrinting ? 'Preparazione…' : 'Scarica / Stampa PDF'}
            </button>
          </div>
        </div>
        <div className="dico-tabs">
          {[['dati', '1. Dati e visite'], ['firma', '2. Anteprima e firma']].map(([id, label]) => (
            <button key={id} type="button" className={`dico-tab ${tab === id ? 'is-active' : ''}`} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'dati' ? (
        <SchemaForm schema={calendarioSchema} doc={doc} onChange={setDoc} />
      ) : (
        <Suspense fallback={<LoadingPlaceholder />}>
          <SignatureStudio
            doc={doc}
            setDoc={setDoc}
            renderPreview={({ doc: current }) => <SchemaPrint schema={calendarioSchema} doc={current} issuer={issuer} />}
          />
        </Suspense>
      )}
    </div>
  );
}

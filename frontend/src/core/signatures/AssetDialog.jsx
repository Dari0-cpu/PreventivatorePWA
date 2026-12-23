import React, { useEffect, useRef, useState } from 'react';
import { Modal } from '../ui/Modal';
import { cleanPhoto, DEFAULT_THRESHOLD, readPhoto, toPng } from './image';

/** Dalla foto al timbro (o firma) pronto: via lo sfondo, ritaglio, nome. */
export function AssetDialog({ kind, file, onSave, onClose }) {
  const stamp = kind === 'timbro';
  const [source, setSource] = useState(null);
  const [removeBackground, setRemoveBackground] = useState(true);
  const [threshold, setThreshold] = useState(DEFAULT_THRESHOLD);
  const [name, setName] = useState(stamp ? 'Timbro' : 'Firma');
  const [empty, setEmpty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const previewRef = useRef(null);
  const resultRef = useRef(null);

  useEffect(() => {
    let alive = true;
    readPhoto(file)
      .then((canvas) => alive && setSource(canvas))
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, [file]);

  useEffect(() => {
    if (!source) return undefined;
    const frame = requestAnimationFrame(() => {
      const result = cleanPhoto(source, { removeBackground, threshold });
      resultRef.current = result;
      setEmpty(!result);
      previewRef.current?.replaceChildren(...(result ? [result] : []));
    });
    return () => cancelAnimationFrame(frame);
  }, [source, removeBackground, threshold]);

  const save = async () => {
    const canvas = resultRef.current;
    if (!canvas) return;
    setSaving(true);
    setError('');
    try {
      await onSave({ kind, name: name.trim() || (stamp ? 'Timbro' : 'Firma'), blob: await toPng(canvas), ratio: canvas.height / canvas.width });
    } catch (err) {
      setError(err?.message || 'Salvataggio non riuscito.');
      setSaving(false);
    }
  };

  return (
    <Modal title={stamp ? 'Nuovo timbro' : 'Nuova firma'} onClose={onClose}>
      <div className="ss-dialog">
        <div className="ss-checker" ref={previewRef} role="img" aria-label="Risultato" />
        {empty ? <p className="small">Con questa soglia non resta nulla: alzala.</p> : null}
        <label className="check">
          <input type="checkbox" checked={removeBackground} onChange={(e) => setRemoveBackground(e.target.checked)} />
          Togli lo sfondo chiaro
        </label>
        {removeBackground ? (
          <label className="ss-slider">
            <span>Soglia: se resta grigio abbassala, se il tratto si perde alzala</span>
            <input type="range" min={80} max={254} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} />
          </label>
        ) : null}
        <label className="ss-slider">
          <span>{stamp ? 'Nome del timbro' : 'Di chi è la firma'}</span>
          <input className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
        </label>
        {error ? <p className="field-hint sf-error" role="alert">{error}</p> : null}
        <div className="chip-row ss-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Annulla</button>
          <button type="button" className="btn btn-primary" onClick={save} disabled={!source || empty || saving}>
            {saving ? 'Salvataggio…' : 'Salva nel mio account'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

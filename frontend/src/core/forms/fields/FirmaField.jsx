import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { isAttachmentRef, isDataUrl } from '../../data/attachments';
import { SignaturePad } from '../../../interventi/SignaturePad';
import { useFormServices } from '../services';

/**
 * Firma a mano. Il disegno diventa un allegato (Blob in IndexedDB + upload in coda)
 * e il documento conserva solo `{ id, path, caption }`. Se gli allegati non sono
 * disponibili (es. nessun accesso) resta il data URL, che verrà convertito al salvataggio.
 */
export function FirmaField({ field, value, onChange, readOnly }) {
  const { getAttachments } = useFormServices();
  const [padValue, setPadValue] = useState(isDataUrl(value) ? value : '');
  const ownValueRef = useRef(null); // l'ultimo valore scritto da qui: non va riletto da fuori
  const onChangeRef = useRef(onChange);
  useLayoutEffect(() => {
    onChangeRef.current = onChange;
  });

  // Valore arrivato da fuori (apertura documento, cambio documento): lo mostro sul riquadro
  useEffect(() => {
    if (value === ownValueRef.current && value !== undefined) return undefined;
    ownValueRef.current = null;
    if (!value) {
      setPadValue('');
      return undefined;
    }
    if (isDataUrl(value)) {
      setPadValue(value);
      return undefined;
    }
    if (!isAttachmentRef(value)) return undefined;
    let cancelled = false;
    let url = '';
    getAttachments()
      .getObjectUrl(value)
      .then((resolved) => {
        if (cancelled) {
          if (resolved) URL.revokeObjectURL(resolved);
          return;
        }
        url = resolved || '';
        setPadValue(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [value, getAttachments]);

  const handlePad = async (dataUrl) => {
    setPadValue(dataUrl);
    if (!dataUrl) {
      ownValueRef.current = '';
      onChangeRef.current('');
      return;
    }
    try {
      const ref = await getAttachments().ingestDataUrl(dataUrl, { caption: field.label || '' });
      ownValueRef.current = ref;
      onChangeRef.current(ref);
    } catch {
      ownValueRef.current = dataUrl;
      onChangeRef.current(dataUrl);
    }
  };

  return (
    <SignaturePad
      label={field.label}
      sublabel={field.hint}
      value={padValue}
      onChange={handlePad}
      disabled={readOnly}
      height={field.height || 148}
    />
  );
}

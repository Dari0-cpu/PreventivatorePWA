import React, { useEffect, useState } from 'react';
import { isAttachmentRef, isDataUrl } from '../data/attachments';
import { useFormServices } from './services';

/**
 * Immagine di un allegato: accetta il riferimento `{id,path}` (letto da
 * IndexedDB o da Storage) oppure un vecchio data URL già dentro il documento.
 */
export function AttachmentImage({ value, alt = '', className, style }) {
  const { getAttachments } = useFormServices();
  const [src, setSrc] = useState('');

  useEffect(() => {
    if (isDataUrl(value)) {
      setSrc(value);
      return undefined;
    }
    if (!isAttachmentRef(value)) {
      setSrc('');
      return undefined;
    }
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
        setSrc(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [value, getAttachments]);

  if (!src) return <span className={className} style={style} role="img" aria-label={alt} />;
  return <img src={src} alt={alt} className={className} style={style} />;
}

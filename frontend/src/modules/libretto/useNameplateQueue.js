import { createContext, useLayoutEffect, useRef, useState } from 'react';
import {
  PHOTO_BATCH_SIZE,
  analyzePhotoBatchWithGemini,
  compressNameplateImage,
  mergeExtractedIntoLibretto,
} from './model';

export const NameplateContext = createContext(null);

const added = (before, after, key) => (after[key] || []).length - (before[key] || []).length;

/**
 * Coda delle foto targhette e lettura AI. Vive nel modulo (non nella scheda), così
 * cambiare scheda durante l'analisi non perde la coda.
 *
 * Il risultato si applica al libretto com'è ORA, non alla copia di quando l'analisi
 * è partita; se nel frattempo si è aperto un altro libretto non si applica nulla.
 * `created_at` identifica il libretto anche prima del primo salvataggio.
 */
export function useNameplateQueue({ doc, setDoc }, { analyze = analyzePhotoBatchWithGemini, compress = compressNameplateImage } = {}) {
  const [photos, setPhotos] = useState([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [summary, setSummary] = useState('');
  const docRef = useRef(doc);
  useLayoutEffect(() => {
    docRef.current = doc;
  });

  const addFiles = async (files) => {
    if (!files.length) return;
    setError('');
    setProgress(`Compressione di ${files.length} foto in corso…`);
    try {
      const compressed = [];
      for (const file of files) compressed.push(await compress(file));
      setPhotos((prev) => [...prev, ...compressed]);
    } catch (err) {
      setError(err?.message || 'Errore durante la lettura delle immagini.');
    } finally {
      setProgress('');
    }
  };

  const mark = (ids, status, message = '') =>
    setPhotos((prev) => prev.map((p) => (ids.has(p.id) ? { ...p, status, error: message } : p)));

  const run = async ({ onlyPending = true } = {}) => {
    const targets = onlyPending ? photos.filter((p) => p.status === 'pending' || p.status === 'error') : photos;
    if (!targets.length) {
      setError('Carica almeno una foto nuova (oppure premi "Rianalizza tutte").');
      return;
    }

    const target = docRef.current.created_at;
    const totals = { frigo: 0, interne: 0, caldaie: 0 };
    const totalBatches = Math.ceil(targets.length / PHOTO_BATCH_SIZE);
    setIsAnalyzing(true);
    setError('');
    setSummary('');

    try {
      for (let b = 0; b < totalBatches; b += 1) {
        const start = b * PHOTO_BATCH_SIZE;
        const batch = targets.slice(start, start + PHOTO_BATCH_SIZE);
        const ids = new Set(batch.map((item) => item.id));
        setProgress(
          `Analisi Gemini — blocco ${b + 1} di ${totalBatches} (foto ${start + 1}–${start + batch.length} di ${targets.length})…`,
        );
        mark(ids, 'processing');

        try {
          const extracted = await analyze(batch);
          const current = docRef.current;
          if (current.created_at !== target) {
            mark(ids, 'pending');
            setError('È stato aperto un altro libretto: i dati non sono stati applicati.');
            return;
          }
          const preview = mergeExtractedIntoLibretto(current, extracted);
          totals.frigo += added(current, preview, 'macchine_frigo');
          totals.interne += added(current, preview, 'unita_interne');
          totals.caldaie += added(current, preview, 'caldaie');
          setDoc((latest) => (latest.created_at === target ? mergeExtractedIntoLibretto(latest, extracted) : latest));
          mark(ids, 'done');
        } catch (err) {
          const message = err?.message || 'Errore sul blocco corrente.';
          mark(ids, 'error', message);
          setError(message);
        }
      }

      setSummary(
        `Estrazione completata: +${totals.frigo} macchine frigo/PdC, +${totals.interne} unità interne/split${
          totals.caldaie ? `, +${totals.caldaie} caldaie` : ''
        }. Puoi caricare altre targhette o controllare i dati nello Step 3.`,
      );
    } finally {
      setIsAnalyzing(false);
      setProgress('');
    }
  };

  const remove = (id) => setPhotos((prev) => prev.filter((item) => item.id !== id));
  const clear = () => {
    setPhotos([]);
    setSummary('');
    setError('');
  };

  return { photos, isAnalyzing, progress, error, summary, addFiles, run, remove, clear, dismissError: () => setError('') };
}

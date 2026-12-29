import React, { useEffect, useRef, useState } from 'react';
import { useConfirm, useToast } from '../core/feedback';
import { useFormServices } from '../core/forms/services';
import { makeId } from '../core/id';
import { marksOf } from '../core/signatures/marks';
import SignatureStudio from '../core/signatures/SignatureStudio';
import { SignMarks } from '../core/signatures/SignMarks';
import { openPdf, signPdf } from './pdf';
import './firma.css';

/** Una pagina: si disegna quando si avvicina allo schermo e si libera quando si allontana. */
function PdfPage({ pdf, number, size }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    let task = null;
    let visible = false;
    const observer = new IntersectionObserver(
      async ([entry]) => {
        visible = entry.isIntersecting;
        if (!visible) {
          task?.cancel();
          task = null;
          canvas.width = 0;
          return;
        }
        try {
          const page = await pdf.getPage(number);
          if (!visible || task) return;
          const scale = (96 / 72) * Math.min(2, window.devicePixelRatio || 1);
          const viewport = page.getViewport({ scale });
          canvas.width = Math.round(viewport.width);
          canvas.height = Math.round(viewport.height);
          task = page.render({ canvas, viewport });
          await task.promise;
        } catch (err) {
          if (err?.name !== 'RenderingCancelledException') console.error(`Pagina ${number} del PDF:`, err);
        }
      },
      { rootMargin: '800px' },
    );
    observer.observe(canvas.parentElement);
    return () => {
      visible = false;
      observer.disconnect();
      task?.cancel();
    };
  }, [pdf, number]);

  return (
    <div className="fd-page" data-sign-box style={{ width: `${size.width}mm`, height: `${size.height}mm` }}>
      <canvas ref={canvasRef} role="img" aria-label={`Pagina ${number}`} />
    </div>
  );
}

function download(bytes, name) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/**
 * Timbra e firma un PDF qualsiasi. Ogni pagina è un "riquadro firma" per il motore di
 * core/signatures. `session` = { doc, file } vive nell'AppShell: cambiando schermata non si perde.
 */
export default function FirmaDocumentiView({ session, setSession }) {
  const confirm = useConfirm();
  const toast = useToast();
  const { getAttachments } = useFormServices();
  const [busy, setBusy] = useState('');
  const [over, setOver] = useState(false);

  const open = async (file) => {
    if (!file) return;
    setBusy('Apro il PDF…');
    try {
      const opened = await openPdf(file);
      setSession({ file: opened, doc: { id: makeId(), name: file.name } });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy('');
    }
  };

  const close = async () => {
    if (
      marksOf(session.doc).length &&
      !(await confirm({ message: 'Chiudere questo PDF? Timbri e firme non scaricati andranno persi.', confirmLabel: 'Chiudi', danger: true }))
    )
      return;
    session.file.pdf.loadingTask.destroy();
    setSession(null);
  };

  const save = async () => {
    setBusy('Preparo il PDF…');
    try {
      const bytes = await signPdf(session.file, marksOf(session.doc), getAttachments());
      download(bytes, `${session.doc.name.replace(/\.pdf$/i, '')}_firmato.pdf`);
      toast.success('PDF firmato scaricato');
    } catch (err) {
      toast.error(err?.message || 'PDF non creato.');
    } finally {
      setBusy('');
    }
  };

  if (!session) {
    return (
      <label
        className={`lib-dropzone fd-drop ${over ? 'is-over' : ''}`}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          if (!busy) open(event.dataTransfer.files[0]);
        }}
      >
        <input
          type="file"
          accept="application/pdf,.pdf"
          className="fb-sr-only"
          disabled={Boolean(busy)}
          onChange={(event) => {
            const file = event.target.files[0];
            event.target.value = '';
            open(file);
          }}
        />
        <strong>{busy || 'Trascina qui un PDF o clicca per sceglierlo'}</strong>
        <span className="small muted">Il documento resta sul tuo dispositivo: non viene caricato online.</span>
      </label>
    );
  }

  const { doc, file } = session;
  const sheetWidth = Math.max(...file.pages.map((page) => page.width));
  return (
    <div className="dico-workspace">
      <div className="panel dico-header-bar">
        <div className="row-between">
          <strong className="fd-name">{doc.name}</strong>
          <div className="chip-row">
            <button type="button" className="btn btn-ghost btn-sm" onClick={close} disabled={Boolean(busy)}>
              Cambia PDF
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={Boolean(busy) || !marksOf(doc).length}>
              {busy || 'Scarica PDF firmato'}
            </button>
          </div>
        </div>
      </div>
      <SignatureStudio
        key={doc.id}
        doc={doc}
        setDoc={(update) => setSession((current) => ({ ...current, doc: update(current.doc) }))}
        withDate
        renderPreview={() => (
          <SignMarks doc={doc}>
            <div className="fd-pages" style={{ width: `${sheetWidth}mm` }}>
              {file.pages.map((size, index) => (
                <PdfPage key={index} pdf={file.pdf} number={index + 1} size={size} />
              ))}
            </div>
          </SignMarks>
        )}
      />
    </div>
  );
}

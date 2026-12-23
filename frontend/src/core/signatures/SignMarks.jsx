import React, { createContext, useContext, useLayoutEffect, useRef } from 'react';
import { useFormServices } from '../forms/services';
import { marksOf } from './marks';
import { syncMarks } from './render';
import './marks.css';

/** Presente solo nella scheda Firma: { marks, selectedId, onLost }. */
export const SignEditContext = createContext(null);

/** Avvolge il documento stampabile e ci mette sopra timbri e firme. Non occupa spazio. */
export function SignMarks({ doc, children }) {
  const editor = useContext(SignEditContext);
  const { getAttachments } = useFormServices();
  const ref = useRef(null);
  const marks = editor ? editor.marks : marksOf(doc);

  // A ogni disegno, senza dipendenze: il documento sotto può aver cambiato elementi
  useLayoutEffect(() => {
    const root = ref.current;
    if (!marks.length && !root.querySelector('.sm-node')) {
      editor?.onLost([]);
      return;
    }
    const lost = syncMarks(root, marks, {
      attachments: getAttachments(),
      editing: Boolean(editor),
      selectedId: editor?.selectedId,
    });
    editor?.onLost(lost);
  });

  return (
    <div className="sm-root" ref={ref}>
      {children}
    </div>
  );
}

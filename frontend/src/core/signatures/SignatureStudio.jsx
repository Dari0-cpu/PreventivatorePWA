import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useConfirm } from '../feedback';
import { AttachmentImage } from '../forms/AttachmentImage';
import { formatDateIt, nowDate } from '../forms/datetime';
import { useMediaQuery } from '../ui/useMediaQuery';
import { FitPage } from '../workspace/FitPage';
import { locate, PX_PER_MM, scaleOf } from './anchors';
import { AssetDialog } from './AssetDialog';
import { textAsset } from './image';
import { getSignatureLibrary } from './library';
import { clampWidth, createMarks, duplicateMark, MARKS_FIELD, marksOf, MAX_W, MIN_W, removeMark, snapAngle, updateMark } from './marks';
import { placeNode } from './render';
import { SignEditContext } from './SignMarks';
import './studio.css';

const KINDS = [
  { id: 'timbro', title: 'Timbro', add: 'Carica timbro' },
  { id: 'firma', title: 'Firma', add: 'Carica firma' },
];

const NOTHING = { timbro: null, firma: null, data: false };
const ARTICLE = { timbro: 'il timbro', firma: 'la firma', data: 'la data' };
const SELECTED = { timbro: 'Timbro selezionato', firma: 'Firma selezionata', data: 'Data selezionata' };

const round = (n) => Math.round(n * 100) / 100;
const centerOf = (node) => {
  const rect = node.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
};

/** Timbri e firme dell'account: prima quelli sul dispositivo, poi quelli allineati online. */
function useLibrary(library) {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | synced | local

  const refresh = useCallback(async () => {
    setItems(await library.list());
    const result = await library.sync();
    setItems(result.items);
    setStatus(result.synced ? 'synced' : 'local');
  }, [library]);

  useEffect(() => {
    refresh().catch(() => setStatus('local'));
  }, [refresh]);

  return { items, status, refresh };
}

function Slider({ label, value, unit, ...range }) {
  return (
    <label className="ss-slider">
      <span>
        {label} <b>{Math.round(value)}{unit}</b>
      </span>
      <input type="range" value={value} {...range} />
    </label>
  );
}

/**
 * Scheda "Firma": si sceglie timbro, firma o entrambi, si clicca sul documento e si sistema.
 * Ciò che si vede qui è lo stesso documento di anteprima e stampa.
 * `withDate` aggiunge la data tra le cose da posare (PDF esterni).
 */
export default function SignatureStudio({ doc, setDoc, renderPreview, withDate = false, library = getSignatureLibrary() }) {
  const confirm = useConfirm();
  const { items, status, refresh } = useLibrary(library);
  const canHover = useMediaQuery('(hover: hover)');
  const [armed, setArmed] = useState(NOTHING);
  const [date, setDate] = useState(nowDate);
  const [selectedId, setSelectedId] = useState(null);
  const [lost, setLost] = useState([]);
  const [uploading, setUploading] = useState(null); // { kind, file }
  const [fullSize, setFullSize] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const sheetRef = useRef(null);
  const ghostRef = useRef(null);
  const fileRef = useRef(null);
  const pickKind = useRef('timbro');
  const drag = useRef(null);
  const swallowClick = useRef(false);
  const history = useRef([]);

  const marks = marksOf(doc);
  const selected = marks.find((mark) => mark.id === selectedId) || null;
  const dateAsset = useMemo(() => (armed.data && date ? textAsset(formatDateIt(date)) : null), [armed.data, date]);
  const armedItems = [...KINDS.map(({ id }) => items.find((item) => item.id === armed[id])), dateAsset].filter(Boolean);

  /* ---------------- modifiche con annulla ---------------- */

  // Cursori: un trascinamento è una sola voce da annullare
  const lastGesture = useRef(null);
  const commit = (next, gesture = null) => {
    if (!gesture || gesture !== lastGesture.current) history.current = [...history.current.slice(-49), marks];
    lastGesture.current = gesture;
    setCanUndo(true);
    setDoc((current) => ({ ...current, [MARKS_FIELD]: next }));
  };
  const change = (patch, gesture) => selected && commit(updateMark(marks, selected.id, patch), gesture);

  const undo = () => {
    const previous = history.current.pop();
    if (!previous) return;
    lastGesture.current = null;
    setCanUndo(history.current.length > 0);
    setDoc((current) => ({ ...current, [MARKS_FIELD]: previous }));
  };

  const erase = () => {
    if (!selected) return;
    commit(removeMark(marks, selected.id));
    setSelectedId(null);
  };

  const duplicate = () => {
    const { marks: next, copy } = duplicateMark(marks, selectedId);
    if (!copy) return;
    commit(next);
    setSelectedId(copy.id);
  };

  const clearAll = async () => {
    if (await confirm({ message: 'Togliere tutti i timbri e le firme da questo documento?', confirmLabel: 'Togli', danger: true })) {
      commit([]);
      setSelectedId(null);
    }
  };

  /* ---------------- foglio: clic, trascinamento, maniglie ---------------- */

  const pageRoot = () => sheetRef.current.querySelector('.sm-root');

  const onClick = (event) => {
    if (swallowClick.current) {
      swallowClick.current = false;
      return;
    }
    if (event.target.closest('.sm-node')) return;
    const root = pageRoot();
    if (!armedItems.length || !root) {
      setSelectedId(null);
      return;
    }
    const spot = locate(root, event.clientX, event.clientY);
    if (!spot) return;
    const created = createMarks(armedItems, spot);
    commit([...marks, ...created]);
    setSelectedId(created[created.length - 1].id);
    setArmed(NOTHING);
  };

  const onPointerDown = (event) => {
    swallowClick.current = false;
    const node = event.target.closest('.sm-node');
    const mark = node && marks.find((item) => item.id === node.dataset.markId);
    if (!mark || event.button > 0) return;
    event.preventDefault();
    sheetRef.current.focus({ preventScroll: true });
    sheetRef.current.setPointerCapture?.(event.pointerId);
    setSelectedId(mark.id);
    const center = centerOf(node);
    drag.current = {
      node,
      mark,
      next: mark,
      action: event.target.dataset.action || 'move',
      unit: scaleOf(node.parentNode) * PX_PER_MM,
      x: event.clientX,
      y: event.clientY,
      center,
      reach: Math.max(4, Math.hypot(event.clientX - center.x, event.clientY - center.y)),
      heading: Math.atan2(event.clientY - center.y, event.clientX - center.x),
    };
  };

  const onPointerMove = (event) => {
    const d = drag.current;
    if (!d) {
      moveGhost(event);
      return;
    }
    const dx = event.clientX - d.center.x;
    const dy = event.clientY - d.center.y;
    let patch;
    if (d.action === 'resize') patch = { w: clampWidth((d.mark.w * Math.hypot(dx, dy)) / d.reach) };
    else if (d.action === 'rotate') patch = { angle: snapAngle(d.mark.angle + ((Math.atan2(dy, dx) - d.heading) * 180) / Math.PI) };
    else {
      patch = {
        x: round(d.mark.x + (event.clientX - d.x) / d.unit),
        y: round(d.mark.y + (event.clientY - d.y) / d.unit),
      };
    }
    d.next = { ...d.mark, ...patch };
    placeNode(d.node, d.next); // direttamente sul nodo: il documento si riscrive solo al rilascio
  };

  const onPointerUp = (event) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    // Il clic che segue il rilascio non deve deselezionare né timbrare
    swallowClick.current = true;
    window.setTimeout(() => {
      swallowClick.current = false;
    }, 0);
    if (event.type === 'pointercancel') {
      placeNode(d.node, d.mark);
      return;
    }
    if (d.next === d.mark) return;
    let { next } = d;
    if (d.action === 'move') {
      // Spostato: si attacca a ciò che ha vicino adesso, così in stampa resta lì
      const center = centerOf(d.node);
      next = { ...next, ...locate(pageRoot(), center.x, center.y) };
      next = { ...next, x: round(next.x), y: round(next.y) };
    }
    commit(updateMark(marks, next.id, next));
  };

  const onKeyDown = (event) => {
    const step = event.shiftKey ? 5 : 0.5;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      event.stopPropagation();
      undo();
    } else if (event.key === 'Escape') {
      setArmed(NOTHING);
      setSelectedId(null);
    } else if (selected && (event.key === 'Delete' || event.key === 'Backspace')) {
      event.preventDefault();
      erase();
    } else if (selected && moves[event.key]) {
      event.preventDefault();
      const [x, y] = moves[event.key];
      change({ x: round(selected.x + x), y: round(selected.y + y) }, `keys:${selected.id}`);
    }
  };

  /* ---------------- sagoma sotto il puntatore ---------------- */

  const moveGhost = (event) => {
    const ghost = ghostRef.current;
    const page = ghost && sheetRef.current.querySelector('.sm-root > *');
    if (!page) return;
    const over = !event.target.closest('.sm-node');
    ghost.style.display = over ? 'block' : 'none';
    ghost.style.transform = `translate(${event.clientX}px, ${event.clientY}px) scale(${scaleOf(page)})`;
  };
  const hideGhost = () => {
    if (ghostRef.current) ghostRef.current.style.display = 'none';
  };
  const ghosts = canHover && armedItems.length ? createMarks(armedItems, { anchor: null, x: 0, y: 0 }) : [];

  // Appena messo: visibile anche con la barra dei comandi in basso (telefono)
  useEffect(() => {
    if (!selectedId || drag.current) return;
    sheetRef.current.querySelector('.sm-node.is-selected')?.scrollIntoView?.({ block: 'nearest' });
  }, [selectedId]);

  // Maniglie sempre della stessa misura, anche col foglio rimpicciolito
  useEffect(() => {
    const sheet = sheetRef.current;
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() =>
      requestAnimationFrame(() => {
        const page = sheet.querySelector('.sm-root > *');
        if (page) sheet.style.setProperty('--ss-k', 1 / scaleOf(page));
      }),
    );
    observer.observe(sheet);
    return () => observer.disconnect();
  }, [fullSize]);

  /* ---------------- libreria ---------------- */

  const askFile = (kind) => {
    pickKind.current = kind;
    fileRef.current.click();
  };

  const saveAsset = async (asset) => {
    const item = await library.add(asset);
    setUploading(null);
    setArmed((current) => ({ ...current, [item.kind]: item.id }));
    refresh().catch(() => {});
  };

  const forget = async (item) => {
    const ok = await confirm({
      message: `Eliminare "${item.name}" dal tuo account? I documenti già firmati restano come sono.`,
      confirmLabel: 'Elimina',
      danger: true,
    });
    if (!ok) return;
    await library.remove(item.id);
    refresh().catch(() => {});
  };

  /* ---------------- disegno ---------------- */

  // Il documento si ridisegna solo se cambia davvero, non a ogni spostamento di una firma
  const contentKey = JSON.stringify({ ...doc, [MARKS_FIELD]: undefined });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const page = useMemo(() => renderPreview({ doc, signing: true }), [contentKey]);

  const onLost = useCallback((ids) => setLost((current) => (current.join() === ids.join() ? current : ids)), []);
  const editor = useMemo(
    () => ({ marks: doc[MARKS_FIELD] || [], selectedId, onLost }),
    [doc, selectedId, onLost],
  );

  const hint = armedItems.length
    ? `Ora clicca sul foglio dove vuoi ${armedItems.map((item) => ARTICLE[item.kind]).join(' e ')}.`
    : items.length
      ? 'Scegli timbro, firma o entrambi, poi clicca sul foglio.'
      : status === 'loading'
        ? 'Carico timbri e firme…'
        : 'Carica una foto del timbro e una della firma: basta farlo una volta.';

  return (
    <div className="ss-layout">
      <div className="ss-side">
      <div className="panel ss-tools">
        <p className="ss-hint" role="status">{hint}</p>

        {KINDS.map(({ id: kind, title, add }) => (
          <section className="ss-group" key={kind}>
            <span className="eyebrow">{title}</span>
            <div className="ss-assets">
              {items
                .filter((item) => item.kind === kind)
                .map((item) => (
                  <div className="ss-asset" key={item.id}>
                    <button
                      type="button"
                      className={`ss-pick ${armed[kind] === item.id ? 'is-armed' : ''}`}
                      aria-pressed={armed[kind] === item.id}
                      onClick={() =>
                        setArmed((current) => ({ ...current, [kind]: current[kind] === item.id ? null : item.id }))
                      }
                    >
                      <AttachmentImage value={item.image} alt="" className="ss-thumb" />
                      <span>{item.name}</span>
                    </button>
                    <button type="button" className="ss-forget" aria-label={`Elimina ${item.name}`} onClick={() => forget(item)}>
                      ✕
                    </button>
                  </div>
                ))}
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => askFile(kind)}>
                + {add}
              </button>
            </div>
          </section>
        ))}

        {withDate ? (
          <section className="ss-group">
            <span className="eyebrow">Data</span>
            <div className="ss-assets">
              <input type="date" className="input ss-date" aria-label="Data da mettere" value={date} onChange={(e) => setDate(e.target.value)} />
              <button
                type="button"
                className={`chip ${armed.data ? 'is-chip-selected' : ''}`}
                aria-pressed={armed.data}
                disabled={!date}
                onClick={() => setArmed((current) => ({ ...current, data: !current.data }))}
              >
                Metti la data
              </button>
            </div>
          </section>
        ) : null}

        <div className="chip-row">
          <button type="button" className="btn btn-ghost btn-sm" onClick={undo} disabled={!canUndo}>Annulla</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={clearAll} disabled={!marks.length}>Togli tutto</button>
          <button type="button" className="btn btn-ghost btn-sm ss-zoom" aria-pressed={fullSize} onClick={() => setFullSize((v) => !v)}>
            {fullSize ? 'Adatta foglio' : 'Ingrandisci foglio'}
          </button>
        </div>

        {lost.length ? (
          <div className="ss-warning" role="alert">
            {lost.length === 1 ? 'Un elemento non ha' : `${lost.length} elementi non hanno`} più il punto in cui stava e non
            verrà stampato.{' '}
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => commit(marks.filter((mark) => !lost.includes(mark.id)))}>
              Togli
            </button>
          </div>
        ) : null}
        <p className="small muted">
          {status === 'local'
            ? 'Non allineato online: per ora timbro e firma sono solo su questo dispositivo.'
            : 'Timbro e firma sono privati: li vede solo il tuo account.'}
        </p>
      </div>

        {selected ? (
          <section className="panel ss-inspector">
            <span className="eyebrow">{SELECTED[selected.kind]}</span>
            <Slider label="Larghezza" unit=" mm" min={MIN_W} max={MAX_W} step={1} value={selected.w}
              onChange={(e) => change({ w: Number(e.target.value) }, `w:${selected.id}`)} />
            <Slider label="Rotazione" unit="°" min={-180} max={180} step={1} value={selected.angle}
              onChange={(e) => change({ angle: snapAngle(Number(e.target.value)) }, `a:${selected.id}`)} />
            <Slider label="Opacità" unit="%" min={20} max={100} step={1} value={selected.opacity * 100}
              onChange={(e) => change({ opacity: Number(e.target.value) / 100 }, `o:${selected.id}`)} />
            <div className="chip-row">
              <button type="button" className="btn btn-ghost btn-sm" onClick={duplicate}>Duplica</button>
              <button type="button" className="btn btn-ghost btn-sm btn-danger" onClick={erase}>Togli</button>
            </div>
          </section>
        ) : null}
      </div>

      <div
        ref={sheetRef}
        className={`doc-frame ss-sheet ${armedItems.length ? 'is-armed' : ''} ${fullSize ? 'is-full' : ''}`}
        role="application"
        aria-label="Foglio da timbrare e firmare"
        tabIndex={0}
        onClick={onClick}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={hideGhost}
        onKeyDown={onKeyDown}
      >
        <SignEditContext.Provider value={editor}>
          {fullSize ? <div className="ss-scroll">{page}</div> : <FitPage>{page}</FitPage>}
        </SignEditContext.Provider>
      </div>

      {ghosts.length ? (
        <div ref={ghostRef} className="ss-ghost" aria-hidden="true">
          {ghosts.map((ghost) => (
            <AttachmentImage
              key={ghost.kind}
              value={ghost.image.src || ghost.image}
              style={{
                left: `${ghost.x - ghost.w / 2}mm`,
                top: `${ghost.y - (ghost.w * ghost.ratio) / 2}mm`,
                width: `${ghost.w}mm`,
                height: `${ghost.w * ghost.ratio}mm`,
              }}
            />
          ))}
        </div>
      ) : null}

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        data-testid="signature-file"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) setUploading({ kind: pickKind.current, file });
        }}
      />
      {uploading ? <AssetDialog {...uploading} onSave={saveAsset} onClose={() => setUploading(null)} /> : null}
    </div>
  );
}

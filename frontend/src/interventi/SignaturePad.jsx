// frontend/src/interventi/SignaturePad.jsx
import React, { useEffect, useRef, useState } from 'react';

/**
 * Riquadro firma a mano (touch, pennino, mouse) con scaling Retina/DPR,
 * annulla ultimo tratto e sfondo trasparente per una stampa PDF nitida.
 */
export function SignaturePad({
  label,
  sublabel,
  value,
  onChange,
  disabled = false,
  height = 148,
  extraActions = null,
}) {
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const strokesRef = useRef([]); // tratti della sessione corrente per Annulla
  const baseImageRef = useRef(null); // eventuale firma già caricata dall'archivio
  const lastEmittedRef = useRef(value || '');
  const [hasInk, setHasInk] = useState(Boolean(value));

  const setupCanvasSize = () => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(260, Math.round(rect.width * dpr));
    const targetH = Math.round(height * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    return { ctx, width: rect.width || 300, height };
  };

  const redrawAll = () => {
    const info = setupCanvasSize();
    if (!info) return;
    const { ctx, width } = info;
    ctx.clearRect(0, 0, width, height);

    if (baseImageRef.current) {
      ctx.drawImage(baseImageRef.current, 0, 0, width, height);
    }

    strokesRef.current.forEach((stroke) => {
      if (!stroke.length) return;
      ctx.beginPath();
      if (stroke.length === 1) {
        ctx.arc(stroke[0].x, stroke[0].y, 1.2, 0, Math.PI * 2);
        ctx.fillStyle = '#0f172a';
        ctx.fill();
        return;
      }
      ctx.moveTo(stroke[0].x, stroke[0].y);
      for (let i = 1; i < stroke.length; i += 1) {
        const prev = stroke[i - 1];
        const curr = stroke[i];
        const mx = (prev.x + curr.x) / 2;
        const my = (prev.y + curr.y) / 2;
        ctx.quadraticCurveTo(prev.x, prev.y, mx, my);
      }
      ctx.stroke();
    });
  };

  // Carica eventuale firma salvata (quando si cambia rapporto o si applica la firma salvata)
  useEffect(() => {
    if ((value || '') === lastEmittedRef.current) return;
    lastEmittedRef.current = value || '';
    strokesRef.current = [];

    if (!value) {
      baseImageRef.current = null;
      setHasInk(false);
      redrawAll();
      return;
    }

    const img = new Image();
    img.onload = () => {
      baseImageRef.current = img;
      setHasInk(true);
      redrawAll();
    };
    img.src = value;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  // Inizializzazione iniziale del canvas
  useEffect(() => {
    if (value) {
      const img = new Image();
      img.onload = () => {
        baseImageRef.current = img;
        setHasInk(true);
        redrawAll();
      };
      img.src = value;
    } else {
      redrawAll();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getPoint = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const emitCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const isEmpty = !baseImageRef.current && strokesRef.current.length === 0;
    const nextUrl = isEmpty ? '' : canvas.toDataURL('image/png');
    lastEmittedRef.current = nextUrl;
    setHasInk(!isEmpty);
    onChange(nextUrl);
  };

  const handlePointerDown = (e) => {
    if (disabled) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture?.(e.pointerId);
    setupCanvasSize();
    drawingRef.current = true;
    const pt = getPoint(e);
    strokesRef.current = [...strokesRef.current, [pt]];
    redrawAll();
  };

  const handlePointerMove = (e) => {
    if (!drawingRef.current || disabled) return;
    e.preventDefault();
    const pt = getPoint(e);
    const currentStroke = strokesRef.current[strokesRef.current.length - 1];
    if (!currentStroke) return;
    const last = currentStroke[currentStroke.length - 1];
    if (Math.hypot(pt.x - last.x, pt.y - last.y) < 1.5) return;
    currentStroke.push(pt);
    redrawAll();
  };

  const handlePointerUp = (e) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    canvasRef.current?.releasePointerCapture?.(e.pointerId);
    emitCanvas();
  };

  const handleUndo = () => {
    if (strokesRef.current.length === 0) return;
    strokesRef.current = strokesRef.current.slice(0, -1);
    redrawAll();
    emitCanvas();
  };

  const handleClear = () => {
    strokesRef.current = [];
    baseImageRef.current = null;
    redrawAll();
    emitCanvas();
  };

  return (
    <div className="section-card">
      <div className="row-between" style={{ marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
        <div>
          <strong style={{ fontSize: 13.5 }}>{label}</strong>
          {sublabel ? (
            <div className="small muted" style={{ marginTop: 1 }}>
              {sublabel}
            </div>
          ) : null}
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {extraActions}
          {strokesRef.current.length > 0 ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={disabled}
              onClick={handleUndo}
            >
              Annulla tratto
            </button>
          ) : null}
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-danger"
            disabled={disabled || !hasInk}
            onClick={handleClear}
          >
            Pulisci
          </button>
        </div>
      </div>

      <div
        style={{
          position: 'relative',
          border: '1.5px dashed var(--border, #cbd5e1)',
          borderRadius: 8,
          background: disabled ? '#f8fafc' : '#ffffff',
          overflow: 'hidden',
          opacity: disabled ? 0.55 : 1,
        }}
      >
        {/* Linea guida solo a schermo (non entra nel PNG della firma) */}
        <div
          style={{
            position: 'absolute',
            left: 18,
            right: 18,
            bottom: 26,
            borderBottom: '1px solid #e2e8f0',
            pointerEvents: 'none',
          }}
        />
        {!hasInk ? (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
              color: '#94a3b8',
              fontSize: 13,
            }}
          >
            {disabled
              ? 'Firma disabilitata (spazio a penna o cliente assente)'
              : 'Firma qui con il dito, pennino o mouse…'}
          </div>
        ) : null}
        <canvas
          ref={canvasRef}
          style={{
            display: 'block',
            width: '100%',
            height: `${height}px`,
            touchAction: 'none',
            cursor: disabled ? 'not-allowed' : 'crosshair',
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        />
      </div>
    </div>
  );
}
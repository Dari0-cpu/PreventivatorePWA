import React, { useEffect, useRef, useState } from 'react';

/**
 * Riduce l'anteprima A4 alla larghezza disponibile (solo se non ci sta), riservando l'altezza
 * scalata: niente scroll orizzontale su telefono. Su schermi larghi non fa nulla (scala 1).
 */
export function FitPage({ children, className = '' }) {
  const outer = useRef(null);
  const inner = useRef(null);
  const [fit, setFit] = useState({ scale: 1, height: null });

  useEffect(() => {
    const outerEl = outer.current;
    const innerEl = inner.current;
    if (!outerEl || !innerEl || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => {
      const avail = outerEl.clientWidth;
      const natural = innerEl.scrollWidth;
      if (!avail || !natural) return;
      const scale = Math.min(1, avail / natural);
      setFit((prev) => {
        const height = scale < 1 ? Math.ceil(innerEl.offsetHeight * scale) : null;
        return prev.scale === scale && prev.height === height ? prev : { scale, height };
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(outerEl);
    observer.observe(innerEl);
    return () => observer.disconnect();
  }, []);

  const scaled = fit.scale < 1;
  return (
    <div ref={outer} className={`fit-page ${className}`.trim()} style={scaled ? { height: fit.height } : undefined}>
      <div
        ref={inner}
        className="fit-page-inner"
        style={scaled ? { transform: `scale(${fit.scale})`, transformOrigin: 'top left' } : undefined}
      >
        {children}
      </div>
    </div>
  );
}

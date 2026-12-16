import React, { useEffect, useState } from 'react';
import { initData } from './index';

/**
 * Apre il database locale, importa il vecchio localStorage (solo per i moduli già
 * migrati) e avvia la sincronizzazione. L'app si mostra solo a migrazione finita,
 * così i moduli trovano subito i documenti già salvati.
 * Va messo DENTRO il login: il sync ha bisogno della sessione.
 */
export function DataBoundary({ children, init = initData }) {
  const [state, setState] = useState({ status: 'loading', error: '' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    init()
      .then(() => alive && setState({ status: 'ready', error: '' }))
      .catch((err) => {
        console.error('Errore apertura archivio locale:', err);
        if (alive) setState({ status: 'error', error: err?.message || 'errore sconosciuto' });
      });
    return () => {
      alive = false;
    };
  }, [init, attempt]);

  if (state.status === 'ready') return children;

  if (state.status === 'error') {
    return (
      <div className="auth-screen">
        <div className="auth-card" role="alert">
          <h1 className="auth-title">Archivio locale non disponibile</h1>
          <p>
            Non riesco ad aprire il database del browser ({state.error}). Chiudi le altre schede dell’app,
            esci dalla navigazione in incognito e riprova.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setState({ status: 'loading', error: '' });
              setAttempt((n) => n + 1);
            }}
          >
            Riprova
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-screen">
      <div className="auth-card" role="status">
        <p>Preparazione dati…</p>
      </div>
    </div>
  );
}

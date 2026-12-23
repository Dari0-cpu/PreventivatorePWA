import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { forgetSignatures } from '../signatures/library';
import { clearMarkImages } from '../signatures/render';
import { LoginScreen } from './LoginScreen';
import { AuthContext } from './authContext';

/** Mostra l'app solo con sessione Supabase valida; altrimenti la schermata di login. */
export function AuthGate({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(Boolean(supabase));

  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setSession(data?.session ?? null);
      })
      .catch(() => {
        if (active) setSession(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next ?? null);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    clearMarkImages();
    try {
      await forgetSignatures();
    } catch (err) {
      console.error('Pulizia timbri e firme:', err); // non deve impedire l'uscita
    }
    if (supabase) await supabase.auth.signOut();
  };

  // Fail-closed: senza Supabase configurato non si entra mai.
  if (!supabase) {
    return (
      <div className="auth-screen">
        <div className="auth-card" role="alert">
          <h1 className="auth-title">Configurazione mancante</h1>
          <p>
            Le variabili <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> non sono
            impostate, quindi non è possibile effettuare il login.
          </p>
          <p>
            In locale crea <code>frontend/.env.local</code> con i due valori e riavvia{' '}
            <code>npm run dev</code>.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return <div className="auth-screen" aria-busy="true" />;
  }

  if (!session) {
    return <LoginScreen />;
  }

  return <AuthContext.Provider value={{ session, signOut }}>{children}</AuthContext.Provider>;
}

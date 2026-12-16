import React from 'react';
import QuoteBuilder from './quote/QuoteBuilder';
import { AuthGate } from './core/auth/AuthGate';

export default function App() {
  return (
    <div className="tp-shell">
      <AuthGate>
        <QuoteBuilder />
      </AuthGate>
    </div>
  );
}

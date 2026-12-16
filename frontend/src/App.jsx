import React from 'react';
import QuoteBuilder from './quote/QuoteBuilder';
import { AuthGate } from './core/auth/AuthGate';
import { DataBoundary } from './core/data/DataBoundary';

export default function App() {
  return (
    <div className="tp-shell">
      <AuthGate>
        <DataBoundary>
          <QuoteBuilder />
        </DataBoundary>
      </AuthGate>
    </div>
  );
}

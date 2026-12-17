import React from 'react';
import { FeedbackProvider } from './core/feedback';
import AppShell from './core/AppShell';
import { AuthGate } from './core/auth/AuthGate';
import { DataBoundary } from './core/data/DataBoundary';

export default function App() {
  return (
    <div className="tp-shell">
      <FeedbackProvider>
      <AuthGate>
        <DataBoundary>
          <AppShell />
        </DataBoundary>
      </AuthGate>
      </FeedbackProvider>
    </div>
  );
}

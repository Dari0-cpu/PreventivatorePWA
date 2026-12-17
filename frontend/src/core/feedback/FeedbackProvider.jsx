import { ConfirmProvider } from './ConfirmDialog';
import { ToastProvider } from './ToastProvider';

export function FeedbackProvider({ children }) {
  return (
    <ToastProvider>
      <ConfirmProvider>{children}</ConfirmProvider>
    </ToastProvider>
  );
}

import { Component } from 'react';
import { getDrafts } from './data/drafts';

/**
 * Isola gli errori di una route: se un modulo va in crash, il resto dell'app
 * (menu, altri moduli) continua a funzionare e la bozza non si perde.
 *
 * Props:
 *  - moduleId:  modulo di cui leggere/scartare la bozza
 *  - resetKey:  cambia (es. il path) -> l'errore viene azzerato
 *  - onError:   callback facoltativa (log)
 */
export class ErrorBoundary extends Component {
  state = { error: null, hasDraft: false, attempt: 0 };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Errore nel modulo:', error, info?.componentStack);
    this.props.onError?.(error, info);
    if (this.props.moduleId) {
      getDrafts()
        .has(this.props.moduleId)
        .then((hasDraft) => this.setState({ hasDraft }))
        .catch(() => {});
    }
  }

  componentDidUpdate(prevProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.retry();
    }
  }

  retry = () => {
    this.setState((s) => ({ error: null, hasDraft: false, attempt: s.attempt + 1 }));
  };

  discardDraftAndRetry = async () => {
    if (this.props.moduleId) await getDrafts().clear(this.props.moduleId);
    this.retry();
  };

  render() {
    const { error, hasDraft, attempt } = this.state;
    if (!error) return <div key={attempt} style={{ display: 'contents' }}>{this.props.children}</div>;

    return (
      <div role="alert" className="route-error" style={{ padding: '1.5rem', maxWidth: 560 }}>
        <h2>Qualcosa è andato storto</h2>
        <p>
          Questa schermata ha avuto un errore. I tuoi documenti salvati sono al sicuro
          {hasDraft ? ' e la bozza in corso è stata conservata.' : '.'}
        </p>
        <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, opacity: 0.7 }}>
          {String(error?.message || error)}
        </pre>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" onClick={this.retry}>
            {hasDraft ? 'Ripristina bozza' : 'Riprova'}
          </button>
          {hasDraft ? (
            <button type="button" onClick={this.discardDraftAndRetry}>
              Scarta bozza e riparti
            </button>
          ) : null}
        </div>
      </div>
    );
  }
}

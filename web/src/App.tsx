import { ApiStatus } from './components/ApiStatus';
import { Dropzone } from './components/Dropzone';
import { ResultScreen } from './components/ResultScreen';
import { ThemeToggle } from './components/ThemeToggle';
import { ApiStatusProvider } from './lib/ApiStatusContext';
import { ERROR_MESSAGES } from './lib/errors';
import { useDocumentFlow } from './lib/useDocumentFlow';

function Page() {
  const { state, select, retry } = useDocumentFlow();

  return (
    <main className="page">
      <header className="app-header">
        <div className="title-row">
          <h1>PDF Insight</h1>
          <ApiStatus />
        </div>
        <ThemeToggle />
      </header>
      <p className="lead">Podsumowanie i uporządkowane dane z Twojego dokumentu PDF.</p>

      <Dropzone disabled={state.status === 'reading'} onSelect={select} />

      <p role="status" className="reading">
        {state.status === 'reading' && `Czytam plik ${state.fileName}…`}
      </p>
      {state.status === 'empty' && (
        <p className="hint empty-state">Wgraj PDF, aby zobaczyć podsumowanie i dane.</p>
      )}
      {state.status === 'error' && (
        <p role="alert" className="error">
          {ERROR_MESSAGES[state.code]}
        </p>
      )}
      {state.status === 'ready' && (
        <ResultScreen
          document={state.document}
          hiddenText={state.hiddenText}
          analysis={state.analysis}
          onRetry={retry}
        />
      )}
    </main>
  );
}

export function App() {
  return (
    <ApiStatusProvider>
      <Page />
    </ApiStatusProvider>
  );
}

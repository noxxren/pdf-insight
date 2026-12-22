import { AnalysisPanel } from './components/AnalysisPanel';
import { ApiStatus } from './components/ApiStatus';
import { DocumentPreview } from './components/DocumentPreview';
import { Dropzone } from './components/Dropzone';
import { ThemeToggle } from './components/ThemeToggle';
import { ApiStatusProvider } from './lib/ApiStatusContext';
import { ERROR_MESSAGES } from './lib/errors';
import { useDocumentReader } from './lib/useDocumentReader';

type Props = {
  /** Strona testowa: dodaje przycisk analizy AI i surowy wynik JSON. */
  testMode?: boolean;
};

export function App({ testMode = false }: Props) {
  const { state, select } = useDocumentReader();

  return (
    <ApiStatusProvider>
      <main className="page">
        <header className="app-header">
          <div className="title-row">
            <h1>PDF Insight</h1>
            {testMode && <span className="badge">strona testowa</span>}
            <ApiStatus />
          </div>
          <ThemeToggle />
        </header>
        <p className="lead">
          {testMode
            ? 'Wgraj PDF, wyślij go do analizy AI i obejrzyj surowy wynik JSON.'
            : 'Podsumowanie i uporządkowane dane z Twojego dokumentu PDF.'}
        </p>

        <Dropzone disabled={state.status === 'reading'} onSelect={select} />

        <p role="status" className="reading">
          {state.status === 'reading' && `Czytam plik ${state.fileName}…`}
        </p>
        {state.status === 'error' && (
          <p role="alert" className="error">
            {ERROR_MESSAGES[state.code]}
          </p>
        )}
        {state.status === 'ready' && (
          <>
            <DocumentPreview document={state.document} hiddenText={state.hiddenText} />
            {testMode && <AnalysisPanel pdf={state.document} hiddenText={state.hiddenText} />}
          </>
        )}
      </main>
    </ApiStatusProvider>
  );
}

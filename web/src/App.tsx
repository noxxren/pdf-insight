import { useState } from 'react';
import { ApiStatus } from './components/ApiStatus';
import { DocumentPreview } from './components/DocumentPreview';
import { Dropzone } from './components/Dropzone';
import { AppError, ERROR_MESSAGES, type ErrorCode } from './lib/errors';
import { readPdf, type PdfDocument } from './lib/readPdf';
import { validateFile } from './lib/validateFile';

type State =
  | { status: 'empty' }
  | { status: 'reading'; fileName: string }
  | { status: 'ready'; document: PdfDocument }
  | { status: 'error'; code: ErrorCode };

export function App() {
  const [state, setState] = useState<State>({ status: 'empty' });

  async function handleSelect(files: File[]) {
    const [file] = files;
    if (!file) return;
    if (files.length > 1) {
      setState({ status: 'error', code: 'TOO_MANY_FILES' });
      return;
    }

    setState({ status: 'reading', fileName: file.name });
    try {
      await validateFile(file);
      setState({ status: 'ready', document: await readPdf(file) });
    } catch (error) {
      setState({ status: 'error', code: error instanceof AppError ? error.code : 'READ_FAILED' });
    }
  }

  return (
    <main className="page">
      <h1>PDF Insight</h1>
      <p className="lead">Podsumowanie i uporządkowane dane z Twojego dokumentu PDF.</p>

      <Dropzone disabled={state.status === 'reading'} onSelect={handleSelect} />

      <p role="status" className="reading">
        {state.status === 'reading' && `Czytam plik ${state.fileName}…`}
      </p>
      {state.status === 'error' && (
        <p role="alert" className="error">
          {ERROR_MESSAGES[state.code]}
        </p>
      )}
      {state.status === 'ready' && <DocumentPreview document={state.document} />}

      <ApiStatus />
    </main>
  );
}

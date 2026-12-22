import { ApiStatus } from './components/ApiStatus';

export function App() {
  return (
    <main className="page">
      <h1>PDF Insight</h1>
      <p className="lead">Podsumowanie i uporządkowane dane z Twojego dokumentu PDF.</p>
      <ApiStatus />
    </main>
  );
}

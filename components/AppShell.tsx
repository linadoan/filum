import { FilumMark } from './FilumMark';

/** Simple frame for onboarding, admin and legal pages. */
export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="page">
      <header className="wrap nav" style={{ paddingTop: 0 }}>
        <a href="/" className="brand" aria-label="Filum home">
          <FilumMark size={32} />
          <span className="wordmark">FILUM</span>
        </a>
      </header>
      <main className="wrap">{children}</main>
    </div>
  );
}

'use client';

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 32, textAlign: 'center' }}>
      <div>
        <p className="eyebrow">Filum</p>
        <h1 className="h2" style={{ fontSize: 40, lineHeight: '48px' }}>
          Something went <span className="serif-i">wrong.</span>
        </h1>
        <p className="lead" style={{ margin: '16px 0 32px' }}>Please reload the page and try again.</p>
        <button className="btn" onClick={() => (window.location.href = '/')}>Back to Filum</button>
        <button className="link-line" style={{ background: 'none', border: 0, marginLeft: 16, font: 'inherit' }} onClick={reset}>Try again</button>
      </div>
    </div>
  );
}

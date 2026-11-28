'use client';

export default function GlobalError() {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#EFE6D8', fontFamily: 'Helvetica, Arial, sans-serif', color: '#1A1414' }}>
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 32, textAlign: 'center' }}>
          <div>
            <h1 style={{ fontWeight: 400, fontSize: 36 }}>Something went wrong.</h1>
            <p>Please reload the page and try again.</p>
            <a href="/" style={{ display: 'inline-block', marginTop: 16, padding: '14px 28px', borderRadius: 999, background: '#6B0F1A', color: '#EFE6D8', textDecoration: 'none' }}>Back to Filum</a>
          </div>
        </div>
      </body>
    </html>
  );
}

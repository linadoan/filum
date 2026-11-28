import AppShell from '@/components/AppShell';

export const metadata = { title: 'Impressum – Filum' };

// TODO before going live: fill in the highlighted fields (name + address that can receive post, e.g. a c/o address).
export default function Impressum() {
  return (
    <AppShell>
      <article className="legal" style={{ maxWidth: 720 }}>
        <h1>Impressum</h1>
        <p>Angaben gemäß § 5 DDG</p>
        <p>
          <span className="todo">[Vor- und Nachname]</span><br />
          <span className="todo">[Straße und Hausnummer / c/o-Adresse]</span><br />
          <span className="todo">[PLZ Ort]</span>
        </p>
        <h2>Kontakt</h2>
        <p>E-Mail: <a href="mailto:hello@findfilum.com">hello@findfilum.com</a></p>
        <h2>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h2>
        <p><span className="todo">[Vor- und Nachname, Anschrift wie oben]</span></p>
      </article>
    </AppShell>
  );
}

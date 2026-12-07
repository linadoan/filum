import AppShell from '@/components/AppShell';

export const metadata = { title: 'Impressum – Filum', alternates: { canonical: 'https://findfilum.com/impressum' } };

export default function Impressum() {
  return (
    <AppShell>
      <article className="legal" style={{ maxWidth: 720 }}>
        <h1>Impressum</h1>
        <p>Angaben gemäß § 5 DDG</p>
        <p>
          Lina Doan<br />
          Obere Heide 10<br />
          97525 Schwebheim<br />
          Deutschland
        </p>
        <h2>Kontakt</h2>
        <p>E-Mail: <a href="mailto:hello@findfilum.com">hello@findfilum.com</a></p>
        <h2>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h2>
        <p>Lina Doan, Anschrift wie oben</p>
        <h2>Hinweis</h2>
        <p>Filum ist ein kostenloses, privat betriebenes Projekt von Studierenden für Studierende in München.</p>
      </article>
    </AppShell>
  );
}

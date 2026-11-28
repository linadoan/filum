import AppShell from '@/components/AppShell';

export const metadata = { title: 'Privacy – Filum' };

// DRAFT – not legal advice. Check against a generator (e.g. eRecht24, Dr. Schwenke) before going live.
export default function Privacy() {
  return (
    <AppShell>
      <article className="legal" style={{ maxWidth: 720 }}>
        <h1>Privacy policy</h1>
        <p><span className="todo">Draft – to be reviewed before launch.</span></p>

        <h2>1. Who is responsible</h2>
        <p><span className="todo">[Name, address as in the Impressum]</span>, hello@findfilum.com</p>

        <h2>2. What we collect</h2>
        <p>
          When you join the waitlist we store your email address, first name, age, gender, who you want to date, what you are looking for,
          your university (derived from your email domain) or the invite code you used, and – if you choose – your answers to the optional
          questionnaire.
        </p>

        <h2>3. Sensitive data</h2>
        <p>
          Who you want to date can reveal your sexual orientation, which is a special category of personal data (Art. 9 GDPR). We only process
          it with your explicit consent (Art. 9(2)(a) GDPR), which you give when you complete your profile. You can withdraw it at any time by
          emailing hello@findfilum.com; we then delete your profile.
        </p>

        <h2>4. Why we use it</h2>
        <p>To verify that you are a student in Munich or were invited by a member, to find matches for you and to contact you about Filum.
          Legal basis: your consent (Art. 6(1)(a), Art. 9(2)(a) GDPR).</p>

        <h2>5. Service providers</h2>
        <p>
          Supabase (database and login, servers in Frankfurt, EU), Vercel (hosting) and Resend (sending emails). They process data on our behalf
          under data processing agreements. <span className="todo">[Check data transfer details for Vercel and Resend.]</span>
        </p>

        <h2>6. How long we keep it</h2>
        <p>Until you delete your account or withdraw your consent.</p>

        <h2>7. Your rights</h2>
        <p>Access, correction, deletion, restriction, data portability, objection and withdrawal of consent. You can also complain to a data
          protection authority, e.g. the Bayerisches Landesamt für Datenschutzaufsicht.</p>
      </article>
    </AppShell>
  );
}

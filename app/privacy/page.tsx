import AppShell from '@/components/AppShell';

export const metadata = { title: 'Privacy – Filum', alternates: { canonical: 'https://findfilum.com/privacy' } };

export default function Privacy() {
  return (
    <AppShell>
      <article className="legal" style={{ maxWidth: 720 }}>
        <h1>Privacy policy</h1>
        <p>Last updated: 28 November 2026</p>

        <h2>1. Who is responsible</h2>
        <p>
          Lina Doan, Obere Heide 10, 97525 Schwebheim, Germany · <a href="mailto:hello@findfilum.com">hello@findfilum.com</a>
          <br />Filum is a free, privately run project. You can reach us about anything privacy-related at the address above.
        </p>

        <h2>2. What we collect</h2>
        <ul>
          <li><b>Sign-up:</b> email address; your university (derived from your email domain) or the invite code you used.</li>
          <li><b>Profile:</b> first name, age, gender, who you want to date, what you are looking for, the languages you are comfortable dating in.</li>
          <li><b>Optional questionnaire:</b> your answers (values, interests, habits, preferences, dealbreakers, a short note).</li>
          <li><b>Matching:</b> who you were matched with, the match score and reasons, your yes/no, optional reasons for a no, the contact
            you choose to share (e.g. Instagram handle or phone number), your feedback after a date and any report you send us.</li>
          <li><b>How you found us:</b> your answer to “How did you hear about Filum?” and, if you came via a tagged link
            (e.g. findfilum.com/?src=tiktok), that tag. We don’t store it in a cookie.</li>
          <li><b>Technical data:</b> when you visit the website, our host processes your IP address and browser information in server logs to
            deliver the site and keep it secure.</li>
        </ul>

        <h2>3. Sensitive data</h2>
        <p>
          Who you want to date can reveal your sexual orientation, which is a special category of personal data (Art. 9 GDPR). We only process
          it with your explicit consent (Art. 9(2)(a) GDPR), which you give when you create your profile. You can withdraw it at any time by
          deleting your account on your profile page or by emailing us.
        </p>

        <h2>4. Why we use it and on what legal basis</h2>
        <ul>
          <li>To create your account, check that you study in Munich or were invited, find matches and run the weekly drop – on the basis of your
            consent (Art. 6(1)(a), Art. 9(2)(a) GDPR) and to provide the service you signed up for (Art. 6(1)(b) GDPR).</li>
          <li>To send you emails about Filum: login links, your match, reminders, “it’s a date”, feedback requests and occasional news about the
            service (Art. 6(1)(b) and (f) GDPR).</li>
          <li>To keep members safe: handling reports and excluding people who break our rules (Art. 6(1)(f) GDPR).</li>
          <li>To understand which channels bring new members and how the site is used, without cookies and without identifying you
            (Art. 6(1)(f) GDPR).</li>
        </ul>
        <p>
          Matches are suggested by an algorithm that compares your answers. It doesn’t make decisions with legal or similarly significant effect
          on you – you always decide yourself whether you want to meet someone.
        </p>

        <h2>5. What your match sees</h2>
        <p>
          Your match sees your first name, age, your university (not if you joined via invite) and the reasons why you were matched. Your contact
          is shared only if you both say yes. If you leave the contact field empty, your email address is shared instead. Your other answers,
          your reasons for a no, your feedback and reports are never shown to other members.
        </p>

        <h2>6. Service providers</h2>
        <p>We work with the following providers, who process data on our behalf under data processing agreements (Art. 28 GDPR):</p>
        <ul>
          <li><b>Supabase</b> (Supabase Inc.) – database and login. Our data is stored on servers in Frankfurt, Germany.</li>
          <li><b>Vercel</b> (Vercel Inc., USA) – hosting of the website, server logs, and Vercel Web Analytics, which counts page visits without
            cookies and without identifying individual visitors.</li>
          <li><b>Resend</b> (Resend, USA) – sending emails.</li>
        </ul>
        <p>
          Where data is transferred to the USA, this is based on an adequacy decision (EU-US Data Privacy Framework) or EU standard contractual
          clauses (Art. 45, 46 GDPR). Our fonts are hosted on our own server; no data is sent to Google.
        </p>

        <h2>7. Cookies</h2>
        <p>
          We only use a cookie that keeps you signed in. It is strictly necessary for the service you asked for (§ 25(2) TDDDG). We don’t use
          advertising or tracking cookies.
        </p>

        <h2>8. How long we keep it</h2>
        <p>
          Until you delete your account or withdraw your consent – then your profile, answers, invites and matches are deleted. Reports about
          safety issues may be kept for up to 12 months to protect other members. Server logs are deleted by our host after a short period.
        </p>

        <h2>9. Your rights</h2>
        <p>
          You have the right to access, correction, deletion, restriction of processing, data portability and objection, and you can withdraw your
          consent at any time with effect for the future. You can delete your account yourself on your profile page or email us. You also have
          the right to complain to a data protection authority, e.g. the Bayerisches Landesamt für Datenschutzaufsicht (BayLDA), Promenade 18,
          91522 Ansbach.
        </p>

        <h2>10. Age</h2>
        <p>Filum is only for people aged 18 and over.</p>
      </article>
    </AppShell>
  );
}

/**
 * Public facts about Filum – single source for the visible homepage text, JSON-LD and /llms.txt.
 * Everything here is taken from existing site content (homepage, Impressum, privacy policy).
 */

export const SITE_URL = 'https://findfilum.com';

export const SITE = {
  name: 'Filum',
  tagline: 'Somewhere out there is your other half.',
  description: 'Real dates with fellow students in Munich. No swiping, no chatting – one match every Thursday, picked for you.',
  email: 'hello@findfilum.com',
  founder: 'Lina Doan', // named in the Impressum as the person running Filum
  logo: `${SITE_URL}/apple-icon.png`,
  // Only profiles actually linked on the site. TODO: add TikTok/LinkedIn here once they're linked on the site.
  sameAs: ['https://instagram.com/findfilum'],
  instagram: '@findfilum',
};

export type Faq = { q: string; a: string };

/** Shown on the homepage and marked up as FAQPage – keep both in sync by using only this list. */
export const FAQ: Faq[] = [
  {
    q: 'How does Filum work?',
    a: 'You fill in a short questionnaire about you and what you’re looking for. Every Thursday at 7 pm you get one match, picked for your values, your humour and what you’re looking for, plus why you two might click. If you both say yes, you go on a real date.',
  },
  {
    q: 'Who can join?',
    a: 'Every student at a Munich university or art school – just sign up with your student email. Not studying? Every member can invite two friends.',
  },
  {
    q: 'How much does it cost?',
    a: 'Nothing. Filum is completely free: no subscriptions, no paywalls, no premium tiers. It’s built by students, for students, and it stays that way.',
  },
  {
    q: 'How are dates arranged?',
    a: 'No chatting first. You share when you’re free, we suggest the place and time, and you just show up.',
  },
  {
    q: 'What does my match see, and what happens to my data?',
    a: 'Your match sees your first name, age, your university and why you were matched. Your contact is shared only if you both say yes, and your other answers are never shown to other members. Our data is stored on servers in Frankfurt, Germany, and we don’t use advertising or tracking cookies.',
  },
  {
    q: 'Can I delete my account?',
    a: 'Yes, at any time – on your profile page or by emailing hello@findfilum.com.',
  },
];

/** Schema.org JSON-LD for the homepage (Organization + Service + FAQPage). */
export function homeJsonLd() {
  const orgId = `${SITE_URL}/#organization`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': orgId,
        name: SITE.name,
        url: `${SITE_URL}/`,
        logo: SITE.logo,
        slogan: SITE.tagline,
        description: SITE.description,
        email: SITE.email,
        areaServed: { '@type': 'City', name: 'Munich' },
        address: { '@type': 'PostalAddress', addressLocality: 'München', addressCountry: 'DE' },
        founder: { '@type': 'Person', name: SITE.founder },
        sameAs: SITE.sameAs,
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: SITE.name,
        inLanguage: 'en',
        publisher: { '@id': orgId },
      },
      {
        '@type': 'Service',
        '@id': `${SITE_URL}/#service`,
        name: 'Filum matchmaking for students in Munich',
        serviceType: 'Matchmaking',
        description: 'One match every Thursday, picked for your values, your humour and what you’re looking for – and a real date. Open to students at any Munich university or art school.',
        provider: { '@id': orgId },
        areaServed: { '@type': 'City', name: 'Munich' },
        audience: { '@type': 'Audience', audienceType: 'Students in Munich' },
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
      },
      {
        '@type': 'FAQPage',
        '@id': `${SITE_URL}/#faq`,
        mainEntity: FAQ.map(({ q, a }) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a },
        })),
      },
    ],
  };
}

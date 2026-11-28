# Filum

Landing page and waitlist for Filum – AI-matched real dates for students in Munich.
Next.js (App Router) · Supabase (auth + database) · Resend (emails) · Vercel (hosting).

## What v1 does

- Landing page: intro animation, Plato story, ticket stack, how it works, waitlist.
- Sign-up with a Munich student email (magic link) – or any email plus an invite code.
- Short questionnaire (required) → profile; optional long questionnaire.
- Every member gets 2 invite codes.
- `/admin` – sign-up stats (only for emails in `ADMIN_EMAILS`).

## Setup (once)

1. **Database** – Supabase → SQL Editor → run the files in `supabase/migrations/` in order (0001, 0002, 0003).
2. **Auth URLs** – Supabase → Authentication → URL Configuration
   - Site URL: `https://findfilum.com`
   - Redirect URLs: `https://findfilum.com/**`, `http://localhost:3000/**`, `https://*-linadoan.vercel.app/**`
3. **Emails** – Supabase → Authentication → Emails → SMTP Settings (Resend):
   host `smtp.resend.com`, port `465`, user `resend`, password = Resend API key, sender `hello@findfilum.com`.
4. **Vercel** – import this repo, add the variables from `.env.example`
   (`SUPABASE_SECRET_KEY` from Supabase → Project Settings → API Keys → Secret key), then add the domains
   `findfilum.com` (and redirect `findfilum.de` + `www`) under Settings → Domains.

5. **Email templates** – Supabase → Authentication → Emails → Templates: paste
   `supabase/templates/confirm-signup.html` into **Confirm signup** (subject: `Confirm your spot on Filum`) and
   `supabase/templates/magic-link.html` into **Magic Link** (subject: `Your link to Filum`).
   The links point to `/auth/confirm`, which works in any browser.

## Local development

```bash
cp .env.example .env.local   # fill in the values
npm install
npm run dev
```

## Allowed student domains

Listed in `lib/domains.ts` **and** the `allowed_domains` table – keep both in sync when adding a school.

## Before launch

- Fill in `app/impressum/page.tsx` (name + address).
- Review `app/privacy/page.tsx` (draft, not legal advice).

import 'server-only';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const F = {
  head: "font-family:'Unbounded',Helvetica,Arial,sans-serif;",
  serif: "font-family:'Instrument Serif',Georgia,'Times New Roman',serif;font-style:italic;font-weight:400;",
  body: "font-family:'Instrument Sans',Helvetica,Arial,sans-serif;",
};
const eyebrow = (t: string, mt = 0) => `<div style="margin:${mt}px 0 0;${F.head}font-weight:600;font-size:11px;line-height:16px;letter-spacing:3px;color:#6B0F1A;">${t}</div>`;
const p = (html: string, mb = 24) => `<p style="margin:0 0 ${mb}px;${F.body}font-size:16px;line-height:24px;color:#3a2a28;">${html}</p>`;
const button = (href: string, label: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-radius:999px;background-color:#6B0F1A;"><a href="${href}" style="display:inline-block;padding:16px 32px;${F.body}font-weight:600;font-size:16px;line-height:24px;color:#EFE6D8;text-decoration:none;border-radius:999px;">${label}</a></td></tr></table>`;
const ticket = (cells: [string, string][]) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:32px;border-top:1px dashed #B88A8F;width:100%;"><tr>${cells
    .map(([k, v], i) => `<td style="padding-top:16px;${i < cells.length - 1 ? 'padding-right:24px;' : ''}${F.head}font-size:10px;line-height:16px;letter-spacing:2px;color:#6B0F1A;">${k}<br><b style="font-size:13px;line-height:20px;letter-spacing:1px;">${v}</b></td>`)
    .join('')}</tr></table>`;

function layout(card: string, footer: string) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light only"><title>Filum</title><style>@font-face{font-family:'Unbounded';src:url(https://findfilum.com/fonts/unbounded-latin-400-normal.woff2) format('woff2');font-weight:400}@font-face{font-family:'Unbounded';src:url(https://findfilum.com/fonts/unbounded-latin-600-normal.woff2) format('woff2');font-weight:600}@font-face{font-family:'Instrument Serif';src:url(https://findfilum.com/fonts/instrument-serif-latin-400-italic.woff2) format('woff2');font-style:italic}@font-face{font-family:'Instrument Sans';src:url(https://findfilum.com/fonts/instrument-sans-latin-400-normal.woff2) format('woff2');font-weight:400}@font-face{font-family:'Instrument Sans';src:url(https://findfilum.com/fonts/instrument-sans-latin-600-normal.woff2) format('woff2');font-weight:600}</style></head>
<body style="margin:0;padding:0;background-color:#EFE6D8;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#EFE6D8;"><tr><td align="center" style="padding:40px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
  <tr><td align="center" style="padding:0 0 24px;">
    <img src="https://findfilum.com/email-mark.png" width="56" height="56" alt="" style="display:block;border:0;">
    <div style="margin-top:12px;${F.head}font-weight:600;font-size:16px;line-height:24px;letter-spacing:3px;color:#6B0F1A;">FILUM</div>
  </td></tr>
  <tr><td style="background-color:#F8F3EA;border:2px solid #6B0F1A;border-radius:12px;padding:40px 32px;">${card}</td></tr>
  <tr><td align="center" style="padding:24px 16px 0;${F.body}font-size:13px;line-height:20px;color:#7a6560;">
    ${footer}<br><br>Filum · From students for students · <a href="https://findfilum.com" style="color:#0F6B60;">findfilum.com</a>
  </td></tr>
</table></td></tr></table></body></html>`;
}
const day = (week: string) => new Date(week + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase();
const SAFETY = 'Something felt off? Tell us on your match page or reply to this email – we read every message.';

// ---------- 1. The match ----------
export type MatchMail = {
  toName: string; partnerName: string; partnerAge: number; partnerUni: string | null;
  reasons: string[]; starter: string; score: number; week: string; link: string; batch: number;
};
export const matchSubject = (m: MatchMail) => `Your Filum match: ${m.partnerName}`;
export const matchText = (m: MatchMail) =>
  [
    `Hi ${m.toName},`, '',
    `This week you’re matched with ${m.partnerName}, ${m.partnerAge}${m.partnerUni ? ` (${m.partnerUni})` : ''}.`, '',
    'Why you two:', ...m.reasons.map((r) => `– ${r}`), '',
    `Something to ask: ${m.starter}`, '',
    `Yes, I’m in: ${m.link}?answer=yes`,
    `Not this time: ${m.link}?answer=no`,
    'Please answer by Saturday, 8 pm.',
    'Yes means you’d like to meet – the date can be any time in the next two weeks. Once you both say yes, you’ll get each other’s contact to plan it.', '',
    SAFETY,
  ].join('\n');
export function matchHtml(m: MatchMail) {
  const reasons = m.reasons
    .map((r) => `<tr><td valign="top" style="padding:0 12px 12px 0;${F.head}font-size:13px;line-height:24px;color:#0F6B60;">∞</td><td style="padding:0 0 12px;${F.body}font-size:16px;line-height:24px;color:#3a2a28;">${esc(r)}</td></tr>`)
    .join('');
  return layout(
    `${eyebrow(`BATCH N${String(m.batch).padStart(2, '0')} · YOUR MATCH`)}
    <p style="margin:24px 0 0;${F.body}font-size:16px;line-height:24px;color:#3a2a28;">Hi ${esc(m.toName)}, meet</p>
    <h1 style="margin:4px 0 4px;${F.head}font-weight:400;font-size:34px;line-height:40px;color:#1A1414;">${esc(m.partnerName)}, <span style="${F.serif}color:#6B0F1A;">${m.partnerAge}.</span></h1>
    ${m.partnerUni ? `<p style="margin:0;${F.body}font-size:14px;line-height:20px;color:#7a6560;">${esc(m.partnerUni)}</p>` : ''}
    ${eyebrow('WHY YOU TWO', 32)}<div style="height:16px"></div>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0">${reasons}</table>
    ${eyebrow('SOMETHING TO ASK', 20)}
    <p style="margin:8px 0 32px;${F.body}font-weight:600;font-size:18px;line-height:26px;color:#1A1414;">${esc(m.starter)}</p>
    ${p('<b>Say yes or no by Saturday, 8 pm.</b> Yes means you’d like to meet – the date can be any time in the next two weeks. Once you both say yes, you’ll get each other’s contact to plan it.')}
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
      <td style="border-radius:999px;background-color:#6B0F1A;"><a href="${m.link}?answer=yes" style="display:inline-block;padding:16px 28px;${F.body}font-weight:600;font-size:16px;line-height:24px;color:#EFE6D8;text-decoration:none;border-radius:999px;">Yes, I’m in</a></td>
      <td style="width:12px"></td>
      <td style="border-radius:999px;border:2px solid #6B0F1A;"><a href="${m.link}?answer=no" style="display:inline-block;padding:14px 24px;${F.body}font-weight:600;font-size:16px;line-height:24px;color:#6B0F1A;text-decoration:none;border-radius:999px;">Not this time</a></td>
    </tr></table>
    ${ticket([['BATCH', `N${String(m.batch).padStart(2, '0')}`], ['DROP', `THU · ${day(m.week)}`], ['MATCH', `${m.score}%`]])}`,
    SAFETY,
  );
}

// ---------- 2. Both said yes ----------
export type ConfirmedMail = { toName: string; partnerName: string; partnerContact: string | null; dateIdea: string | null; link: string };
export const confirmedSubject = (m: ConfirmedMail) => `It’s a date: ${m.partnerName} said yes too`;
export const confirmedText = (m: ConfirmedMail) =>
  [
    `Hi ${m.toName},`, '', `${m.partnerName} said yes too!`, '',
    m.partnerContact ? `Reach ${m.partnerName} here: ${m.partnerContact}` : `${m.partnerName} didn’t leave a contact – yours has been shared, so expect a message.`,
    m.dateIdea ? `You both like: ${m.dateIdea}` : '', '',
    `Your match page: ${m.link}`, '', SAFETY,
  ].join('\n');
export function confirmedHtml(m: ConfirmedMail) {
  return layout(
    `${eyebrow('IT’S A DATE')}
    <h1 style="margin:24px 0 16px;${F.head}font-weight:400;font-size:30px;line-height:36px;color:#1A1414;">${esc(m.partnerName)} <span style="${F.serif}color:#6B0F1A;">said yes too.</span></h1>
    ${m.partnerContact
      ? p(`Reach ${esc(m.partnerName)} here: <b>${esc(m.partnerContact)}</b>`)
      : p(`${esc(m.partnerName)} didn’t leave a contact, but yours has been shared – expect a message soon.`)}
    ${m.dateIdea ? p(`You’re both into <b>${esc(m.dateIdea.toLowerCase())}</b> – maybe that’s your first date. Just saying.`) : ''}
    ${p('Find a time that works for you both – this week or next. You’ll skip next Thursday’s drop so there’s room for this date.')}
    ${p('Meet somewhere public, tell a friend where you’ll be, and have fun.')}
    ${button(m.link, 'Open my match')}`,
    SAFETY,
  );
}

// ---------- 3. How was it? ----------
export type FeedbackMail = { toName: string; partnerName: string; link: string };
export const feedbackSubject = (m: FeedbackMail) => `How was it with ${m.partnerName}?`;
export const feedbackText = (m: FeedbackMail) =>
  [`Hi ${m.toName},`, '', `Did you meet ${m.partnerName}? Two taps help us make your next match better:`, m.link, '', SAFETY].join('\n');
export function feedbackHtml(m: FeedbackMail) {
  return layout(
    `${eyebrow('QUICK QUESTION')}
    <h1 style="margin:24px 0 16px;${F.head}font-weight:400;font-size:30px;line-height:36px;color:#1A1414;">How was it <span style="${F.serif}color:#6B0F1A;">with ${esc(m.partnerName)}?</span></h1>
    ${p('Two taps – it’s private and helps us make your next match better.')}
    ${button(m.link + '#feedback', 'Give feedback')}`,
    SAFETY,
  );
}

// ---------- 4. Reminder (Friday, cancelled if they answer) ----------
export type ReminderMail = { toName: string; partnerName: string; link: string };
export const reminderSubject = (m: ReminderMail) => `${m.partnerName} is still waiting for your answer`;
export const reminderText = (m: ReminderMail) =>
  [`Hi ${m.toName},`, '', `Your match with ${m.partnerName} closes tomorrow, Saturday, at 8 pm.`, '', `Yes, I’m in: ${m.link}?answer=yes`, `Not this time: ${m.link}?answer=no`].join('\n');
export function reminderHtml(m: ReminderMail) {
  return layout(
    `${eyebrow('ONE DAY LEFT')}
    <h1 style="margin:24px 0 16px;${F.head}font-weight:400;font-size:30px;line-height:36px;color:#1A1414;">${esc(m.partnerName)} is <span style="${F.serif}color:#6B0F1A;">still waiting.</span></h1>
    ${p('Your match closes tomorrow, Saturday, at 8 pm. Yes or no – both are fine, just let us know.')}
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
      <td style="border-radius:999px;background-color:#6B0F1A;"><a href="${m.link}?answer=yes" style="display:inline-block;padding:16px 28px;${F.body}font-weight:600;font-size:16px;line-height:24px;color:#EFE6D8;text-decoration:none;border-radius:999px;">Yes, I’m in</a></td>
      <td style="width:12px"></td>
      <td style="border-radius:999px;border:2px solid #6B0F1A;"><a href="${m.link}?answer=no" style="display:inline-block;padding:14px 24px;${F.body}font-weight:600;font-size:16px;line-height:24px;color:#6B0F1A;text-decoration:none;border-radius:999px;">Not this time</a></td>
    </tr></table>`,
    SAFETY,
  );
}

// ---------- 5. No match this week ----------
export type NoMatchMail = { toName: string; batch: number };
export const noMatchSubject = () => 'No match this week – you’re first in line next time';
export const noMatchText = (m: NoMatchMail) =>
  [`Hi ${m.toName},`, '', 'This Thursday we couldn’t find a match we’d really stand behind for you – and we’d rather skip a week than send you on a so-so date.', '', 'You’re first in line for the next drop. Filling in more of your answers helps: https://findfilum.com/account'].join('\n');
export function noMatchHtml(m: NoMatchMail) {
  return layout(
    `${eyebrow(`BATCH N${String(m.batch).padStart(2, '0')}`)}
    <h1 style="margin:24px 0 16px;${F.head}font-weight:400;font-size:30px;line-height:36px;color:#1A1414;">No match <span style="${F.serif}color:#6B0F1A;">this week.</span></h1>
    ${p('We couldn’t find a match we’d really stand behind for you this time – and we’d rather skip a week than send you on a so-so date.')}
    ${p('<b>You’re first in line for next Thursday.</b> The more of your answers you fill in, the better your next match.')}
    ${button('https://findfilum.com/account', 'Check my answers')}`,
    'Invite friends to Filum – more people, better matches for everyone.',
  );
}

// ---------- 6. Broadcast to members ----------
export type BroadcastMail = { toName: string; subject: string; body: string; cta?: { label: string; href: string } };
export const broadcastText = (m: BroadcastMail) => [`Hi ${m.toName},`, '', m.body, m.cta ? `\n${m.cta.label}: ${m.cta.href}` : ''].join('\n');
export function broadcastHtml(m: BroadcastMail) {
  const paras = m.body.split(/\n{2,}/).map((x) => p(esc(x).replace(/\n/g, '<br>'))).join('');
  return layout(
    `${eyebrow('NEWS FROM FILUM')}
    <h1 style="margin:24px 0 16px;${F.head}font-weight:400;font-size:28px;line-height:36px;color:#1A1414;">${esc(m.subject)}</h1>
    ${p(`Hi ${esc(m.toName)},`)}${paras}
    ${m.cta ? button(m.cta.href, esc(m.cta.label)) : ''}`,
    'You get this because you signed up for Filum. You can delete your account any time on your profile.',
  );
}

type Mail = { to: string; subject: string; html: string; text: string };
const FROM = { from: 'Filum <hello@findfilum.com>', reply_to: 'hello@findfilum.com' };

/** One email, optionally scheduled (ISO, up to 72 h ahead). Retries on rate limit. Returns the Resend id. */
export async function sendOne(mail: Mail, scheduledAt?: string): Promise<string | null> {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error('RESEND_API_KEY is not set');
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...FROM, ...mail, ...(scheduledAt ? { scheduled_at: scheduledAt } : {}) }),
    });
    if (res.status === 429) { await new Promise((r) => setTimeout(r, 1000 * (attempt + 1))); continue; }
    if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
    await new Promise((r) => setTimeout(r, 450)); // stay under the default 2–5 requests/second
    return ((await res.json()) as { id?: string }).id || null;
  }
  throw new Error('Resend rate limit – press the button again in a minute');
}

/** Cancel a scheduled email (e.g. the reminder once someone answered). */
export async function cancelEmail(id: string | null | undefined) {
  const key = process.env.RESEND_API_KEY;
  if (!id || !key) return;
  await fetch(`https://api.resend.com/emails/${id}/cancel`, { method: 'POST', headers: { Authorization: `Bearer ${key}` } }).catch(() => {});
}

/** Send up to 100 mails per call via Resend's batch API. */
export async function sendBatch(mails: { to: string; subject: string; html: string; text: string }[]) {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error('RESEND_API_KEY is not set');
  for (let i = 0; i < mails.length; i += 100) {
    const res = await fetch('https://api.resend.com/emails/batch', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(mails.slice(i, i + 100).map((m) => ({ ...FROM, ...m }))),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
  }
}

/** Plain alert to the team inbox. */
export async function alertTeam(subject: string, text: string) {
  await sendBatch([{ to: 'hello@findfilum.com', subject: `[Filum] ${subject}`, text, html: `<pre style="font:14px/20px monospace;white-space:pre-wrap">${esc(text)}</pre>` }]);
}

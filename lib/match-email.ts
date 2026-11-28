import 'server-only';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const F = {
  head: "font-family:'Unbounded',Helvetica,Arial,sans-serif;",
  serif: "font-family:'Instrument Serif',Georgia,'Times New Roman',serif;font-style:italic;font-weight:400;",
  body: "font-family:'Instrument Sans',Helvetica,Arial,sans-serif;",
};

export type MatchMail = {
  toName: string;
  partnerName: string;
  partnerAge: number;
  partnerUni: string | null;
  reasons: string[];
  starter: string;
  score: number;
  week: string; // YYYY-MM-DD
};

export function matchSubject(m: MatchMail) {
  return `Your Filum match: ${m.partnerName}`;
}

export function matchText(m: MatchMail) {
  return [
    `Hi ${m.toName},`,
    ``,
    `This week you’re matched with ${m.partnerName}, ${m.partnerAge}${m.partnerUni ? ` (${m.partnerUni})` : ''}.`,
    ``,
    `Why you two:`,
    ...m.reasons.map((r) => `– ${r}`),
    ``,
    `Something to ask: ${m.starter}`,
    ``,
    `Next step: reply “yes” to this email by Saturday if you’re in. Once you both say yes, we’ll set up the date.`,
    ``,
    `Filum · From students for students · findfilum.com`,
  ].join('\n');
}

export function matchHtml(m: MatchMail) {
  const date = new Date(m.week + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase();
  const reasons = m.reasons
    .map((r) => `<tr><td valign="top" style="padding:0 12px 12px 0;${F.head}font-size:13px;line-height:24px;color:#0F6B60;">∞</td><td style="padding:0 0 12px;${F.body}font-size:16px;line-height:24px;color:#3a2a28;">${esc(r)}</td></tr>`)
    .join('');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light only"><title>Filum</title>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@400;600&amp;family=Instrument+Serif:ital@1&amp;family=Instrument+Sans:wght@400;600&amp;display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background-color:#EFE6D8;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#EFE6D8;"><tr><td align="center" style="padding:40px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
  <tr><td align="center" style="padding:0 0 24px;">
    <img src="https://findfilum.com/email-mark.png" width="56" height="56" alt="" style="display:block;border:0;">
    <div style="margin-top:12px;${F.head}font-weight:600;font-size:16px;line-height:24px;letter-spacing:3px;color:#6B0F1A;">FILUM</div>
  </td></tr>
  <tr><td style="background-color:#F8F3EA;border:2px solid #6B0F1A;border-radius:12px;padding:40px 32px;">
    <div style="${F.head}font-weight:600;font-size:11px;line-height:16px;letter-spacing:3px;color:#6B0F1A;">THIS WEEK’S MATCH</div>
    <p style="margin:24px 0 0;${F.body}font-size:16px;line-height:24px;color:#3a2a28;">Hi ${esc(m.toName)}, meet</p>
    <h1 style="margin:4px 0 4px;${F.head}font-weight:400;font-size:34px;line-height:40px;color:#1A1414;">${esc(m.partnerName)}, <span style="${F.serif}color:#6B0F1A;">${m.partnerAge}.</span></h1>
    ${m.partnerUni ? `<p style="margin:0;${F.body}font-size:14px;line-height:20px;color:#7a6560;">${esc(m.partnerUni)}</p>` : ''}
    <div style="margin:32px 0 16px;${F.head}font-weight:600;font-size:11px;line-height:16px;letter-spacing:3px;color:#6B0F1A;">WHY YOU TWO</div>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0">${reasons}</table>
    <div style="margin:20px 0 8px;${F.head}font-weight:600;font-size:11px;line-height:16px;letter-spacing:3px;color:#6B0F1A;">SOMETHING TO ASK</div>
    <p style="margin:0 0 32px;${F.serif}font-size:22px;line-height:28px;color:#1A1414;">${esc(m.starter)}</p>
    <p style="margin:0 0 24px;${F.body}font-size:16px;line-height:24px;color:#3a2a28;"><b>Next step:</b> reply “yes” to this email by Saturday if you’re in. Once you both say yes, we’ll set up the date.</p>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-radius:999px;background-color:#6B0F1A;">
      <a href="mailto:hello@findfilum.com?subject=${encodeURIComponent('Yes – ' + m.partnerName)}&amp;body=${encodeURIComponent('Yes, I’m in!')}" style="display:inline-block;padding:16px 32px;${F.body}font-weight:600;font-size:16px;line-height:24px;color:#EFE6D8;text-decoration:none;border-radius:999px;">Yes, I’m in</a>
    </td></tr></table>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:32px;border-top:1px dashed #B88A8F;width:100%;"><tr>
      <td style="padding-top:16px;padding-right:24px;${F.head}font-size:10px;line-height:16px;letter-spacing:2px;color:#6B0F1A;">DROP<br><b style="font-size:13px;line-height:20px;letter-spacing:1px;">THU · ${date}</b></td>
      <td style="padding-top:16px;padding-right:24px;${F.head}font-size:10px;line-height:16px;letter-spacing:2px;color:#6B0F1A;">MATCH<br><b style="font-size:13px;line-height:20px;letter-spacing:1px;">${m.score}%</b></td>
      <td style="padding-top:16px;${F.head}font-size:10px;line-height:16px;letter-spacing:2px;color:#6B0F1A;">PLACE<br><b style="font-size:13px;line-height:20px;letter-spacing:1px;">MUNICH</b></td>
    </tr></table>
  </td></tr>
  <tr><td align="center" style="padding:24px 16px 0;${F.body}font-size:13px;line-height:20px;color:#7a6560;">
    Not feeling it? Reply “no” – no hard feelings, we’ll try again next week.<br><br>
    Filum · From students for students · <a href="https://findfilum.com" style="color:#0F6B60;">findfilum.com</a>
  </td></tr>
</table></td></tr></table></body></html>`;
}

/** Send up to 100 mails per call via Resend's batch API. */
export async function sendBatch(mails: { to: string; subject: string; html: string; text: string }[]) {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error('RESEND_API_KEY is not set');
  for (let i = 0; i < mails.length; i += 100) {
    const res = await fetch('https://api.resend.com/emails/batch', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(
        mails.slice(i, i + 100).map((m) => ({ from: 'Filum <hello@findfilum.com>', reply_to: 'hello@findfilum.com', ...m })),
      ),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
  }
}

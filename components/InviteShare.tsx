'use client';

import { useState } from 'react';

/** One invite: shareable link (WhatsApp, Insta …) with the code prefilled, or copy it. */
export default function InviteShare({ code, used, site }: { code: string; used: boolean; site: string }) {
  const [copied, setCopied] = useState(false);
  const url = `${site}/?invite=${code}`;
  const text = 'I’m on Filum – one match every Thursday, real dates with students in Munich. Here’s one of my two invites:';
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: 'Filum invite', text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    } catch { /* closed the share sheet */ }
  }
  return (
    <div className={`invite ${used ? 'used' : ''}`}>
      <span className="code">{code}</span>
      {used ? <span className="invite-state">Used</span> : (
        <button type="button" className="btn btn-sm btn-outline" onClick={share}>{copied ? 'Link copied' : 'Share invite link'}</button>
      )}
    </div>
  );
}

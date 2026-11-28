export const HEARD_FROM = ['TikTok', 'Instagram', 'A friend', 'WhatsApp group', 'Jodel', 'At uni (poster, flyer)', 'Press / article', 'Somewhere else'];

/** Clean a ?src= value: lowercase, a–z 0–9 _ -, max 40 chars. */
export const cleanSource = (v: string | null | undefined) => (v || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40) || null;

/** Short source links: findfilum.com/insta, /tiktok, /flyer-lmu … show the homepage and count the source. */
export const SOURCE_PATH = /^\/(insta|tiktok|whatsapp|jodel|story|bio|flyer(?:-[a-z0-9]+)?|r-[a-z0-9-]+)\/?$/;

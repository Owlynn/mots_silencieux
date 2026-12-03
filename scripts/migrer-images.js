// Copie les images "image webflow" de Notion vers Supabase Storage (bucket public jay-images)
// puis renseigne la colonne jay_textes.image.
//
// Usage (une seule fois, sur ton ordinateur, Node 18+) :
//   NOTION_TOKEN=secret_xxx NOTION_DATABASE_ID=xxx \
//   SUPABASE_URL=https://vealcfjzwnsouydqtdnd.supabase.co \
//   SUPABASE_SERVICE_ROLE_KEY=xxx node scripts/migrer-images.js
//
// Ne pas committer ces clés. Le script peut être relancé : les images déjà envoyées sont écrasées sans doublon.

const { NOTION_TOKEN, NOTION_DATABASE_ID, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
for (const [k, v] of Object.entries({ NOTION_TOKEN, NOTION_DATABASE_ID, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY })) {
  if (!v) { console.error(`Variable manquante : ${k}`); process.exit(1); }
}
const BASE = SUPABASE_URL.replace(/\/$/, '');
const BUCKET = 'jay-images';

async function notionPages() {
  const pages = [];
  let cursor;
  do {
    const res = await fetch(`https://api.notion.com/v1/databases/${NOTION_DATABASE_ID}/query`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${NOTION_TOKEN}`, 'Notion-Version': '2022-06-28', 'Content-Type': 'application/json' },
      body: JSON.stringify({ page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) }),
    });
    if (!res.ok) throw new Error(`Notion ${res.status}: ${await res.text()}`);
    const data = await res.json();
    pages.push(...data.results);
    cursor = data.has_more ? data.next_cursor : undefined;
  } while (cursor);
  return pages;
}

function fileUrl(page) {
  const f = page.properties?.['image webflow']?.files?.[0];
  if (!f) return null;
  return f.type === 'external' ? f.external.url : f.file?.url || null;
}

async function main() {
  const pages = (await notionPages()).filter(fileUrl);
  console.log(`${pages.length} pages avec image`);
  let ok = 0, ko = 0;
  for (const page of pages) {
    const hex = page.id.replace(/-/g, '');
    const notionUrl = `https://app.notion.com/${hex}`;
    try {
      const img = await fetch(fileUrl(page));
      if (!img.ok) throw new Error(`téléchargement ${img.status}`);
      const type = img.headers.get('content-type') || 'image/jpeg';
      const ext = (type.split('/')[1] || 'jpg').split(';')[0].replace('jpeg', 'jpg');
      const objectPath = `${hex}.${ext}`;
      const buf = Buffer.from(await img.arrayBuffer());

      const up = await fetch(`${BASE}/storage/v1/object/${BUCKET}/${objectPath}`, {
        method: 'POST',
        headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': type, 'x-upsert': 'true' },
        body: buf,
      });
      if (!up.ok) throw new Error(`upload ${up.status}: ${await up.text()}`);

      const publicUrl = `${BASE}/storage/v1/object/public/${BUCKET}/${objectPath}`;
      const upd = await fetch(`${BASE}/rest/v1/jay_textes?notion_url=eq.${encodeURIComponent(notionUrl)}`, {
        method: 'PATCH',
        headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify({ image: publicUrl }),
      });
      if (!upd.ok) throw new Error(`update ${upd.status}: ${await upd.text()}`);
      const rows = await upd.json();
      if (rows.length !== 1) throw new Error(`${rows.length} ligne(s) mise(s) à jour pour ${notionUrl}`);
      ok++;
      console.log(`OK  ${objectPath}`);
    } catch (e) {
      ko++;
      console.error(`ERREUR ${notionUrl} : ${e.message}`);
    }
  }
  console.log(`Terminé : ${ok} réussies, ${ko} en erreur`);
}
main().catch(e => { console.error(e); process.exit(1); });

const fixtures = require('./fixtures.json');

const SUPABASE_URL = () => (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_KEY = () => process.env.SUPABASE_ANON_KEY || '';

function supabaseConfigured() {
  return Boolean(SUPABASE_URL() && SUPABASE_KEY());
}

// Même génération de slug qu'avant (Notion) pour garder les URLs existantes valides
function makeSlug(titre, pageIdHex) {
  const baseSlug = titre
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, '-')
    .substring(0, 40);
  return `${baseSlug}-${pageIdHex.slice(0, 12)}`;
}

function hexFromNotionUrl(url) {
  const m = String(url || '').match(/([0-9a-f]{32})\/?$/i);
  return m ? m[1].toLowerCase() : '';
}

function dashed(hex) {
  return hex.length === 32
    ? `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
    : hex;
}

function mapRow(row) {
  const title = (row.titre || '').trim();
  const hex = hexFromNotionUrl(row.notion_url) || String(row.id || '').replace(/-/g, '');
  return {
    title,
    date: row.date_ecriture || null,
    slug: makeSlug(title, hex),
    pageId: dashed(hex),
    content: row.contenu || '',
    image: row.image || '',
    published: true,
  };
}

async function fetchFromSupabase() {
  // La RLS ne laisse passer que les textes tagués "Publiable"
  const url = `${SUPABASE_URL()}/rest/v1/jay_textes?select=id,notion_url,titre,contenu,date_ecriture,image&order=date_ecriture.desc.nullslast&limit=1000`;
  const res = await fetch(url, {
    headers: {
      apikey: SUPABASE_KEY(),
      Authorization: `Bearer ${SUPABASE_KEY()}`,
    },
  });
  if (!res.ok) {
    throw new Error(`Supabase error ${res.status}: ${await res.text()}`);
  }
  const rows = await res.json();
  return rows.map(mapRow).filter(item => item.title);
}

async function fetchAllTextes() {
  if (!supabaseConfigured()) {
    console.log('⚠️ Utilisation des fixtures (Supabase non configuré)');
    return fixtures.filter(item => item && item.title);
  }
  try {
    const items = await fetchFromSupabase();
    console.log('✅ Supabase: récupéré', items.length, 'textes');
    return items;
  } catch (error) {
    console.error('Erreur Supabase:', error);
    return fixtures.filter(item => item && item.title);
  }
}

// Les anciens slugs Notion pouvaient contenir un double tiret (titre terminé par une espace) :
// on compare en fusionnant les tirets répétés pour que les anciens liens restent valides.
function normaliserSlug(slug) {
  return String(slug || '').toLowerCase().replace(/-+/g, '-');
}

function trouverParSlug(textes, slug) {
  return textes.find(t => t.slug === slug)
    || textes.find(t => normaliserSlug(t.slug) === normaliserSlug(slug));
}

module.exports = { fetchAllTextes, supabaseConfigured, trouverParSlug };

const { fetchAllTextes, trouverParSlug } = require('../../lib/textes');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  try {
    const slug = req.query.slug;
    if (!slug) {
      res.status(400).json({ error: 'Slug manquant' });
      return;
    }
    const textes = await fetchAllTextes();
    const texte = trouverParSlug(textes, slug);
    if (texte) {
      res.status(200).json(texte);
    } else {
      res.status(404).json({ error: 'Texte non trouvé' });
    }
  } catch (error) {
    console.error('Erreur:', error);
    res.status(500).json({ error: error.message });
  }
};

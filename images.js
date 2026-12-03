// Images servies par l'optimisation d'images de Vercel : redimensionnées à la taille utile,
// converties en WebP/AVIF et mises en cache. Les originaux restent dans Supabase Storage.
const LARGEURS_IMAGES = [384, 640, 828, 1200, 1920]; // doit correspondre à "images.sizes" dans vercel.json

function imageOptimisee(url, largeurVoulue) {
    if (!url) return '';
    const enLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
    let hote = '';
    try { hote = new URL(url).hostname; } catch { return url; }
    // En local (node server.js) l'optimiseur Vercel n'existe pas : on garde l'original.
    if (enLocal || !hote.endsWith('.supabase.co')) return url;
    const largeur = LARGEURS_IMAGES.find(l => l >= largeurVoulue) || LARGEURS_IMAGES[LARGEURS_IMAGES.length - 1];
    return `/_vercel/image?url=${encodeURIComponent(url)}&w=${largeur}&q=75`;
}

// Largeur utile pour une image pleine largeur (hero), selon l'écran et sa densité de pixels
function largeurEcran() {
    return Math.round(window.innerWidth * Math.min(window.devicePixelRatio || 1, 2));
}

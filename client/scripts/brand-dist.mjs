import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');

const BRANDS = {
  ranasjiujitsu: {
    siteName: 'Ranas Jiu-Jitsu',
    title: 'Ranas Jiu-Jitsu | Academia de Brazilian Jiu-Jitsu en Concepción',
    description: 'Academia de Brazilian Jiu-Jitsu en Concepción. Clases, horarios, eventos y portal de alumnos.',
    url: 'https://ranasjiujitsu.cl/',
    themeColor: '#05A86A',
    iconPath: '/academies/ranasjiujitsu/logo.jpeg',
    iconType: 'image/jpeg',
    ogImage: 'https://ranasjiujitsu.cl/academies/ranasjiujitsu/logo.jpeg',
  },
  northsidefightclub: {
    siteName: 'Northside Fight Club',
    title: 'Northside Fight Club | Brazilian Jiu-Jitsu & MMA en Arica',
    description: 'Academia de Brazilian Jiu-Jitsu y MMA en Arica. Clases, horarios, eventos y portal de alumnos.',
    url: 'https://northsidefightclub.cl/',
    themeColor: '#B82626',
    iconPath: '/academies/northsidefightclub/logo.png',
    iconType: 'image/png',
    ogImage: 'https://northsidefightclub.cl/academies/northsidefightclub/logo.png',
  },
  boxingclubnavarrete: {
    siteName: 'Boxing Club Navarrete',
    title: 'Boxing Club Navarrete | Boxeo en Arica',
    description: 'Club de Boxeo en Arica. Horarios, mensualidades, galería y portal de alumnos.',
    url: 'https://boxingclubnavarrete.netlify.app/',
    themeColor: '#E11D24',
    iconPath: '/academies/boxingclubnavarrete/Logos/Navarrete-Perfil.png',
    iconType: 'image/png',
    ogImage: 'https://boxingclubnavarrete.netlify.app/academies/boxingclubnavarrete/Logos/Navarrete-Perfil.png',
  },
  allianceprovidencia: {
    siteName: 'Alliance Providencia',
    title: 'Alliance Providencia | Panel de Gestión · Jiu-Jitsu Brasileño',
    description: 'Panel de gestión y portal de alumnos de Alliance Providencia, Santiago.',
    url: 'https://academias.dpsistemas.cl/acceso',
    themeColor: '#C9A14E',
    iconPath: '/academies/allianceprovidencia/logo-badge.png',
    iconType: 'image/png',
    ogImage: '/academies/allianceprovidencia/logo-badge.png',
  },
  kodomosensei: {
    siteName: 'Kodomo Sensei',
    title: 'Kodomo Sensei | Escuela de Judo en Tomé · Kazoku Ryu',
    description: 'Club Deportivo Kazoku Ryu Tomé · Escuela de Verano de Judo Tomé Tatami para niños y niñas de 5 a 11 años.',
    url: 'https://kodomosensei.netlify.app/',
    themeColor: '#D99B26',
    iconPath: '/academies/kodomosensei/logo.jpg',
    iconType: 'image/jpeg',
    ogImage: 'https://kodomosensei.netlify.app/academies/kodomosensei/logo.jpg',
  },
};

const arg = process.argv.find((a) => a.startsWith('--academy=')) || '';
const slug = arg.split('=')[1] || '';
const cfg = BRANDS[slug];

if (!cfg) {
  console.error(`Uso: node scripts/brand-dist.mjs --academy=${Object.keys(BRANDS).join('|')}`);
  process.exit(1);
}

const indexPath = path.join(distDir, 'index.html');
if (!fs.existsSync(indexPath)) {
  console.error('No existe client/dist/index.html. Ejecuta npm run build primero.');
  process.exit(1);
}

let html = fs.readFileSync(indexPath, 'utf8');

// Quitar bloques JSON-LD de DP Sistemas
html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/g, '');

// Reemplazar favicon, theme-color, title, description, canonical y OG/Twitter tags
html = html
  .replace(/<link rel="icon"[^>]*>/i, `<link rel="icon" type="${cfg.iconType}" href="${cfg.iconPath}?v=6" />\n    <link rel="apple-touch-icon" href="${cfg.iconPath}?v=6" />`)
  .replace(/<meta name="theme-color"[^>]*>/i, `<meta name="theme-color" content="${cfg.themeColor}" />`)
  .replace(/<title>[\s\S]*?<\/title>/i, `<title>${cfg.title}</title>`)
  .replace(/<meta name="description"[^>]*>/i, `<meta name="description" content="${cfg.description}" />`)
  .replace(/<meta name="keywords"[^>]*>/i, `<meta name="keywords" content="${cfg.siteName}" />`)
  .replace(/<meta name="author"[^>]*>/i, `<meta name="author" content="${cfg.siteName}" />`)
  .replace(/<link rel="canonical"[^>]*>/i, `<link rel="canonical" href="${cfg.url}" />`)
  .replace(/<meta property="og:url"[^>]*>/i, `<meta property="og:url" content="${cfg.url}" />`)
  .replace(/<meta property="og:title"[^>]*>/i, `<meta property="og:title" content="${cfg.title}" />`)
  .replace(/<meta property="og:description"[^>]*>/i, `<meta property="og:description" content="${cfg.description}" />`)
  .replace(/<meta property="og:image"[^>]*>/i, `<meta property="og:image" content="${cfg.ogImage}" />`)
  .replace(/<meta property="og:site_name"[^>]*>/i, `<meta property="og:site_name" content="${cfg.siteName}" />`)
  .replace(/<meta name="twitter:title"[^>]*>/i, `<meta name="twitter:title" content="${cfg.title}" />`)
  .replace(/<meta name="twitter:description"[^>]*>/i, `<meta name="twitter:description" content="${cfg.description}" />`)
  .replace(/<meta name="twitter:image"[^>]*>/i, `<meta name="twitter:image" content="${cfg.ogImage}" />`);

fs.writeFileSync(indexPath, html, 'utf8');

// También sobreescribir dist/favicon.png y dist/icon-512.png con el logo de la academia para cero fugas de ícono
const srcLogo = path.join(distDir, cfg.iconPath.replace(/^\//, ''));
if (fs.existsSync(srcLogo)) {
  fs.copyFileSync(srcLogo, path.join(distDir, 'favicon.png'));
  fs.copyFileSync(srcLogo, path.join(distDir, 'icon-512.png'));
}

// Sobreescribir robots.txt y sitemap.xml con el dominio propio de la academia (evita fugas de dpsistemas.cl)
const originUrl = cfg.url.replace(/\/+$/, '') + '/';
fs.writeFileSync(
  path.join(distDir, 'robots.txt'),
  `# ${cfg.siteName} — robots.txt\nUser-agent: *\nAllow: /\n\nSitemap: ${originUrl}sitemap.xml\n`,
  'utf8',
);
fs.writeFileSync(
  path.join(distDir, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${originUrl}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n  </url>\n</urlset>\n`,
  'utf8',
);

console.log(`Branded dist/index.html + favicon + SEO files for ${slug} (${cfg.siteName})`);

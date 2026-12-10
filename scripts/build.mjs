// Regenerates the files the live site reads, from products.json.
// Source of truth: products.json. Outputs: catalog.js, prices.js, variants.js, site.js
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const doc = JSON.parse(readFileSync(new URL('../products.json', import.meta.url), 'utf8'));
const AR = '٠١٢٣٤٥٦٧٨٩';
const ar = n => String(n).replace(/[0-9]/g, d => AR[+d]);
const fmt = n => {
  const s = String(Math.round(n));
  let out = '', c = 0;
  for (let i = s.length - 1; i >= 0; i--) { out = s[i] + out; if (++c % 3 === 0 && i > 0) out = '٬' + out; }
  return ar(out) + ' ج.م';
};

const products = (doc.products || []).filter(p => p && p.slug && !p.hidden);
const sections = (doc.sections || []).filter(Boolean);

// display order: section order first, then the order inside products.json
const rank = s => { const i = sections.indexOf(s); return i < 0 ? 999 : i; };
const ordered = products
  .map((p, i) => ({ p, i }))
  .sort((a, b) => rank(a.p.section) - rank(b.p.section) || a.i - b.i)
  .map(x => x.p);

const catalog = ordered.map(p => ({
  slug: p.slug,
  name: p.name || '',
  category: p.section || '',
  code: p.code || '',
  description: p.description || '',
  sizes: p.sizes || [],
  price: typeof p.price === 'number' ? fmt(p.price) : 'السعر على واتساب',
  photo: p.photo || '',
  source: p.source || '',
  whatsapp: p.whatsapp || ''
}));

const prices = {};
const variants = {};
for (const p of ordered) {
  prices[p.slug] = typeof p.price === 'number' ? p.price : null;
  const cols = (p.colors || []).filter(c => c && c.name);
  if (cols.length) variants[p.slug] = cols.map(c => ({ name: c.name, img: c.img || '' }));
}

const write = (file, body) => writeFileSync(new URL('../' + file, import.meta.url), body);
write('catalog.js', 'const catalog = ' + JSON.stringify(catalog, null, 1) + ';\n');
write('prices.js', 'window.PRICES=' + JSON.stringify(prices) + ';\n');
write('variants.js', 'window.VARIANTS=' + JSON.stringify(variants) + ';\n');
write('site.js', 'window.SITE=' + JSON.stringify(doc.site || {}) + ';\nwindow.SECTIONS=' + JSON.stringify(sections) + ';\nwindow.SECTION_GROUPS=' + JSON.stringify(doc.sectionGroups || []) + ';\n');
console.log(`catalog: ${catalog.length} products, ${sections.length} sections, ${Object.keys(variants).length} with colours`);

// ---------------- product pages + sitemap ----------------
const SITE_URL = 'https://vatrinastyle.github.io/vatrina-preview/';
const shell = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
mkdirSync(new URL('../p/', import.meta.url), { recursive: true });
for (const p of ordered) {
  const url = SITE_URL + 'p/' + p.slug + '.html';
  const title = esc(p.name) + ' | Vatrina';
  const desc = esc((p.description || ('من قسم ' + (p.section || '') + ' في ڤاترينا')).slice(0, 150));
  const page = shell
    .replace(/<title>[^<]*<\/title>/, '<title>' + title + '</title>')
    .replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + desc + '">')
    .replace(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + title + '">')
    .replace(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + desc + '">')
    .replace(/<meta property="og:url" content="[^"]*">/, '<meta property="og:url" content="' + url + '">')
    .replace(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="' + url + '">')
    .replace('<head>', '<head><base href="../"><script>window.__PRODUCT__=' + JSON.stringify(p.slug) + ';</script>');
  writeFileSync(new URL('../p/' + p.slug + '.html', import.meta.url), page);
}
const urls = ['', 'about.html', 'shipping.html', 'contact.html'].map(u => SITE_URL + u)
  .concat(ordered.map(p => SITE_URL + 'p/' + p.slug + '.html'));
writeFileSync(new URL('../sitemap.xml', import.meta.url),
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map(u => '  <url><loc>' + u + '</loc></url>').join('\n') + '\n</urlset>\n');
console.log(`pages: ${ordered.length} product pages, sitemap ${urls.length} urls`);

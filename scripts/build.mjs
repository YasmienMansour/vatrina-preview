// Regenerates the files the live site reads, from products.json.
// Source of truth: products.json. Outputs: catalog.js, prices.js, variants.js, site.js
import { readFileSync, writeFileSync } from 'node:fs';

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
write('site.js', 'window.SITE=' + JSON.stringify(doc.site || {}) + ';\nwindow.SECTIONS=' + JSON.stringify(sections) + ';\n');
console.log(`catalog: ${catalog.length} products, ${sections.length} sections, ${Object.keys(variants).length} with colours`);
// build check 1796937321

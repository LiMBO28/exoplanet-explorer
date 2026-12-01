// Build crawlable pages for SEO:  node tools/build_pages.mjs
//   world/<id>/index.html   one page per world with its own title, description, social image, JSON-LD and the
//                           full article pre-rendered (so search engines see real text, not an empty app shell)
//   system/<id>/index.html  one page per star system
//   sitemap.xml, robots.txt
//   index.html              gets the JSON-LD block refreshed (between the ld markers)
// Change the public URL in tools/site.json when you move to a custom domain, then re-run.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(import.meta.url), '..', '..');
const site = JSON.parse(readFileSync(join(root, 'tools', 'site.json'), 'utf8'));
const { WORLDS, SYSTEMS } = await import('../js/worlds.js');
const template = readFileSync(join(root, 'index.html'), 'utf8');
const URL = site.url.replace(/\/?$/, '/');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const trim = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…');
const today = new Date().toISOString().slice(0, 10);

// Search-friendly titles: lead with the thing people actually type.
const HOOKS = {
  'proxima-b': 'Proxima b: standing on the closest exoplanet to Earth',
  'hd189733b': 'HD 189733 b: the planet where it rains glass sideways',
  '55cnc-e': '55 Cancri e: the lava planet with a 17-hour year',
  'kepler16': 'Kepler-16b: the real planet with two suns (the "Tatooine" planet)',
  'rogue': 'Rogue planets: what a world with no sun looks like',
  'pulsar': 'PSR B1257+12: the first exoplanets ever found, around a dead star',
  'jupiter': 'Falling into Jupiter: what the Galileo probe saw as it died',
  'europa': "Europa's hidden ocean: what might live under the ice",
  'gargantua-like': 'What a black hole looks like from a planet next to it',
  'rrlyr-world': 'A planet under a pulsating star: a sun that breathes'
};

function head(o) {
  return `<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.desc)}">
${o.keywords ? `<meta name="keywords" content="${esc(o.keywords)}">` : ''}
<link rel="canonical" href="${o.url}">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:type" content="${o.type || 'article'}">
<meta property="og:url" content="${o.url}">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.desc)}">
<meta property="og:image" content="${o.image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(o.title)}">
<meta name="twitter:description" content="${esc(o.desc)}">
<meta name="twitter:image" content="${o.image}">`;
}

function page({ seo, ld, route, view, article, depth }) {
  const up = '../'.repeat(depth);
  let html = template
    .replace(/<!-- seo:start -->[\s\S]*?<!-- seo:end -->/, '<!-- seo:start -->\n' + head(seo) + '\n<!-- seo:end -->')
    .replace(/<!-- ld:start -->[\s\S]*?<!-- ld:end -->/, '<!-- ld:start -->\n<script type="application/ld+json">' + JSON.stringify(ld) + '</script>\n<!-- ld:end -->')
    .replace('href="css/styles.css"', `href="${up}css/styles.css"`)
    .replace('<script src="js/main.js" type="module"></script>', `<script>window.__BASE='${up}';</script>\n<script src="${up}js/main.js" type="module"></script>`)
    .replace('<body data-view="chart">', `<body data-view="${view}" data-route="${route}">`)
    .replace(/<!-- noscript:start -->[\s\S]*?<!-- noscript:end -->/, article ? `<noscript>${article}</noscript>` : '');
  if (article) html = html.replace('<aside id="drawer" class="drawer" aria-hidden="true"></aside>', `<aside id="drawer" class="drawer" aria-hidden="true">${article}</aside>`);
  return html;
}

const urls = [{ loc: URL, pri: '1.0' }, { loc: URL + 'about/', pri: '0.5' }];

// ---- worlds
for (const w of WORLDS) {
  const sys = SYSTEMS[w.system];
  const url = URL + 'world/' + w.id + '/';
  const title = `${HOOKS[w.id] || w.name + ': ' + w.title} | ${site.name}`;
  const desc = trim(`${w.intro} Explore it in real time: ${w.statusText.toLowerCase()}. Facts, what we know and what is imagined.`, 158);
  const facts = w.facts.map(([a, b]) => `<div><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('');
  const article =
    `<article><p class="kicker" style="font:500 11px var(--mono);letter-spacing:.16em;text-transform:uppercase;color:var(--accent)">${esc(w.kind)}</p>` +
    `<h3>${esc(w.name)}: ${esc(w.title)}</h3><p><span class="tag ${w.status}">${esc(w.statusText)}</span> · ${esc(sys.name)}</p>` +
    `<p>${esc(w.intro)}</p><div class="facts">${facts}</div>` + w.story.map(p => `<p>${esc(p)}</p>`).join('') +
    `<h4>What we know</h4><ul class="k">${w.known.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` +
    `<h4>What is imagined</h4><ul class="k imagined">${w.imagined.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` +
    `<h4>On the guided tour</h4><ul class="k">${w.tour.filter(b => b.text).map(b => `<li>${esc(b.text)}</li>`).join('')}</ul></article>`;
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Article', headline: HOOKS[w.id] || `${w.name}: ${w.title}`, description: desc, image: URL + 'og/' + w.id + '.jpg', datePublished: '2026-12-01', dateModified: today,
        author: { '@type': 'Organization', name: site.name }, publisher: { '@type': 'Organization', name: site.name }, mainEntityOfPage: url, about: { '@type': 'Thing', name: w.name } },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Star chart', item: URL },
        { '@type': 'ListItem', position: 2, name: sys.name, item: URL + 'system/' + sys.id + '/' },
        { '@type': 'ListItem', position: 3, name: w.name, item: url }] },
      { '@type': 'FAQPage', mainEntity: [
        { '@type': 'Question', name: `Is ${w.name} real?`, acceptedAnswer: { '@type': 'Answer', text: `${w.statusText}. ${w.known.join(' ')}` } },
        { '@type': 'Question', name: `What is imagined in this scene of ${w.name}?`, acceptedAnswer: { '@type': 'Answer', text: w.imagined.join(' ') } }] }
    ]
  };
  mkdirSync(join(root, 'world', w.id), { recursive: true });
  writeFileSync(join(root, 'world', w.id, 'index.html'), page({ seo: { title, desc, url, image: URL + 'og/' + w.id + '.jpg', keywords: `${w.name}, ${w.kind}, ${sys.name}, exoplanet, ${w.title}` }, ld, route: 'world/' + w.id, view: 'world', article, depth: 2 }));
  urls.push({ loc: url, pri: '0.9' });
}

// ---- systems
for (const sys of Object.values(SYSTEMS)) {
  const url = URL + 'system/' + sys.id + '/';
  const ws = WORLDS.filter(w => w.system === sys.id);
  const title = `${sys.name}: ${sys.star.type} · planets, orbits and the worlds you can stand on | ${site.name}`;
  const desc = trim(sys.summary + ' ' + (ws.length ? 'Stand on ' + ws.map(w => w.name).join(' and ') + '.' : ''), 158);
  const ld = { '@context': 'https://schema.org', '@type': 'WebPage', name: title, description: desc, url, isPartOf: { '@type': 'WebSite', name: site.name, url: URL } };
  mkdirSync(join(root, 'system', sys.id), { recursive: true });
  writeFileSync(join(root, 'system', sys.id, 'index.html'), page({ seo: { title, desc, url, image: URL + 'og/' + (ws[0] ? ws[0].id : 'home') + '.jpg', type: 'website' }, ld, route: 'system/' + sys.id, view: 'system', article: '', depth: 2 }));
  urls.push({ loc: url, pri: '0.6' });
}

// ---- about
mkdirSync(join(root, 'about'), { recursive: true });
writeFileSync(join(root, 'about', 'index.html'), page({ seo: { title: `About ${site.name}: how the worlds are made and what is real`, desc: 'How Elsewhere renders ten exoplanets in real time, which parts are measured science and which are imagined, photosensitivity notes, and data sources.', url: URL + 'about/', image: URL + 'og/home.jpg', type: 'website' }, ld: { '@context': 'https://schema.org', '@type': 'AboutPage', name: 'About ' + site.name, url: URL + 'about/' }, route: 'about', view: 'about', article: '', depth: 1 }));

// ---- home: refresh JSON-LD only
const homeLd = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', name: site.name, url: URL, description: site.tagline },
    { '@type': 'ItemList', name: 'Worlds you can stand on', itemListElement: WORLDS.map((w, i) => ({ '@type': 'ListItem', position: i + 1, name: `${w.name}: ${w.title}`, url: URL + 'world/' + w.id + '/' })) }
  ]
};
writeFileSync(join(root, 'index.html'), template.replace(/<!-- ld:start -->[\s\S]*?<!-- ld:end -->/, '<!-- ld:start -->\n<script type="application/ld+json">' + JSON.stringify(homeLd) + '</script>\n<!-- ld:end -->'));

// ---- sitemap + robots
writeFileSync(join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls.map(u => `  <url><loc>${u.loc}</loc><lastmod>${today}</lastmod><priority>${u.pri}</priority></url>`).join('\n') + '\n</urlset>\n');
writeFileSync(join(root, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${URL}sitemap.xml\n`);
console.log('built', WORLDS.length, 'world pages,', Object.keys(SYSTEMS).length, 'system pages, sitemap with', urls.length, 'urls');

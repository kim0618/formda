// 폼다 빌드 - registry -> 정적 HTML (tools·home·category·pages) + sitemap + robots
// 결과물은 전부 dist/ 안에만 생성한다(소스와 분리, Cloudflare Pages 배포 대상 = dist/ 하나).
import { writeFileSync, mkdirSync, rmSync, readFileSync, cpSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createHash } from 'node:crypto';

import { site, categories, tools, categoryBySlug } from '../data/registry.js';
import { config } from '../data/config.js';
import { guides } from '../data/guides.js';
import { svg } from '../templates/icons.mjs';
import { toolPage, stubToolPage } from '../templates/tool-page.mjs';
import { textToolPage, textThumb } from '../templates/text-tool-page.mjs';
import { guidePage, guidesIndexPage } from '../templates/guide-page.mjs';
import { homePage } from '../templates/home.mjs';
import { categoryPage } from '../templates/category.mjs';
import { trustPages, notFoundPage } from '../templates/page.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');

// ---- 카드 썸네일: 엔진(doc-render)을 그대로 로드해 샘플이 채워진 완성 문서를 렌더 ----
const THUMB_DATE = '2026-06-24'; // 썸네일용 고정 날짜 (빌드 결정성)
function loadEngine() {
  const ctx = { window: {}, module: { exports: {} } };
  vm.createContext(ctx);
  for (const f of ['engine/calc.js', 'engine/doc-render.js']) {
    ctx.module = { exports: {} };
    vm.runInContext(readFileSync(join(ROOT, f), 'utf8'), ctx);
  }
  return ctx.window.Formda;
}
const ENGINE = loadEngine();
// 스텁: 빈 양식 스켈레톤 썸네일 (A4 .doc-page 안에 제목 + 회색 플레이스홀더)
function blankThumb(tool) {
  const bars = Array.from({ length: 8 }, () => '<div class="bl-row"></div>').join('');
  return '<div class="doc-page">' +
    `<div class="qt-title">${tool.docTitle || tool.navTitle}</div>` +
    '<div class="bl-meta"><span></span><span></span></div>' +
    '<div class="bl-box"></div>' +
    `<div class="bl-table"><div class="bl-row head"></div>${bars}</div>` +
    '</div>';
}
// 예시값의 날짜 형식(engine/app.js resolveSample과 같은 규칙)을 THUMB_DATE 기준으로 풀어 썸네일에 그린다.
// 11/27: 풀지 않아 차용증 썸네일에 "원금을 today+7m까지"가 그대로 찍혀 있었다.
function resolveThumbSample(sample) {
  const [Y, M, D] = THUMB_DATE.split('-').map(Number);
  return ENGINE.calc.resolveSampleDates(JSON.parse(JSON.stringify(sample || {})), new Date(Y, M - 1, D));
}
function renderThumb(tool) {
  if (tool.stub) return blankThumb(tool);
  if (tool.toolType === 'text') return textThumb(tool);
  const s = resolveThumbSample(tool.sample);
  if (!s.items || !s.items.length) s.items = [{ name: '', qty: 1, price: 0 }];
  s.sealImg = null;
  return ENGINE.docRender[tool.docType](s, tool.doc, { single: true });
}
const THUMBS = Object.fromEntries(tools.map((t) => [t.slug, renderThumb(t)]));

// Cloudflare Pages가 .html을 확장자 없는 URL로 308 리다이렉트하므로,
// 내부 링크·JSON-LD가 .html을 가리키면 클릭·크롤마다 불필요한 리다이렉트를 거친다.
// canonical·sitemap과 동일하게 확장자 없는 URL로 통일한다.
function cleanLinks(html) {
  return html
    .replace(/href="\/(tools|category|pages|guides)\/([a-z0-9-]+)\.html([#?][^"]*)?"/g, 'href="/$1/$2$3"')
    .replace(/https:\/\/formda\.kr\/(tools|category|pages|guides)\/([a-z0-9-]+)\.html/g, 'https://formda.kr/$1/$2');
}

function out(relPath, content) {
  const full = join(DIST, relPath);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, relPath.endsWith('.html') ? cleanLinks(content) : content, 'utf8');
  console.log('  ✓', relPath);
}

// dist/ 전체 초기화 후 정적 자산(engine·styles·assets)을 그대로 복사.
// data/·templates/·scripts/ 등 소스 코드는 절대 dist/에 들어가지 않는다.
rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });
for (const dir of ['engine', 'styles', 'assets']) {
  cpSync(join(ROOT, dir), join(DIST, dir), { recursive: true });
}

console.log('[1/6] 도구 페이지');
for (const tool of tools) {
  const html = tool.stub ? stubToolPage(tool) : (tool.toolType === 'text' ? textToolPage(tool) : toolPage(tool));
  out(`tools/${tool.slug}.html`, html);
}

console.log('[2/6] 홈');
out('index.html', homePage(THUMBS));

console.log('[3/6] 카테고리 허브');
for (const cat of categories) {
  out(`category/${cat.slug}.html`, categoryPage(cat, THUMBS));
}

console.log('[4/6] 신뢰 페이지');
for (const p of trustPages()) {
  out(`pages/${p.slug}.html`, p.html);
}
out('404.html', notFoundPage());

console.log('[5/6] 가이드');
out('guides/index.html', guidesIndexPage(guides));
for (const g of guides) {
  out(`guides/${g.slug}.html`, guidePage(g));
}

console.log('[검색] 인덱스');
// 헤더 검색용 인덱스 (모든 페이지에서 로드). 도구명·키워드·예시·카테고리를 한 문자열로 합쳐 부분일치 검색.
const guideSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H18v16H5.5A1.5 1.5 0 0 0 4 20.5z"/><path d="M4 20.5A1.5 1.5 0 0 1 5.5 19H18"/><path d="M8 7.5h6M8 11h5"/></svg>';
const toolEntries = tools.filter((t) => !t.stub).map((t) => ({
  slug: t.slug,
  u: '/tools/' + t.slug,
  g: 0,
  t: t.navTitle,
  c: (categoryBySlug[t.category] || {}).label || '',
  d: t.use || t.summary || '',
  ac: t.accent || '#4f46e5',
  svg: svg(t.icon),
  k: [t.navTitle, t.title, (t.keywords || []).join(' '), t.example || '', t.summary || '', (categoryBySlug[t.category] || {}).label || '']
    .join(' ').toLowerCase(),
}));
const guideEntries = guides.map((g) => ({
  slug: g.slug,
  u: '/guides/' + g.slug,
  g: 1,
  t: g.navTitle || g.title,
  c: '가이드',
  d: g.seoDescription || g.lead || '',
  ac: '#0d9488',
  svg: guideSvg,
  k: [g.navTitle || '', g.title || '', (g.keywords || []).join(' '), g.seoDescription || '', '가이드']
    .join(' ').toLowerCase(),
}));
const searchIndex = toolEntries.concat(guideEntries);
out('search-index.js', 'window.Formda=window.Formda||{};window.Formda.searchIndex=' + JSON.stringify(searchIndex) + ';');

console.log('[6/6] sitemap + robots');
// 도구·홈·카테고리·안내 페이지의 lastmod는 페이지마다 따로 매긴다(11/27).
// data/lastmod.json 장부에 페이지별 [날짜, 내용 지문]을 두고, 빌드 때 지문(제목+설명+<main> 보이는 글자)이
// 바뀐 페이지만 오늘(한국 날짜)로 올린다. 공통 틀·스크립트 버전만 바뀐 건 내용 변경으로 치지 않는다.
// 장부는 빌드가 고쳐 쓰므로 빌드 뒤 함께 커밋한다.
const SITE_MODIFIED = '2026-09-07';   // 장부에 없는 페이지와 RSS 기본값
const LASTMOD_FILE = join(ROOT, 'data', 'lastmod.json');
const TODAY_KST = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const pageFingerprint = (rel) => {
  const s = readFileSync(join(DIST, rel), 'utf8');
  const t = (s.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '';
  const d = (s.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
  let body = (s.match(/<main\b[\s\S]*?<\/main>/) || [s])[0];
  body = body.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ');
  const txt = (t + ' ' + d + ' ' + body)
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  return createHash('md5').update(txt).digest('hex').slice(0, 12);
};
let lastmodBook = {};
try { lastmodBook = JSON.parse(readFileSync(LASTMOD_FILE, 'utf8')); } catch (e) { lastmodBook = {}; }
let lastmodChanged = [];
const lastmodOf = (rel) => {
  const fp = pageFingerprint(rel), cur = lastmodBook[rel];
  if (!cur) { lastmodBook[rel] = [TODAY_KST, fp]; lastmodChanged.push(rel); }
  else if (cur[1] !== fp) { lastmodBook[rel] = [TODAY_KST, fp]; lastmodChanged.push(rel); }
  return lastmodBook[rel][0];
};
// 가이드 허브는 최신 가이드 날짜를 lastmod로.
const guidesLatest = guides.map((g) => g.date).sort().slice(-1)[0] || SITE_MODIFIED;
const urls = [
  { loc: '/', priority: '1.0', lastmod: lastmodOf('index.html') },
  ...categories.map((c) => ({ loc: `/category/${c.slug}.html`, priority: '0.7', lastmod: lastmodOf(`category/${c.slug}.html`) })),
  ...tools.filter((t) => !t.stub).map((t) => ({ loc: `/tools/${t.slug}.html`, priority: '0.9', lastmod: lastmodOf(`tools/${t.slug}.html`) })),
  { loc: '/guides/', priority: '0.7', lastmod: guidesLatest },
  ...guides.map((g) => ({ loc: `/guides/${g.slug}.html`, priority: '0.6', lastmod: g.updated || g.date })),
  ...['about', 'terms', 'privacy', 'contact'].map((s) => ({ loc: `/pages/${s}.html`, priority: '0.3', lastmod: lastmodOf(`pages/${s}.html`) })),
];
if (lastmodChanged.length) {
  writeFileSync(LASTMOD_FILE, JSON.stringify(Object.fromEntries(Object.keys(lastmodBook).sort().map((k) => [k, lastmodBook[k]])), null, 1) + '\n');
  console.log(`  lastmod 갱신 ${lastmodChanged.length}건(${TODAY_KST}): ${lastmodChanged.join(', ')}  → data/lastmod.json 함께 커밋`);
}
// Cloudflare Pages가 /foo.html을 /foo로 308 리다이렉트하므로(끌 수 없는 기본 동작),
// sitemap도 리다이렉트 없이 바로 200이 나는 최종 URL(확장자 제거)로 등록한다.
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${site.domain}${u.loc.replace(/\.html$/, '')}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<priority>${u.priority}</priority></url>`).join('\n')}
</urlset>
`;
out('sitemap.xml', sitemap);

out('robots.txt', `User-agent: *
Allow: /
Sitemap: ${site.domain}/sitemap.xml
`);

// 애드센스 ads.txt (게시자 ID가 있을 때만). 형식: 도메인, pub ID, DIRECT, 구글 인증기관 ID.
if (config.ADSENSE_CLIENT) {
  out('ads.txt', `google.com, ${config.ADSENSE_CLIENT.replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0
`);
}

console.log('[rss] 가이드 피드');
// 가이드(블로그) 최신순 RSS 2.0 피드. 도구 페이지는 뉴스성이 없어 제외.
const rssEsc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rssGuides = [...guides].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
const rssBuildDate = new Date(`${rssGuides[0]?.date || SITE_MODIFIED}T00:00:00Z`).toUTCString();
const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
<title>${rssEsc(site.name)} 가이드</title>
<link>${site.domain}/guides/</link>
<description>${rssEsc(site.description)}</description>
<language>ko</language>
<lastBuildDate>${rssBuildDate}</lastBuildDate>
${rssGuides.map((g) => `<item><title>${rssEsc(g.title || g.navTitle)}</title><link>${site.domain}/guides/${g.slug}</link><guid>${site.domain}/guides/${g.slug}</guid><description>${rssEsc(g.seoDescription || g.lead || '')}</description><pubDate>${new Date(`${g.date}T00:00:00Z`).toUTCString()}</pubDate></item>`).join('\n')}
</channel>
</rss>
`;
out('rss.xml', rss);

console.log(`\n완료: 도구 ${tools.length} · 카테고리 ${categories.length} · 가이드 ${guides.length} · 신뢰 4 · sitemap ${urls.length} URL`);

// Yunsan Studio — keeps every page's blog links in step with blog-data.js, the one list of posts.
//
//   node tools/blog-sync.mjs     rewrites the source pages (run it after adding a post to blog-data.js)
//
// The deploy build (tools/build.mjs) runs the same sync on its copy of every page, so the live site can't drift
// even if this was forgotten. It writes three things from blog-data.js:
//   1. the Blog menu in the header of every studio page, if it has one (taken out of the header 2026-11-14) (<div class="nav-dd-panel" aria-label="Blog">)
//   2. blog.html's post cards, topic chips and "3 posts · Updated …" line, drawn exactly as blog.js draws them, so the
//      page arrives finished: nothing jumps when the script runs, and it reads the same without JavaScript
//   3. blog.html's Blog structured data (the blogPost list search engines read)
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';

const SITE = 'https://yunsan.studio';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function loadBlog(root) {
  const sandbox = { window: {} };
  runInNewContext(readFileSync(join(root, 'blog-data.js'), 'utf8'), sandbox);
  const blog = sandbox.window.YS && sandbox.window.YS.blog;
  if (!blog || !Array.isArray(blog.posts)) throw new Error('blog-data.js did not define YS.blog.posts');
  return blog;
}

// JSON in the same shape the pages already use (Python-style ", " and ": " separators), so diffs stay small
function json(v) {
  if (Array.isArray(v)) return '[' + v.map(json).join(', ') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).map((k) => JSON.stringify(k) + ': ' + json(v[k])).join(', ') + '}';
  return JSON.stringify(v);
}

function menu(blog, indent) {
  const t = blog.topics || {};
  const rows = [`<a href="./blog"><b>${esc(blog.name || 'Blog')}</b><small>Our blog: tips and breakdowns</small></a>`]
    .concat(blog.posts.slice(0, 2).map((p, i) => `<a href="./blog/${esc(p.slug)}"><b>${esc(p.short || p.title)}</b><small>${i === 0 ? 'Latest · ' : ''}${esc((t[p.topic] && t[p.topic].name) || (p.tags || [])[0] || '')}</small></a>`))
    .concat(['<a href="./blog#games"><b>Games</b><small>Speedrun and the idea machine</small></a>']);
  return rows.map((r) => '\n' + indent + r).join('');
}

// ---- the same markup blog.js's card(), topic chips and stats line produce (keep the two in step) ----
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (iso) => { const [y, m, d] = iso.split('-').map(Number); return d + ' ' + MONTHS[m - 1] + ' ' + y; };
function card(blog, p, big) {
  const a = blog.authors[p.author] || blog.authors.studio, t = (blog.topics || {})[p.topic];
  const n = blog.posts.length - blog.posts.indexOf(p);
  const tags = (p.tags || []).filter((x) => !t || x !== t.name).slice(0, 1);
  return `<a class="post-card${big ? ' featured' : ''}" href="./blog/${esc(p.slug)}" data-topic="${esc(p.topic || '')}">` +
    (p.thumb ? `<span class="pc-thumb"><img src="${esc(p.thumb)}" alt=""${big ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async"></span>` : '') +
    '<span class="pc-body">' +
      `<span class="mono post-meta"><b class="pc-no">No. ${n < 10 ? '0' : ''}${n}</b>${t ? `<span>${esc(t.name)}</span>` : ''}${tags.map((x) => `<span>${esc(x)}</span>`).join('')}</span>` +
      `<h2>${esc(p.title)}</h2>` +
      `<p>${esc(p.summary)}</p>` +
      `<span class="pc-by mono"><img class="by-face" src="${esc(a.photo)}" alt="" loading="lazy" decoding="async"><span>${esc(a.name)} · <time datetime="${esc(p.date)}">${day(p.date)}</time> · ${p.minutes} min read</span></span>` +
    '</span></a>';
}
function chips(blog) {
  const t = blog.topics || {};
  const keys = Object.keys(t).filter((k) => blog.posts.some((p) => p.topic === k));
  if (keys.length < 2) return '';
  const count = (k) => blog.posts.filter((p) => !k || p.topic === k).length;
  return [''].concat(keys).map((k) => `<button type="button" class="cr-topic" data-t="${k}" aria-pressed="${k ? 'false' : 'true'}"${k ? ` title="${esc(t[k].line)}"` : ''}>${esc(k ? t[k].name : 'All')}<small>${count(k)}</small></button>`).join('');
}
function stats(blog) {
  const n = blog.posts.length;
  return `<span>${n}${n === 1 ? ' post' : ' posts'}</span>` + (n ? `<span>Updated ${day(blog.posts[0].date)}</span>` : '');
}

export function syncHtml(html, blog) {
  // 1. the header's Blog menu
  html = html.replace(/(<div class="nav-dd-panel" role="group" aria-label="Blog">)([\s\S]*?)(\n(\s*)<\/div>)/, (m, open, body, close, ws) => open + menu(blog, ws + '  ') + close);
  // 2. blog.html's cards, topic chips and stats line (blog.js keeps them and only redraws on a topic change)
  html = html.replace(/(<div class="post-grid" data-post-list>)([\s\S]*?)(\n(\s*)<\/div>)/, (m, open, body, close, ws) =>
    open + blog.posts.map((p, i) => '\n' + ws + '  ' + card(blog, p, i === 0)).join('') + close);
  html = html.replace(/(<div class="cr-topics"[^>]*data-topics[^>]*>)([\s\S]*?)(<\/div>)/, (m, open, body, close) => open + chips(blog) + close);
  html = html.replace(/(<p class="cr-stats mono" data-cr-stats>)([\s\S]*?)(<\/p>)/, (m, open, body, close) => open + stats(blog) + close);
  // 3. blog.html's Blog structured data
  html = html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/g, (m, open, body, close) => {
    let data;
    try { data = JSON.parse(body); } catch (e) { return m; }
    const nodes = data['@graph'] || [data];
    const node = nodes.find((n) => n['@type'] === 'Blog');
    if (!node) return m;
    node.blogPost = blog.posts.map((p) => ({
      '@type': 'BlogPosting',
      author: { '@id': `${SITE}/#${p.author === 'studio' ? 'studio' : p.author}` },
      headline: p.title,
      url: `${SITE}/blog/${p.slug}`,
      datePublished: p.date,
      image: `${SITE}/assets/og/blog-${p.slug}.jpg`,
    }));
    return open + json(data) + close;
  });
  return html;
}

function pages(root, dir = root, out = []) {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    if (name.isDirectory()) { if (!['node_modules', 'dist', '.git', 'tools', 'supabase', 'design', 'docs', 'borg', 'assets'].includes(name.name)) pages(root, join(dir, name.name), out); }
    else if (name.name.endsWith('.html')) out.push(join(dir, name.name));
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = process.cwd();
  const blog = loadBlog(root);
  let n = 0;
  for (const f of pages(root)) {
    const before = readFileSync(f, 'utf8'), after = syncHtml(before, blog);
    if (after !== before) { writeFileSync(f, after); n++; console.log('synced', relative(root, f)); }
  }
  console.log(n ? `${n} page(s) updated from blog-data.js` : 'every page already matches blog-data.js');
}

// Yunsan Studio — keeps every page's blog links in step with blog-data.js, the one list of posts.
//
//   node tools/blog-sync.mjs     rewrites the source pages (run it after adding a post to blog-data.js)
//
// The deploy build (tools/build.mjs) runs the same sync on its copy of every page, so the live site can't drift
// even if this was forgotten. It writes three things from blog-data.js:
//   1. the Blog menu in the header of every studio page (<div class="nav-dd-panel" aria-label="Blog">)
//   2. blog.html's no-JavaScript post list (<div class="post-grid" data-post-list>)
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

export function syncHtml(html, blog) {
  // 1. the header's Blog menu
  html = html.replace(/(<div class="nav-dd-panel" role="group" aria-label="Blog">)([\s\S]*?)(\n(\s*)<\/div>)/, (m, open, body, close, ws) => open + menu(blog, ws + '  ') + close);
  // 2. blog.html's fallback list (the cards blog.js draws replace it)
  html = html.replace(/(<div class="post-grid" data-post-list>)([\s\S]*?)(\n(\s*)<\/div>)/, (m, open, body, close, ws) =>
    open + blog.posts.map((p) => `\n${ws}  <a class="post-card" href="./blog/${esc(p.slug)}"><span class="pc-body"><h2>${esc(p.title)}</h2></span></a>`).join('') + close);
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

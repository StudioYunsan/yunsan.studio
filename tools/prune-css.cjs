// Yunsan Studio — finds and removes dead CSS: rules whose class or id names appear nowhere in the site's HTML or JS.
// Each round of redesign left its old rules behind (the ring, the wall, channels…), and every page downloads
// styles.css before it can draw, so dead rules cost every visitor. Not part of the deploy.
//
//   npm i --no-save postcss@8 && node tools/prune-css.cjs styles.css
//
// Names built in code from pieces never appear whole in the source, so they are protected by pattern (PROTECT):
// 'k-' + link kind (people.js), 's' + n (main.js, stack.js, portfolio.js), 'ff' + n (stack.js). Add new ones there.
// Check afterwards that every page's computed styles are unchanged (the 2026-11-12 pass compared every element on
// 11 pages, desktop and phone, both looks).
const fs=require('fs'),path=require('path'),postcss=require('postcss');
const R=path.join(__dirname,'..'), file=path.resolve(process.argv[2]);
const files=[];(function w(d){for(const n of fs.readdirSync(d)){if(['node_modules','.git','dist','tools','assets','supabase','docs','design','borg','fonts'].includes(n))continue;const p=path.join(d,n);if(fs.statSync(p).isDirectory())w(p);else if(/\.(html|js|mjs)$/.test(n))files.push(p)}})(R);
const corpus=files.map(f=>fs.readFileSync(f,'utf8')).join('\n');
const known=new Set(corpus.match(/[A-Za-z_][\w-]*/g));
const PROTECT=[/^k-/,/^s\d+$/,/^ff\d$/];
function stripFn(s){ // drop contents of functional pseudo-classes so only "outer" tokens decide
  let out='',d=0;for(let i=0;i<s.length;i++){const c=s[i];if(c==='('){d++;if(d===1)out+='(';continue}if(c===')'){d--;if(d===0)out+=')';continue}if(d===0)out+=c}return out.replace(/\[[^\]]*\]/g,'');}
function alive(sel){const toks=(stripFn(sel).match(/[.#][A-Za-z_][\w-]*/g)||[]).map(t=>t.slice(1));return toks.every(t=>known.has(t)||PROTECT.some(p=>p.test(t)));}
const css=fs.readFileSync(file,'utf8');const root=postcss.parse(css);
let removed=0,trimmed=0;
root.walkRules(r=>{ if(r.parent.type==='atrule'&&/keyframes$/.test(r.parent.name))return;
  const keep=r.selectors.filter(alive);
  if(!keep.length){r.remove();removed++;} else if(keep.length<r.selectors.length){r.selector=keep.join(', ');trimmed++;} });
// unused keyframes
const after=root.toString();
root.walkAtRules(/keyframes$/,a=>{const n=a.params.trim();const re=new RegExp('(animation(-name)?\\s*:[^;}]*\\b'+n.replace(/[-]/g,'\\-')+'\\b)');const used=re.test(after.replace(a.toString(),''))||corpus.includes(n);if(!used){a.remove();removed++;}});
// empty at-rules
let again=true;while(again){again=false;root.walkAtRules(a=>{if(/^(media|supports|container|layer)$/.test(a.name)&&a.nodes&&!a.nodes.some(n=>n.type!=='comment')){a.remove();again=true;}});}
fs.writeFileSync(file,root.toString());
console.log(`removed ${removed} rules/keyframes, trimmed ${trimmed} selector lists; ${css.length} -> ${root.toString().length} bytes`);

#!/usr/bin/env node
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { project, STAGES, STATUSES } from './project.mjs';
import { clean, kind } from './photo.mjs';

const HELP = `Cinematic Web Plugin
  studio brief <dir> --name "Name" --text "description" photos...   start a project from a description and photos (files or a folder)
  studio open <dir>                   start the 3D dashboard; keeps running
  studio stage <dir> <${STAGES.join('|')}> <${STATUSES.join('|')}> ["note"] [--image file]
  studio status <dir>
  studio check <dir>                  find what is wrong with story.json before anyone looks at the page
  studio export <dir>                 write one HTML file with everything inside; it opens with a double-click
  studio upgrade <dir>                give an older project this version's film engine`;
const args = process.argv.slice(2), opt = {}, pos = [];
for (let i = 0; i < args.length; i++) args[i].startsWith('--') ? opt[args[i].slice(2)] = args[++i] : pos.push(args[i]);
const [cmd, dir, ...rest] = pos, here = path.dirname(fileURLToPath(import.meta.url)), fail = m => { console.error(m); process.exit(1); };
if (!cmd || !dir) fail(HELP);
const p = project(dir);
if (!['brief', 'open'].includes(cmd) && !p.exists()) fail(`${p.root} is not a project yet. "studio brief" starts one.`);
function create() {
  if (p.exists()) return;
  if (existsSync(p.root) && readdirSync(p.root).some(f => !f.startsWith('.'))) fail(`${p.root} already has other files in it. Choose a new folder.`);
  cpSync(path.join(here, '..', 'site-starter'), p.site, { recursive: true }); for (const d of [p.images, path.join(p.site, 'assets')]) mkdirSync(d, { recursive: true });
}
const inSite = f => path.join(p.site, f), local = f => typeof f === 'string' && !/^[a-z]+:|^\/|\.\./i.test(f);

function problems() {
  const bad = [], note = [], s = p.story();
  if (!s) return { bad: ['site/story.json is missing'], note };
  const pic = (f, where) => { if (!f) bad.push(`${where} has no picture`); else if (!local(f)) bad.push(`${where}: "${f}" must be a file inside site/`); else if (!existsSync(inSite(f))) bad.push(`${where}: ${f} is not in site/`); else if (statSync(inSite(f)).size > 1.5e6) note.push(`${f} is ${(statSync(inSite(f)).size / 1e6).toFixed(1)} MB: make a lighter copy`); };
  const pair = v => Array.isArray(v) && v.length === 2 && v.every(n => n >= 0 && n <= 1), of = (v, list, w) => { if (v !== undefined && !list.includes(v)) bad.push(`${w}: "${v}" is not one of ${list.join(', ')}`); };
  if (!s.brand) bad.push('brand is empty'); if (!s.description) bad.push('description is empty: search engines and shared links use it');
  if (!Array.isArray(s.shots) || !s.shots.length) bad.push('there are no shots');
  (s.shots ?? []).forEach((k, i) => {
    const w = `shot ${i + 1}`; pic(k.image, w); if (k.depth) pic(k.depth, `${w} depth`);
    if (!k.line) bad.push(`${w} has no line`); if (!k.alt) bad.push(`${w} has no alt text`);
    of(k.space, ['room', 'open', 'flat'], w); of(k.move, ['in', 'out', 'left', 'right', 'up', 'down'], w); of(k.out, ['through', 'fog', 'light', 'whip', 'dissolve'], w); of(k.place, ['left', 'right', 'top', 'center', 'bottom'], w); of(k.tone, ['light', 'dark'], w);
    if (k.focus && !pair(k.focus)) bad.push(`${w}: focus must be two numbers from 0 to 1`); if (k.out === 'through' && !pair(k.door)) bad.push(`${w}: "through" needs a door, two numbers from 0 to 1`);
    if ((k.near ?? []).length > 3) bad.push(`${w}: at most three near ovals`);
    if ((k.line ?? '').length > 48) note.push(`${w}: the line is long for its size`);
  });
  (s.details ?? []).forEach((d, i) => d.image && pic(d.image, `detail ${i + 1}`));
  for (const k of ['ground', 'ink', 'accent']) if (!/^#[0-9a-f]{6}$/i.test(s.colors?.[k] ?? '')) bad.push(`colors.${k} must be a six-digit hex colour`);
  of(s.look?.weather, ['none', 'dust', 'snow', 'rain'], 'look.weather'); of(s.look?.grade, ['none', 'film', 'warm', 'cool', 'noir'], 'look.grade'); of(s.look?.motion, ['off', 'calm', 'bold'], 'look.motion'); of(s.switch?.start, ['day', 'night'], 'switch.start');
  if (!s.end?.title) bad.push('the end has no title'); const href = s.end?.action?.href; if (!href || href === '#' || href === '#end') note.push('the button at the end goes nowhere yet');
  const words = [s.brand, s.description, s.footer, s.end?.title, s.end?.text, s.end?.action?.label, ...(s.shots ?? []).flatMap(k => [k.line, k.sub]), ...(s.details ?? []).flatMap(d => [d.title, d.text])].join(' ');
  if (/lorem ipsum|\[[^\]]+\]/i.test(words)) note.push('there are [placeholders] on the page');
  return { bad, note };
}

const commands = {
  brief() {
    const text = opt.text?.trim(); if (!text) fail('--text is the description of the website.');
    const isPhoto = f => /\.(jpe?g|png|webp)$/i.test(f), files = rest.flatMap(f => !existsSync(f) ? fail(`Not found: ${f}`) : statSync(f).isDirectory() ? readdirSync(f).filter(isPhoto).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map(x => path.join(f, x)) : [f]);
    const photos = files.map(f => ({ f, b: readFileSync(f) })); for (const { f, b } of photos) if (!kind(b)) fail(`${path.basename(f)} is not a JPG, PNG or WebP photo.`);
    create(); const order = [...p.photos()]; let n = Math.max(0, ...order.map(f => +f.match(/^photo-(\d+)\./)?.[1] || 0));
    for (const { b } of photos) { const name = `photo-${String(++n).padStart(2, '0')}${kind(b)}`; writeFileSync(path.join(p.images, name), clean(b)); order.push(name); }
    p.setBrief({ name: opt.name ?? p.brief().name ?? '', text, order }); p.setStage('brief', { status: 'done', note: `${order.length || 'No'} photo${order.length === 1 ? '' : 's'} and a description` });
    console.log(order.map(f => path.join(p.images, f)).join('\n') || 'No photos yet.');
  },
  async open() { create(); const { serve } = await import('../dashboard/server.mjs'); await serve(p); },
  stage() {
    const [name, status, note = ''] = rest; if (!STAGES.includes(name) || !STATUSES.includes(status)) fail(HELP);
    const v = { status, note };
    if (opt.image) { const f = path.resolve(opt.image), ext = path.extname(f).toLowerCase(); if (!existsSync(f) || !/^\.(png|jpe?g|webp)$/.test(ext)) fail(`Not a picture: ${f}`); v.image = `${name}-${Date.now()}${ext}`; mkdirSync(p.pictures, { recursive: true }); copyFileSync(f, path.join(p.pictures, v.image)); }
    p.setStage(name, v);
  },
  status() { console.log(JSON.stringify({ brief: p.brief(), photos: p.photos(), stages: p.stages(), story: p.story(), address: p.address() }, null, 2)); },
  check() { const { bad, note } = problems(); bad.forEach(m => console.log('FIX   ' + m)); note.forEach(m => console.log('NOTE  ' + m)); console.log(bad.length ? `${bad.length} thing(s) to fix.` : 'The story is sound.'); process.exitCode = bad.length ? 1 : 0; },
  upgrade() {
    const from = f => readFileSync(path.join(here, '..', 'site-starter', f)), files = ['reel.js', 'page.js', 'style.css', 'index.html'].filter(f => !(existsSync(inSite(f)) && readFileSync(inSite(f)).equals(from(f))));
    if (!files.length) return console.log('Already up to date.');
    const keep = p.at('.studio', `before-upgrade-${Date.now()}`); mkdirSync(keep, { recursive: true });
    for (const f of files) { if (existsSync(inSite(f))) copyFileSync(inSite(f), path.join(keep, f)); writeFileSync(inSite(f), from(f)); }
    console.log(`Updated ${files.join(', ')}. The old files are in ${keep}; copy over any changes you had made to them.`);
  },
  async export() {
    const { bad } = problems(); if (bad.length) fail('Fix these first:\n' + bad.map(b => '  ' + b).join('\n'));
    const s = p.story(), { markup } = await import(pathToFileURL(inSite('page.js'))), TYPE = { '.webp': 'webp', '.png': 'png', '.jpg': 'jpeg', '.jpeg': 'jpeg' };
    const inline = f => `data:image/${TYPE[path.extname(f).toLowerCase()]};base64,${readFileSync(inSite(f)).toString('base64')}`, esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const cache = new Map(), pack = f => (cache.has(f) || cache.set(f, inline(f)), cache.get(f));
    const whole = { ...s, shots: s.shots.map(k => ({ ...k, image: pack(k.image), ...(k.depth && { depth: pack(k.depth) }) })), details: (s.details ?? []).map(d => d.image ? { ...d, image: pack(d.image) } : d) };
    const bare = f => readFileSync(inSite(f), 'utf8').replace(/^export /gm, ''), code = `const { createReel } = (() => {\n${bare('reel.js')}\nreturn { createReel };\n})();\n${bare('page.js').replace(/^import .*reel\.js.*$/m, '')}`;
    if (/^\s*import\s/m.test(code)) fail('page.js imports more than reel.js, so it cannot be packed into one file. Publish the site/ folder instead.');
    // Words are written into the HTML for search engines; the script then draws the film over them.
    const html = readFileSync(inSite('index.html'), 'utf8')
      .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(s.title || s.brand)}</title>`).replace(/(name="description" content=")[^"]*/, (_, a) => a + esc(s.description))
      .replace(/<link rel="stylesheet" href="style\.css">/, () => `<style>\n${readFileSync(inSite('style.css'), 'utf8')}</style>`)
      .replace(/<main><\/main>/, () => `<main>${markup({ ...s, details: (s.details ?? []).map(({ image, ...d }) => d) })}</main>`)
      .replace(/<script type="module">[\s\S]*?<\/script>/, () => `<script>\n(()=>{\n${code.replace(/<\/script/gi, '<\\/script')}\nstart(${JSON.stringify(whole).replace(/</g, '\\u003c')});\n})();\n</script>`);
    if (html.includes('from \'./page.js\'') || html.includes('href="style.css"')) fail('index.html was changed too much to pack. Publish the site/ folder instead.');
    const out = p.at(`${(s.brand || 'film').toLowerCase().replace(/[æøßłđ]/g, c => ({ æ: 'ae', ø: 'o', ß: 'ss', ł: 'l', đ: 'd' })[c]).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'film'}.html`);
    writeFileSync(out, html); console.log(`${out}  (${(html.length / 1e6).toFixed(1)} MB)`);
  }
};
if (!Object.hasOwn(commands, cmd)) fail(HELP);
await commands[cmd]();

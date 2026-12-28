import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { clean } from '../tools/photo.mjs';

const tool = path.resolve(import.meta.dirname, '../tools/studio.mjs'), run = (...a) => execFileSync('node', [tool, ...a], { encoding: 'utf8', stdio: 'pipe' }), fails = (re, ...a) => assert.throws(() => run(...a), e => re.test(e.stderr + e.stdout));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const jpeg = () => { const tiff = Buffer.alloc(8 + 2 + 24 + 4); tiff.write('II*\0', 'latin1'); tiff.writeUInt32LE(8, 4); tiff.writeUInt16LE(2, 8); tiff.writeUInt16LE(0x112, 10); tiff.writeUInt16LE(3, 12); tiff.writeUInt32LE(1, 14); tiff.writeUInt16LE(6, 18); tiff.writeUInt16LE(0x8825, 22); const body = Buffer.concat([Buffer.from('Exif\0\0'), tiff, Buffer.from('GPS-SECRET')]), head = Buffer.from([0xff, 0xe1, 0, 0]); head.writeUInt16BE(body.length + 2, 2); return Buffer.concat([Buffer.from([0xff, 0xd8]), head, body, Buffer.from([0xff, 0xda, 0, 2, 1, 2, 3, 0xff, 0xd9])]); };
const story = { title: 'T', description: 'D', brand: 'Bær & Co', colors: { ground: '#111111', ink: '#ffffff', accent: '#ffaa00' }, look: { grade: 'film' }, shots: [{ image: 'assets/a.png', alt: 'A', line: 'One </script><b>line' }, { image: 'assets/a.png', alt: 'B', line: 'Two' }], end: { title: 'End', action: { label: 'Write', href: 'mailto:a@example.com' } } };
const dir = path.join(mkdtempSync(path.join(tmpdir(), 'cine-')), 'site one'), photos = mkdtempSync(path.join(tmpdir(), 'cine-photos-'));

test('hidden data leaves the photo, its rotation stays', () => {
  const out = clean(jpeg()); assert.ok(!out.includes('GPS-SECRET')); assert.ok(out.includes('Exif')); assert.equal(out.readUInt16BE(2 + 4 + 6 + 8 + 2 + 8), 6); assert.deepEqual(out.subarray(-9), Buffer.from([0xff, 0xda, 0, 2, 1, 2, 3, 0xff, 0xd9]));
  assert.deepEqual(clean(PNG), PNG); assert.equal(clean(Buffer.from('<svg onload=alert(1)></svg>')), null);
});
test('a brief starts a project', () => {
  writeFileSync(path.join(photos, '10.png'), PNG); writeFileSync(path.join(photos, '2.jpg'), jpeg()); writeFileSync(path.join(photos, 'notes.txt'), 'x');
  assert.match(run('brief', dir, '--name', 'Bær', '--text', 'A bakery', photos), /photo-01\.jpg\r?\n.*photo-02\.png/); const s = JSON.parse(run('status', dir)); assert.equal(s.stages.brief.status, 'done'); assert.equal(s.brief.text, 'A bakery');
  fails(/--text/, 'brief', path.join(photos, 'x')); fails(/other files/, 'brief', photos, '--text', 'x'); writeFileSync(path.join(photos, 'fake.jpg'), 'no'); fails(/not a JPG/, 'brief', path.join(photos, 'y'), '--text', 'x', path.join(photos, 'fake.jpg')); assert.ok(!existsSync(path.join(photos, 'y')));
});
test('check finds mistakes', () => {
  const put = s => writeFileSync(path.join(dir, 'site/story.json'), JSON.stringify(s)); writeFileSync(path.join(dir, 'site/assets/a.png'), PNG);
  put({ ...story, shots: [{ image: '../../x.png', line: 'x', alt: 'x', out: 'through' }], look: { grade: 'pink' } }); fails(/inside site[\s\S]*needs a door[\s\S]*pink/, 'check', dir); put(story); assert.match(run('check', dir), /sound/);
});
test('export writes one safe file', () => {
  run('export', dir); const html = readFileSync(path.join(dir, 'baer-co.html'), 'utf8').toString(); assert.equal(html.match(/<\/script>/g).length, 1); assert.ok(html.includes('data:image/png;base64')); assert.ok(html.includes('&lt;/script&gt;')); new Function(html.match(/<script>([\s\S]*)<\/script>/)[1]);
});
test('upgrade keeps the old files', () => {
  assert.match(run('upgrade', dir), /up to date/); writeFileSync(path.join(dir, 'site/reel.js'), 'old'); assert.match(run('upgrade', dir), /Updated reel\.js/); assert.ok(readFileSync(path.join(dir, 'site/reel.js')).length > 1000);
});
test('the dashboard shows the stages and refuses the rest', async () => {
  const srv = spawn('node', [tool, 'open', dir]); try {
    const url = await new Promise((ok, no) => { srv.stdout.on('data', d => ok(String(d).match(/http\S+/)[0])); srv.on('exit', no); }), site = JSON.parse(readFileSync(path.join(dir, '.studio/address.json'))).site;
    const ask = (base, p, o = {}) => new Promise((ok, no) => { const u = new URL(base), r = http.request({ host: '127.0.0.1', port: u.port, path: p, ...o, headers: { host: u.host, ...o.headers } }, x => { if (p === '/events' && x.statusCode === 200) return x.once('data', d => { ok([200, String(d)]); r.destroy(); }); x.resume().on('end', () => ok([x.statusCode])); }); r.on('error', no); r.end(); });
    const [, first] = await ask(url, '/events'), s = JSON.parse(first.slice(6)); assert.equal(Object.keys(s.stages).length, 5); assert.equal(s.brief.photos.length, 2);
    assert.equal((await ask(url, '/photo/photo-01.jpg'))[0], 200); assert.equal((await ask(site, '/'))[0], 200);
    for (const [b, p] of [[site, '/../brief/brief.json'], [site, '/..%2fbrief%2fbrief.json'], [site, '/..%5cbrief%5cbrief.json'], [url, '/photo/..%2fbrief.json'], [url, '/picture/..%2fstages.json'], [url, '/..%2fserver.mjs'], [url, '/%']]) assert.equal((await ask(b, p))[0], 404, p);
    assert.equal((await ask(url, '/events', { headers: { host: 'evil.com' } }))[0], 403); for (const method of ['POST', 'PUT', 'DELETE']) assert.equal((await ask(url, '/', { method }))[0], 403);
  } finally { srv.kill(); }
});
test('the version is the same everywhere', () => { const v = JSON.parse(readFileSync(path.resolve(import.meta.dirname, '../.claude-plugin/plugin.json'))).version; assert.ok(readFileSync(path.resolve(import.meta.dirname, '../CHANGELOG.md'), 'utf8').includes(`## ${v}\n`)); });
test('a look is usable as written, and its switch reaches the page', async () => {
  const styles = path.resolve(import.meta.dirname, '../skills/reference/styles'), { markup } = await import('../site-starter/page.js');
  for (const f of readdirSync(styles)) { const look = JSON.parse(readFileSync(path.join(styles, f), 'utf8').match(/```json\n([\s\S]*?)```/)[1]); writeFileSync(path.join(dir, 'site/story.json'), JSON.stringify({ ...story, ...look })); assert.match(run('check', dir), /sound/, f); }
  const html = markup({ ...story, switch: { day: '<b>', start: 'day' } }); assert.match(html, /data-night="0" aria-pressed="true">&lt;b&gt;</); assert.match(html, /data-night="1" aria-pressed="false">Night</); assert.ok(!markup(story).includes('lamp'));
  writeFileSync(path.join(dir, 'site/story.json'), JSON.stringify({ ...story, switch: { start: 'noon' } })); fails(/noon/, 'check', dir);
});

// Shared file access. The command line writes; the dashboard only reads.
//   brief/brief.json, brief/images/    what the user asked for
//   site/story.json                    the film: shots, words, look
//   .studio/stages.json                the five stages, .studio/pictures/ their results
import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

export const STAGES = ['brief', 'direction', 'storyboard', 'build', 'check'];
export const STATUSES = ['todo', 'working', 'done', 'blocked'];

const read = (f, fallback) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return fallback; throw new Error(`${path.basename(f)} is not valid JSON: ${e.message}`); } };
const write = (f, v) => {
  mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.${process.pid}.tmp`; writeFileSync(tmp, JSON.stringify(v, null, 2) + '\n');
  for (let i = 0; ; i++) { try { return renameSync(tmp, f); } catch (e) { if (i > 20 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 15); } }   // Windows: a reader has it open
};
const newest = dir => existsSync(dir) ? Math.max(0, ...readdirSync(dir, { withFileTypes: true }).map(e => e.isDirectory() ? newest(path.join(dir, e.name)) : e.name.endsWith('.tmp') ? 0 : statSync(path.join(dir, e.name), { throwIfNoEntry: false })?.mtimeMs ?? 0)) : 0;

export function project(dir) {
  const root = path.resolve(dir), at = (...p) => path.join(root, ...p), stagesFile = at('.studio', 'stages.json');
  const p = {
    root, at, site: at('site'), images: at('brief', 'images'), pictures: at('.studio', 'pictures'), exists: () => existsSync(at('site', 'index.html')),
    brief: () => read(at('brief', 'brief.json'), { name: '', text: '', order: [] }), setBrief: v => write(at('brief', 'brief.json'), v),
    // Photos in the order the user gave them; anything copied in by hand comes last.
    photos: () => { const have = existsSync(p.images) ? readdirSync(p.images).filter(f => /\.(webp|jpe?g|png)$/i.test(f)).sort() : [], o = p.brief().order ?? []; return [...o.filter(f => have.includes(f)), ...have.filter(f => !o.includes(f))]; },
    story: () => read(at('site', 'story.json'), null),
    changed: () => newest(at('site')),
    stages: () => ({ ...Object.fromEntries(STAGES.map(s => [s, { status: 'todo', note: '' }])), ...read(stagesFile, {}) }),
    setStage: (n, v) => { const all = p.stages(), old = all[n]; write(stagesFile, { ...all, [n]: { ...(old.image && { image: old.image }), ...v, since: old.status === v.status && old.since ? old.since : Date.now() } }); },
    address: () => read(at('.studio', 'address.json'), null), setAddress: v => write(at('.studio', 'address.json'), v)
  };
  return p;
}

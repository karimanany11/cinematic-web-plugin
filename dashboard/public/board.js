import { createDesk } from './desk.js';

const $ = q => document.querySelector(q), STAGES = ['brief', 'direction', 'storyboard', 'build', 'check'], SAYS = { todo: 'waiting', working: 'working', done: 'done', blocked: 'needs you' };
const WAIT = { brief: 'Tell Claude about your website and give it your photos', direction: 'The story, type and colours come next', storyboard: 'Your photos will be laid out here, shot by shot', build: 'Your film will play here', check: 'The finished film, on a desktop and a phone' };
const HOW = { through: 'through the door', fog: 'into fog', light: 'into light', whip: 'whip pan', dissolve: 'dissolve' };
const screen = $('#screen'), note = $('#note'), nav = $('nav'), cap = s => s[0].toUpperCase() + s.slice(1), wide = () => innerWidth > 900;
const el = (tag, props = {}, ...kids) => { const { style, ...p } = props, e = Object.assign(document.createElement(tag), p); Object.assign(e.style, style); e.append(...kids.flat().filter(k => k != null && k !== false)); return e; };
let state, chosen, desk, drawn = '', lit = false, frames = [];

// Follow the work until the user picks a stage; follow again when the work moves on.
const current = s => STAGES.find(k => s.stages[k].status === 'blocked') ?? STAGES.find(k => s.stages[k].status === 'working') ?? (STAGES.every(k => s.stages[k].status === 'done') ? 'build' : STAGES.findLast(k => s.stages[k].status === 'done') ?? 'brief');
const asset = f => `${state.site}/${f}`, grid = n => n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4;
const film = (w, h) => { const f = el('iframe', { src: `${state.site}/?${Math.round(state.changed)}`, title: 'The film' }); Object.assign(f, { vw: w, vh: h }); frames.push(f); return f; };

const show = {
  brief: ({ brief }) => brief.text && el('section', { className: 'brief' }, el('div', {}, el('h1', {}, brief.name || 'The brief'), el('p', {}, brief.text)), el('div', { className: 'pics', style: { gridTemplateColumns: `repeat(${grid(brief.photos.length)},1fr)` } }, brief.photos.map((f, i) => el('img', { src: '/photo/' + f, alt: `Photo ${i + 1}` })))),
  direction({ story }) {
    if (!story?.colors) return null; const c = story.colors, lum = h => parseInt(h.slice(1, 3), 16) * .3 + parseInt(h.slice(3, 5), 16) * .59 + parseInt(h.slice(5, 7), 16) * .11, name = f => f?.family?.replace(/[^\w ]/g, '') ?? 'Georgia', d = name(story.fonts?.display), t = name(story.fonts?.text);
    $('#fonts')?.remove(); document.head.append(el('link', { id: 'fonts', rel: 'stylesheet', href: `https://fonts.googleapis.com/css2?family=${d.replace(/ /g, '+')}:wght@${+story.fonts?.display?.weight || 400}&family=${t.replace(/ /g, '+')}&display=swap` }));
    return el('section', { className: 'type', style: { background: c.ground, color: c.ink } }, el('h1', { style: { fontFamily: `"${d}",serif`, fontWeight: story.fonts?.display?.weight } }, story.shots[0]?.line ?? story.brand),
      el('ul', {}, [[c.ground, d], [c.ink, t], [c.accent, 'Button']].map(([v, n]) => el('li', { style: { background: v, color: lum(v) > 120 ? '#111' : '#fff' } }, n))));
  },
  storyboard: ({ story }) => story?.shots.length && el('section', { className: 'shots', style: { gridTemplateColumns: `repeat(${grid(story.shots.length)},1fr)` } }, story.shots.map((s, i) => el('figure', { style: { animationDelay: i * .12 + 's' } }, el('img', { src: asset(s.image), alt: '' }), el('figcaption', {}, s.line, el('small', {}, i < story.shots.length - 1 ? `Then ${HOW[s.out] ?? 'into fog'}` : 'The end'))))),
  build: ({ story }) => story?.shots.length && el('section', { className: 'live' }, film(1440, 810)),
  check: ({ story }) => story?.shots.length && el('section', { className: 'check' }, el('div', { className: 'wide' }, film(1440, 810)), el('div', { className: 'tall' }, film(390, 844)))
};

function draw(force) {
  const st = state.stages[chosen], ready = st.status === 'done' || st.status === 'working' || (chosen === 'build' && st.status === 'blocked');
  const sig = JSON.stringify([chosen, ready, chosen === 'brief' ? state.brief : chosen === 'direction' ? [state.story?.fonts, state.story?.colors, state.story?.shots[0]] : [state.changed, st.image]]);
  if (sig !== drawn || force) {
    drawn = sig; frames = [];
    let view = ready && show[chosen](state); if (!view && ready && st.image) view = el('section', { className: 'result' }, el('img', { src: '/picture/' + st.image, alt: `Result of the ${chosen} stage` }));
    screen.replaceChildren(view || el('section', { className: 'wait' }, st.status === 'working' && st.note ? st.note : WAIT[chosen])); fit();
  }
  desk?.choose(chosen, ready); clock();
  nav.replaceChildren(...STAGES.map(s => { const b = el('button', { type: 'button', className: state.stages[s].status, onclick: () => pick(s) }, cap(s), el('i', {}, cap(SAYS[state.stages[s].status]))); b.setAttribute('aria-current', s === chosen); return b; }));
}
function clock() {                                       // the line under the screen, with the time a stage has been running
  const st = state.stages[chosen], sec = st.status === 'working' && st.since ? Math.max(0, Math.floor((Date.now() - st.since) / 1000)) : null;
  const text = st.status === 'todo' ? '' : `${cap(chosen)}: ${st.note || SAYS[st.status]}${sec === null ? '' : `  ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`}`; if (note.textContent !== text) note.textContent = text;
}
const pick = s => { chosen = s; const had = nav.contains(document.activeElement); draw(); if (had) nav.children[STAGES.indexOf(s)].focus(); };
function fit() {
  const W = innerWidth, H = innerHeight;
  if (wide()) { const h = Math.min(H * .53, (W - 60) * 9 / 16), w = h * 16 / 9, x = (W - w) / 2, y = H * .032 + 6; Object.assign(screen.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', fontSize: w / 50 + 'px' }); note.style.top = y + h + H * .022 + 8 + 'px'; desk?.layout(W, H, { x, y, w, h }); } else { screen.removeAttribute('style'); note.removeAttribute('style'); }
  for (const f of frames) { const b = f.parentElement; if (b.clientWidth) Object.assign(f.style, { width: f.vw + 'px', height: b.clientHeight * f.vw / b.clientWidth + 'px', transform: `scale(${b.clientWidth / f.vw})` }); }
}
addEventListener('message', e => {
  const f = frames.find(f => f.contentWindow === e.source); if (!f || e.origin !== state.site) return;
  if (e.data?.type === 'studio:ready') setTimeout(() => f.contentWindow?.postMessage({ type: 'studio:play' }, state.site), lit ? 1800 : 3600);
  if (e.data?.type === 'studio:at' && f === frames[0]) desk?.play(Math.min(1, Math.max(0, +e.data.at || 0)), state.story?.shots.length ?? 1);
});
addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) pick(STAGES[(STAGES.indexOf(chosen) + d + 5) % 5]); else if (/^[1-5]$/.test(e.key)) pick(STAGES[e.key - 1]); });

function receive(next) {
  const old = state && current(state); state = next; if (!chosen || old !== current(next)) chosen = current(next);
  document.title = `${next.story?.brand || next.brief.name || 'New film'} | Cinematic Web Plugin`;
  desk?.photos(next.brief.photos.map(n => '/photo/' + n)); desk?.update(next.stages); draw();
}
function raise() {                                       // the screen lights up once the curtain is clear of it
  if (lit) return; if (desk && desk.opened < .72) return setTimeout(raise, 60);
  lit = true; screen.classList.add('lit'); note.classList.add('lit');
}
let building = false;
async function room() {                                  // built as soon as there is space for it: a hidden pane has no width when it loads
  if (building || !wide()) return; building = true;
  desk = await createDesk($('#desk'), { stages: STAGES, pick }).catch(e => { console.error(e); document.documentElement.classList.add('flat'); return null; });
  if (new URLSearchParams(location.search).has('test')) window.desk = desk;
  fit(); receive(state); setTimeout(() => { desk?.curtain(true); raise(); }, 350);
}
const live = new EventSource('/events');
live.onmessage = e => { const first = !state; receive(JSON.parse(e.data)); if (first) { fit(); room(); if (!wide()) raise(); } };
live.onerror = () => { note.textContent = 'The dashboard has stopped. Ask Claude to open it again.'; };
addEventListener('resize', () => { if (!state) return; fit(); room(); if (!wide()) raise(); });
setInterval(() => state && clock(), 1000);

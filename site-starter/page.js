// Everything on the page comes from story.json. markup() is also used by the "studio" tool, so the saved HTML
// carries the same words as the live page.
import { createReel } from './reel.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const safe = href => /^(https?:|mailto:|tel:|#|\/|[\w-]+\.html)/i.test(href ?? '') ? esc(href) : '#end';

const words = t => { const w = String(t ?? '').split(/\s+/).filter(Boolean); return w.map((x, i) => `<span class="w" style="--i:${i};--n:${w.length}">${esc(x)}</span>`).join(' '); };

export function markup(s) {
  const act = s.end?.action, link = act?.label ? `<a class="act" href="${safe(act.href)}">${esc(act.label)}</a>` : '';
  const labels = s.switch && [s.switch.day || 'Day', s.switch.night || 'Night'];
  const lamp = labels ? `<div class="lamp" role="group" aria-label="${esc(labels.join(' / '))}">${labels.map((x, i) => `<button type="button" data-night="${i}" aria-pressed="${(s.switch.start === 'day') === !i}">${esc(x)}</button>`).join('')}</div>` : '';
  return `<header><a class="brand" href="#top">${esc(s.brand)}</a>${link}</header>
<section class="film" id="top" style="--shots:${s.shots.length}"><div class="stage"><canvas aria-hidden="true"></canvas><div class="veil" aria-hidden="true"></div><i class="bar" aria-hidden="true"></i><i class="bar low" aria-hidden="true"></i>
${s.shots.map((k, i) => `<div class="cap ${esc(k.place ?? 'left')} ${k.tone === 'dark' ? 'dark' : ''}" data-shot="${i}"><h${i ? 2 : 1}>${words(k.line)}</h${i ? 2 : 1}>${k.sub ? `<p>${esc(k.sub)}</p>` : ''}<span class="alt">${esc(k.alt)}</span></div>`).join('\n')}${lamp}
</div></section>
<section class="end" id="end"><h2>${esc(s.end?.title)}</h2>${s.end?.text ? `<p class="lead">${esc(s.end.text)}</p>` : ''}
${(s.details ?? []).length ? `<div class="details">${s.details.map((d, i) => `<article>${d.image ? `<img src="${esc(d.image)}" alt="${esc(d.alt)}" loading="lazy">` : ''}<h3>${esc(d.title)}</h3><p>${esc(d.text)}</p></article>`).join('')}</div>` : ''}
${link}</section>
<footer><span>${esc(s.brand)}</span>${s.footer ? `<span>${esc(s.footer)}</span>` : ''}</footer>`;
}

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const isLocal = h => ['localhost', '127.0.0.1'].includes(h);

function dress(s) {
  const css = (k, v) => v && document.documentElement.style.setProperty(k, v), lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((n, v, i) => n + v * [.2126, .7152, .0722][i], 0);
  const c = s.colors ?? {}, hex = v => /^#[0-9a-f]{6}$/i.test(v ?? '') ? v : null;
  css('--ground', hex(c.ground)); css('--ink', hex(c.ink)); css('--accent', hex(c.accent)); if (hex(c.accent)) css('--on-accent', lum(c.accent) > .2 ? '#101214' : '#fff');
  const f = s.fonts ?? {}, name = x => x?.family?.replace(/[^\w ]/g, '');
  if (name(f.display)) { css('--display', `"${name(f.display)}"`); css('--display-weight', String(f.display.weight ?? 400)); css('--display-size', String(clamp(f.display.size ?? 1, .6, 1.6))); css('--display-track', `${clamp(f.display.track ?? -.02, -.08, .2)}em`); }
  if (name(f.text)) css('--text', `"${name(f.text)}"`);
  const q = [f.display && `${name(f.display)}:wght@${+f.display.weight || 400}`, f.text && `${name(f.text)}:wght@400;500;600`].filter(Boolean).map(x => 'family=' + x.replace(/ /g, '+')).join('&');
  let l = document.getElementById('fonts'); const href = q && `https://fonts.googleapis.com/css2?${q}&display=swap`;
  if (href && l?.getAttribute('href') !== href) { l ??= document.head.appendChild(Object.assign(document.createElement('link'), { id: 'fonts', rel: 'stylesheet' })); l.href = href; }
}

export function start(story) {
  const main = document.querySelector('main'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const s = story; let reel, film, caps, stage, eased = -1, last = 0, seen = true, told = -1, dusk = null; const framed = isLocal(location.hostname) && parent !== window;
  function open() {
    if (!calm) document.documentElement.classList.add('moving'); document.title = s.title || s.brand; main.innerHTML = markup(s); dress(s);
    film = main.querySelector('.film'); stage = main.querySelector('.stage'); caps = [...main.querySelectorAll('.cap')];
    s.look ??= {};
    if (s.switch) {                                      // visitors turn the light: day is the photo, night is the photo relit
      const level = { day: 0, night: s.look.light || .85 }, set = night => { dusk = level[night ? 'night' : 'day']; main.querySelectorAll('.lamp button').forEach((b, i) => b.setAttribute('aria-pressed', !!i === night)); };
      stage.classList.add('lit'); set(s.switch.start !== 'day'); s.look.light = dusk; main.querySelector('.lamp').addEventListener('click', e => { const b = e.target.closest('button'); if (b) set(b.dataset.night === '1'); });
    }
    stage.style.backgroundImage = `url("${s.shots[0].image}")`;
    try { reel = createReel(main.querySelector('canvas'), s.shots.map(x => ({ ...x })), { look: s.look, calm }); } catch (e) { console.error(e); reel = null; }
    if (!reel) document.documentElement.classList.add('plain');
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(film);
  }
  // Scroll to film time: slow while a line is read, quicker through the change of picture.
  const time = y => { const i = Math.floor(y), x = y - i; return i + (x < .6 ? x * .62 / .6 : .62 + .38 * smooth(.6, 1, x) * .5 + .38 * (x - .6) / .4 * .5); };
  let start = 0;
  function frame(now) {
    start ||= now + 450;
    requestAnimationFrame(frame); const dt = Math.min(now - last, 100); last = now; if (!seen || !film) return;
    const n = s.shots.length, room = film.offsetHeight - innerHeight; if (!(room > 0) || !innerWidth) return;     // a hidden pane has no size yet
    const goal = clamp(-film.getBoundingClientRect().top / room) * n;
    eased = eased < 0 || calm ? goal : eased + (goal - eased) * (1 - Math.exp(-dt / 130)); if (Math.abs(goal - eased) < .0004) eased = goal;
    const t = Math.min(time(eased), n - .001);
    if (framed && Math.abs(eased - told) > .002) { told = eased; parent.postMessage({ type: 'studio:at', at: eased / n }, '*'); }
    if (dusk !== null) s.look.light = calm ? dusk : s.look.light + (dusk - s.look.light) * (1 - Math.exp(-dt / 420));
    reel?.draw(t, now); if (!reel) { const i = Math.min(n - 1, Math.round(eased - .25)); const u = `url("${s.shots[Math.max(0, i)].image}")`; if (stage.style.backgroundImage !== u) stage.style.backgroundImage = u; }
    caps.forEach((c, i) => {
      const f = eased - i, end = i === n - 1, a = (i ? smooth(.0, .06, f) : 1) * (end ? 1 : 1 - smooth(.56, .7, f));
      c.style.opacity = a.toFixed(3); c.style.visibility = a > .01 ? 'visible' : 'hidden'; c.style.setProperty('--p', calm ? 1 : i ? smooth(.0, .3, f) : clamp((now - start) / 1500)); c.style.setProperty('--lift', calm ? '0px' : ((end ? 0 : smooth(.52, .72, f)) * -46).toFixed(1) + 'px');
    });
  }
  open(); requestAnimationFrame(frame);
  if (framed) {                                          // on the dashboard's screen the film plays by itself until someone scrolls it
    document.documentElement.style.scrollbarWidth = 'none'; let on = false, y = 0, was = 0, wait = 0;
    const step = now => { if (!on) return; requestAnimationFrame(step); const dt = Math.min(now - was, 60), end = film.offsetHeight - innerHeight; was = now; if (!(end > 0)) return;
      if (y >= end) { if ((wait += dt) > 3500) { y = wait = 0; scrollTo(0, 0); eased = -1; } return; } y += dt * innerHeight / 4600; scrollTo(0, y); };
    const play = () => { if (on || calm) return; on = true; y = scrollY; was = performance.now(); requestAnimationFrame(step); };
    for (const e of ['wheel', 'pointerdown', 'touchstart', 'keydown']) addEventListener(e, () => on = false, { passive: true });
    addEventListener('message', e => { if (e.source === parent && isLocal(new URL(e.origin).hostname) && e.data?.type === 'studio:play') play(); });
    parent.postMessage({ type: 'studio:ready' }, '*');
  }
}

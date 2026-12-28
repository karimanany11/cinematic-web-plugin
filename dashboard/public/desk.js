// A small cinema, in three.js. An editing table stands in front of the screen: the user's photos run as a strip of film
// between two reels, through five stage gates. The finished part of the strip carries pictures, the rest is blank. The chosen
// gate throws its light up at the screen, where screen.js shows what came out of that stage. The camera never moves, so the
// live site can sit on the screen undistorted.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';

const FOV = 28, TAN = Math.tan(FOV / 2 * Math.PI / 180), DESK_Z = 30, WALL_Z = 40;
const W = 19.4, D = 5.5, LEAN = 43 * Math.PI / 180;
const CREAM = '#efe7d3', FACE = '"Barlow Semi Condensed", "Arial Narrow", sans-serif';
const LAMP = { todo: '#47504f', working: '#ffab2e', done: '#6fd98a', blocked: '#ff5a4a' }, SAYS = { todo: 'Waiting', working: 'Working', done: 'Done', blocked: 'Needs you' };
const STEP = 2.1, FIRST = -4.2, ROLL = 7.3, TOP = .95, HUB = -.05;      // gate spacing, first gate, reel centres, height of the strip and of the reels

export async function createDesk(canvas, { stages: NAMES, pick }) {
  await Promise.all([document.fonts.load(`600 40px "Barlow Semi Condensed"`), document.fonts.load(`500 40px "Barlow Semi Condensed"`)]).catch(() => {});
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true });
  gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, 1, 120); scene.background = new THREE.Color('#0b0d0f');

  /* ---------- light: a soft overhead key, a cool rim, and the monitor's own glow ---------- */
  const studio = new THREE.Scene(); studio.background = new THREE.Color('#1a1e20');
  const panel = (w, h, x, y, z, c, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m); };
  panel(9, 3, 0, 8, 3, '#fff1d8', 9); panel(2, 7, -9, 2, 2, '#bcd6ea', 4); panel(2, 7, 9, 3, 1, '#ffdcae', 3); panel(8, 2, 0, 1, 10, '#ffffff', .7);
  const pm = new THREE.PMREMGenerator(gl); scene.environment = pm.fromScene(studio, .03).texture; scene.environmentIntensity = .5;
  const key = new THREE.SpotLight('#ffe3bd', 1050, 0, .5, .95, 2); key.position.set(-7, 15, -DESK_Z + 15); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .02; key.shadow.radius = 5; key.shadow.camera.near = 5; key.shadow.camera.far = 50;
  const glow = new THREE.PointLight('#9dbcff', 34, 0, 2); glow.position.set(0, 1, -DESK_Z - 2);
  const wash = new THREE.SpotLight('#ffd9a6', 900, 0, .95, 1, 2); wash.position.set(-16, 17, -WALL_Z + 6); wash.target.position.set(-3, -2, -WALL_Z - 8);
  scene.add(key, key.target, glow, wash, wash.target);
  for (const k of [-1, 1]) { const foot = new THREE.SpotLight('#ffc890', 250, 0, 1.0, 1, 2); foot.position.set(k * 11, -10, -WALL_Z + 7); foot.target.position.set(k * 15, 2, -WALL_Z); scene.add(foot, foot.target); }

  const mat = (color, rough = .5, metal = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...more });
  const mesh = (g, m, p, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const texture = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.redraw = (...a) => { x.clearRect(0, 0, w, h); draw(x, w, h, ...a); t.needsUpdate = true; }; return t; };
  const grit = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), d = x.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 120 + Math.random() * 60; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();

  /* ---------- room and monitor ---------- */
  const wall = mesh(new THREE.PlaneGeometry(140, 80), mat('#3b4549', .95), scene, 0, 0, -WALL_Z - 5); wall.castShadow = false;
  // Curtains: one cloth on each side. `open` runs from 0 (drawn across the screen) to 1.
  const drape = { open: { value: 0 }, time: { value: 0 }, half: { value: 1 }, edge: { value: 1 }, tall: { value: 1 } };
  const velvet = side => { const m = mat('#6d1518', .86, 0, { side: THREE.DoubleSide, envMapIntensity: .5 }); m.customProgramCacheKey = () => 'velvet' + side; m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uOpen: drape.open, uTime: drape.time, uHalf: drape.half, uEdge: drape.edge, uTall: drape.tall });
    s.vertexShader = 'uniform float uOpen,uTime,uHalf,uEdge,uTall;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', `
      float u=uv.x,drop=1.-uv.y,inner=mix(-.4,uEdge,uOpen*(1.-.06*drop*uOpen)),x0=inner+u*(uHalf-inner),dens=16.+10.*uOpen;
      float sway=sin(uTime*.5+u*5.+drop*2.)*.05*drop+sin(uTime*.9+u*11.)*.02*drop,ph=u*dens+sin(u*9.)*.8+sway*5.,amp=(.42+.3*uOpen)*(.65+.35*drop);
      float slope=cos(ph)*amp*dens/max(uHalf-inner,1.);vec3 objectNormal=normalize(vec3(-slope*${side.toFixed(1)},0.,1.))*${side.toFixed(1)};`).replace('#include <begin_vertex>', `vec3 transformed=vec3(${side.toFixed(1)}*(x0+sway),position.y*uTall,sin(ph)*amp);`); };
    return m; };
  const drapes = [-1, 1].map(k => { const m = mesh(new THREE.PlaneGeometry(1, 1, 220, 24), velvet(k), scene, 0, 0, -WALL_Z + 1.2); m.frustumCulled = false; m.castShadow = false; return m; });
  const monitor = new THREE.Group(); scene.add(monitor);
  const shell = mat('#15181a', .6, .2), brass = mat('#8d6b35', .38, .7);

  /* ---------- desk body ---------- */
  const desk = new THREE.Group(); scene.add(desk);
  const enamel = mat('#4d6775', .62, .05, { bumpMap: grit.clone(), bumpScale: .5 }); enamel.bumpMap.repeat.set(9, 4);
  mesh(new RoundedBoxGeometry(W, D, .7, 4, .12), enamel, desk, 0, 0, -.35);
  const wood = texture(256, 1024, (x, w, h) => { x.fillStyle = '#5d3620'; x.fillRect(0, 0, w, h); for (let i = 0; i < 170; i++) { x.strokeStyle = `rgba(${i % 3 ? '30,14,6' : '150,92,52'},${.08 + Math.random() * .2})`; x.lineWidth = .6 + Math.random() * 2.4; const a = Math.random() * w, b = 7 + Math.random() * 12, q = Math.random() * 6; x.beginPath(); for (let y = 0; y <= h; y += 16) x.lineTo(a + Math.sin(y / 170 + q) * b, y); x.stroke(); } }); wood.redraw();
  const walnut = mat('#ffffff', .45, 0, { map: wood });
  for (const s of [-1, 1]) mesh(new RoundedBoxGeometry(.5, D + .5, 1.5, 4, .14), walnut, desk, s * (W / 2 + .25), 0, -.1);

  /* Lettering, printed on the table as one texture so it stays sharp. */
  const PX = 256, label = (x, t, X, Y, size) => { x.font = `600 ${size * PX}px ${FACE}`; x.textAlign = 'center'; x.fillText(t, (X + W / 2) * PX, (D / 2 - Y) * PX); };
  const print = texture(W * PX, D * PX, x => { x.fillStyle = CREAM; for (let i = 0; i < 5; i++) x.fillRect((FIRST + i * STEP + W / 2 - .012) * PX, (D / 2 + .13) * PX, .024 * PX, .34 * PX); }); print.redraw();
  const ink = mesh(new THREE.PlaneGeometry(W, D), mat('#ffffff', .95, 0, { map: print, transparent: true, envMapIntensity: .3, emissive: '#ffffff', emissiveMap: print, emissiveIntensity: .22 }), desk, 0, 0, .004); ink.castShadow = false;
  for (const X of [-1, 1]) for (const Y of [-1, 1]) { const s = mesh(new THREE.CylinderGeometry(.11, .11, .05, 24), mat('#a9adad', .3, 1), desk, X * (W / 2 - .25), Y * (D / 2 - .25), .02); s.rotation.x = Math.PI / 2; }

  /* ---------- controls ---------- */
  const soft = texture(128, 128, x => { const g = x.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.25, '#fff6'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }); soft.redraw();
  const hits = [], live = [];                              // live: things that ease to a target
  const ease = (get, set) => { const o = { get, set, to: get() }; live.push(o); return o; };
  const hit = (w, h, x, y, ctl) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.1), new THREE.MeshBasicMaterial({ visible: false })); m.position.set(x, y, .4); m.userData.ctl = ctl; desk.add(m); hits.push(m); ctl.at = new THREE.Vector3(x, y + h / 2, .6); return ctl; };

  const keycap = (w, h, x, y, map, color = '#22282a') => {
    const g = new THREE.Group(); g.position.set(x, y, 0); desk.add(g);
    const rim = mat('#15191a', .7, 0, { emissive: '#ffb347', emissiveIntensity: 0 }); mesh(new RoundedBoxGeometry(w + .14, h + .14, .06, 2, .025), rim, g, 0, 0, .01);
    const cap = new THREE.Group(); g.add(cap); cap.position.z = .2; mesh(new RoundedBoxGeometry(w, h, .34, 4, .07), mat(color, .42), cap);
    const face = map ? mesh(new THREE.PlaneGeometry(w - .1, h - .1), new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#fff', emissiveIntensity: .1, color: '#777', roughness: .95, envMapIntensity: .1, transparent: true }), cap, 0, 0, .1735) : null; if (face) face.castShadow = false;
    const push = ease(() => cap.position.z, v => cap.position.z = v); return { cap, face, push, rim, rest: .2 };
  };

  /* ---------- the strip ---------- */
  const FW = 420, FH = 300;
  const strip = n => { const t = texture(FW * n, FH, (x, w, h, pics) => {
    x.fillStyle = pics ? '#15110d' : '#3a2a1a'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      const im = pics?.[i % pics.length], fx = i * FW + 14, fy = 42, fw = FW - 28, fh = FH - 84;
      if (im) { const k = Math.max(fw / im.width, fh / im.height), sw = fw / k, sh = fh / k; x.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, fx, fy, fw, fh); } else { x.fillStyle = pics ? '#2a221a' : '#4d3822'; x.fillRect(fx, fy, fw, fh); }
      x.fillStyle = '#d9cdb5'; for (let k = 0; k < 8; k++) for (const y of [11, FH - 31]) { x.beginPath(); x.roundRect(i * FW + 14 + k * FW / 8, y, 26, 20, 5); x.fill(); }
    } }); t.wrapS = THREE.RepeatWrapping; return t; };
  const filmMat = (map, glowing) => mat('#8a8a8a', .8, 0, { map, envMapIntensity: .2, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: glowing });
  let count = 5; const shown = mesh(new THREE.PlaneGeometry(1, 1.5), filmMat(strip(5), .8), desk, 0, TOP, .1), blank = mesh(new THREE.PlaneGeometry(1, 1.5), filmMat(strip(1), .12), desk, 0, TOP, .098);
  shown.material.map.redraw([]); blank.material.map.redraw(null);
  let slip = 0, creep = false, edgeAt = -ROLL; const edge = ease(() => edgeAt, v => edgeAt = v), run = ease(() => slip, v => slip = v); edge.to = -ROLL;
  const lay = (m, n, a, b) => { const w = Math.max(.001, b - a), t = m.material.map, T = STEP * n; m.scale.x = w; m.position.x = (a + b) / 2; t.repeat.x = w / T; t.offset.x = (a - (FIRST - STEP / 2) + slip * STEP) / T % 1; };
  for (const [x] of [[-5.32], [5.32]]) mesh(new RoundedBoxGeometry(.2, 1.72, .34, 3, .08), mat('#7e888b', .4, .55), desk, x, TOP, .2);

  /* ---------- reels ---------- */
  const alu = mat('#9aa3a5', .5, .3);
  const reel = x => {
    const g = new THREE.Group(); g.position.set(x, HUB, 0); g.scale.set(1.28, 1.28, 1); desk.add(g);
    const pack = mesh(new THREE.CylinderGeometry(1, 1, .2, 72), mat('#241a13', .6, 0), g, 0, 0, .2); pack.rotation.x = Math.PI / 2;
    const sh = new THREE.Shape().absarc(0, 0, 1.4, 0, 2 * Math.PI), N = 5;
    for (let i = 0; i < N; i++) { const a = i / N * 2 * Math.PI, w = .43, h = new THREE.Path(); h.absarc(0, 0, 1.2, a - w, a + w, false); h.absarc(0, 0, .5, a + w * .72, a - w * .72, true); h.closePath(); sh.holes.push(h); }
    const face = mesh(new THREE.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 2, curveSegments: 48 }), alu, g, 0, 0, .34);
    const hub = mesh(new THREE.CylinderGeometry(.24, .27, .2, 40), mat('#932f29', .35, .05), g, 0, 0, .46); hub.rotation.x = Math.PI / 2;
    return { face, pack };
  };
  const reels = [reel(-ROLL), reel(ROLL)];

  /* ---------- gates and stage keys ---------- */
  const chrome = mat('#7e888b', .42, .55);
  const gates = NAMES.map((name, i) => {
    const x = FIRST + i * STEP, g = new THREE.Group(); g.position.set(x, TOP, 0); desk.add(g);
    for (const s of [-1, 1]) { mesh(new RoundedBoxGeometry(.13, 1.86, .3, 3, .05), chrome, g, s * .96, 0, .2); mesh(new RoundedBoxGeometry(2.05, .16, .3, 3, .05), chrome, g, 0, s * .88, .2); }
    const lamp = mat('#47504f', .3, 0, { emissive: '#000', emissiveIntensity: 1.5 }), bulb = mesh(new THREE.SphereGeometry(.15, 24, 16), lamp, g, 0, 1.17, .1);
    const halo = mesh(new THREE.PlaneGeometry(2.3, 2.3), new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }), g, 0, 1.17, .3); halo.castShadow = halo.receiveShadow = false;
    const map = texture(480, 300, (c, w, h, status = 'todo') => { c.fillStyle = CREAM; c.textAlign = 'center'; c.font = `600 88px ${FACE}`; c.fillText(name[0].toUpperCase() + name.slice(1), w / 2, 142, w - 30); c.fillStyle = status === 'todo' ? '#b9c3c4' : LAMP[status]; c.font = `500 62px ${FACE}`; c.fillText(SAYS[status], w / 2, 226); }); map.redraw();
    const k = keycap(1.86, 1.2, x, -1.38, map, '#33424a'), tap = () => pick(name); k.face.material.emissiveIntensity = .75;
    hit(1.95, 1.35, x, -1.38, { tap, cap: k, name }); hit(2, 2.3, x, TOP, { tap, cap: k, name }); return { ...k, name, lamp, halo, map };
  });

  /* ---------- the beam: from the chosen gate to the screen ---------- */
  const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: drape.time, power: { value: 0 }, tint: { value: new THREE.Color('#ffe1b0') } },
    vertexShader: 'attribute vec2 q;varying vec2 v;void main(){v=q;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform float t,power;uniform vec3 tint;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){float x=v.x*2.-1.,edge=smoothstep(1.,.55,abs(x)),rays=.62+.38*n(vec2(x*9.+t*.12,t*.25)),smoke=.55+.45*n(vec2(x*3.+t*.1,v.y*5.-t*.35));
      vec2 g=vec2(x*(4.+v.y*22.),v.y*14.-t*.35);float d=h(floor(g)),mote=smoothstep(.10,.0,length(fract(g)-.5+(d-.5)*.5))*step(.86,d)*(.5+.5*sin(t*2.+d*50.));
      gl_FragColor=vec4(tint*(edge*rays*smoke*mix(.5,.13,v.y)+mote*edge*.55)*power,1.);}` });
  const beamGeo = new THREE.BufferGeometry(); beamGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); beamGeo.setAttribute('q', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2)); beamGeo.setIndex([0, 1, 2, 1, 3, 2]);
  const beam = new THREE.Mesh(beamGeo, beamMat); beam.frustumCulled = false; beam.renderOrder = 5; scene.add(beam);
  let chosen = null, beamX = FIRST; const aim = ease(() => beamX, v => beamX = v), power = ease(() => beamMat.uniforms.power.value, v => beamMat.uniforms.power.value = v), corner = new THREE.Vector3(); let box3 = null;
  function throwBeam() {                                 // the four corners, brought to one depth so the light is a flat trapezium in the picture
    if (!box3) return; const P = beamGeo.attributes.position.array, [l, rr, low] = box3;
    [[beamX - .8, 0], [beamX + .8, 1]].forEach(([x, i]) => { corner.set(x, TOP + .7, .35).applyMatrix4(desk.matrixWorld); const k = -20 / corner.z; P[i * 3] = corner.x * k; P[i * 3 + 1] = corner.y * k; P[i * 3 + 2] = -20; const kk = 20 / WALL_Z; P[(i + 2) * 3] = (i ? rr : l) * kk; P[(i + 2) * 3 + 1] = low * kk; P[(i + 2) * 3 + 2] = -20; }); beamGeo.attributes.position.needsUpdate = true;
  }

  let active = null; const clamp = v => Math.min(1, Math.max(0, v));
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), at = new THREE.Vector3();
  const find = e => { const r = canvas.getBoundingClientRect(); mouse.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(mouse, cam); return ray.intersectObjects(hits)[0]?.object.userData.ctl ?? null; };
  let over = null, tilt = [0, 0]; const lean = [0, 0];
  canvas.addEventListener('pointerdown', e => { const ctl = find(e); if (!ctl || e.button) return; e.preventDefault(); canvas.setPointerCapture(e.pointerId); active = ctl; ctl.cap.push.to = ctl.cap.rest - .11; });
  canvas.addEventListener('pointermove', e => { over = find(e)?.name ?? null; canvas.style.cursor = over ? 'pointer' : 'default'; });
  addEventListener('pointermove', e => { tilt = [e.clientX / innerWidth - .5, e.clientY / innerHeight - .5]; });
  const release = e => { if (!active) return; const ctl = active; active = null; ctl.cap.push.to = ctl.cap.rest; if (e.type === 'pointerup' && find(e)?.name === ctl.name) ctl.tap(); };
  canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release); canvas.addEventListener('pointerleave', () => over = null);

  /* ---------- drawing ---------- */
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, wake = () => {}, light = new THREE.Color('#9dbcff'); let was = 0, party = 0;
  drape.open.value = still ? 1 : 0; const curtain = { to: still ? 1 : 0, v: 0 };
  function tick(now) {
    requestAnimationFrame(tick); if (now - was < 15) return; const gap = Math.min((now - was) / 1000, 1), dt = Math.min(gap, .05); was = now; const t = now / 1000 % 3600; if (!still) drape.time.value = t;
    for (const o of live) { const v = o.get(), d = o.to - v; o.set(Math.abs(d) > .0006 && !still ? v + d * (1 - Math.exp(-dt * (o.slow ?? 20))) : o.to); }
    // The curtain has weight: it starts slowly and settles.
    for (let left = gap; left > 0; left -= .05) { const d = Math.min(left, .05); curtain.v += ((curtain.to - drape.open.value) * 3.2 - curtain.v * 3.4) * d; drape.open.value = Math.min(1.02, drape.open.value + curtain.v * d); } if (still) drape.open.value = 1;
    if (creep && !still) run.to += dt * .22;
    if (!still) { lean[0] += (tilt[0] - lean[0]) * Math.min(1, dt * 4); lean[1] += (tilt[1] - lean[1]) * Math.min(1, dt * 4); } desk.rotation.set(-LEAN + lean[1] * .05, lean[0] * .07, lean[0] * .012); desk.updateMatrixWorld();
    if (party > 0) party -= dt;
    gates.forEach((g, i) => {
      const on = g.status !== 'todo', beat = g.status === 'working' && !still ? .5 + .5 * Math.sin(t * 4.2) : 0, wave = party > 0 ? Math.max(0, Math.sin(t * 9 - i * .9)) : 0, mine = g.name === chosen, hot = g.name === over;
      g.lamp.emissiveIntensity = !on ? 0 : (g.status === 'working' ? .25 + .9 * beat : .7) + wave * 1.2; g.halo.material.opacity = !on ? 0 : (g.status === 'working' ? .1 + .3 * beat : .2) + wave * .4;
      g.rim.emissiveIntensity = (on ? .7 : 0) + (mine ? 1.1 : 0) + (hot ? .5 : 0); g.face.material.emissiveIntensity = mine || hot ? 1.05 : .7; g.rest = mine ? .13 : .2; if (active?.cap !== g) g.push.to = g.rest;
    });
    lay(shown, count, -ROLL, edgeAt); lay(blank, 1, edgeAt, ROLL); throwBeam(); glow.color.lerp(light, Math.min(1, dt * 2.5));
    const part = (edgeAt + ROLL) / (2 * ROLL); reels.forEach(({ face, pack }, i) => { face.rotation.z = -slip * 1.7; const q = .62 + .62 * Math.sqrt(i ? part : 1 - part); pack.scale.set(q, 1, q); });
    gl.render(scene, cam);
  }
  requestAnimationFrame(tick); aim.slow = 6; power.slow = 5; edge.slow = 3; run.slow = 9;

  let tones = [], drawn = '', sig = '', sig0 = 0;
  return {
    layout(w, h, box) {
      gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
      const u = 2 * WALL_Z * TAN / h, mw = box.w * u, mh = box.h * u, cx = (box.x + box.w / 2 - w / 2) * u, cy = (h / 2 - box.y - box.h / 2) * u;
      monitor.children.forEach(m => m.geometry.dispose()); monitor.clear();
      mesh(new RoundedBoxGeometry(mw + .9, mh + .9, .5, 4, .12), shell, monitor, cx, cy, -WALL_Z - .5); mesh(new RoundedBoxGeometry(mw + 1.25, mh + 1.25, .3, 4, .1), brass, monitor, cx, cy, -WALL_Z - .75);
      const half = w * u / 2 + 2, tall = (WALL_Z - 1.2) * TAN * 2 * 1.06; drape.half.value = half; drape.edge.value = Math.max(mw / 2 + .9, half * .4); drape.tall.value = tall;
      box3 = [cx - mw / 2, cx + mw / 2, cy - mh / 2];
      const q = Math.min(w / (W + 1.4), h * .37 / (D * Math.cos(LEAN) + .45)), s = q * 2 * DESK_Z * TAN / h;
      desk.scale.setScalar(s); desk.position.set(0, -DESK_Z * TAN + (D / 2 * Math.cos(LEAN) + .42) * s, -DESK_Z);
      key.target.position.copy(desk.position); glow.position.set(0, desk.position.y + 4.4 * s, -DESK_Z - .5);
      desk.updateMatrixWorld();
    },
    update(stages) {
      const seen = JSON.stringify(NAMES.map(n => stages[n].status));
      if (seen !== sig) {
        sig = seen; let done = 0; while (done < 5 && stages[NAMES[done]].status === 'done') done++;
        if (done === 5 && sig0 && sig0 !== 5) party = 5; sig0 = done; creep = NAMES.some(n => stages[n].status === 'working'); if (!creep) run.to = Math.round(slip);
        edge.to = done === 5 ? ROLL : done || creep ? FIRST + (done - (creep ? 0 : .5)) * STEP : -ROLL + .1;
        for (const g of gates) { g.status = stages[g.name].status; const on = g.status !== 'todo'; g.map.redraw(g.status); g.lamp.color.set(LAMP[g.status]); g.lamp.emissive.set(on ? LAMP[g.status] : '#000'); g.halo.material.color.set(LAMP[g.status]); g.rim.emissive.set(on ? LAMP[g.status] : '#ffb347'); }
      }
    },
    choose(name, on) { chosen = name; aim.to = FIRST + NAMES.indexOf(name) * STEP; power.to = on ? 1 : .25; },
    curtain(open) { curtain.to = open ? 1 : 0; },
    get opened() { return drape.open.value; },
    async photos(list) {                                 // the user's pictures, in order, printed on the strip
      const key = list.join(); if (key === drawn) return; drawn = key;
      const pics = (await Promise.all(list.map(async src => { try { return await createImageBitmap(await (await fetch(src)).blob(), { resizeWidth: 800, resizeQuality: 'high' }); } catch { return null; } }))).filter(Boolean); if (key !== drawn) return;
      count = Math.max(5, pics.length); const old = shown.material.map, t = strip(count); t.redraw(pics); tones = pics.map(im => { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 1, 1); const [a, b, d] = x.getImageData(0, 0, 1, 1).data, k = new THREE.Color().setRGB(a / 255, b / 255, d / 255, THREE.SRGBColorSpace), l = {}; k.getHSL(l); return k.setHSL(l.h, Math.min(1, l.s * 1.5), .62); }); shown.material.map = shown.material.emissiveMap = t; old.dispose();
    },
    play(at, shots) {                                    // follows the film on the screen; the room takes the colour of the picture
      if (!creep) run.to = at * shots; const c = tones[Math.min(tones.length - 1, Math.floor(at * tones.length))]; if (c) light.copy(c);
    },
    // for tests: where a control is on the page
    where(name) { const h = hits.find(m => m.userData.ctl.name === name); if (!h) return null; at.copy(h.position).applyMatrix4(desk.matrixWorld).project(cam); return [(at.x + 1) / 2 * canvas.clientWidth, (1 - at.y) / 2 * canvas.clientHeight]; }
  };
}

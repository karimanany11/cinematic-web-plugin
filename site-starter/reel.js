// Turns still photos into one continuous, scroll-driven camera move. No video needed.
//
//   const reel = createReel(canvas, shots, { look, calm });
//   reel.draw(t, now)      t runs from 0 to shots.length; whole numbers are shot boundaries
//   look: { fog: 0..1, light: 0..1 (0 as photographed, 1 blue night), weather: none|dust|snow|rain, motion: off|calm|bold,
//           grade: none|film|warm|cool|noir, glow: 0..1 (halo around lit things), focus: 0..1 (how soft near things get) }
//
// Each shot describes its photo so near things move more than far ones:
//   image   path                          focus  [x, y] point the camera travels to, 0..1 from the top left
//   space   "room"  depth runs to the focus point (interiors, streets, corridors)
//           "open"  only the ground comes forward, from `horizon` down. Set it where the ground starts: at the foot of a
//                   building, not at the skyline, or straight walls will bend
//           "flat"  no depth (a pattern, a close-up, a graphic)
//   near    up to 3 [x, y, rx, ry] ovals around soft things in front (trees, people, a table), never across a straight wall
//   depth   optional path to a greyscale depth picture, white is near. It replaces space and near.
//   move    in | out | left | right | up | down
//   weather keep the film's snow or rain out of a shot with "none". Rooms have none unless you ask
//   out     how it leaves: through (into `door`) | fog | light | whip | dissolve
//   door    [x, y] the doorway, window or gap that "through" goes into
const CUT = .62;                                         // the part of a shot before its transition begins
const MAX = 2560, NEAR = 3;
const VS = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
const FS = `#version 300 es
precision highp float;
struct Shot{vec2 cover;vec2 anchor;vec2 focus;vec2 pan;float push;float zoom;float soft;int space;float horizon;vec4 near[${NEAR}];int count;bool map;};
uniform sampler2D A,B,DA,DB;uniform Shot a,b;uniform vec2 R,M;uniform float T,X,FOG,LIGHT,GRAIN,WET;uniform float GLOW,LENS;uniform int KIND,SKY,GRADE;uniform vec2 DOOR;out vec4 O;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,k=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);p=mat2(.8,.6,-.6,.8)*p+5.3;for(int i=0;i<5;i++){s+=k*n(p);p=m*p;k*=.5;}return s;}
float depth(Shot s,sampler2D map,vec2 p){
  if(s.map)return texture(map,p).r;
  float d=0.;
  if(s.space==0)d=smoothstep(0.,.78,length((p-s.focus)*vec2(1.,.8)));
  else if(s.space==1)d=.12+smoothstep(s.horizon-.03,1.12,p.y)*.6;
  else return .4;
  for(int i=0;i<s.count;i++){vec2 q=(p-s.near[i].xy)/s.near[i].zw;d=mix(d,max(d,.55),1.-smoothstep(.4,1.7,length(q)));}
  return d;
}
// screen point -> photo point. Two passes let depth be read where the pixel really comes from.
vec2 place(Shot s,sampler2D map,vec2 uv){
  vec2 p=s.anchor+(uv-.5)*s.cover,q=p;
  for(int i=0;i<2;i++){float d=depth(s,map,clamp(q,0.,1.));q=s.focus+(p-s.focus)/(s.zoom*(1.+s.push*(.35+d)))+(s.pan+M)*(d-.25);}
  return q;
}
// A lens: b is the size of the blur as a part of the picture's height. Mip levels keep twelve samples smooth.
vec3 take(sampler2D t,vec2 p,float b){
  if(b<.0012)return texture(t,p).rgb;
  vec2 z=vec2(textureSize(t,0));float lod=max(0.,log2(b*z.y*.42)),turn=h(gl_FragCoord.xy)*6.283;vec4 s=vec4(0.);
  for(int i=0;i<12;i++){float k=float(i)+.5,g=turn+k*2.39996;vec3 c=textureLod(t,p+vec2(cos(g)*z.y/z.x,sin(g))*sqrt(k/12.)*b,lod).rgb;float w=1.+4.*smoothstep(.6,1.,dot(c,vec3(.33)));s+=vec4(c*w,w);}
  return s.rgb/s.a;
}
vec3 smear(sampler2D t,vec2 p,float w){vec3 c=vec3(0.);float j=h(gl_FragCoord.xy);for(int i=0;i<14;i++)c+=textureLod(t,p+vec2((float(i)+j)/14.-.5,0.)*w,1.5).rgb;return c/14.;}
float lens(Shot s,sampler2D map,vec2 p){return s.soft*.022+LENS*.010*smoothstep(.42,.95,depth(s,map,clamp(p,0.,1.)));}
void main(){
  vec2 uv=gl_FragCoord.xy/R;uv.y=1.-uv.y;float asp=R.x/R.y;vec2 sp=vec2(uv.x*asp,uv.y);
  float tt=T*.05,x=X;vec2 pa=place(a,DA,uv);vec3 c;
  if(x>0.&&KIND==4){                                       // whip: one fast pan carries both pictures
    float e=x*x*x*(x*(6.*x-15.)+10.),v=30.*x*x*(1.-x)*(1.-x),slide=e*1.25;vec2 qa=uv+vec2(slide,0.),qb=uv+vec2(slide-1.25,0.);
    c=mix(smear(A,place(a,DA,qa),v*.16),smear(B,place(b,DB,qb),v*.16),smoothstep(.42,.58,e));
  }else c=take(A,pa,lens(a,DA,pa));
  float drift=fbm(sp*1.7+vec2(tt*1.5,-tt)+fbm(sp*1.2-tt)*1.4);
  // Fog takes the colour of the place: the average of both photos, lifted towards white.
  vec3 mean=mix(textureLod(A,vec2(.5),12.).rgb,textureLod(B,vec2(.5),12.).rgb,smoothstep(.3,.7,x));
  vec3 haze=mix(mix(mean,vec3(dot(mean,vec3(.33))),.25)*.75+.24,vec3(.24,.29,.40),LIGHT);
  if(x>0.){
    vec2 pb=place(b,DB,uv);vec3 e=KIND==4?c:take(B,pb,lens(b,DB,pb));
    if(KIND==4){}else if(KIND==0){                                          // through a doorway: it widens around us until we are inside
      vec2 door=((DOOR-a.focus)*a.zoom+a.focus-a.anchor)/a.cover+.5;
      vec2 q=(uv-door)*vec2(asp,1.);float r=length(q*vec2(1.25,.9)),edge=x*x*2.3*max(asp,1.);
      float m=1.-smoothstep(edge*.55,edge+.02,r+(drift-.5)*.10*x);
      float rim=smoothstep(edge*.45,edge*.8,r)*(1.-smoothstep(edge*.8,edge*1.25+.03,r));
      c=mix(c,e,m)+vec3(1.,.86,.66)*rim*.34*sin(3.1416*x);
    }else if(KIND==1){                                    // fog closes, the picture changes inside it, fog opens
      float s=smoothstep(0.,.46,x)*(1.-smoothstep(.54,1.,x));
      c=mix(c,e,smoothstep(.44,.56,x));
      float front=1.12-s*1.5,f=max(smoothstep(front,front+.42,uv.y+(drift-.5)*.8),s*s*.84);
      c=mix(c,haze*(.82+.36*drift),clamp(f,0.,1.)*smoothstep(0.,.14,s));
    }else if(KIND==2){                                    // light floods in and settles
      float s=sin(3.1416*x);c=mix(c,e,smoothstep(.36,.64,x));
      vec2 q=(uv-DOOR)*vec2(asp,1.);float g=s*s*(.22+.6*exp(-dot(q,q)*3.));
      c=1.-(1.-min(c,1.))*(1.-clamp(mix(vec3(1.,.9,.74),vec3(.7,.8,1.),LIGHT*.6)*g,0.,1.));c=mix(c,vec3(1.,.965,.91),pow(s,5.)*.7);
    }else{float m=smoothstep(0.,1.,clamp(x*1.7-.35-(dot(c,vec3(.33))-.5)*.5+(drift-.5)*.3,0.,1.));c=mix(c,e,m);}
  }
  // halation: lit windows, lamps and sky bleed a little into the dark around them
  if(GLOW>0.){vec3 g=vec3(0.);for(int i=0;i<6;i++){float k=float(i)*1.0472+h(gl_FragCoord.xy)*1.0472;vec2 o=vec2(cos(k),sin(k)*R.x/R.y)*.022;vec2 q=place(a,DA,uv+o);vec3 s=textureLod(A,q,4.).rgb;if(x>0.)s=mix(s,textureLod(B,place(b,DB,uv+o),4.).rgb,smoothstep(.3,.7,x));g+=max(s-.52,0.);}c+=g/6.*vec3(1.25,.95,.7)*GLOW*1.5;}
  // standing mist along the ground
  float low=smoothstep(1.06-FOG*.75,1.32-FOG*.5,uv.y+(drift-.5)*.42)*smoothstep(0.,.12,FOG);
  c=mix(c,haze*(.86+.28*drift),low*.8+FOG*FOG*smoothstep(.45,.8,drift)*.35);
  // light: day is left as photographed, night is darker, cooler, with highlights kept warm
  // lit things keep their own colour: they are warm and bright, or nearly white
  vec3 k=clamp(c,0.,1.);float l=dot(k,vec3(.299,.587,.114)),lit=max(smoothstep(.34,.80,max(k.r,k.g))*smoothstep(.06,.30,k.r-k.b),smoothstep(.78,.97,l)*.7);
  vec3 night=mix(mix(vec3(l),k,.82)*vec3(.50,.60,.86)*(.42+.75*l),k*vec3(1.,.94,.84),lit);
  c=mix(c,night,LIGHT);
    if(GRADE>0){float g=dot(c,vec3(.299,.587,.114));
    if(GRADE==1){c=mix(vec3(g),c,.94);c+=mix(vec3(-.012,.008,.028),vec3(.030,.008,-.028),smoothstep(.12,.72,g));c=mix(c,c*c*(3.-2.*c),.35);}
    if(GRADE==2)c=mix(c,c*vec3(1.10,1.,.84)+vec3(.018,.006,0.),.8);
    if(GRADE==3)c=mix(mix(vec3(g),c,.8),c*vec3(.86,.98,1.14),.8);
    if(GRADE==4){c=vec3(g)*vec3(1.02,1.,.97);c=mix(c,c*c*(3.-2.*c),.8);}}
  vec3 dry=c;if(SKY==1)for(int i=0;i<3;i++){float k=float(i)+1.;vec2 g=sp*(5.+k*3.)+vec2(tt*k*1.6,-tt*(3.+k));vec2 id=floor(g),f=fract(g)-.5;float r=h(id+k*7.);vec2 o=(vec2(h(id+3.),h(id+9.))-.5)*.7;c+=vec3(1.,.86,.62)*smoothstep(.05,.0,length(f-o))*step(.72,r)*(.35+.35*sin(T*1.2+r*40.))*.55;}
  if(SKY==2)for(int i=0;i<4;i++){float k=float(i)+1.;vec2 g=sp*(3.5+k*3.)+vec2(sin(T*.35+k)*.5+tt*k,-T*(.55+.12*k));vec2 id=floor(g),f=fract(g)-.5;vec2 o=(vec2(h(id+k),h(id+k+5.))-.5)*.7;c=mix(c,vec3(.95,.97,1.),smoothstep(.11,.02,length(f-o))*step(.45,h(id+k*3.))*(.85-.12*k));}
  if(SKY==3)for(int i=0;i<3;i++){float k=float(i)+1.;vec2 g=vec2(sp.x*(26.+k*14.)+sp.y*3.,sp.y*(1.6+k*.5)-T*(4.5+k));g.y=-g.y+2.*sp.y*(1.6+k*.5);vec2 id=floor(g);float r=h(id+k*5.);c+=vec3(.7,.8,.95)*smoothstep(.14,0.,abs(fract(g.x)-.5))*smoothstep(0.,.5,fract(g.y))*smoothstep(1.,.6,fract(g.y))*step(.86,r)*.17;}
  c=mix(dry,c,WET);vec2 v=uv-.5;c*=1.-dot(v,v)*.42;c+=(h(uv*R+fract(T)*91.)-.5)*GRAIN;
  O=vec4(c,1.);
}`;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const MOVES = { in: [1, 0, 0], out: [-1, 0, 0], left: [.25, 1, 0], right: [.25, -1, 0], up: [.25, 0, 1], down: [.25, 0, -1] };
const KINDS = { through: 0, fog: 1, light: 2, dissolve: 3, whip: 4 }, GRADES = { none: 0, film: 1, warm: 2, cool: 3, noir: 4 }, SPACES = { room: 0, open: 1, flat: 2 }, SKIES = { none: 0, dust: 1, snow: 2, rain: 3 };

export function createReel(canvas, shots, { look = {}, calm = false } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const build = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, build(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, build(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  gl.useProgram(pr); const loc = {}, U = n => loc[n] ??= gl.getUniformLocation(pr, n);
  gl.uniform1i(U('A'), 0); gl.uniform1i(U('B'), 1); gl.uniform1i(U('DA'), 2); gl.uniform1i(U('DB'), 3);

  const pics = shots.map(() => null), wanted = new Set();
  function texture(src, w, h) {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8 && gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  const blank = texture(new Uint8Array([20, 22, 26, 255]), 1, 1);
  async function picture(src) {
    const im = new Image(); im.src = src; await im.decode();
    const k = Math.min(1, Math.min(MAX, gl.getParameter(gl.MAX_TEXTURE_SIZE)) / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, 0, 0, w, h);
    return { tex: texture(c, w, h), ratio: w / h };
  }
  function want(i) {
    if (i < 0 || i >= shots.length || wanted.has(i)) return; wanted.add(i);
    Promise.all([picture(shots[i].image), shots[i].depth ? picture(shots[i].depth) : null])
      .then(([p, d]) => { pics[i] = { ...p, depth: d?.tex }; api.onload?.(i); }, () => console.error('Could not load', shots[i].image));
  }

  const api = { onload: null, ready: i => !!pics[i], draw };
  const mouse = [0, 0];
  if (!calm && matchMedia('(hover:hover)').matches) addEventListener('pointermove', e => { mouse[0] = e.clientX / innerWidth - .5; mouse[1] = e.clientY / innerHeight - .5; });
  const lean = [0, 0];
  want(0); want(1);

  function fill(name, i, p, life, soft) {                      // life: 0 as the shot appears, 1 as it has gone
    const s = shots[i], pic = pics[i], ratio = pic?.ratio ?? 1.78, view = canvas.width / canvas.height;
    const focus = s.focus ?? [.5, .5], power = calm || look.motion === 'off' ? 0 : look.motion === 'bold' ? 1.6 : 1, [z, px, py] = MOVES[s.move ?? 'in'] ?? MOVES.in;
    const cover = view > ratio ? [1, ratio / view] : [view / ratio, 1];
    const push = z > 0 ? .34 * life * z * power : .34 * (1 - life) * power, spread = .05 * power, zoom = 1.04 + Math.abs(px || py) * .10 * Math.min(power, 1.2) + p;
    // Keep the window inside the photo, as near to the point of interest as it will go.
    const half = cover.map(c => c / 2), anchor = focus.map((f, k) => clamp(s.center?.[k] ?? (cover[k] < .999 ? f : .5), half[k], 1 - half[k]));
    const set = (k, fn, ...v) => gl['uniform' + fn](U(`${name}.${k}`), ...v);
    set('cover', '2f', ...cover); set('anchor', '2f', ...anchor); set('focus', '2f', ...focus); set('pan', '2f', px * spread * (life - .5) * 2, py * spread * (life - .5) * 2);
    set('push', '1f', push); set('soft', '1f', soft); set('zoom', '1f', zoom); set('space', '1i', SPACES[s.space] ?? 1); set('horizon', '1f', s.horizon ?? .5); set('map', '1i', pic?.depth ? 1 : 0);
    const near = (s.near ?? []).slice(0, NEAR); set('count', '1i', near.length); near.forEach((o, k) => gl.uniform4f(U(`${name}.near[${k}]`), ...o));
  }
  let born = 0;
  function draw(t, now) {
    if (pics[0] && !born) born = now; const opening = born ? 1 - smooth((now - born) / 1900) : 1;      // the first picture is pulled into focus
    const dpr = Math.min(devicePixelRatio || 1, innerWidth < 820 ? 1.5 : 1.75), W = Math.round(canvas.clientWidth * dpr), H = Math.round(canvas.clientHeight * dpr), cap = Math.min(1, 2200 / W);
    const w = Math.max(1, Math.round(W * cap)), h = Math.max(1, Math.round(H * cap)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    t = clamp(t, 0, shots.length - 1e-4); const i = Math.floor(t), f = t - i, last = i === shots.length - 1; want(i); want(i + 1); want(i + 2);
    let x = last ? 0 : clamp((f - CUT) / (1 - CUT)); if (!pics[i + 1]) x = 0;
    const kind = calm || look.motion === 'off' ? 3 : KINDS[shots[i].out ?? 'fog'] ?? 1;
    // A shot is on screen from the start of the previous transition to the end of its own.
    const life = (f + (i ? 1 - CUT : 0)) / (1 + (i ? 1 - CUT : 0)), dive = kind === 0 ? 2.6 * x * x : 0;
    const A = shots[i], door = A.door ?? A.focus ?? [.5, .5], held = A.focus; if (kind === 0 && A.door && x > 0) A.focus = (held ?? [.5, .5]).map((v, k) => v + (door[k] - v) * smooth(x * 2));
    const rack = calm || look.motion === 'off' ? 0 : 1, away = kind === 3 ? 1 : kind === 0 ? .55 : 0;
    fill('a', i, dive, life, rack * (away * smooth(x * 1.4) + (i ? 0 : opening))); A.focus = held; if (held === undefined) delete A.focus;
    if (!last) fill('b', i + 1, kind === 0 ? .22 * (1 - x) ** 2 : 0, x * (1 - CUT) / (2 - CUT), rack * (kind === 4 ? 0 : kind === 0 ? .4 : 1) * (1 - smooth((x - .35) / .65)));
    const bind = (n, tex) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, tex ?? blank); };
    bind(0, pics[i]?.tex); bind(1, pics[i + 1]?.tex); bind(2, pics[i]?.depth); bind(3, pics[i + 1]?.depth);
    for (const k of [0, 1]) lean[k] += (mouse[k] - lean[k]) * .05;
    const still = calm || look.motion === 'off';
    gl.uniform2f(U('R'), w, h); gl.uniform2f(U('M'), still ? 0 : lean[0] * .018, still ? 0 : lean[1] * .012); gl.uniform1f(U('T'), still ? 20 : now / 1000 % 3600); gl.uniform1f(U('X'), x); gl.uniform1i(U('KIND'), kind); gl.uniform2f(U('DOOR'), ...door);
    gl.uniform1f(U('FOG'), clamp(look.fog ?? .2)); gl.uniform1f(U('LIGHT'), clamp(look.light ?? 0)); const wet = s => (s?.weather ?? (s?.space === 'room' && look.weather !== 'dust' ? 'none' : '')) === 'none' ? 0 : 1, w0 = wet(shots[i]); gl.uniform1f(U('WET'), w0 + ((last ? w0 : wet(shots[i + 1])) - w0) * smooth((x - .35) / .3));
    gl.uniform1i(U('SKY'), still && look.weather !== 'none' ? 0 : SKIES[look.weather] ?? 0); gl.uniform1i(U('GRADE'), GRADES[look.grade] ?? 0); gl.uniform1f(U('GLOW'), clamp(look.glow ?? .35)); gl.uniform1f(U('LENS'), clamp(look.focus ?? .4)); gl.uniform1f(U('GRAIN'), .035);
    gl.drawArrays(gl.TRIANGLES, 0, 3); return !!pics[i];
  }
  return api;
}

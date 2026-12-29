import type { Loop } from './loop';
import { isWide } from './loop';
import { channels, type Palette } from './palette';

/** The parts of the page, in the order of the shader's `sky`. Each names its own in `data-field`. */
const SKIES = ['letter', 'help', 'aid', 'road', 'columns', 'regions', 'black', 'next', 'notes', 'wide'] as const;
export type SkyName = (typeof SKIES)[number];

/**
 * The night behind the page: two slow glows with folds of light in them, at the edges of the window. It
 * never gets brighter than --bw-glow, and behind text it stays darker, so the words keep their contrast.
 */
const NIGHT = `precision highp float;
uniform vec2 size, lean; uniform float t, a, b, k; uniform vec3 night, indigo, violet, glow;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float v=0.,w=.5; for(int i=0;i<3;i++){ v+=w*noise(p); p=p*2.03+vec2(17.1,9.2); w*=.5; } return v; }
// Two glows for each part of the page: place, size, strength. They keep to the edges, not the middle.
void sky(float s, out vec4 g, out vec4 h){
  if(s<.5)      { g=vec4(.98,.34,.50,1.);  h=vec4(-.02,.00,.34,.60); }
  else if(s<1.5){ g=vec4(-.04,.62,.46,.80); h=vec4(1.04,.20,.40,.62); }
  else if(s<2.5){ g=vec4(1.06,.72,.42,.58); h=vec4(-.06,.12,.36,.46); }
  else if(s<3.5){ g=vec4(-.02,.30,.44,.74); h=vec4(1.02,.72,.42,.74); }
  else if(s<4.5){ g=vec4(1.05,.10,.42,.60); h=vec4(-.05,.90,.34,.42); }
  else if(s<5.5){ g=vec4(-.05,.36,.44,.72); h=vec4(1.05,.80,.44,.72); }
  else if(s<6.5){ g=vec4(1.1,.5,.3,0.); h=vec4(-.1,.5,.3,0.); } // the letter speaks: no violet at all
  else if(s<7.5){ g=vec4(.50,-.06,.60,.90); h=vec4(1.04,.60,.36,.40); }
  else if(s<8.5){ g=vec4(.02,-.10,.40,.34); h=vec4(1.0,1.1,.36,.26); }
  else          { g=vec4(.5,1.0,.85,.34); h=vec4(.5,-.2,.5,.1); }  // far behind the wide land
}
float pool(vec2 p, vec4 g){ float d=length(p-g.xy)/g.z; return g.w*exp(-d*d*2.4); }
void main(){
  vec2 uv=gl_FragCoord.xy/size; float tall=min(size.y/size.x,1.6);
  vec2 q=vec2(uv.x,(uv.y-.5)*tall+.5);
  float s=t*.05;
  vec2 warp=vec2(fbm(q*1.6+vec2(s,-s*.6)),fbm(q*1.6+vec2(5.2-s*.7,1.3+s)))-.5;
  vec4 g0,h0,g1,h1; sky(a,g0,h0); sky(b,g1,h1);
  vec4 g=mix(g0,g1,k),h=mix(h0,h1,k);
  g.y=(g.y-.5)*tall+.5; h.y=(h.y-.5)*tall+.5;
  g.xy+=vec2(sin(t*.13),cos(t*.1))*.05+lean*vec2(.05,.04); h.xy+=vec2(cos(t*.09),sin(t*.12))*.05-lean*.03;
  vec2 w=q+warp*.46;
  float light=pool(w,g)+pool(w,h);
  float fold=fbm(vec2(w.x*2.4+warp.y*2.,w.y*6.-s*3.)+warp*3.);
  light=clamp(light*(.42+.9*smoothstep(.22,.84,fold)),0.,1.);
  vec3 c=mix(night,indigo,smoothstep(0.,.26,light)); c=mix(c,violet,smoothstep(.2,.62,light)); c=mix(c,glow,smoothstep(.58,1.,light));
  gl_FragColor=vec4(c,1.);
}`;

const GRAIN = 128;

/** One small tile of film grain, made here and repeated: no download, and no work per frame. */
function grainTile(size: number, paint: (value: number) => [number, number, number, number]): string {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(size, size);
  for (let i = 0; i < size * size; i++) image.data.set(paint(Math.random() + Math.random() + Math.random() - 1.5), i * 4);
  context.putImageData(image, 0, 0);
  return `url(${canvas.toDataURL()})`;
}

export function startGrain(palette: Palette) {
  const grain = document.querySelector<HTMLElement>('.bw-field-grain');
  if (!grain) return;
  const ratio = Math.min(3, window.devicePixelRatio || 1);
  const cell = Math.max(1, Math.round((isWide() ? 1.35 : 1) * ratio));
  const [dark, light] = [channels(palette.night), channels(palette.speck)];
  grain.style.backgroundImage = grainTile(GRAIN, (v) => (v < 0 ? [...dark, Math.min(210, -v * 200)] : [...light, v * 24]));
  grain.style.backgroundSize = `${(GRAIN * cell) / ratio}px`;
}

export function startField({ now, each, onLayout }: Loop, palette: Palette) {
  const canvas = document.querySelector<HTMLCanvasElement>('.bw-field canvas');
  const gl = canvas?.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!canvas || !gl) return; // The still field in CSS stays.

  const sections = [...document.querySelectorAll<HTMLElement>('[data-field]')];
  let marks: Array<{ top: number; sky: number }> = [];
  onLayout(() => {
    marks = sections.map((section) => ({
      top: section.getBoundingClientRect().top + window.scrollY,
      sky: Math.max(0, SKIES.indexOf(section.dataset.field as SkyName)),
    }));
  });

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }'));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, NIGHT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const uniforms = { size: at('size'), t: at('t'), a: at('a'), b: at('b'), k: at('k'), lean: at('lean') };
  const colour = (name: string, hex: string) => gl.uniform3f(at(name), ...(channels(hex).map((c) => c / 255) as [number, number, number]));
  colour('night', palette.night);
  colour('indigo', palette.indigo);
  colour('violet', palette.violet);
  colour('glow', palette.glow);

  let drawn = '';
  onLayout(() => {
    // The light is soft, so one drawn pixel can cover eight. The grain is sharp, and lies on top.
    const width = Math.ceil(canvas.clientWidth / 8);
    const height = Math.ceil(canvas.clientHeight / 8);
    if (width === canvas.width && height === canvas.height) return;
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
    drawn = '';
  });

  let waited = 0;
  each((seconds) => {
    waited += seconds;
    // About 30 frames a second is enough, and a third of that while everything else moves.
    if (waited < (now.scrolling ? 1 / 10 : 1 / 32) / now.detail) return true;
    waited = 0;
    const middle = now.y + now.height * 0.55;
    const index = Math.max(0, marks.filter(({ top }) => top <= middle).length - 1);
    const here = marks[index];
    const next = marks[index + 1];
    if (!here) return false;
    const near = next ? Math.max(0, 1 - (next.top - middle) / (now.height * 0.5)) : 0;
    const k = near * near * (3 - 2 * near);
    const state = [here.sky, next?.sky, k.toFixed(3), now.time.toFixed(2), now.pointerX.toFixed(2), now.pointerY.toFixed(2)].join();
    if (state === drawn) return false;
    drawn = state;
    gl.uniform2f(uniforms.size, canvas.width, canvas.height);
    gl.uniform2f(uniforms.lean, now.pointerX, -now.pointerY);
    gl.uniform1f(uniforms.t, now.time + 20);
    gl.uniform1f(uniforms.a, here.sky);
    gl.uniform1f(uniforms.b, next?.sky ?? here.sky);
    gl.uniform1f(uniforms.k, k);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    canvas.dataset.live = '';
    return true;
  });
}

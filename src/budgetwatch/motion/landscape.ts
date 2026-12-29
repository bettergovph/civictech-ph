import { FAR, FORK, forkRoad, PATHS } from '../art/land';
import { channels, type Palette } from './palette';

/**
 * The same picture as art/land.js, drawn by the graphics chip. That file is the original: it draws the
 * finished picture where nothing moves. While the reader scrolls, thousands of lines change on every
 * frame, which would keep a browser too busy.
 */

/** A part of the picture that stays dark, because words stand there: its box, and how wide its soft edge is. */
export interface Shade {
  x: number;
  y: number;
  width: number;
  height: number;
  soft: number;
}

const TURN = 2 * Math.PI;
const WAVES = 6;
/** The net's curves are made of straight pieces, this many pixels long. Longer ones show corners. */
const PIECE = 13;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const COMMON = `#version 300 es
precision highp float;
uniform vec2 size, centre; uniform float scale, tilt, bow, rise; uniform vec3 waves[${WAVES}];
float hill(vec2 p){
  float h=0.;
  for(int i=0;i<${WAVES};i++){ vec3 w=waves[i]; if(w.y==0.) break;
    h+=w.y*(sin(p.x*w.x+w.z+1.1*sin(p.y*w.x*.7))+sin(p.y*w.x*1.25+w.z*2.+.9*sin(p.x*w.x*.8))); }
  return h;
}
// From the ground to the picture, in pixels. z says how near it is.
vec3 place(vec2 p){
  float v=p.y*scale, near=1./max(.3,1.-v*bow);
  return vec3(centre.x+p.x*scale*near, centre.y+(v*tilt-hill(p)*scale*min(1.,near*near*1.3))*near, near);
}
vec4 onScreen(vec2 p){ return vec4(p.x/size.x*2.-1., 1.-p.y/size.y*2., 0., 1.); }
`;

/*
 * Every line is a narrow band with soft edges, one screen pixel wider than the line. Smoothing by the
 * browser (antialias) looks the same, but costs several times as much on a screen-wide canvas.
 */

/** The net: line number gl_InstanceID, two corners for each point of it. No data to send. */
const NET = `${COMMON}
uniform float gap, first, from, to, points, strength, sharp; uniform bool across;
out float light, away, half_;
void main(){
  float a=first+float(gl_InstanceID)*gap, share=float(gl_VertexID/2)/points, b=mix(from,to,share);
  // A line across is only as long as the window is wide where it lies.
  if(across) b=(share-.5)*(size.x+48.)*max(.3,1.-a*scale*bow)/scale;
  vec2 p=across?vec2(b,a):vec2(a,b);
  vec2 at=place(p).xy;
  float side=float(gl_VertexID%2)*2.-1.;
  float depth=mix(1., pow(clamp(1.15+p.y*scale/size.y*.52,0.,1.),1.4)*1.15+.05, rise);
  half_=(across?mix(.6,1.,clamp(depth,0.,1.)):.6)*sharp*.5;
  away=side*(half_+1.);
  // The lines of the net run nearly level or nearly upright, so their width can too.
  gl_Position=onScreen(at+(across?vec2(0.,away):vec2(away,0.))/sharp);
  light=across?strength*.5*depth:strength*.2;
}`;

/** Lines with a width: each piece from p to q is two triangles. They lie on the land or flat on the picture. */
const LINES = `${COMMON}
layout(location=0) in vec4 ends; layout(location=1) in vec3 corner;
uniform vec4 lie; uniform float unit, top, wide, shift, strength, sharp; uniform bool flatly;
out float light, along, away, half_;
void main(){
  vec3 a, b;
  if(flatly){ a=vec3(lie.xy+ends.xy*lie.zw,1.); b=vec3(lie.xy+ends.zw*lie.zw,1.); }
  else { a=place(ends.xy*unit); b=place(ends.zw*unit); a.y+=shift*a.z; b.y+=shift*b.z; }
  vec2 way=b.xy-a.xy; float d=length(way); way=d>0.?way/d:vec2(1.,0.);
  vec3 at=mix(a,b,corner.y);
  half_=wide*sharp*.5;
  away=corner.z*(half_+1.);
  gl_Position=onScreen(at.xy+vec2(-way.y,way.x)*away/sharp+way*(corner.y*2.-1.)*wide*.3);
  along=corner.x+corner.y*length(ends.zw-ends.xy);
  float y=mix(ends.y,ends.w,corner.y)*unit;
  light=flatly?1.:(1.-y*scale*bow>.42&&y>top)?strength*mix(.2,.5,smoothstep(.56,.68,at.z)):-9.;
}`;

/** The picture fades at its upper and lower edge, and behind the words. */
const paint = (dashed: boolean) => `#version 300 es
precision highp float;
uniform vec2 size; uniform float sharp; uniform vec3 color; uniform vec4 words[2]; uniform vec2 soft;
in float light, away, half_; ${dashed ? 'in float along; uniform vec3 dash;' : ''}
out vec4 pixel;
float shade(vec4 box, vec2 p, float edge){ return 1.-.94*(1.-smoothstep(0.,edge,length(max(abs(p-box.xy)-box.zw,0.)))); }
void main(){
  if(light<=0.) discard;
  ${dashed ? 'if(dash.y>0.&&mod(along*dash.z,dash.x+dash.y)>dash.x) discard;' : ''}
  vec2 p=vec2(gl_FragCoord.x, size.y*sharp-gl_FragCoord.y)/sharp;
  float edge=min(p.y,size.y-p.y)/size.y;
  float cover=clamp(half_+.5-abs(away),0.,1.);
  if(half_<.5) cover=clamp(1.-abs(away),0.,1.)*half_*2.;
  float a=clamp(light,0.,1.)*cover*smoothstep(0.,.16,edge)*shade(words[0],p,soft.x)*shade(words[1],p,soft.y);
  pixel=vec4(color,1.)*a;
}`;

type Line = ReadonlyArray<{ x: number; y: number; hidden?: boolean }>;

/** Two triangles for each piece of each line. */
function pieces(lines: readonly Line[]): Float32Array {
  const out: number[] = [];
  for (const line of lines) {
    let along = 0;
    for (let i = 1; i < line.length; i++) {
      const [p, q] = [line[i - 1], line[i]];
      if (!p.hidden && !q.hidden) for (const [end, side] of [[0, -1], [1, -1], [0, 1], [0, 1], [1, -1], [1, 1]]) out.push(p.x, p.y, q.x, q.y, along, end, side);
      along += Math.hypot(q.x - p.x, q.y - p.y);
    }
  }
  return new Float32Array(out);
}

function pathLine({ angle, away, bends }: (typeof PATHS)[number]): Line {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return Array.from({ length: 326 }, (_, i) => {
    const t = -2.6 + i * 0.016;
    let off = away;
    for (const [length, wide, shift] of bends) off += wide * Math.sin((t / length) * TURN + shift);
    return { x: t * c - off * s, y: t * s + off * c };
  });
}

export interface Landscape {
  /** True where the processor has to do the work of a graphics chip. */
  slow: boolean;
  resize(width: number, height: number, sharp: number): void;
  /** `sparse` leaves out every other line of the net, for computers that cannot keep up. */
  draw(out: number, words: readonly Shade[], sparse?: boolean): void;
}

/** Returns null where the browser cannot do this. */
export function createLandscape(canvas: HTMLCanvasElement, palette: Palette): Landscape | null {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const build = (vertex: string, fragment: string) => {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    const places = new Map<string, WebGLUniformLocation | null>();
    const at = (name: string) => {
      if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
      return places.get(name)!;
    };
    return { program, at };
  };
  const net = build(NET, paint(false));
  const line = build(LINES, paint(true));
  if (!net || !line) return null;

  const shape = () => {
    const array = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16);
    let count = 0;
    return {
      set(lines: readonly Line[]) {
        const data = pieces(lines);
        count = data.length / 7;
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      },
      draw() {
        gl.bindVertexArray(array);
        gl.drawArrays(gl.TRIANGLES, 0, count);
      },
    };
  };
  const empty = gl.createVertexArray();
  const [hospital, edges, dashes, trails, roads] = [shape(), shape(), shape(), shape(), shape()];
  hospital.set(FORK.map((points) => points.map(([x, y]) => ({ x, y }))));
  trails.set(PATHS.filter(({ road }) => !road).map(pathLine));
  roads.set(PATHS.filter(({ road }) => road).map(pathLine));
  let roadWidth = 0;

  const rgb = (hex: string) => channels(hex).map((c) => c / 255) as [number, number, number];
  const [icy, ground] = [rgb(palette.icy), rgb(palette.ground)];
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  let [width, height, sharp] = [1, 1, 1];

  const names = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = String(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER));

  return {
    slow: /swiftshader|llvmpipe|softpipe|basic render|software/i.test(renderer),
    resize(w, h, ratio) {
      [width, height, sharp] = [w, h, ratio];
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    draw(out, words, sparse = false) {
      const start = height / 620;
      const scale = start * FAR ** -out;
      const rise = smooth(out);
      const tilt = mix(0.95, 0.5, smooth(out * 1.3));
      const bow = mix(0, 0.62 / height, rise);
      const waves = new Float32Array(WAVES * 3);
      let n = 0;
      for (let k = -1; k < 14 && n < WAVES; k++) {
        const length = 90 * 2 ** k;
        const seen = length * scale;
        const share = smooth((seen - 120) / 160) * smooth((1100 - seen) / 500);
        if (share > 0.01) waves.set([TURN / length, length * mix(0.03, 0.05, rise) * share, k * 1.7], n++ * 3);
      }
      const boxes = new Float32Array(8);
      words.forEach(({ x, y, width: w, height: h }, i) => boxes.set([x + w / 2, y + h / 2, w / 2, h / 2], i * 4));
      const use = ({ program, at }: NonNullable<typeof net>, color: [number, number, number]) => {
        gl.useProgram(program);
        gl.uniform2f(at('size'), width, height);
        gl.uniform2f(at('centre'), width / 2, height * mix(0.5, 0.56, rise));
        gl.uniform1f(at('scale'), scale);
        gl.uniform1f(at('tilt'), tilt);
        gl.uniform1f(at('bow'), bow);
        gl.uniform1f(at('rise'), rise);
        gl.uniform3fv(at('waves'), waves);
        gl.uniform1f(at('sharp'), sharp);
        gl.uniform3f(at('color'), ...color);
        gl.uniform4fv(at('words'), boxes);
        gl.uniform2f(at('soft'), words[0].soft, words[1].soft);
        return (name: string, value: number) => gl.uniform1f(at(name), value);
      };
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      // The net. Finer lines take over from wider ones as we rise.
      const top = (-height * mix(1, 4.6, rise)) / scale;
      const foot = (height * mix(0.62, 0.95, rise)) / scale;
      const side = (width * 1.05) / scale;
      const set = use(net, ground);
      const across = net.at('across');
      gl.bindVertexArray(empty);
      const upper = Math.max(top, (-height * 1.5) / scale);
      for (let k = 0; k < 14; k++) {
        const step = 40 * 2 ** k;
        const seen = step * scale;
        const gap = sparse ? step * 2 : step;
        const share = smooth((seen - 15) / 18) * smooth((88 - seen) / 34);
        if (share < 0.02) continue;
        // Far away the lines close up. Leave out those that the eye could not part any more.
        const least = Math.sqrt(2.4 / (gap * scale * tilt));
        const far = bow > 0 && least < 1 ? Math.max(top, (1 - 1 / least) / bow / scale) : top;
        const drawLines = (first: number, last: number, from: number, to: number, points: number) => {
          set('gap', gap);
          set('first', first);
          set('from', from);
          set('to', to);
          set('points', points);
          set('strength', share);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (points + 1) * 2, Math.max(0, Math.floor((last - first) / gap) + 1));
        };
        gl.uniform1i(across, 1);
        drawLines(Math.ceil(far / gap) * gap, foot, 0, 0, Math.ceil(width / PIECE));
        gl.uniform1i(across, 0);
        drawLines(Math.ceil(-side / gap) * gap, side, upper, foot, Math.ceil(((foot - upper) * scale) / PIECE / 1.5));
      }

      // Old paths, painted on the land.
      const shown = smooth((out - 0.45) / 0.4);
      const finish = Math.max(height, width * 0.62);
      if (shown > 0) {
        const put = use(line, ground);
        gl.uniform1i(line.at('flatly'), 0);
        put('unit', (finish / start) * FAR);
        put('top', top);
        put('strength', shown);
        put('shift', 0);
        put('wide', 1.3);
        gl.uniform3f(line.at('dash'), 7, 6, finish);
        trails.draw();
        put('wide', 0.9);
        gl.uniform3f(line.at('dash'), 0, 0, 0);
        for (const shift of [-1.7, 1.7]) {
          put('shift', shift);
          roads.draw();
        }
      }

      // The two examples. They shrink with the land, but stop while their shape can still be read.
      const size = Math.max(scale, (Math.min(width, height) * 0.1) / 560);
      const fork = clamp(size / start);
      const moved = smooth((out - 0.15) / 0.7);
      const roadAt = [mix(width * 0.5, width * 0.8, moved), mix(height * 0.5, height * 0.85, moved)];
      const settled = smooth((out - 0.25) / 0.55);
      const pathAt = [
        mix(roadAt[0] - 430 * scale - width * 0.02, width * (width < 700 ? 0.86 : 0.43), settled),
        mix(roadAt[1] - 640 * scale * tilt, height * 0.13, settled),
      ];
      const put = use(line, icy);
      gl.uniform1i(line.at('flatly'), 1);
      const lay = ([x, y]: number[], wide: number, dash: [number, number] = [0, 0]) => {
        gl.uniform4f(line.at('lie'), x, y, size, size * mix(1, 0.86, rise));
        gl.uniform3f(line.at('dash'), ...dash, size);
        put('wide', wide);
      };
      lay(pathAt, mix(1.3, 4.6, fork), [Math.max(2.6, 15 * size), Math.max(3.4, 13 * size)]);
      hospital.draw();
      // However small it gets, its two edges stay a few pixels apart, or they would melt into one line.
      const roadWide = Math.round(Math.max(36, 4 / size));
      if (roadWide !== roadWidth) {
        roadWidth = roadWide;
        const road = forkRoad(roadWide);
        edges.set(road.edges);
        dashes.set(road.dashes);
      }
      lay(roadAt, mix(1, 1.9, fork));
      edges.draw();
      if (size > 0.2) {
        lay(roadAt, mix(0.9, 2.6, fork));
        dashes.draw();
      }
    },
  };
}

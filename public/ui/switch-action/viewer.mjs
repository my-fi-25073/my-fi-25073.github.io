import { examples } from './profiles.mjs';

const part = id => document.getElementById(id);
const select = part('mechanism'), press = part('press');
const requested = new URLSearchParams(location.search).get('example');
for (const [key, example] of Object.entries(examples)) {
  const direction = ['bottom', 'u4tx'].includes(key) ? ' · ' + example.note : '';
  select.add(new Option(example.label + direction, key));
}
select.value = Object.hasOwn(examples, requested) ? requested : 'linear';
select.closest('header').hidden = window.parent !== window;
// Center the unpressed mechanism without moving the view during travel.
if (window.parent !== window) part('stage').setAttribute('viewBox','65.5 3.5 124 124');

const linearCam = [[110,39],[106,44],[103,54],[101,66],[104,71]];
const tactileCam = [[110,39],[106,44],[99,49],[96,53],[97,56],[104,62],[105,71]];
const collarCam = [[108,47],[99,54],[99,56],[102,59],[107,57],[107,62]];

function camEdge(points, y) {
  for (let i = 1; i < points.length; i++) {
    const [x1,y1] = points[i-1], [x2,y2] = points[i];
    if (y >= y1 && y <= y2) return x1 + (x2-x1)*(y-y1)/(y2-y1);
  }
  return points[y < points[0][1] ? 0 : points.length-1][0];
}

let spec, frame, position = 0, down = false;
function visible(id, show) { part(id).setAttribute('display', show ? 'inline' : 'none'); }
function draw(t) {
  const travel = spec.damping === 'floor' || spec.metal ? 21 : 24;
  const dy = t * travel;
  if (spec.damping === 'flex') {
    const top = Math.max(0, 1 - t*10)*2, base = Math.max(0, t*10-9)*2;
    for (const [id,edge,outer] of [['flex-left',113,103],['flex-right',148,158]]) {
      part(id).setAttribute('d', `M${edge} 46 Q${outer} 44 ${outer} ${40+top} M${edge} 66 Q${outer} 67 ${outer} ${72-base}`);
    }
  }
  const jacketY = dy - (t < .52 ? Math.min(dy*.48, 4.5) : 0);
  part('slider').setAttribute('transform', `translate(0 ${dy})`);
  part('jacket').setAttribute('transform', `translate(0 ${jacketY})`);
  const y = 66;
  const edge = spec.click === 'jacket' ? camEdge(collarCam,y-jacketY) : camEdge(spec.bump ? tactileCam : linearCam,y-dy);
  part('contact').setAttribute('d', `M84 117V96 Q84 85 ${edge-5} ${y+4} L${edge-1} ${y}`);
  const angle = t < .62 ? Math.max(0,t-.28)*-46 : 0;
  part('click-spring').setAttribute('transform', `rotate(${angle} 183 67)`);
  const start = 71+dy, bottom = 118;
  const coils = Array.from({length:11},(_,i) =>
    'L' + (i%2 ? 139 : 121) + ' ' + (start + (bottom-start)*i/10));
  part('coil').setAttribute('d', 'M130 '+start+' '+coils.join(' ')+' H130');
}

function configure() {
  cancelAnimationFrame(frame);
  spec = examples[select.value]; down = false; position = 0;
  const points = spec.bump ? tactileCam : linearCam;
  part('cam').setAttribute('d', 'M115 39 L'+points.map(p=>p.join(' ')).join(' L')+' L115 71Z');
  const softStops = spec.damping === 'both' || spec.damping === 'flex';
  part('pole').setAttribute('d', `M127 71h7v${softStops ? 17 : 21}l-2 3h-3l-2-3z`);
  visible('rails',spec.damping !== 'flex'); visible('flex-rails',spec.damping === 'flex');
  part('slider').style.setProperty('--plastic',spec.click ? '#477fb2' : spec.bump ? '#a56735' : '#c24c43');
  visible('cam',spec.click !== 'jacket');
  visible('jacket',spec.click === 'jacket');
  visible('click-spring',spec.click === 'bar' || spec.click === 'leaf');
  visible('lug',spec.click === 'bar' || spec.click === 'leaf');
  visible('wire',spec.click === 'bar'); visible('leaf',spec.click === 'leaf');
  visible('upper-pad',spec.damping === 'both' || spec.damping === 'top');
  visible('lower-pad',spec.damping === 'both');
  visible('seat',spec.damping === 'floor' || spec.metal); visible('tip',spec.metal);
  part('seat').setAttribute('class',spec.metal ? 'metal' : 'damper');
  part('stage').setAttribute('aria-label', spec.label + ' · ' + spec.note);
  press.setAttribute('aria-pressed','false');
  draw(0);
}

press.addEventListener('click',()=>{
  cancelAnimationFrame(frame);
  down = !down;
  press.setAttribute('aria-pressed',String(down));
  const from = position, to = Number(down), start = performance.now();
  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500;
  function tick() {
    const progress = duration ? Math.min(1,(performance.now()-start)/duration) : 1;
    position = from + (to-from)*progress;
    draw(position);
    if (progress < 1) frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
});
select.addEventListener('change',configure);
configure();

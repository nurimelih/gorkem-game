import { react } from './reactions.js';
import { ambience } from './ambience.js';
import { conversation } from './talk.js';
import { installLandscape, alignVehicle } from './landscape.js';
import { east, south, terrain, nearbyBlocks, districtSeed, district, landscape, grade, roadAngle, bay } from './streets.js';
import * as T from 'three';
import { soundscape } from './soundscape.js';
import { blocks, carMesh, checkpoints, makeWorld, marker, animal, pedestrian, random, sidewalks } from './world.js';

const $ = id => document.getElementById(id);
const ui = Object.fromEntries([
  'stage', 'sound', 'lab', 'pause', 'hud', 'counter', 'target', 'distance', 'notice', 'map', 'speed',
  'tach', 'gear', 'surface', 'touch', 'lab-panel', 'lab-data', 'overlay', 'intro-label', 'title', 'subtitle', 'start', 'keys', 'flash', 'postcard', 'vehicle', 'speedometer',
].map(id => [id, $(id)]));
const clamp = T.MathUtils.clamp;
const mix = T.MathUtils.lerp;
const mod = T.MathUtils.euclideanModulo;
installLandscape();
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(54, innerWidth / innerHeight, .13, 410);
const startPose = { x: 0, z: 61, heading: 0 };
let pose;
const walker = { ...startPose, phase: 0 };
let onFoot = false;
let savedPose = { ...startPose };
let state = 'intro', checkpoint = 0, elapsed = 0, muted = false, inLab = false, noticeUntil = 0;
let pendingPhoto;
const keys = new Set();
const pointers = new Map();
const held = (...codes) => codes.some(key => keys.has(key) || [...pointers.values()].some(btn => btn.dataset.key === key));

function audio() {
  const context = new AudioContext();
  const mute = context.createGain();
  mute.gain.value = muted ? 0 : .68;
  mute.connect(context.destination);
  const samples = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const noise = samples.getChannelData(0);
  for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 2 - 1;
  const friction = context.createBufferSource(), tone = context.createBiquadFilter(), skidGain = context.createGain();
  friction.buffer = samples; friction.loop = true; tone.type = 'lowpass'; tone.frequency.value = 980; skidGain.gain.value = 0;
  friction.connect(tone).connect(skidGain).connect(mute); friction.start();
  return {
    context, mute, ...ambience(context,mute),
    brake(skidding) {
      const t = context.currentTime;
      skidGain.gain.setTargetAtTime(skidding ? .035 : 0, t, .13);
    },
    chime(final) {
      const now = context.currentTime;
      for (const [i, f] of (final ? [392, 523.25, 659.25, 783.99] : [523.25, 659.25, 783.99]).entries()) {
        const note = context.createOscillator(), v = context.createGain();
        const t = now + .068 * i;
        note.type = 'sine'; note.frequency.value = f;
        v.gain.setValueAtTime(.001, t);
        v.gain.exponentialRampToValueAtTime(.065, t + .025);
        v.gain.exponentialRampToValueAtTime(.001, t + .58);
        note.connect(v).connect(mute); note.start(t); note.stop(t + .6);
      }
    },
  };
}
let sound;
function wakeAudio() {
  if (!globalThis.AudioContext) {
    ui.sound.disabled = true;
    ui.sound.setAttribute('aria-label', 'Bu tarayıcı Web Audio desteklemiyor');
    return;
  }
  sound ??= audio();
  sound.context.resume().catch(error => {
    console.warn('Audio could not start', error);
    ui.sound.title = 'Ses başlatılamadı; tekrar denemek için düğmeyi kullan.';
  });
}

function loopPath(points) {
  const v = points.map(([x, z]) => new T.Vector3(x, .05, z));
  const path = new T.CurvePath();
  const bend = (p, to) => p.clone().lerp(to, Math.min(3.2 / p.distanceTo(to), .4));
  for (let i = 0; i < v.length; i++) {
    const p = v[i], next = v[(i + 1) % v.length], prev = v[mod(i - 1, v.length)];
    path.add(new T.QuadraticBezierCurve3(bend(p, prev), p, bend(p, next)));
    path.add(new T.LineCurve3(bend(p, next), bend(next, p)));
  }
  return path;
}
const labs = new T.Group();
scene.add(labs); labs.visible = false;
const yellowLine = new T.LineBasicMaterial({ color: 0xffc15b, transparent: true, opacity: .73 });
const tealLine = new T.LineBasicMaterial({ color: 0x59ffef });
function debugLine(points, material, parent = labs) {
  const line = new T.Line(new T.BufferGeometry().setFromPoints(points), material);
  parent.add(line);
  return line;
}
let traffic = [], people = [];
const pets = [];
function makeActors() {
  const routes = [
    [[-27.9, 53], [-27.9, -21.9], [-2.1, -21.9], [-2.1, 53]],
    [[2.1, 53], [2.1, -21.9], [27.9, -21.9], [27.9, 53]],
    [[-27.9, -26.1], [-27.9, -50.9], [27.9, -50.9], [27.9, -26.1]],
    [[32, 57], [32, -55], [-32, -55], [-32, 57]],
  ].map(loopPath);
  for (const path of routes) {
    debugLine(path.getSpacedPoints(165).map(p => p.setY(.28)), yellowLine);
  }
  const paints = [0xe3aa38, 0x9ca5c3, 0x297484, 0x784c78, 0xc36a4c, 0xc1bdac, 0x485d76, 0xce9a30,
    0xa8684d, 0x4c6a51, 0x924344, 0x9d8b7b, 0xe7b445, 0x536d8f];
  traffic = paints
    .map((color, i) => {
      const style = [0, 7, 12].includes(i) ? 'taxi' : i % 3 === 1 ? 'wagon' : 'sedan';
      const car = carMesh(color, style);
      const lane = i % routes.length, path = routes[lane], length = path.getLength();
      const laneSize = Math.ceil((paints.length - lane) / routes.length);
      const progress = mod(.08 + .10 * lane + Math.floor(i / routes.length) / laneSize, 1) * length;
      car.g.position.copy(path.getPoint(progress / length));
      scene.add(car.g);
      return { ...car, path, length, progress, speed: 6, cruise: 6.3 + random() * 2.8, slowed: false };
    });
  const coats = [0x205d70, 0x8c4d48, 0x5c4875, 0xa48b50, 0x53624d, 0x666d93], skins = [0xc79a7f, 0x845d4c, 0xdea98c];
  const footRoutes = sidewalks.filter(([x]) => Math.abs(x) < 37).flatMap(([x, z, ex, ez]) => [
    [x - .36, z, ex - .36, ez],
    [ex + .36, ez, x + .36, z],
  ]);
  for (const x of [-10.15, -8.7, -3.4, 3.4, 8.7, 10.15]) {
    footRoutes.push(Math.abs(x) > 8 ? [x, -64, x, -78] : [x, -62, x, -64.4]);
  }
  for (let i=0;i<14;i++) {
    const pet = animal(i%2 ? 'köpek' : 'kedi',i);
    scene.add(pet.g);
    pets.push(pet);
  }
  const flagGeo = new T.OctahedronGeometry(.15), flagMat = new T.MeshBasicMaterial({ color: 0x77fff0 });
  people = footRoutes.map(([x, z, ex, ez], i) => {
    const body = pedestrian(coats[i % coats.length], skins[i % skins.length]);
    scene.add(body.g);
    const flag = new T.Mesh(flagGeo, flagMat);
    labs.add(flag);
    debugLine([new T.Vector3(x, .29, z), new T.Vector3(ex, .29, ez)], tealLine);
    const ground = z <= -62 && Math.abs(x) <= 10.15 ? .043 : .245;
    return { ...body, x, z, ex, ez, ground, flag, t: random(), dir: 1, pace: (.75 + random() * .52) / Math.hypot(ex - x, ez - z), phase: random() * 20 };
  });
}

let stream, renderer, player, avatar, beacon;
let garage = [];
const ahead = new T.Vector3();
const closeAhead = new T.Vector3();
const look = new T.Vector3(0, 5, 24), desired = new T.Vector3(), focus = new T.Vector3();
function hitsScenery(x, z, margin) {
  return blocks.some(b => Math.abs(x - b.x) < b.w + margin && Math.abs(z - b.z) < b.d + margin);
}
function carClearance(g, x, z, halfWidth, halfLength) {
  const ox = x - g.position.x, oz = z - g.position.z;
  const sin = Math.sin(g.rotation.y), cos = Math.cos(g.rotation.y);
  return Math.max(Math.abs(ox * cos - oz * sin) - halfWidth, Math.abs(ox * sin + oz * cos) - halfLength);
}
function walkable(x, z, from) {
  if (hitsScenery(x, z, .28) || garage.some(({ g }) => carClearance(g, x, z, 1.17, 2.03) < 0)) return false;
  return traffic.every(({ g }) => {
    const clearance = carClearance(g, x, z, 1.17, 2.03);
    return clearance >= 0 || (from && clearance > carClearance(g, from.x, from.z, 1.17, 2.03));
  });
}
function placeAvatar() {
  const height = terrain(walker.x, walker.z) === 'KALDIRIM' ? .23 : .032;
  avatar.g.position.set(walker.x, height, walker.z);
  avatar.g.rotation.y = -walker.heading;
}
function walk(dt) {
  const step = Number(held('KeyW', 'ArrowUp')) - Number(held('KeyS', 'ArrowDown'));
  const turn = Number(held('KeyD', 'ArrowRight')) - Number(held('KeyA', 'ArrowLeft'));
  walker.heading += turn * dt * 2.2;
  const motion = step * (step > 0 ? 3.8 : 2.1) * dt;
  const x = walker.x + Math.sin(walker.heading) * motion, z = walker.z - Math.cos(walker.heading) * motion;
  const moving = motion !== 0 && walkable(x, z, walker);
  if (moving) {
    walker.x = x; walker.z = z;
    walker.phase += step * dt * 11;
  }
  placeAvatar();
  animateStride(avatar.limbs, moving ? Math.sin(walker.phase) * .55 : 0);
  if (moving) avatar.g.position.y += .032 * Math.abs(Math.sin(walker.phase));
}
function animateStride(limbs, swing) {
  limbs.forEach((limb, i) => { limb.rotation.x = i === 0 || i === 3 ? swing : -swing; });
}
function drive(dt) {
  const throttle = held('KeyW', 'ArrowUp') ? 1 : held('KeyS', 'ArrowDown') ? -1 : 0;
  const steer = (held('KeyD', 'ArrowRight') ? 1 : 0) - (held('KeyA', 'ArrowLeft') ? 1 : 0);
  const brake = held('Space');
  const offRoad = terrain(pose.x, pose.z) === 'KALDIRIM';
  if (brake || !throttle) {
    pose.speed *= Math.exp(-dt * (brake ? 4.7 : 1.75));
    if (Math.abs(pose.speed) < .07) pose.speed = 0;
  } else {
    const reverse = pose.speed * throttle < 0;
    const driveForce = reverse ? 22 : throttle > 0 ? 9.5 : 6.4;
    pose.speed = clamp(pose.speed + dt * throttle * driveForce, -7, offRoad ? 7 : 20);
  }
  if (Math.abs(pose.speed) > .3) {
    pose.heading += steer * Math.sign(pose.speed) * Math.min(Math.abs(pose.speed) * .42, brake ? 2.25 : 1.62) * dt;
  }
  const dx = Math.sin(pose.heading), dz = -Math.cos(pose.heading);
  const x = pose.x + dx * pose.speed * dt, z = pose.z + dz * pose.speed * dt;
  const slope = grade(pose.x,pose.z,pose.heading);
  if (!brake && throttle) pose.speed = clamp(pose.speed-dt*slope*8,-7,offRoad?7:20);
  const ends = [-1.12, 1.12];
  const hitsBuilding = ends.some(end => hitsScenery(x + end * dx, z + end * dz, .87));
  const hitsCar = [...garage, ...traffic].some(car => {
    const { g } = car;
    return car !== player && carClearance(g, x, z, 1.77, 2.8) < 0 &&
      Math.hypot(x - g.position.x, z - g.position.z) < Math.hypot(pose.x - g.position.x, pose.z - g.position.z);
  });
  if (hitsBuilding || hitsCar) {
    if (Math.abs(pose.speed) > 3 && noticeUntil < elapsed) notify(hitsCar ? 'Trafiğe dikkat' : 'Dar sokak • R ile yola dön', 1.05);
    pose.speed = 0;
  } else {
    // Keep the car's compass bearing when the road bends beneath it.
    pose.heading += roadAngle(pose.x,pose.z,pose.heading) - roadAngle(x,z,pose.heading);
    pose.x = x; pose.z = z;
  }
  player.g.position.set(pose.x, offRoad ? .22 : .031, pose.z);
  player.g.rotation.set(0, -pose.heading, steer * Math.min(Math.abs(pose.speed) * .0018, .03));
  player.setBraking(brake || (throttle < 0 && pose.speed >= 0));
  for (const wheel of player.wheels) wheel.rotation.x -= pose.speed * dt / .32;
  sound?.brake(brake && Math.abs(pose.speed)>4);
  const target = checkpoints[checkpoint];
  const distance = Math.hypot(target.x - pose.x, target.z - pose.z);
  if (distance < 3.0) {
    pendingPhoto = target.name;
    savedPose = { x: target.x, z: target.z, heading: checkpoint === 2 ? pose.heading : 0 };
    checkpoint++;
    sound?.chime(checkpoint === checkpoints.length);
    if (checkpoint === checkpoints.length) {
      setState('won');
      return;
    }
    selectTarget();
    notify('Fotoğraf çekildi!', 1.7);
    return;
  }
  ui.distance.textContent = `${Math.ceil(distance)} m · ${distance > 90 ? "Haritadaki sarı işareti takip et." : target.hint}`;
}

// Reuse outer-neighbourhood actors and their route buffers as blocks leave view.
const locals = new Map(), spareCars = [], spareWalkers = [];
let lastDistrict = '';
function populate({x, z}) {
  const district = Math.floor(x / 16) + ',' + Math.floor(z / 16);
  if (lastDistrict === district) return;
  lastDistrict = district;
  const plots = nearbyBlocks(x, z, 86);
  for (const [id, pair] of locals) {
    if (plots.has(id)) continue;
    for (const actor of pair) {
      scene.remove(actor.g);
      labs.remove(actor.line);
      if (actor.flag) {
        labs.remove(actor.flag);
        people.splice(people.indexOf(actor), 1);
        spareWalkers.push(actor);
      } else {
        traffic.splice(traffic.indexOf(actor), 1);
        spareCars.push(actor);
      }
    }
    locals.delete(id);
  }
  for (const [id, {i,j,l,r,n,s}] of plots) {
    if (locals.has(id)) continue;
    const inlet = bay(i,j);
    if (inlet?.u === 1) continue;
    const hash = districtSeed(i,j);
    const pair = [];
    if (!inlet && hash % 3 === 0) {
      const path = loopPath([[l-3,s+3],[l-3,n-3],[r+3,n-3],[r+3,s+3]]);
      const length = path.getLength();
      const car = spareCars.pop() ?? carMesh([0xf0b546,0x557684,0xc05045,0xe2dfcc][hash%4], 'sedan');
      Object.assign(car, {path, length, progress:length*(hash%101)/101, speed:5, cruise:6+hash%3});
      car.g.position.copy(path.getPoint(car.progress/length));
      const points = path.getSpacedPoints(64).map(p => p.setY(.28));
      car.line ??= debugLine(points, yellowLine);
      car.line.geometry.setFromPoints(points);
      car.line.geometry.computeBoundingSphere();
      traffic.push(car);
      pair.push(car);
    }
    const side = (inlet ? inlet.u === 0 : hash % 2) ? l+1.45 : r-1.45;
    const points = [new T.Vector3(side,.29,n+2), new T.Vector3(side,.29,s-2)];
    const person = spareWalkers.pop() ?? pedestrian([0x506383,0xa67138,0x804357][hash%3],0xc79a7f);
    Object.assign(person, {placed:false,down:0,chatUntil:0,x:side, ex:side, z:n+2, ez:s-2, t:(hash%97)/97, ground:.245,
      phase:0, dir:1, pace:1.1/(s-n-4)});
    person.flag ??= people[0].flag.clone();
    person.line ??= debugLine(points, tealLine);
    person.line.geometry.setFromPoints(points);
    person.line.geometry.computeBoundingSphere();
    labs.add(person.flag);
    people.push(person);
    pair.push(person);
    for (const actor of pair) {
      scene.add(actor.g);
      labs.add(actor.line);
    }
    locals.set(id, pair);
  }
}

function placePets(subject) {
  const i=east.index(subject.x), j=south.index(subject.z);
  for (const [k,p] of pets.entries()) {
    if (p.placed && Math.hypot(subject.x-p.g.position.x,subject.z-p.g.position.z)<67) continue;
    let x=east.at(i+(k%3)-1), z=south.at(j+(Math.floor(k/3)%3)-1);
    if (k===0) { x=east.at(i); z=south.at(j); }
    if (k===1) { x=east.at(i); z=south.at(j)-6; }
    if (k>=9) { x=east.at(i+1); z=south.at(j+1)-8-(k-9)*3; }
    const edge = bay(east.index(x),south.index(z));
    if (edge) x=edge.u===2 ? edge.right+5 : edge.left-5;
    if (x===0 && z<-58 && z>-85) x=-30;
    const span = 4.6;
    Object.assign(p,{x:x-span,ex:x+span,z,ez:z,t:.18+(k*.37)%.64,
      pace:.11+.018*(k%4),dir:1,phase:k,down:0,placed:false});

  }
}

function moveResident(p,dt,vehicles) {
  const pos=p.g.position;
  if (!p.placed) {
    pos.set(mix(p.x,p.ex,p.t),.03,mix(p.z,p.ez,p.t));
    p.placed=true;
  }
  const previous=p.action;
  p.action=react(p,dt,vehicles,(x,z)=>!hitsScenery(x,z,.22) &&
    !garage.some(car=>car!==player && carClearance(car.g,x,z,1.15,2.12)<0));
  const fallen=p.action==='down', running=p.action==='flee';
  if (running && previous!==p.action && p.kind && pos.distanceToSquared(camera.position)<225) sound?.effect(p.kind);
  if (p.action==='walk') {
    const x=mix(p.x,p.ex,p.t), z=mix(p.z,p.ez,p.t);
    const dist=Math.hypot(x-pos.x,z-pos.z);
    if (dist<.15 && !(p.chatUntil>elapsed)) {
      p.t+=dt*p.dir*p.pace;
      if (p.t>=1 || p.t<=0) { p.t=clamp(p.t,0,1);p.dir*=-1; }
    }
    const dx=mix(p.x,p.ex,p.t)-pos.x,dz=mix(p.z,p.ez,p.t)-pos.z;
    const scale=Math.min(1,dt*2.35/Math.max(.001,Math.hypot(dx,dz)));
    if (Math.abs(dx)+Math.abs(dz)>.001) p.g.rotation.y=Math.atan2(-dx,-dz);
    pos.x+=dx*scale; pos.z+=dz*scale;
  }
  p.phase+=dt*(running?19:8.6);
  p.g.rotation.order='YXZ';
  p.g.rotation.x=mix(p.g.rotation.x,fallen && !p.kind ? -Math.PI/2 : 0, 1-Math.exp(-dt*(fallen?30:8)));
  p.g.scale.y=mix(p.g.scale.y,p.g.scale.x*(fallen && p.kind ? .24 : 1),1-Math.exp(-dt*22));
  const sidewalk=terrain(pos.x,pos.z)==='KALDIRIM';
  pos.y=(sidewalk ? .24 : .035)+(p.kind?0:Math.abs(Math.sin(p.g.rotation.x))*.15);
  if (!fallen) pos.y+=Math.abs(Math.sin(p.phase))*.035;
  if (p.flag) p.flag.position.set(p.dir>0?p.ex:p.x,.61,p.dir>0?p.ez:p.z);
  if (p.tail) p.tail.rotation.z=Math.sin(p.phase)*.38;
  animateStride(p.limbs,fallen || (p.chatUntil>elapsed && !running) ? 0 :Math.sin(p.phase)*(running ? .82 : .46));
}

function moveActors(dt) {
  const obstacles = [...garage, ...traffic];
  if (onFoot) obstacles.push(avatar);
  for (const car of traffic) {
    const { g, path, length } = car;
    const here = g.position;
    ahead.copy(path.getPoint(mod(car.progress + 5.2, length) / length));
    closeAhead.copy(path.getPoint(mod(car.progress + 2.7, length) / length));
    const blockedAhead = obstacles.some(other => other !== car && other.g.position.distanceToSquared(closeAhead) < 2.6);
    car.slowed = blockedAhead || obstacles.some(other => other !== car && other.g.position.distanceToSquared(ahead) < 5);
    car.speed = mix(car.speed, blockedAhead ? 0 : car.slowed ? 2.5 : car.cruise, 1 - Math.exp(-4.3 * dt));
    car.progress = mod(car.progress + car.speed * dt, length);
    const t = car.progress / length;
    here.copy(path.getPoint(t));
    const next = path.getPoint(mod(car.progress + .3, length) / length);
    g.rotation.y = Math.atan2(here.x - next.x, here.z - next.z);
    for (const wheel of car.wheels) wheel.rotation.x -= car.speed * dt / .32;
  }
  const vehicles = [...garage.map(car=>({g:car.g,speed:car.pose.speed})), ...traffic];
  placePets(onFoot ? walker : pose);
  for (const p of people) moveResident(p,dt,vehicles);
  for (const p of pets) moveResident(p,dt,vehicles);
}

function chase(dt) {
  const subject = onFoot ? walker : pose;
  const f = onFoot ? 0 : Math.abs(pose.speed) / 20;
  const dx = Math.sin(subject.heading), dz = -Math.cos(subject.heading);
  const back = onFoot ? 4.1 : 6.7 + f * 1.8;
  desired.set(subject.x - dx * back, onFoot ? 2.65 : 3.75 + f * .95, subject.z - dz * back);
  for (let t = .25; t <= 1; t += .25) {
    if (hitsScenery(mix(subject.x, desired.x, t), mix(subject.z, desired.z, t), .4)) {
      const safe = t - .23;
      desired.x = mix(subject.x, desired.x, safe);
      desired.z = mix(subject.z, desired.z, safe);
      break;
    }
  }
  camera.position.lerp(desired, 1 - Math.exp(-7 * dt));
  if (hitsScenery(camera.position.x, camera.position.z, .27)) camera.position.copy(desired);
  const lead = onFoot ? 1.2 : 2.8 + f;
  focus.set(subject.x + dx * lead, 1.1 + f * .28, subject.z + dz * lead);
  look.lerp(focus, 1 - Math.exp(-10 * dt));
}

const svg = (tag, attrs) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  ui.map.append(node);
  return node;
};
const parkMap = svg('path', {fill:'#416842'});
const waterMap = svg('path', {fill:'#25758e'});
const squareMap = svg('path', {fill:'#aa825f'});
const mapRoads = svg('path', {stroke:'#555669', 'stroke-width':9, fill:'none'});
function panMap({x,z}) {
  const origin = landscape(x,z);
  ui.map.setAttribute('viewBox', `${origin.x-58} ${origin.z-80} 116 160`);
  const areas = {park:'',sahil:'',meydan:''};
  let path = '';
  const point = (a,b) => {
    const p = landscape(a,b);
    return p.x.toFixed(1)+' '+p.z.toFixed(1);
  };
  for (let i=east.index(x-82);east.at(i)<x+82;i++) {
    for (let j=south.index(z-100);south.at(j)<z+100;j++) {
      const l=east.at(i), r=east.at(i+1), n=south.at(j), s=south.at(j+1);
      const inlet=bay(i,j), kind=district(i,j);
      if (!inlet?.u && !(i===2 && j===0)) {
        path+='M'+point(l,n);
        for(let k=1;k<=5;k++) path+='L'+point(l,mix(n,s,k/5));
      }
      if (!inlet?.v) {
        path+='M'+point(l,n);
        for(let k=1;k<=5;k++) path+='L'+point(mix(l,r,k/5),n);
      }
      if (kind in areas) areas[kind]+='M'+point(l,n)+'L'+point(r,n)+'L'+point(r,s)+'L'+point(l,s)+'Z';
    }
  }
  parkMap.setAttribute('d',areas.park);
  waterMap.setAttribute('d',areas.sahil);
  squareMap.setAttribute('d',areas.meydan);
  mapRoads.setAttribute('d',path);
  mapPlayer.setAttribute('transform', `translate(${origin.x} ${origin.z}) rotate(${roadAngle(x,z,onFoot?walker.heading:pose.heading)*180/Math.PI})`);
  const goal = checkpoints[checkpoint];
  if (!goal) return;
  const dest = landscape(goal.x,goal.z);
  const scale = Math.max(1, Math.abs(dest.x-origin.x)/52, Math.abs(dest.z-origin.z)/74);
  mapTarget.setAttribute('cx', origin.x+(dest.x-origin.x)/scale);
  mapTarget.setAttribute('cy', origin.z+(dest.z-origin.z)/scale);
}
const towerPin=landscape(0,-72);
svg('circle', { cx: towerPin.x, cy:towerPin.z, r:8, fill:'#6c5662', stroke:'#cda785' });
const mapTarget = svg('circle', { r:4.2, fill:'#ffcb73' });
const mapPlayer = svg('path', { d:'M 0 -7 L 4.5 4 L 0 2 L -4.5 4 Z', fill:'#6cf8ef', stroke:'#10293a' });
const enterDistance = 3.25;
function nearestCar() {
  let closest, distance = Infinity;
  for (const car of garage) {
    const d = Math.hypot(walker.x - car.pose.x, walker.z - car.pose.z);
    if (d < distance) { closest = car; distance = d; }
  }
  return { closest, distance };
}
const available = [
  { name: 'Görkem’in arabası', style: 'player', color: 0x9b344b, home: startPose },
  { name: 'Sarı taksi', style: 'taxi', color: 0xe7b445, home: { x: -4.45, z: 61.2, heading: 0 } },
  { name: 'Mavi station wagon', style: 'wagon', color: 0x3e6e9a, home: { x: 4.45, z: 3, heading: 0 } },
  { name: 'Yeşil sedan', style: 'sedan', color: 0x547b55, home: { x: 34.45, z: -37, heading: 0 } },
];
function makeGarage() {
  garage = available.map(({ name, style, color, home }) => {
    const vehicle = carMesh(color, style, true);
    const pin = svg('rect', { x: -2.25, y: -3.4, width: 4.5, height: 6.8, rx: 1.2, fill: '#ffcb73', stroke: '#17111a', style: 'display:none' });
    ui.map.insertBefore(pin, mapPlayer);
    scene.add(vehicle.g);
    return { ...vehicle, name, home, pose: { ...home, speed: 0 }, pin };
  });
  resetGarage();
}
function placeCar(car, destination) {
  Object.assign(car.pose, destination, { speed: 0 });
  const { x, z, heading } = car.pose;
  car.g.position.set(x, terrain(x, z) === 'KALDIRIM' ? .22 : .031, z);
  car.g.rotation.set(0, -heading, 0);
  car.setBraking(false);
}
function selectCar(car) {
  player?.setDriving(false);
  player = car;
  pose = car.pose;
}
function resetGarage() {
  for (const car of garage) {
    placeCar(car, car.home);
    car.setDriving(false);
  }
  selectCar(garage[0]);
  player.setDriving(true);
}
function selectTarget() {
  const t = checkpoints[checkpoint];
  ui.counter.textContent = `0${checkpoint + 1} / 0${checkpoints.length}`;
  ui.target.textContent = t.name;
  ui.distance.textContent = t.hint;
  beacon.g.position.set(t.x, 0, t.z);
  mapTarget.setAttribute('cx', t.x); mapTarget.setAttribute('cy', t.z);
  document.querySelectorAll('.progress i').forEach((el, i) => el.classList.toggle('done', i < checkpoint));
}
function notify(text, seconds) {
  ui.notice.textContent = text; noticeUntil = elapsed + seconds;
}
function release() {
  keys.clear();
  for (const button of pointers.values()) button.classList.remove('active');
  pointers.clear();
}
function setWalkMode(walking) {
  if (walking!==onFoot) sound?.effect("door");
  onFoot = walking;
  avatar.g.visible = walking;
  player.setDriving(!walking);
  release();
  ui.speedometer.hidden = walking;
  ui.vehicle.querySelector('span').textContent = walking ? 'Bin' : 'İn';
  ui.vehicle.setAttribute('aria-label', walking ? 'Arabaya bin' : 'Arabadan in');
  ui.touch.querySelector('[data-key="ArrowUp"] span').textContent = walking ? 'İleri' : 'Gaz';
  ui.touch.querySelector('[data-key="Space"]').hidden = walking;
  mapTarget.style.display = walking ? 'none' : '';
  for (const car of garage) {
    car.pin.style.display = walking ? '' : 'none';
    const { x, z, heading } = car.pose;
    car.pin.setAttribute('transform', `translate(${landscape(x,z).x} ${landscape(x,z).z}) rotate(${roadAngle(x,z,heading) * 180 / Math.PI})`);
  }
  if (walking) {
    ui.target.textContent = 'Yaya modu';
    sound?.brake(false);
  } else {
    selectTarget();
  }
}
function toggleVehicle() {
  if (state !== 'run') return;
  if (onFoot) {
    const { closest, distance } = nearestCar();
    if (distance > enterDistance) {
      notify('Binmek için park edilmiş bir araca yaklaş', 1.5);
      return;
    }
    selectCar(closest);
    setWalkMode(false);
    notify(`${player.name} · Direksiyon sende`, 1.6);
    return;
  }
  if (Math.abs(pose.speed) > .35) {
    notify('İnmek için arabayı durdur', 1.5);
    return;
  }
  const sideX = Math.cos(pose.heading) * 1.57, sideZ = Math.sin(pose.heading) * 1.57;
  const backX = -Math.sin(pose.heading) * 2.57, backZ = Math.cos(pose.heading) * 2.57;
  const exit = [[-sideX, -sideZ], [sideX, sideZ], [backX, backZ]]
    .map(([dx, dz]) => [pose.x + dx, pose.z + dz])
    .find(([x, z]) => walkable(x, z));
  if (!exit) {
    notify('İnmek için arabayı daha açık bir yere park et', 1.8);
    return;
  }
  pose.speed = 0;
  player.setBraking(false);
  [walker.x, walker.z] = exit;
  walker.heading = pose.heading;
  walker.phase = 0;
  placeAvatar();
  setWalkMode(true);
  notify('Arabadan indin', 1);
}
function resetCar() {
  stream(savedPose.x, savedPose.z, renderer);
  const occupied = [...garage, ...traffic].filter(car => car !== player);
  const direction = savedPose.heading;
  const free = [0, -4.2, 4.2, -8.4, 8.4].map(offset => ({
    x: savedPose.x + Math.sin(direction) * offset,
    z: savedPose.z - Math.cos(direction) * offset,
    heading: direction,
  })).find(({ x, z }) => [-1.12, 1.12].every(end => !hitsScenery(x + Math.sin(direction) * end, z - Math.cos(direction) * end, .87)) &&
    occupied.every(({ g }) => Math.hypot(g.position.x - x, g.position.z - z) >= 3.8));
  if (!free) {
    notify('Dönüş noktası dolu; biraz sonra tekrar dene', 1.5);
    return;
  }
  placeCar(player, free);
  chase(1);
  notify('Yola döndün', 1.25);
}
function setState(next) {
  state = next;
  ui.overlay.hidden = state === 'run';
  ui.hud.hidden = state !== 'run';
  ui.pause.hidden = state !== 'run';
  ui.vehicle.hidden = state !== 'run';
  ui.touch.hidden = state !== 'run';
  if (state !== 'run') {
    release();
    sound?.brake(false);
    sound?.mix(false);
  }
  if (state === 'paused') {
    ui['intro-label'].textContent = onFoot ? 'YAYA MODU · OYUN DURAKLATILDI' : 'KONTAK AÇIK · SÜRÜŞ DURAKLATILDI';
    ui.title.innerHTML = 'MOLA<span>GALATA BEKLİYOR</span>';
    ui.subtitle.textContent = `Sıradaki fotoğraf noktası: ${checkpoints[checkpoint].name}.`;
    ui.start.innerHTML = 'OYUNA DÖN <span>↗</span>';
  }
  if (state === 'won') {
    ui['intro-label'].textContent = '03 / 03 · KARTPOSTAL TAMAMLANDI';
    ui.title.innerHTML = 'GALATA<span>GÖRKEM’İN GÜNDÜZ TURU</span>';
    ui.subtitle.textContent = 'Üç fotoğraf da tamam! Şimdi istersen Oyun Laboratuvarı’nı açıp şehrin kendi kendine nasıl hareket ettiğini izle.';
    ui.start.innerHTML = 'YENİDEN SÜR <span>↗</span>';
    ui.postcard.hidden = false;
  }
  if (state !== 'run') ui.start.focus({ preventScroll: true });
}
function activate() {
  if (!renderer) return;
  wakeAudio();
  if (state !== 'paused') {
    checkpoint = 0; savedPose = { ...startPose };
    ui.postcard.hidden = true;
    ui.postcard.replaceChildren();
    // Two neighbours meet near the starting junction, independent of intro duration.
    for (const p of people) {
      if (Math.abs(p.x-6.25)<.5 && Math.abs(Math.max(p.z,p.ez)-48.8)<.1) {
        p.t=(46.7-p.z)/(p.ez-p.z);
        p.dir=p.z<p.ez ? 1 : -1;
        p.placed=false;
        p.chatUntil=elapsed+2.5;
      }
    }
    resetGarage(); setWalkMode(false); chase(1); noticeUntil = 0; ui.notice.textContent = '';
  }
  setState('run');
  if (onFoot) sound?.brake(false);
}
function toggleLab() {
  inLab = !inLab;
  labs.visible = inLab;
  ui['lab-panel'].hidden = !inLab;
  ui.lab.setAttribute('aria-pressed', String(inLab));
  ui.lab.setAttribute('aria-label', inLab ? 'Geliştirici modunu kapat' : 'Geliştirici modunu aç');
  if (inLab) updateLab();
}
function updateLab() {
  ui['lab-data'].textContent = `${people.length} yaya · ${traffic.length} araç · ${traffic.filter(c => c.slowed).length} araç yol veriyor`;
}
ui.lab.addEventListener('click', toggleLab);
ui.start.addEventListener('click', activate);
ui.pause.addEventListener('click', () => setState('paused'));
ui.vehicle.addEventListener('click', event => {
  toggleVehicle();
  if (event.detail > 0) ui.vehicle.blur();
});
ui.sound.addEventListener('click', () => {
  muted = !muted;
  ui.sound.textContent = muted ? '♪̸' : '♫';
  ui.sound.setAttribute('aria-label', muted ? 'Sesi aç' : 'Sesi kapat');
  ui.sound.setAttribute('aria-pressed', String(muted));
  if (!muted) wakeAudio();
  if (sound) sound.mute.gain.setTargetAtTime(muted ? 0 : .68, sound.context.currentTime, .08);
});
const driveKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
addEventListener('keydown', e => {
  const activatesButton = e.code === 'Space' && e.target instanceof Element && e.target.closest('button');
  if (state === 'run' && driveKeys.has(e.code) && !activatesButton) {
    e.preventDefault(); keys.add(e.code);
  }
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.code === 'KeyH' && state==='run' && !onFoot) sound?.effect('horn');
  if (e.code === 'KeyI') toggleLab();
  if (e.code === 'KeyE') toggleVehicle();
  if (e.code === 'KeyR' && state === 'run') {
    if (onFoot) {
      setWalkMode(false);
      notify('Arabana döndün', 1.25);
    } else {
      resetCar();
    }
  }
  if (e.code === 'Escape' && state === 'run') setState('paused');
  else if (e.code === 'Escape' && state === 'paused') activate();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => { if (state === 'run') setState('paused'); });
ui.touch.addEventListener('contextmenu', e => e.preventDefault());
for (const button of ui.touch.querySelectorAll('button')) {
  button.addEventListener('pointerdown', e => {
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, button);
    button.classList.add('active');
  });
  button.addEventListener('lostpointercapture', e => {
    pointers.delete(e.pointerId);
    if (![...pointers.values()].includes(button)) button.classList.remove('active');
  });
}

function capture(name) {
  const image = document.createElement('canvas'), figure = document.createElement('figure');
  const label = document.createElement('figcaption');
  image.width = 224; image.height = 126;
  image.setAttribute('role', 'img');
  image.setAttribute('aria-label', name);
  const { width, height } = renderer.domElement;
  const cropWidth = Math.min(width, height * 16 / 9), cropHeight = Math.min(height, width * 9 / 16);
  image.getContext('2d').drawImage(renderer.domElement, (width - cropWidth) / 2, (height - cropHeight) / 2,
    cropWidth, cropHeight, 0, 0, image.width, image.height);
  label.textContent = name;
  figure.append(image, label);
  ui.postcard.append(figure);
  ui.flash.classList.remove('shot');
  requestAnimationFrame(() => ui.flash.classList.add('shot'));
}

const frustum = new T.Frustum(), projection = new T.Matrix4(), bounds = new T.Sphere(new T.Vector3(),3);
let last = performance.now(), hudTick = 0;
function frame(time) {
  const dt = clamp((time - last) / 1000, 0, .075);
  last = time;
  if (state !== 'paused') {
    elapsed += dt;
    populate(state === 'intro' ? {x:0,z:-40} : onFoot ? walker : pose);
    moveActors(dt);
    if (state === 'run') {
      if (onFoot) walk(dt);
      else drive(dt);
      chase(dt);
    } else if (state === 'intro') {
      camera.position.set(-1.7 + Math.sin(elapsed * .21) * 1.35, 7.4, -29);
      look.set(camera.aspect < 1 ? -5.4 : -16, 16.3, -72);
    }
    const subject = onFoot ? walker : pose;
    stream(state === 'intro' ? 0 : subject.x, state === 'intro' ? -40 : subject.z, renderer);



    beacon.g.visible = state === 'run' && !onFoot && beacon.g.position.distanceToSquared(camera.position) < 95 ** 2;
    beacon.top.rotation.y = elapsed * 1.65;
    beacon.top.position.y = 2.5 + Math.sin(elapsed * 2.65) * .21;
    beacon.ring.scale.setScalar(1 + Math.sin(elapsed * 3) * .092);
    if (noticeUntil && elapsed > noticeUntil) { ui.notice.textContent = ''; noticeUntil = 0; }
  }
  if (time > hudTick) {
    hudTick = time + 80;
    const subject = onFoot ? walker : pose;
    panMap(subject);

    ui.speed.textContent = String(Math.round(Math.abs(pose.speed) * 3.6)).padStart(3, '0');
    ui.tach.style.transform = `scaleX(${Math.abs(pose.speed) / 20})`;
    ui.gear.textContent = pose.speed < -.1 ? 'R' : pose.speed > .1 ? 'D' : 'N';
    const {x,z}=subject;
    const levels=soundscape(x,z);
    sound?.mix(state==='run',levels,onFoot && held('KeyW','KeyS','ArrowUp','ArrowDown'));
    ui.surface.textContent = levels.harbor>.35 ? 'SAHİL YOLU' : terrain(pose.x,pose.z);
    if (onFoot) {
      const { closest, distance } = nearestCar();
      ui.distance.textContent = distance <= enterDistance ? `E / Bin · ${closest.name}` : `${Math.ceil(distance)} m · Sarı araç işaretine git.`;
    }
    if (inLab) updateLab();
  }
  const original = camera.position.clone();
  const eye = landscape(original.x,original.z), target = landscape(look.x,look.z);
  camera.position.set(eye.x, original.y+eye.y, eye.z);
  camera.lookAt(target.x,look.y+target.y,target.z);
  // Three's per-mesh bounds are in grid space. Cull each actor once, in
  // landscape coordinates, so nearby parts cannot vanish on sharp bends.
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  for (const actor of [...garage,...traffic,...people,...pets]) {
    const g = actor.g;
    if (!g.userData.cullAsGroup) {
      g.traverse(o=>{o.frustumCulled=false;});
      g.userData.cullAsGroup=true;
    }
    const p=landscape(g.position.x,g.position.z);
    bounds.center.set(p.x,p.y+1,p.z);
    g.visible=actor===player || (bounds.center.distanceToSquared(camera.position)<(actor.wheels?78:53)**2 && frustum.intersectsSphere(bounds));
    if (g.visible && actor.wheels) alignVehicle(g);
  }
  renderer.render(scene, camera);
  conversation(elapsed,state==='run',muted,people,camera,sound);
  camera.position.copy(original);
  if (pendingPhoto) {
    capture(pendingPhoto);
    pendingPhoto = undefined;
  }
  requestAnimationFrame(frame);
}
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1 ? 66 : 54;
  camera.updateProjectionMatrix();
  const scale = Math.min(.8, 480 / Math.min(innerWidth, innerHeight));
  renderer.setSize(Math.round(innerWidth * scale), Math.round(innerHeight * scale), false);
}

try {
  renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
} catch (error) {
  console.error('WebGL 2 could not initialize', error);
  ui.subtitle.textContent = '3B sahne başlatılamadı. WebGL 2 destekli güncel bir tarayıcı kullan ve donanım hızlandırmanın açık olduğundan emin ol.';
  ui.start.disabled = true;
}
if (renderer) {
  renderer.domElement.style.imageRendering = "pixelated";
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  // Only static scenery casts sun shadows.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  ui.stage.append(renderer.domElement);
  stream = makeWorld(scene, available.map(car => car.home));
  avatar = pedestrian(0xdb883e, 0xc79a7f);
  avatar.g.visible = false;
  scene.add(avatar.g);
  makeGarage();
  beacon = marker(scene);
  makeActors();
  selectTarget();
  resize();
  addEventListener('resize', resize);
  requestAnimationFrame(frame);
}

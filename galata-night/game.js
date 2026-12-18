import * as T from 'three';
import { createEngine } from './engine-audio.js';
import { blocks, carMesh, checkpoints, makeWorld, marker, pedestrian, random, sidewalks } from './world.js';

const $ = id => document.getElementById(id);
const ui = Object.fromEntries([
  'stage', 'sound', 'lab', 'pause', 'hud', 'counter', 'target', 'distance', 'notice', 'map', 'speed',
  'tach', 'gear', 'surface', 'touch', 'lab-panel', 'lab-data', 'overlay', 'intro-label', 'title', 'subtitle', 'start', 'keys', 'flash', 'postcard', 'vehicle', 'speedometer',
].map(id => [id, $(id)]));
const clamp = T.MathUtils.clamp;
const mix = T.MathUtils.lerp;
const mod = T.MathUtils.euclideanModulo;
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
  const updateEngine = createEngine(context, samples, mute);
  const drizzle = context.createBufferSource(), tone = context.createBiquadFilter(), rain = context.createGain();
  drizzle.buffer = samples; drizzle.loop = true; tone.type = 'lowpass'; tone.frequency.value = 980; rain.gain.value = 0;
  drizzle.connect(tone).connect(rain).connect(mute); drizzle.start();
  return {
    context, mute,
    update(speed, active, skid, engine = active, throttle = 0) {
      const t = context.currentTime;
      updateEngine(speed, throttle, engine);
      rain.gain.setTargetAtTime(active ? (skid ? .28 : .13) : 0, t, .13);
      tone.frequency.setTargetAtTime(skid ? 2600 : 880 + Math.abs(speed) * 21, t, .12);
    },
    chime(final) {
      const now = context.currentTime;
      for (const [i, f] of (final ? [392, 523.25, 659.25, 783.99] : [523.25, 659.25, 783.99]).entries()) {
        const note = context.createOscillator(), v = context.createGain();
        const t = now + .068 * i;
        note.type = 'sine'; note.frequency.value = f;
        v.gain.setValueAtTime(.001, t);
        v.gain.exponentialRampToValueAtTime(.16, t + .025);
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

const rainCount = 720;
const rainPositions = new Float32Array(rainCount * 6);
const drops = Array.from({ length: rainCount }, () => ({
  x: random() * 64 - 32, y: random() * 24, z: random() * 64 - 32, v: 13 + random() * 14,
}));
const rainGeo = new T.BufferGeometry();
rainGeo.setAttribute('position', new T.BufferAttribute(rainPositions, 3).setUsage(T.DynamicDrawUsage));
const rain = new T.LineSegments(rainGeo, new T.LineBasicMaterial({ color: 0xa6c2ee, transparent: true, opacity: .29, depthWrite: false }));
rain.frustumCulled = false;
rain.layers.set(1);
camera.layers.enable(1);
scene.add(rain);
function rainfall(dt) {
  const subject = onFoot ? walker : pose;
  const x = mix(camera.position.x, subject.x, .45), z = mix(camera.position.z, subject.z, .45);
  for (let i = 0; i < rainCount; i++) {
    const drop = drops[i], at = i * 6;
    drop.y -= drop.v * dt; drop.x -= dt * 2.5;
    if (drop.y < .18) { drop.y += 24; drop.z = random() * 64 - 32; }
    const dx = mod(drop.x + 32, 64) - 32;
    rainPositions[at] = dx + x; rainPositions[at + 1] = drop.y; rainPositions[at + 2] = z + drop.z;
    rainPositions[at + 3] = dx + x + .087; rainPositions[at + 4] = drop.y + drop.v * .021; rainPositions[at + 5] = z + drop.z + .03;
  }
  rainGeo.attributes.position.needsUpdate = true;
}

let renderer, player, avatar, beacon;
let garage = [];
const ahead = new T.Vector3();
const closeAhead = new T.Vector3();
const look = new T.Vector3(0, 5, 24), desired = new T.Vector3(), focus = new T.Vector3();
function blocked(x, z, margin) {
  return Math.abs(x) > 46 || z > 65 || z < -82 ||
    blocks.some(b => Math.abs(x - b.x) < b.w + margin && Math.abs(z - b.z) < b.d + margin);
}
function terrain(x, z) {
  if (z < -57 && Math.abs(x) < 14) return 'MEYDAN';
  return [-30, 0, 30].some(lane => Math.abs(x - lane) < 5) ||
    [-53, -24, 24, 55].some(cross => Math.abs(z - cross) < 5) ? 'ISLAK ASFALT' : 'KALDIRIM';
}
function carClearance(g, x, z, halfWidth, halfLength) {
  const ox = x - g.position.x, oz = z - g.position.z;
  const sin = Math.sin(g.rotation.y), cos = Math.cos(g.rotation.y);
  return Math.max(Math.abs(ox * cos - oz * sin) - halfWidth, Math.abs(ox * sin + oz * cos) - halfLength);
}
function walkable(x, z, from) {
  if (blocked(x, z, .28) || garage.some(({ g }) => carClearance(g, x, z, 1.17, 2.03) < 0)) return false;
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
  const ends = [-1.12, 1.12];
  const hitsBuilding = ends.some(end => blocked(x + end * dx, z + end * dz, .87));
  const hitsCar = [...garage, ...traffic].some(car => {
    const { g } = car;
    return car !== player && carClearance(g, x, z, 1.77, 2.8) < 0 &&
      Math.hypot(x - g.position.x, z - g.position.z) < Math.hypot(pose.x - g.position.x, pose.z - g.position.z);
  });
  const yields = people.some(({ g }) => Math.hypot(g.position.x - x, g.position.z - z) < 1.32 &&
    Math.hypot(g.position.x - x, g.position.z - z) < Math.hypot(g.position.x - pose.x, g.position.z - pose.z));
  if (hitsBuilding || hitsCar || yields) {
    if (Math.abs(pose.speed) > 3 && noticeUntil < elapsed) notify(yields ? 'Yayaya yol ver' : hitsCar ? 'Trafiğe dikkat' : 'Dar sokak • R ile yola dön', 1.05);
    pose.speed = 0;
  } else {
    pose.x = x; pose.z = z;
  }
  player.g.position.set(pose.x, offRoad ? .22 : .031, pose.z);
  player.g.rotation.set(0, -pose.heading, steer * Math.min(Math.abs(pose.speed) * .0018, .03));
  player.setBraking(brake || (throttle < 0 && pose.speed >= 0));
  for (const wheel of player.wheels) wheel.rotation.x -= pose.speed * dt / .32;
  const underPower = !brake && throttle !== 0 && pose.speed * throttle >= 0;
  sound?.update(pose.speed, true, brake && Math.abs(pose.speed) > 4, true, underPower ? 1 : 0);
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
  ui.distance.textContent = `${Math.ceil(distance)} m · ${target.hint}`;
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
  for (const p of people) {
    p.t += dt * p.dir * p.pace;
    if (p.t >= 1 || p.t <= 0) { p.t = clamp(p.t, 0, 1); p.dir *= -1; }
    p.phase += dt * 8.6;
    p.g.position.set(mix(p.x, p.ex, p.t), p.ground + Math.abs(Math.sin(p.phase)) * .042, mix(p.z, p.ez, p.t));
    p.g.rotation.y = Math.atan2((p.x - p.ex) * p.dir, (p.z - p.ez) * p.dir);
    p.flag.position.set(p.dir > 0 ? p.ex : p.x, .61, p.dir > 0 ? p.ez : p.z);
    const swing = Math.sin(p.phase) * .5;
    animateStride(p.limbs, swing);
  }
}

function chase(dt) {
  const subject = onFoot ? walker : pose;
  const f = onFoot ? 0 : Math.abs(pose.speed) / 20;
  const dx = Math.sin(subject.heading), dz = -Math.cos(subject.heading);
  const back = onFoot ? 4.1 : 6.7 + f * 1.8;
  desired.set(subject.x - dx * back, onFoot ? 2.65 : 3.75 + f * .95, subject.z - dz * back);
  for (let t = .25; t <= 1; t += .25) {
    if (blocked(mix(subject.x, desired.x, t), mix(subject.z, desired.z, t), .4)) {
      const safe = t - .23;
      desired.x = mix(subject.x, desired.x, safe);
      desired.z = mix(subject.z, desired.z, safe);
      break;
    }
  }
  camera.position.lerp(desired, 1 - Math.exp(-7 * dt));
  if (blocked(camera.position.x, camera.position.z, .27)) camera.position.copy(desired);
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
for (const x of [-30, 0, 30]) svg('rect', { x: x - 4.6, y: -56, width: 9.2, height: 122, fill: '#444256' });
for (const z of [-53, -24, 24, 55]) svg('rect', { x: -40, y: z - 4.6, width: 80, height: 9.2, fill: '#444256' });
svg('circle', { cx: 0, cy: -71, r: 8, fill: '#6c5662', stroke: '#cda785' });
const mapTarget = svg('circle', { r: 4.2, fill: '#ffcb73' });
const mapPlayer = svg('path', { d: 'M 0 -7 L 4.5 4 L 0 2 L -4.5 4 Z', fill: '#6cf8ef', stroke: '#10293a', 'stroke-width': '1.2' });
const enterDistance = 3.25;
function nearestCar() {
  let closest, distance = Infinity;
  for (const car of garage) {
    const d = Math.hypot(walker.x - car.pose.x, walker.z - car.pose.z);
    if (d < distance) { closest = car; distance = d; }
  }
  return { closest, distance };
}
function makeGarage() {
  const available = [
    { name: 'Görkem’in arabası', style: 'player', color: 0x9b344b, home: startPose },
    { name: 'Sarı taksi', style: 'taxi', color: 0xe7b445, home: { x: -4.45, z: 61.2, heading: 0 } },
    { name: 'Mavi station wagon', style: 'wagon', color: 0x3e6e9a, home: { x: 4.45, z: 3, heading: 0 } },
    { name: 'Yeşil sedan', style: 'sedan', color: 0x547b55, home: { x: 34.45, z: -37, heading: 0 } },
  ];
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
    car.pin.setAttribute('transform', `translate(${x} ${z}) rotate(${heading * 180 / Math.PI})`);
  }
  if (walking) {
    ui.target.textContent = 'Yaya modu';
    sound?.update(0, true, false, false);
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
  const occupied = [...garage, ...traffic].filter(car => car !== player);
  const direction = savedPose.heading;
  const free = [0, -4.2, 4.2, -8.4, 8.4].map(offset => ({
    x: savedPose.x + Math.sin(direction) * offset,
    z: savedPose.z - Math.cos(direction) * offset,
    heading: direction,
  })).find(({ x, z }) => [-1.12, 1.12].every(end => !blocked(x + Math.sin(direction) * end, z - Math.cos(direction) * end, .87)) &&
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
    sound?.update(0, false, false);
  }
  if (state === 'paused') {
    ui['intro-label'].textContent = onFoot ? 'YAYA MODU · OYUN DURAKLATILDI' : 'KONTAK AÇIK · SÜRÜŞ DURAKLATILDI';
    ui.title.innerHTML = 'MOLA<span>GALATA BEKLİYOR</span>';
    ui.subtitle.textContent = `Sıradaki fotoğraf noktası: ${checkpoints[checkpoint].name}.`;
    ui.start.innerHTML = 'OYUNA DÖN <span>↗</span>';
  }
  if (state === 'won') {
    ui['intro-label'].textContent = '03 / 03 · KARTPOSTAL TAMAMLANDI';
    ui.title.innerHTML = 'GALATA<span>GÖRKEM’İN GECE TURU</span>';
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
    resetGarage(); setWalkMode(false); chase(1); noticeUntil = 0; ui.notice.textContent = '';
  }
  setState('run');
  if (onFoot) sound?.update(0, true, false, false);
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

let last = performance.now(), hudTick = 0;
function frame(time) {
  const dt = clamp((time - last) / 1000, 0, .075);
  last = time;
  if (state !== 'paused') {
    elapsed += dt;
    moveActors(dt);
    if (state === 'run') {
      if (onFoot) walk(dt);
      else drive(dt);
      chase(dt);
    } else if (state === 'intro') {
      camera.position.set(-1.7 + Math.sin(elapsed * .21) * 1.35, 7.4, -29);
      look.set(camera.aspect < 1 ? -5.4 : -16, 16.3, -72);
    }
    camera.lookAt(look);
    for (const car of traffic) car.g.visible = car.g.position.distanceToSquared(camera.position) < 85 ** 2;
    for (const p of people) p.g.visible = p.g.position.distanceToSquared(camera.position) < 57 ** 2;
    rainfall(dt);
    beacon.g.visible = state === 'run' && !onFoot;
    beacon.top.rotation.y = elapsed * 1.65;
    beacon.top.position.y = 2.5 + Math.sin(elapsed * 2.65) * .21;
    beacon.ring.scale.setScalar(1 + Math.sin(elapsed * 3) * .092);
    if (noticeUntil && elapsed > noticeUntil) { ui.notice.textContent = ''; noticeUntil = 0; }
  }
  if (time > hudTick) {
    hudTick = time + 80;
    const subject = onFoot ? walker : pose;
    mapPlayer.setAttribute('transform', `translate(${subject.x} ${subject.z}) rotate(${subject.heading * 180 / Math.PI})`);
    ui.speed.textContent = String(Math.round(Math.abs(pose.speed) * 3.6)).padStart(3, '0');
    ui.tach.style.transform = `scaleX(${Math.abs(pose.speed) / 20})`;
    ui.gear.textContent = pose.speed < -.1 ? 'R' : pose.speed > .1 ? 'D' : 'N';
    ui.surface.textContent = terrain(pose.x, pose.z);
    if (onFoot) {
      const { closest, distance } = nearestCar();
      ui.distance.textContent = distance <= enterDistance ? `E / Bin · ${closest.name}` : `${Math.ceil(distance)} m · Sarı araç işaretine git.`;
    }
    if (inLab) updateLab();
  }
  renderer.render(scene, camera);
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
  renderer.setSize(innerWidth, innerHeight);
}

try {
  renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (error) {
  console.error('WebGL 2 could not initialize', error);
  ui.subtitle.textContent = '3B sahne başlatılamadı. WebGL 2 destekli güncel bir tarayıcı kullan ve donanım hızlandırmanın açık olduğundan emin ol.';
  ui.start.disabled = true;
}
if (renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.45));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;
  ui.stage.append(renderer.domElement);
  makeWorld(scene);
  avatar = pedestrian(0xdb883e, 0xc79a7f, false);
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

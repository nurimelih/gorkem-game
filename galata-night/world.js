import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const checkpoints = [
  { x: 0, z: 32, name: 'Fenerli Sokak', hint: 'İlk ışık halkasına doğru dümdüz sür.' },
  { x: 30, z: -24, name: 'Tramvay Durağı', hint: 'Kuzeye devam et, tabelalı kavşaktan sağa dön.' },
  { x: 0, z: -53, name: 'Galata Meydanı', hint: 'Kuzeydeki son kavşaktan kuleye doğru sola dön.' },
];
export const blocks = [];
export const sidewalks = [];
let seed = 59;
export function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const pick = arr => arr[Math.floor(random() * arr.length)];
const mat = (color, extra) => new T.MeshStandardMaterial({ color, roughness: .8, ...extra });
const lit = color => new T.MeshBasicMaterial({ color, toneMapped: false });
const box = new T.BoxGeometry();
const coachwork = new RoundedBoxGeometry(1, 1, 1, 2, .11);
const dummy = new T.Object3D();
const batches = new Map();
function slab(m, x, y, z, w, h, d, ry = 0) {
  dummy.position.set(x, y, z);
  dummy.scale.set(w, h, d);
  dummy.rotation.set(0, ry, 0);
  dummy.updateMatrix();
  if (!batches.has(m)) batches.set(m, []);
  batches.get(m).push(dummy.matrix.clone());
}
function mesh(parent, geometry, material, x, y, z) {
  const o = new T.Mesh(geometry, material);
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
function texture(w, h, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  paint(canvas.getContext('2d'), w, h);
  const image = new T.CanvasTexture(canvas);
  image.colorSpace = T.SRGBColorSpace;
  image.anisotropy = 4;
  return image;
}
const glowTexture = texture(64, 64, (ctx, w) => {
  const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  g.addColorStop(0, '#fff'); g.addColorStop(.15, '#ffffffaa'); g.addColorStop(1, '#ffffff00');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, w);
});
const plane = new T.PlaneGeometry();
function glow(parent, x, y, z, size, color, opacity, ground = false) {
  const options = { map: glowTexture, color, opacity, depthWrite: false, transparent: true, blending: T.AdditiveBlending, toneMapped: false };
  const o = ground ? new T.Mesh(plane, new T.MeshBasicMaterial(options)) : new T.Sprite(new T.SpriteMaterial(options));
  if (ground) o.rotation.x = -Math.PI / 2;
  o.scale.set(size, size, 1);
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
const mold = mat(0x736272), jamb = mat(0x242131), rim = mat(0x41384d);
const paving = mat(0x504959), curb = mat(0x908083);
const windows = [lit(0xffc586), lit(0xb87545), lit(0x9bd5ed), mat(0x232e45), mat(0x26263b)];
const walls = [0x6a484b, 0x9c7368, 0x6d6279, 0x65565a, 0x9a806f, 0x535f70].map(color => mat(color));
const shopCloth = [0x9d302e, 0x235c62, 0x57344f].map(color => mat(color));
const signs = ['GALATA KAHVESİ', 'KARAKÖY PLAK', 'BOĞAZ BÜFE', 'FOTO GALATA', 'GECE FIRINI', 'GALATA TRAMVAY'];
const signMats = signs.map((name, i) => new T.MeshBasicMaterial({
  map: texture(384, 80, (c, w, h) => {
    c.fillStyle = i % 2 ? '#0c2030' : '#380f27'; c.fillRect(0, 0, w, h);
    c.strokeStyle = i % 2 ? '#7df5e7' : '#ffae6b'; c.lineWidth = 3; c.strokeRect(4, 4, w - 8, h - 8);
    c.fillStyle = c.strokeStyle; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 32px sans-serif'; c.fillText(name, w / 2, h / 2, w - 22);
  }), toneMapped: false,
}));

function building(scene, x, z, w, d, h, shopSide) {
  blocks.push({ x, z, w: w / 2, d: d / 2 });
  slab(pick(walls), x, h / 2, z, w, h, d);
  slab(rim, x, h, z, w + .45, .26, d + .45);
  slab(mold, x, h - .39, z, w + .16, .15, d + .16);
  slab(mold, x, 3.04, z, w + .14, .14, d + .14);
  slab(rim, x + w * .28, h + .55, z - d * .24, 1, 1.1, 1.15);
  for (let side = 0; side < 4; side++) {
    const alongX = side % 2 === 0;
    const dir = side < 2 ? 1 : -1;
    const span = alongX ? w : d;
    const count = Math.floor(span / 2.15);
    const faceX = x + (alongX ? 0 : dir * w / 2);
    const faceZ = z + (alongX ? dir * d / 2 : 0);
    const a = side * Math.PI / 2;
    const at = (u, depth) => [faceX + Math.cos(a) * u + Math.sin(a) * depth, faceZ - Math.sin(a) * u + Math.cos(a) * depth];
    for (let j = 0; j < count; j++) {
      const u = (j - (count - 1) / 2) * span / count;
      const [xx, zz] = at(u, .04);
      for (let y = 4.3; y < h - 1; y += 2.45) {
        slab(jamb, xx, y, zz, 1.13, 1.46, .15, a);
        const [gx, gz] = at(u, .13);
        const m = pick(windows);
        slab(m, gx, y, gz, .83, 1.16, .035, a);
        slab(jamb, gx + Math.sin(a) * .028, y, gz + Math.cos(a) * .028, .055, 1.15, .035, a);
        slab(mold, gx, y - .74, gz, 1.2, .10, .28, a);
        if (j % 3 === 1 && y < 5) {
          const [bx, bz] = at(u, .48);
          slab(rim, bx, y - .79, bz, 1.65, .13, 1.08, a);
          const [rx, rz] = at(u, .99);
          slab(jamb, rx, y - .39, rz, 1.62, .05, .06, a);
          for (let k = -2; k <= 2; k++) {
            const [sx, sz] = at(u + k * .36, 1);
            slab(jamb, sx, y - .57, sz, .035, .42, .04, a);
          }
        }
      }
    }
    if (side === shopSide) {
      const [sx, sz] = at(0, .12);
      slab(jamb, sx, 1.45, sz, Math.min(5.3, span - .8), 2.78, .23, a);
      for (const u of [-1.34, 0, 1.34]) {
        const [gx, gz] = at(u, .26);
        slab(windows[0], gx, 1.41, gz, 1.2, 1.96, .06, a);
        slab(jamb, gx, 1.24, gz, 1.23, .055, .1, a);
      }
      const [ax, az] = at(0, .61);
      slab(pick(shopCloth), ax, 2.43, az, 5.32, .16, 1.05, a);
      const [tx, tz] = at(0, .3);
      const sign = mesh(scene, plane, pick(signMats), tx, 2.85, tz);
      sign.scale.set(4.5, .61, 1); sign.rotation.y = a;
      glow(scene, tx, 2.8, tz, 5, 0xff7840, .19);
      const [px, pz] = at(0, 2.6);
      glow(scene, px, .25, pz, 6, 0xff782e, .19, true);
    }
  }
}

const iron = mat(0x232b39), gold = lit(0xffcd85), turquoise = lit(0x66e8e4), cobble = mat(0x685965);
function lamp(scene, x, z, color = 0xff9d49) {
  slab(iron, x, 2.18, z, .13, 4.35, .13);
  slab(iron, x, .32, z, .30, .65, .30);
  slab(iron, x, 4.4, z, .42, .09, .42);
  slab(color === 0xff9d49 ? gold : turquoise, x, 4.22, z, .26, .27, .26);
  glow(scene, x, 4.22, z, 2.45, color, .86);
  glow(scene, x, .27, z, 9.5, color, .24, true);
}
function tower(scene) {
  blocks.push({ x: 0, z: -72, w: 7.3, d: 7.3 });
  const stoneMap = texture(1024, 1024, (c, w, h) => {
    c.fillStyle = '#4d3025'; c.fillRect(0, 0, w, h);
    for (let row = 0; row < 38; row++) for (let col = -1; col < 28; col++) {
      const b = Math.floor(119 + random() * 61);
      c.fillStyle = `rgb(${b},${b * .82},${b * .69})`;
      c.fillRect((col + (row % 2) * .5) * 38, row * 27, 35, 24);
    }
  });
  const stone = mat(0xe4c3a6, { map: stoneMap, emissive: 0x67391c, emissiveIntensity: .65 });
  const cap = mat(0x304857, { metalness: .33, emissive: 0x12263a, emissiveIntensity: .8 });
  const cyl = (r, rb, h, y, m) => mesh(scene, new T.CylinderGeometry(r, rb, h, 32), m, 0, y, -72);
  cyl(7.7, 8, .40, .25, cobble); cyl(7.23, 7.45, .30, .53, cobble);
  cyl(5.6, 6.05, 24, 12.6, stone);
  for (const [r, y] of [[5.86, 2.8], [5.82, 17.5], [6.24, 23.2], [6.42, 24], [6.21, 28.1]]) cyl(r, r, .32, y, stone);
  cyl(6.11, 6.37, 4, 26, stone);
  cyl(.08, 6.4, 8.3, 32.4, cap);
  cyl(.045, .12, 1.25, 37, gold);
  mesh(scene, new T.SphereGeometry(.22, 8, 6), gold, 0, 37.6, -72);
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    const x = Math.sin(a), z = Math.cos(a);
    slab(rim, x * 6.15, 26.1, -72 + z * 6.15, 1.25, 2.7, .28, a);
    slab(gold, x * 6.32, 26.05, -72 + z * 6.32, .91, 1.96, .08, a);
    mesh(scene, new T.SphereGeometry(.46, 10, 6), gold, x * 6.31, 26.99, -72 + z * 6.31).scale.z = .24;
    slab(jamb, x * 6.38, 26.0, -72 + z * 6.38, .06, 2.0, .11, a);
    if (i % 2 === 0) for (const height of [9.5, 16, 20.7]) {
      slab(jamb, x * 5.79, height, -72 + z * 5.79, .53, 1.14, .31, a);
      slab(windows[1], x * 5.96, height, -72 + z * 5.96, .32, .86, .05, a);
    }
    if (i % 4 === 0) {
      const spot = new T.SpotLight(0xffae6d, 440, 39, .43, .6, 1.6);
      spot.position.set(x * 9.1, .7, -72 + z * 9.1);
      spot.target.position.set(x * 4.2, 18, -72 + z * 4.2);
      scene.add(spot, spot.target);
    }
  }
}

export function makeWorld(scene) {
  scene.fog = new T.FogExp2(0x282842, .0093);
  const sky = new T.Mesh(new T.SphereGeometry(205, 32, 18), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 v;
    void main(){vec3 d=normalize(v);float h=max(d.y,0.);
    vec3 c=mix(vec3(.24,.18,.28),vec3(.039,.055,.12),smoothstep(0.,.61,h));
    float glow=pow(max(0.,dot(d,normalize(vec3(.32,.08,-1.)))),16.);
    c+=vec3(.20,.096,.07)*glow;gl_FragColor=vec4(c,1.);}`,
  }));
  scene.add(sky, new T.HemisphereLight(0xb4caff, 0x635265, 1.85));
  const key = new T.DirectionalLight(0xafcfff, 1.22);
  key.position.set(-20, 36, 24);
  scene.add(key);
  const moon = mesh(scene, new T.SphereGeometry(3.2, 24, 12), lit(0xffdfbc), 10, 52, -147);
  glow(scene, ...moon.position.toArray(), 25, 0xffbba4, .45);

  const mirror = new Reflector(new T.PlaneGeometry(256, 256), {
    textureWidth: 768, textureHeight: 768, color: 0x6e6278, clipBias: .002, multisample: 0,
  });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.y = -.018;
  scene.add(mirror);
  const asphalt = texture(128, 128, (c, w, h) => {
    c.fillStyle = '#252537aa'; c.fillRect(0, 0, w, h);
    for (let n = 0; n < 6800; n++) {
      const v = 50 + Math.floor(random() * 85);
      c.fillStyle = `rgba(${v},${v},${v + 12},${random() * .23})`;
      c.fillRect(random() * w, random() * h, random() * 2 + .3, random() * 2 + .3);
    }
  });
  asphalt.wrapS = asphalt.wrapT = T.RepeatWrapping;
  asphalt.repeat.set(28, 28);
  mesh(scene, new T.PlaneGeometry(256, 256), mat(0xb1a7be, { map: asphalt, transparent: true, depthWrite: false }), 0, -.006, 0).rotation.x = -Math.PI / 2;

  const rows = [[-75, -58], [-47.9, -29], [-19, 19], [29, 50], [60, 75]];
  const cols = [[-52, -35], [-25, -5], [5, 25], [35, 52]];
  for (const [l, r] of cols) for (const [n, s] of rows) {
    if (n === -75 && Math.abs((l + r) / 2) < 20) continue;
    const x = (l + r) / 2, z = (n + s) / 2;
    slab(curb, x, .095, z, r - l, .19, s - n);
    slab(paving, x, .195, z, r - l - .28, .065, s - n - .28);
    const count = Math.ceil((s - n) / 12);
    for (let j = 0; j < count; j++) {
      const span = (s - n - 4.5) / count;
      const shopSide = x < 0 ? 1 : 3;
      const wz = n + 2.25 + span * (j + .5);
      building(scene, x + (random() - .5) * 1.1, wz, r - l - 5.7, span - .36, 8 + random() * 9, j % 2 === 0 ? shopSide : -1);
    }
    for (const xx of [l + .55, r - .55]) {
      lamp(scene, xx, n + 1.42, x > 26 ? 0x5be8e9 : 0xff9d49);
      if (s - n > 25) lamp(scene, xx, s - 5);
    }
    sidewalks.push([l + 1.25, n + 1.2, l + 1.25, s - 1.2], [r - 1.25, s - 1.2, r - 1.25, n + 1.2]);
  }
  tower(scene);
  const plaza = new T.CircleGeometry(12.5, 32, 0, Math.PI * 2);
  mesh(scene, plaza, paving, 0, .025, -72).rotation.x = -Math.PI / 2;
  for (const x of [-10.2, 10.2]) for (const z of [-64, -78]) lamp(scene, x, z);
  for (const z of [-61, -81]) {
    const wire = [];
    for (let i = 0; i < 17; i++) {
      const x = (i - 8) * 1.35, y = 5.25 + .009 * x * x;
      wire.push(new T.Vector3(x, y, z));
      if (i % 2 === 0) {
        slab(gold, x, y - .12, z, .1, .14, .1);
        glow(scene, x, y - .12, z, 1.1, 0xff9f59, .66);
      }
    }
    scene.add(new T.Line(new T.BufferGeometry().setFromPoints(wire), new T.LineBasicMaterial({ color: 0x292a37 })));
  }
  const stripes = mat(0xcbb5a1);
  for (const z of [-47.2, -17.9, 17.8, 48.8]) for (let i = -4; i <= 4; i++) {
    slab(stripes, i * .88, .011, z, .46, .024, 1.3);
  }
  for (const x of [-30, 0, 30]) for (let z = -44; z < 64; z += 5.5) {
    if ([-24, 24, 55].every(c => Math.abs(z - c) > 5.5)) slab(stripes, x, .008, z, .09, .02, 2.2);
  }
  for (const x of [28.8, 31.2]) slab(iron, x, .004, -1, .1, .026, 102);
  for (let i = 0; i < 78; i++) {
    const x = -120 + random() * 240, z = -88 - random() * 65, h = 2 + random() * 12;
    slab(pick(walls), x, h / 2, z, 3 + random() * 7, h, 4 + random() * 9);
    if (i % 3 === 0) slab(windows[1], x, h * .7, z + 6, .28, .28, .17);
  }
  for (const [m, matrices] of batches) {
    const instanced = new T.InstancedMesh(box, m, matrices.length);
    matrices.forEach((v, i) => instanced.setMatrixAt(i, v));
    scene.add(instanced);
  }
  batches.clear();
}

function stampPart(parts, material, shape, x, y, z, w, h, d, rotation = 0) {
  const geometry = shape.index ? shape.toNonIndexed() : shape.clone();
  geometry.scale(w, h, d).rotateX(rotation).translate(x, y, z);
  if (!parts.has(material)) parts.set(material, []);
  parts.get(material).push(geometry);
}
function flushParts(group, parts) {
  for (const [material, shapes] of parts) {
    mesh(group, mergeGeometries(shapes), material, 0, 0, 0);
    for (const shape of shapes) shape.dispose();
  }
}
function quad(points) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.computeVertexNormals();
  return geometry;
}
function plate(text) {
  return new T.MeshBasicMaterial({ map: texture(192, 48, (c, w, h) => {
    c.fillStyle = '#eceef0'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#174a99'; c.fillRect(0, 0, 23, h);
    c.fillStyle = '#fff'; c.font = 'bold 12px sans-serif'; c.fillText('TR', 3, 38);
    c.fillStyle = '#18202c'; c.font = 'bold 27px monospace'; c.fillText(text, 28, 33, w - 34);
  }) });
}
const chrome = mat(0xa6afbb, { metalness: .48, roughness: .3 });
const rubber = mat(0x161820), grille = mat(0x10141b), lightFront = lit(0xcaedff), lightRear = lit(0xff2649);
const lightAmber = lit(0xff8e3b), redLens = mat(0x6a1a2e, { roughness: .25, emissive: 0x4c0a18 });
const platePlayer = plate('34 GRK 23');
const plateTraffic = plate('34 GLT 47');
const taxiSign = new T.MeshBasicMaterial({ map: texture(128, 40, (c, w, h) => {
  c.fillStyle = '#ffcb63'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#211b22'; c.font = 'bold 27px sans-serif'; c.textAlign = 'center'; c.fillText('TAKSİ', w / 2, 29);
}), toneMapped: false });
const carGlass = mat(0x8cafd0, {
  map: texture(128, 96, (c, w, h) => {
    const tint = c.createLinearGradient(0, 0, 0, h);
    tint.addColorStop(0, '#131d30'); tint.addColorStop(.37, '#384f69'); tint.addColorStop(1, '#15212a');
    c.fillStyle = tint; c.fillRect(0, 0, w, h);
    c.fillStyle = '#b8c2de31'; c.beginPath(); c.moveTo(38, 0); c.lineTo(72, 0); c.lineTo(18, h); c.lineTo(0, h); c.fill();
    c.fillStyle = '#121821'; c.fillRect(0, 0, w, 5); c.fillRect(0, h - 7, w, 7);
  }), side: T.DoubleSide, roughness: .28, metalness: .15,
});
const tireGeometry = new T.CylinderGeometry(.325, .325, .255, 18).rotateZ(Math.PI / 2);
const wheelFace = new T.CylinderGeometry(.238, .238, .022, 18).rotateZ(Math.PI / 2);
const rimRing = new T.TorusGeometry(.221, .014, 5, 18).rotateY(Math.PI / 2);
const hubCap = new T.CylinderGeometry(.065, .065, .032, 12).rotateZ(Math.PI / 2);
function alloy(side) {
  const fan = [
    rimRing.toNonIndexed().translate(side * .139, 0, 0),
    hubCap.toNonIndexed().translate(side * .14, 0, 0),
  ];
  for (let i = 0; i < 10; i++) {
    fan.push(box.toNonIndexed().scale(.025, .142, .032).translate(side * .147, .139, 0).rotateX(i * Math.PI / 5));
  }
  const geometry = mergeGeometries(fan);
  for (const spoke of fan) spoke.dispose();
  return geometry;
}
const alloys = [alloy(-1), alloy(1)];

export function carMesh(color, style = 'sedan', drivable = style === 'player') {
  const player = style === 'player', taxi = style === 'taxi', wagon = style === 'wagon';
  const g = new T.Group();
  const paint = mat(color, { roughness: .28, metalness: .25 });
  const parts = new Map();
  const brakeMaterial = drivable ? lightRear.clone() : lightRear;
  const badge = player ? gold : chrome;
  const rear = wagon ? 1.46 : .97;
  const shoulder = wagon ? 1.78 : 1.26;
  const roof = wagon ? 1.32 : 1.24;
  function part(m, w, h, d, x, y, z, shape = box) {
    stampPart(parts, m, shape, x, y, z, w, h, d);
  }
  function window(points) {
    const geometry = quad(points);
    part(carGlass, 1, 1, 1, 0, 0, 0, geometry);
    geometry.dispose();
  }
  part(paint, 1.88, .52, 3.64, 0, .55, 0, coachwork);
  part(paint, 1.75, .108, .9, 0, .81, -1.32, coachwork);
  part(paint, 1.73, .075, 1.79 - shoulder, 0, .798, (shoulder + 1.79) / 2, coachwork);
  part(paint, 1.37, .085, rear + .43, 0, roof, (rear - .43) / 2, coachwork);
  part(grille, 1.74, .155, 3.42, 0, .32, 0, coachwork);
  part(grille, 1.62, .20, .074, 0, .42, -1.795, coachwork);
  part(grille, 1.64, .17, .085, 0, .37, 1.795, coachwork);
  part(chrome, 1.48, .024, .061, 0, .45, 1.839);
  part(grille, .75, .18, .06, 0, .598, -1.82);
  for (let i = -4; i <= 4; i++) part(chrome, .021, .132, .02, i * .074, .601, -1.857);
  part(badge, .085, .047, .018, 0, .706, -1.815);
  part(badge, .091, .036, .021, 0, .693, 1.82);
  part(grille, .55, .141, .040, 0, .53, 1.828);
  part(player ? platePlayer : plateTraffic, .49, .113, .024, 0, .531, 1.858);
  part(player ? platePlayer : plateTraffic, .39, .094, .024, 0, .405, -1.847);
  window([[-.765, .805, -.90], [.765, .805, -.90], [.64, roof, -.43], [-.64, roof, -.43]]);
  window([[-.77, .804, shoulder], [.77, .804, shoulder], [.64, roof, rear], [-.64, roof, rear]]);
  const wheels = [];
  for (const x of [-.92, .92]) {
    const side = Math.sign(x);
    window([[side * .774, .795, -.9], [side * .774, .795, shoulder], [side * .665, roof, rear], [side * .665, roof, -.43]]);
    const corners = [[side * .779, .80, .16], [side * .779, .80, .23], [side * .67, roof, .27], [side * .67, roof, .20]];
    const pillar = quad(side < 0 ? corners : corners.reverse());
    part(iron, 1, 1, 1, 0, 0, 0, pillar);
    pillar.dispose();
    part(chrome, .035, .023, shoulder + .90, side * .787, .806, (shoulder - .9) / 2);
    part(grille, .018, .35, .018, side * .941, .596, .19);
    for (const z of [.02, .87]) part(chrome, .025, .027, .14, side * .948, .694, z);
    part(paint, .24, .105, .21, side * .91, .957, -.63, coachwork);
    part(chrome, .146, .057, .028, side * .933, .961, -.51, coachwork);
    part(grille, .475, .159, .046, side * .66, .634, -1.822, coachwork);
    part(lightFront, .310, .069, .019, side * .622, .644, -1.851, coachwork);
    part(lightAmber, .07, .042, .018, side * .837, .64, -1.846);
    part(redLens, .447, .154, .05, side * .667, .645, 1.823, coachwork);
    for (const y of [.619, .665]) part(brakeMaterial, .345, .016, .027, side * .66, y, 1.853);
    part(lightAmber, .059, .037, .025, side * .849, .653, 1.85);
    part(chrome, .139, .069, .136, side * .60, .289, 1.776, coachwork);
    for (const z of [-1.13, 1.18]) {
      part(paint, .108, .085, .623, side * .91, .653, z, coachwork);
      const hub = new T.Group(); hub.position.set(x, .32, z);
      mesh(hub, tireGeometry, rubber, 0, 0, 0);
      mesh(hub, wheelFace, grille, side * .115, 0, 0);
      mesh(hub, alloys[side > 0 ? 1 : 0], chrome, 0, 0, 0);
      g.add(hub); wheels.push(hub);
    }
  }
  if (taxi) {
    part(taxiSign, .49, .147, .242, 0, roof + .115, .34);
    part(grille, .53, .028, .29, 0, roof + .038, .34);
  }
  if (wagon) for (const x of [-.49, .49]) part(chrome, .038, .061, 1.22, x, roof + .061, .5, coachwork);
  flushParts(g, parts);
  const brakeGlows = [], drivingLights = [];
  if (drivable) {
    for (const x of [-.64, .64]) {
      drivingLights.push(glow(g, x, .66, -1.88, 1.8, 0xb9edff, .76));
      brakeGlows.push(glow(g, x, .63, 1.9, 1.32, 0xff2241, .58));
    }
    const beam = glow(g, 0, .03, -6.3, 11, 0xc2e4ff, .53, true);
    beam.scale.set(5.7, 13, 1);
    drivingLights.push(beam, glow(g, 0, .036, 2.1, 4.8, 0xfb233d, .33, true));
    const shadow = new T.Mesh(plane, new T.MeshBasicMaterial({
      map: glowTexture, color: 0x03030a, transparent: true, opacity: .8, depthWrite: false,
    }));
    shadow.position.y = .022; shadow.rotation.x = -Math.PI / 2; shadow.scale.set(3.2, 5.2, 1);
    g.add(shadow);
  }
  return {
    g, wheels,
    setDriving(active) {
      for (const light of drivingLights) light.visible = active;
      for (const light of brakeGlows) light.visible = active;
    },
    setBraking(active) {
      if (!drivable) return;
      brakeMaterial.color.setHex(active ? 0xff6961 : 0xda2140);
      for (const light of brakeGlows) light.material.opacity = active ? .96 : .58;
    },
  };
}

const coatBody = new T.CapsuleGeometry(.22, .36, 3, 7);
const headGeo = new T.SphereGeometry(.145, 8, 6);
const hairGeo = new T.SphereGeometry(.151, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2);
const sleeveGeo = new T.CapsuleGeometry(.071, .35, 2, 6);
const trouserGeo = mergeGeometries([sleeveGeo.toNonIndexed(), box.toNonIndexed().scale(.16, .09, .23).translate(0, -.26, -.05)]);
const umbrellaGeo = new T.SphereGeometry(.63, 10, 4, 0, Math.PI * 2, 0, Math.PI * .48);
const stemGeo = new T.CylinderGeometry(.018, .018, .52, 5);

export function pedestrian(color, skin, hasUmbrella = random() < .58) {
  const g = new T.Group();
  const clothes = mat(color), face = mat(skin);
  mesh(g, coatBody, clothes, 0, 1.17, 0).scale.z = .78;
  mesh(g, headGeo, face, 0, 1.69, 0);
  mesh(g, hairGeo, iron, 0, 1.73, 0);
  const limbs = [];
  for (const arm of [false, true]) for (const side of [-1, 1]) {
    const pivot = new T.Group();
    pivot.position.set(side * (arm ? .24 : .105), arm ? 1.36 : .85, 0);
    mesh(pivot, arm ? sleeveGeo : trouserGeo, arm ? clothes : iron, 0, -.24, 0);
    g.add(pivot); limbs.push(pivot);
  }
  if (hasUmbrella) {
    const umbrella = mesh(g, umbrellaGeo, clothes, 0, 1.98, 0);
    umbrella.scale.y = .43;
    mesh(g, stemGeo, iron, .13, 1.74, 0);
  }
  return { g, limbs };
}

export function marker(scene) {
  const g = new T.Group();
  const ring = mesh(g, new T.TorusGeometry(2.7, .052, 6, 48), lit(0xffd78a), 0, .055, 0);
  ring.rotation.x = -Math.PI / 2;
  const top = mesh(g, new T.OctahedronGeometry(.55), lit(0xffd370), 0, 2.5, 0);
  glow(g, 0, 2.5, 0, 3.5, 0xffaf39, .61);
  glow(g, 0, .035, 0, 7.5, 0xff9e4a, .4, true);
  const pillar = mesh(g, new T.CylinderGeometry(1.13, 2.16, 4.6, 24, 1, true), new T.MeshBasicMaterial({
    color: 0xffc45c, transparent: true, opacity: .105, blending: T.AdditiveBlending,
    depthWrite: false, side: T.DoubleSide,
  }), 0, 2.3, 0);
  scene.add(g);
  return { g, ring, top, pillar };
}

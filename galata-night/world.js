import asphalt from './asphalt_02.jpg';
import pavers from './concrete_pavers.jpg';
import { districtSeed, nearbyBlocks, district, bay, east, south } from './streets.js';
import * as T from 'three';
import plaster from './beige_wall_001.jpg';
import brick from './red_brick_03.jpg';
import worn from './wall_bricks_plaster.jpg';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const checkpoints = [
  { x: 0, z: 32, name: 'Fenerli Sokak', hint: 'Virajı takip edip ışık halkasına gir.' },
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
const mold = mat(0xe5d6bb), jamb = mat(0x343b3b), rim = mat(0x715448);
const paving = mat(0xfff4dc, {map: facade(pavers, 1)}), curb = mat(0xe1d8c8);
const windows = ['#92b4c5','#637e91','#bad1d9','#455462'].map(sky => mat(0xffffff, {
  map: texture(128, 192, c => {
    const g = c.createLinearGradient(0, 0, 30, 192);
    g.addColorStop(0, '#24323a'); g.addColorStop(.2, sky); g.addColorStop(1, '#293541');
    c.fillStyle = g; c.fillRect(0, 0, 128, 192);
    c.fillStyle = '#ffffff28';
    for (let i = 0; i < 22; i += 5) {
      c.fillRect(i, 0, 3, 192); c.fillRect(125 - i, 0, 3, 192);
    }
    c.fillStyle = '#273337'; c.fillRect(0, 55, 128, 6);
  }),
}));
// Repeat the masonry at a consistent scale on differently sized facades.
function facade(url, repeats) {
  const map = new T.TextureLoader().load(url, tex => {
    // Keep the photographed grain visible at the same scale as the voxel details.
    const sample = document.createElement('canvas');
    sample.width = sample.height = url === asphalt || url === pavers ? 128 : 256;
    sample.getContext('2d').drawImage(tex.image, 0, 0, sample.width, sample.height);
    tex.image = sample;
    tex.needsUpdate = true;
  });
  map.magFilter = T.NearestFilter;
  map.minFilter = T.NearestMipmapLinearFilter;
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(repeats, repeats);
  map.anisotropy = 4;
  return map;
}
const stucco = facade(plaster, 2), masonry = facade(brick, 4), exposed = facade(worn, 3);
const walls = [
  ...[0xffebca, 0xe7a880, 0xa7c7be, 0xf6cc81].map(color => mat(color, {map: stucco})),
  mat(0xffefde, {map: masonry}), mat(0xffebda, {map: exposed}),
];
const shopCloth = [0x9d302e, 0x235c62, 0x57344f].map(color => mat(color));
const signs = ['GALATA KAHVESİ', 'KARAKÖY PLAK', 'BOĞAZ BÜFE', 'FOTO GALATA', 'TAŞ FIRIN', 'GALATA TRAMVAY'];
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
    }
  }
}

const iron = mat(0x232b39), gold = lit(0xffcd85), turquoise = lit(0x66e8e4), cobble = mat(0xb8aca0);
function lamp(scene, x, z, color = 0xff9d49) {
  slab(iron, x, 2.18, z, .13, 4.35, .13);
  slab(iron, x, .32, z, .30, .65, .30);
  slab(iron, x, 4.4, z, .42, .09, .42);
  slab(color === 0xff9d49 ? gold : turquoise, x, 4.22, z, .26, .27, .26);
}
function tower(scene) {
  blocks.push({ x: 0, z: -72, w: 7.3, d: 7.3 });
  const stoneMap = facade(brick, 1);
  stoneMap.repeat.set(10, 6);
  const stone = mat(0xfff3e4, { map: stoneMap });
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
    slab(windows[0], x * 6.32, 26.05, -72 + z * 6.32, .91, 1.96, .08, a);
    mesh(scene, new T.SphereGeometry(.46, 10, 6), windows[0], x * 6.31, 26.99, -72 + z * 6.31).scale.z = .24;
    slab(jamb, x * 6.38, 26.0, -72 + z * 6.38, .06, 2.0, .11, a);
    if (i % 2 === 0) for (const height of [9.5, 16, 20.7]) {
      slab(jamb, x * 5.79, height, -72 + z * 5.79, .53, 1.14, .31, a);
      slab(windows[1], x * 5.96, height, -72 + z * 5.96, .32, .86, .05, a);
    }
  }
}

const bark = mat(0x68432c), soil = mat(0x473629);
const greens = [0x224b38, 0x558633, 0x95b842, 0x326d48].map(color => mat(color, {flatShading:true}));
const flowers = [0xf34362, 0xffb323, 0xfff6da].map(color => mat(color));
// Project paving in metres so adjoining plots never stretch or rotate the tiles.
paving.onBeforeCompile = shader => {
  shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
    #include <uv_vertex>
    vec4 townPos = vec4(position, 1.);
    #ifdef USE_INSTANCING
      townPos = instanceMatrix * townPos;
    #endif
    vMapUv = (modelMatrix * townPos).xz / 3.6;
  `);
};

function garden(x, z, base, width, length) {
  blocks.push({x, z, w:width / 2, d:length / 2});
  slab(mold, x, base + .16, z, width, .32, length);
  slab(soil, x, base + .33, z, width - .1, .04, length - .12);
  const fork = base + 2.25 + random() * .95;
  const spread = 1.2 + random() * .8;
  const tall = random() < .32;
  const tone = random() < .5 ? 0 : 1;
  slab(bark, x, (fork + base) / 2, z, .32, fork - base, .32);
  slab(bark, x, base + .68, z, .44, .72, .44);
  // Split at different heights, with brighter, smaller leaf clusters toward the tips.
  const phase = random() * 6.28;
  for (let i = 0; i < 7; i++) {
    const a = phase + i * 2.4;
    const reach = (tall ? .65 : 1) * spread * Math.sqrt(i / 7);
    const rise = (tall ? 3.8 : 2.85) * (1 - i / 10) + random() * .6;
    const dx = Math.sin(a) * reach, dz = Math.cos(a) * reach;
    for (let j = 0; j < 5; j++) {
      const t = j / 5, size = .28 - .1 * t;
      slab(bark, x + dx*t, fork + rise*t, z + dz*t, size, rise*.26, size);
      slab(bark, x + dx*(t+.1), fork + rise*(t+.1), z + dz*(t+.1),
        size + Math.abs(dx)/5, size, size + Math.abs(dz)/5);
    }
    const cx = x + dx, cy = fork + rise, cz = z + dz;
    const leaf = greens[tone ? 3 : 1];
    slab(leaf, cx, cy, cz, 1.25, 1.38, 1.25);
    for (let j = 0; j < 15; j++) {
      const angle = j * 2.4, dy = j / 7 - 1;
      const radius = Math.sqrt(1 - dy*dy) * (.62 + random()*.5);
      const size = .38 + random() * .49;
      const color = dy + random()*.6;
      slab(color < -.24 ? greens[0] : color > 1 ? greens[tone ? 1 : 2] : leaf,
        cx + Math.sin(angle)*radius, cy + dy, cz + Math.cos(angle)*radius, size, size, size);
    }
  }
  const bloom = pick(flowers);
  for (let i = 0; i < length * 3; i++) {
    const dz = z + (random() - .5) * (length - .45);
    const dx = x + (random() - .5) * (width - .38);
    slab(pick(greens), dx, base + .47, dz, .29, .24, .35);
    slab(bloom, dx, base + .71, dz, .09, .075, .09);
  }
}

const grass = mat(0x74a344), water = mat(0x188da8, {roughness:.44});
const foam = lit(0x9cdeeb), benchWood = mat(0xab6739);
function bench(x,z) {
  slab(benchWood,x,.71,z,2.25,.13,.58);
  slab(benchWood,x,1.05,z+.27,2.25,.46,.1);
  for (const d of [-.86,.86]) slab(iron,x+d,.46,z,.13,.48,.47);
  blocks.push({x,z,w:1.14,d:.32});
}
function square(x,z,w,d,park) {
  if (park) {
    for (const a of [-1,1]) for (const b of [-1,1]) {
      const cx = x+a*w*.22, cz=z+b*d*.22;
      slab(grass,cx,.245,cz,w*.37,.055,d*.37);
      garden(cx,cz,.27,1.55,2.1);
      garden(cx+a*1.65,cz+b*1.7,.27,1.1,1.25);
      for (let k=0;k<14;k++) slab(pick(flowers),cx+(random()-.5)*w*.32,.36,cz+(random()-.5)*d*.31,.16,.2,.16);
    }
  } else {
    slab(mold,x,.47,z,6,.5,6);
    slab(water,x,.73,z,5.55,.07,5.55);
    slab(cobble,x,1.29,z,.8,1.35,.8);
    slab(mold,x,1.97,z,2.35,.24,2.35);
    slab(foam,x,2.54,z,.16,1.12,.16);
    for (const a of [-1,1]) for (const b of [-1,1]) {
      slab(foam,x+a,1.35,z+b,.11,1.25,.11);
      garden(x+a*(w/2-3),z+b*(d/2-3),.23,1.35,1.6);
    }
    blocks.push({x,z,w:3,d:3});
  }
  for (const b of [-1,1]) bench(x,z+b*(d/2-2));
}
function waterfront({u,v,left,right,top,bottom},l,r,n,s) {
  const a = u===0 ? left+3 : l-5, b = u===2 ? right-3 : r+5;
  const c = v===0 ? top+3 : n-5, d = v===4 ? bottom-3 : s+5;
  slab(water,(a+b)/2,.05,(c+d)/2,b-a+.04,.10,d-c+.04);
  blocks.push({x:(a+b)/2,z:(c+d)/2,w:(b-a)/2,d:(d-c)/2});
  for (let k=0;k<36;k++) slab(foam,a+1+random()*(b-a-2),.138,c+random()*(d-c),.45+random()*2,.022,.1);
  if (u!==1) {
    const x = u===0 ? left+1.5 : right-1.5;
    const z0 = v===0 ? top : n-5, z1 = v===4 ? bottom : s+5;
    slab(paving,x,.12,(z0+z1)/2,3,.24,z1-z0);
    for (let z=z0;z<z1;z+=2) {
      const edge = x+(u===0 ? 1.38 : -1.38);
      slab(iron,edge,.7,z,.12,1.1,.12);
      slab(iron,edge,1.18,z+1,.09,.09,2.02);
    }
    lamp(null,x+(u===0 ? 1 : -1),n+2);
  }
  if (v===0 || v===4) slab(paving,(a+b)/2,.12,v===0 ? top+1.5 : bottom-1.5,b-a,.24,3);
  if (random()<.48) {
    const x=(a+b)/2, z=(c+d)/2;
    slab(pick(shopCloth),x,.44,z,4.8,.65,1.86);
    slab(mold,x,.84,z,4.45,.18,1.67);
    slab(iron,x,3.4,z,.07,5.2,.07);
    for (let k=0;k<10;k++) {
      const span=2.6-k*.25;
      slab(mold,x-span/2,1.34+k*.46,z,span,.46,.08);
    }
  }
}

export function makeWorld(scene, parkedHomes) {
  scene.fog = new T.Fog(0xc5e3f5, 38, 90);
  const sky = new T.Mesh(new T.SphereGeometry(205, 32, 18), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 v;
    void main(){
      float h = max(normalize(v).y, 0.);
      gl_FragColor = vec4(mix(vec3(.86,.94,1.),vec3(.18,.56,.9),smoothstep(0.,.75,h)),1.);
    }`,
  }));
  scene.add(sky, new T.HemisphereLight(0xd9edff, 0xffe2c1, 2.05));
  const key = new T.DirectionalLight(0xffefd2, 3.1);
  key.position.set(-32, 95, 39);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left:-100, right:100, bottom:-105, top:105, near:1, far:220 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = .08;
  key.shadow.bias = -.00015;
  scene.add(key);
  scene.add(key.target);
  const ground = mesh(scene, new T.PlaneGeometry(256, 256, 160, 160),
    mat(0xbec2cf, { map: facade(asphalt, 32) }), 0, -.006, 0);
  ground.rotation.x = -Math.PI / 2;
  const rows = [[-85, -58], [-47.9, -29], [-19, 19], [29, 50], [60, 77]];
  const cols = [[-52, -35], [-25, -5], [5, 25], [35, 52]];
  function plot(parent, l, r, n, s, central) {
    const kind = district(east.index(l),south.index(n));
    const x = (l + r) / 2, z = (n + s) / 2;
    slab(curb, x, .095, z, r - l, .19, s - n);
    slab(paving, x, .195, z, r - l - .28, .065, s - n - .28);
    if (kind === 'park' || kind === 'meydan') {
      square(x,z,r-l,s-n,kind === 'park');
      if (central) sidewalks.push([l+1.25,n+1.2,l+1.25,s-1.2],[r-1.25,s-1.2,r-1.25,n+1.2]);
      return;
    }
    const count = Math.ceil((s - n) / 12);
    for (let j = 0; j < count; j++) {
      const span = (s - n - 4.5) / count;
      const shopSide = central ? (x < 0 ? 1 : 3) : pick([1,3]);
      const wz = n + 2.25 + span * (j + .5);
      building(parent, x + (random() - .5) * 1.1, wz, r - l - 5.7, span - .36, 8 + random() * 9, j % 2 === 0 ? shopSide : -1);
    }
    for (const xx of [l + .55, r - .55]) {
      const edge = xx < x ? l + .43 : r - .43;
      for (let zTree = n + 4; zTree < s - 2; zTree += 8 + random()*5) {
        // Leave room to pull out of the three curbside parking spaces.
        if (parkedHomes.some(car => Math.abs(car.x - edge) < 2 && Math.abs(car.z - zTree) < 4)) continue;
        if (s - n <= 25 || Math.abs(zTree - (s - 5)) > 1.7) garden(edge, zTree, .23, .72, 2.55);
      }
      lamp(scene, xx, n + 1.42, x > 26 ? 0x5be8e9 : 0xff9d49);
      if (s - n > 25) lamp(scene, xx, s - 5);
    }
    if (central) sidewalks.push([l + 1.25, n + 1.2, l + 1.25, s - 1.2], [r - 1.25, s - 1.2, r - 1.25, n + 1.2]);
  }
  for (const [l, r] of cols) for (const [n, s] of rows) {
    if (n === -85 && Math.abs((l+r)/2) < 20) continue;
    const group = new T.Group();
    plot(group, l, r, n, s, true);
    flushTown(group);
    scene.add(group);
  }
  for (const x of [-13, 13]) for (const z of [-62, -71, -80]) garden(x, z, 0, 2.3, 5);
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
      }
    }
    scene.add(new T.Line(new T.BufferGeometry().setFromPoints(wire), new T.LineBasicMaterial({ color: 0x292a37 })));
  }
  const stripes = mat(0xf7f4e4);
  for (const z of [-47.2, -17.9, 17.8, 48.8]) for (let i = -4; i <= 4; i++) {
    slab(stripes, i * .88, .011, z, .46, .024, 1.3);
  }
  for (const x of [-30, 0, 30]) for (let z = -44; z < 64; z += 5.5) {
    if ([-24, 24, 55].every(c => Math.abs(z - c) > 5.5)) slab(stripes, x, .008, z, .09, .02, 2.2);
  }
  for (const x of [28.8, 31.2]) slab(iron, x, .004, -1, .1, .026, 102);
  scene.traverse(o => {
    if (o.isMesh && o.material.isMeshStandardMaterial) {
      o.receiveShadow = true;
      o.castShadow = o.isInstancedMesh || o.geometry.type === 'CylinderGeometry';
    }
  });
  flushTown(scene);
  const centralBlocks = blocks.slice();
  const active = new Map();
  let lastX = Infinity, lastZ = Infinity;
  return (x, z, renderer) => {
    sky.position.set(x, 0, z);
    if (Math.abs(lastX-x) < 10 && Math.abs(lastZ-z) < 10) return;
    lastX = x; lastZ = z;
    ground.position.set(Math.round(x/8)*8, -.006, Math.round(z/8)*8);
    const wanted = nearbyBlocks(x,z);
    for (const [id, group] of active) {
      if (wanted.has(id)) continue;
      scene.remove(group);
      group.traverse(o => { if (o.isInstancedMesh) o.dispose(); });
      active.delete(id);
    }
    blocks.length = 0;
    blocks.push(...centralBlocks);
    const previousSeed = seed;
    for (const [id, {i,j,l,r,n,s}] of wanted) {
      if (active.has(id)) {
        blocks.push(...active.get(id).userData.obstacles);
        continue;
      }
      seed = districtSeed(i,j);
      const start = blocks.length;
      const group = new T.Group();
      const inlet = bay(i,j);
      if (inlet) waterfront(inlet,l,r,n,s);
      else plot(group, l, r, n, s, false);
      // Each plot owns its west and north lanes, including the dashed markings.
      if (!inlet?.u) for (let z = n+2; z < s-1; z += 5.5) slab(stripes,l-5,.008,z,.12,.02,2.2);
      if (!inlet?.v) for (let x = l+2; x < r-1; x += 5.5) slab(stripes,x,.008,n-5,2.2,.02,.12);
      flushTown(group);
      group.userData.obstacles = blocks.slice(start);
      active.set(id, group);
      scene.add(group);
    }
    seed = previousSeed;
    key.position.set(x-32, 95, z+39);
    key.target.position.set(x, 0, z);
    renderer.shadowMap.needsUpdate = true;
  };
}

// Pack differently coloured solid voxels into one draw per block.
const solid = mat(0xffffff);
const deck = new T.BoxGeometry(1,1,1,10,1,10);
const surfaces = new Set([paving, curb, grass, water]);
function flushTown(parent) {
  const colors = [], solids = [];
  for (const [material, matrices] of batches) {
    if (surfaces.has(material) || !material.isMeshStandardMaterial || material.map) continue;
    for (const matrix of matrices) {
      colors.push(material.color);
      solids.push(matrix);
    }
    batches.delete(material);
  }
  batches.set(solid, solids);
  for (const [m, matrices] of batches) {
    const instanced = new T.InstancedMesh(surfaces.has(m) ? deck : box, m, matrices.length);
    instanced.castShadow = instanced.receiveShadow = true;
    matrices.forEach((v, i) => instanced.setMatrixAt(i, v));
    if (m === solid) colors.forEach((color, i) => instanced.setColorAt(i, color));
    instanced.computeBoundingSphere();
    instanced.boundingSphere.radius += 14;
    parent.add(instanced);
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
  const brakeGlows = [];
  if (drivable) {
    for (const x of [-.64, .64]) {
      brakeGlows.push(glow(g, x, .63, 1.9, 1.32, 0xff2241, 0));
    }
    const shadow = new T.Mesh(plane, new T.MeshBasicMaterial({
      map: glowTexture, color: 0x03030a, transparent: true, opacity: .8, depthWrite: false,
    }));
    shadow.position.y = .022; shadow.rotation.x = -Math.PI / 2; shadow.scale.set(3.2, 5.2, 1);
    g.add(shadow);
  }
  return {
    g, wheels,
    setDriving(active) {
      for (const light of brakeGlows) light.visible = active;
    },
    setBraking(active) {
      if (!drivable) return;
      brakeMaterial.color.setHex(active ? 0xff6961 : 0xda2140);
      for (const light of brakeGlows) light.material.opacity = active ? .65 : 0;
    },
  };
}

const coatBody = new T.CapsuleGeometry(.22, .36, 3, 7);
const headGeo = new T.SphereGeometry(.145, 8, 6);
const hairGeo = new T.SphereGeometry(.151, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2);
const sleeveGeo = new T.CapsuleGeometry(.071, .35, 2, 6);
const trouserGeo = mergeGeometries([sleeveGeo.toNonIndexed(), box.toNonIndexed().scale(.16, .09, .23).translate(0, -.26, -.05)]);
export function pedestrian(color, skin) {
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

const fur = [0xcf7833,0x55423a,0xdcb57f,0x817873].map(c=>mat(c));
const cream = mat(0xfff2d9);
export function animal(kind, index) {
  const cat = kind === 'kedi', g = new T.Group(), limbs = [], parts = new Map();
  const coat = fur[index%fur.length];
  const part = (m,x,y,z,w,h,d) => stampPart(parts,m,box,x,y,z,w,h,d);
  part(coat,0,.48,0,.4,.4,.83);
  part(cream,0,.43,-.39,.29,.32,.14);
  part(coat,0,.79,-.44,.47,.44,.41);
  part(cream,0,.71,-.68,.28,.15,cat ? .10 : .23);
  part(iron,0,.77,cat?-.74:-.8,.1,.07,.065);
  for (const sign of [-1,1]) {
    part(iron,sign*.125,.85,-.65,.052,.07,.04);
    part(coat,sign*.165,cat?1.06:.91,-.44,.14,cat ? .17 : .32,.15);
    if (!cat) part(iron,sign*.246,.84,-.43,.09,.32,.19);
    for (const front of [true,false]) {
      const leg = new T.Group();
      leg.position.set(sign*.13,.39,front?-.28:.28);
      mesh(leg,box,coat,0,-.17,0).scale.set(.12,.34,.135);
      mesh(leg,box,cream,0,-.345,-.02).scale.set(.135,.09,.17);
      limbs.push(leg); g.add(leg);
    }
  }
  flushParts(g,parts);
  const tail = new T.Group();
  tail.position.set(0,.5,.36);
  mesh(tail,box,coat,0,.25,0).scale.set(.1,.53,.1);
  mesh(tail,box,cream,0,.53,0).scale.set(.1,.11,.1);
  tail.rotation.x = cat ? .36 : 1.05;
  g.add(tail);
  g.scale.setScalar(cat ? .55 : .8);
  return {g,limbs,kind,tail};
}

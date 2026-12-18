// Each pair of adjacent road centres encloses one city block.
const avenues = [-57, -30, 0, 30, 57];
const streets = [-90, -53, -24, 24, 55, 82];

export function districtSeed(i, j) {
  let v = Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ 59;
  v = Math.imul(v ^ (v >>> 16), 0x45d9f3b);
  return (v ^ (v >>> 16)) >>> 0;
}

function axis(centres, salt) {
  const last = centres.length - 1;
  function at(i) {
    if (i >= 0 && i <= last) return centres[i];
    const edge = i < 0 ? 0 : last;
    return centres[edge] + (i - edge) * 36 + districtSeed(i, salt) % 11 - 5;
  }
  function index(value) {
    let i = Math.floor((value - centres[0]) / 36);
    while (at(i) > value) i--;
    while (at(i + 1) <= value) i++;
    return i;
  }
  function near(value) {
    const i = index(value);
    return Math.min(value - at(i), at(i + 1) - value) < 5;
  }
  return { at, index, near };
}
export const east = axis(avenues, 8), south = axis(streets, 17);
export function terrain(x, z) {
  if (z < -58 && z > -85 && Math.abs(x) < 25) return 'MEYDAN';
  return east.near(x) || south.near(z) ? 'KURU ASFALT' : 'KALDIRIM';
}

export function nearbyBlocks(x, z, radius = 98) {
  const result = new Map();
  for (let i = east.index(x - radius); i <= east.index(x + radius); i++) {
    for (let j = south.index(z - radius); j <= south.index(z + radius); j++) {
      if (i >= 0 && i < avenues.length - 1 && j >= 0 && j < streets.length - 1) continue;
      result.set(i + ',' + j, {i, j, l:east.at(i)+5, r:east.at(i+1)-5, n:south.at(j)+5, s:south.at(j+1)-5});
    }
  }
  return result;
}

// Bays span several lots. Only the perimeter roads continue along the water.
const cycle = (i,n) => ((i%n)+n)%n;
export function bay(i,j) {
  const u = cycle(i-4,12), v = cycle(j,10);
  if (u>=3 || v>=5) return null;
  return {u,v, left:east.at(i-u)+5, right:east.at(i-u+3)-5,
    top:south.at(j-v)+5, bottom:south.at(j-v+5)-5};
}
export function district(i,j) {
  if (bay(i,j)) return 'sahil';
  if (i===1 && j===4 || i===0 && j===2) return 'park';
  if (i===3 && j===3) return 'meydan';
  if (i>=0 && i<4 && j>=0 && j<5) return 'merkez';
  const h = districtSeed(i,j)%13;
  return h<3 ? 'park' : h===3 ? 'meydan' : 'sokak';
}

// Simulation coordinates remain in the road grid. Never bend the two axes
// enough to fold the grid. The renderer uses the same mapping for shadows.
export function landscape(x,z) {
  const shore = Math.max(0,Math.min(1,(Math.abs(((x-110+216)%432+432)%432-216)-74)/48));
  const h = shore*shore*(3-2*shore);
  return {x:x+8*Math.sin(z*.044)+3*Math.sin(z*.076),
    y:h*(4.4*Math.sin(z*.038)+3.6*Math.sin(x*.041)),
    z:z+8*Math.sin(x*.042)};
}
export function roadAngle(x,z,heading) {
  const a = landscape(x,z), b = landscape(x+Math.sin(heading), z-Math.cos(heading));
  return Math.atan2(b.x-a.x,a.z-b.z);
}
export function grade(x,z,heading) {
  const dx = Math.sin(heading), dz = -Math.cos(heading);
  return (landscape(x+dx,z+dz).y-landscape(x-dx,z-dz).y)/2;
}

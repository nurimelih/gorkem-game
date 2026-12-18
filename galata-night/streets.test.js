import test from 'node:test';
import assert from 'node:assert/strict';
import { east, south, nearbyBlocks, terrain } from './streets.js';

test('street coordinates stay ordered and connected in both directions', () => {
  for (const axis of [east,south]) for (let i=-2000; i<=2000; i++) {
    assert.equal(axis.index(axis.at(i)), i);
    assert.equal(axis.index(axis.at(i)-.01), i-1);
    assert.ok(axis.at(i+1)-axis.at(i) >= 26);
  }
});

test('plots leave two five metre road halves and regenerate identically', () => {
  for (const x of [-100000, -60, 0, 95, 160000]) {
    const plots = nearbyBlocks(x, -x);
    assert.ok(plots.size < 81);
    for (const {l,r,n,s} of plots.values()) {
      assert.equal(terrain((l+r)/2, (n+s)/2), 'KALDIRIM');
      assert.equal(terrain(l-5, (n+s)/2), 'KURU ASFALT');
      assert.equal(terrain((l+r)/2, s+5), 'KURU ASFALT');
    }
    nearbyBlocks(x+600,-x+500);
    assert.deepEqual(nearbyBlocks(x,-x), plots);
  }
});

import { landscape, district, bay, grade, roadAngle } from './streets.js';
test('waterfront is continuous, with parks and a square accessible from spawn', () => {
  for (let j=0;j<5;j++) for (let i=4;i<=6;i++) {
    const edge=bay(i,j);
    assert.equal(edge.left,62);
    assert.equal(edge.bottom,77);
    assert.equal(edge.top,-85);
  }
  assert.equal(bay(3,3),null);
  assert.equal(district(3,3),'meydan');
  assert.equal(district(1,4),'park');
});
test('road bends, gradients and transform stay finite without folding', () => {
  assert.ok(Math.abs(roadAngle(0,0,0)-roadAngle(0,61,0))>.5);
  assert.ok(grade(0,0,0)<-.1);
  for(let x=-500;x<=500;x+=7) for(let z=-500;z<=500;z+=7) {
    const a=landscape(x,z), b=landscape(x+1,z), c=landscape(x,z+1);
    assert.ok((b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x)>.75);
    assert.ok(Math.abs(b.y-a.y)<.45 && Math.abs(c.y-a.y)<.25);
  }
});

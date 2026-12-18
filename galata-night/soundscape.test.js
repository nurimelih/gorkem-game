import test from 'node:test';
import assert from 'node:assert/strict';
import { soundscape } from './soundscape.js';

test('recordings follow the street, park, square and waterfront',()=>{
  const street=soundscape(0,0), park=soundscape(-43,0);
  const harbor=soundscape(57,0), square=soundscape(43,38);
  assert.ok(park.birds>street.birds && park.street<street.street);
  assert.ok(harbor.harbor>harbor.street && street.harbor===0);
  assert.ok(square.crowd>street.crowd);
});
test('all mixes remain finite and bounded across the generated city',()=>{
  for(let x=-800;x<800;x+=7) for(let z=-400;z<400;z+=9) {
    for(const gain of Object.values(soundscape(x,z))) assert.ok(gain>=0 && gain<=1);
  }
});

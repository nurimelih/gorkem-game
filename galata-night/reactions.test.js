import test from 'node:test';
import assert from 'node:assert/strict';
import { react } from './reactions.js';

const resident = kind => ({kind,g:{position:{x:0,z:-6},rotation:{y:0}}});
const car = {g:{position:{x:0,z:0},rotation:{y:0}},speed:12};
for (const kind of ['yaya','kedi','köpek']) {
  test(kind+' escapes sideways, including reverse traffic',()=>{
    const p=resident(kind==='yaya'?undefined:kind);
    assert.equal(react(p,.05,[car],x=>x<0),'flee');
    assert.ok(p.g.position.x<0);
    p.g.position.z=6;
    assert.equal(react(p,.05,[car],()=>true),'walk');
    assert.equal(react(p,.05,[{...car,speed:-12}],()=>true),'flee');
  });
  test(kind+' ducks if trapped and stands after the car clears',()=>{
    const p=resident(kind==='yaya'?undefined:kind);
    p.g.position.z=-3;
    assert.equal(react(p,.05,[car],()=>false),'down');
    p.g.position.z=0;
    assert.equal(react(p,1,[car],()=>true),'down');
    assert.equal(react(p,.5,[],()=>true),'down');
    assert.equal(react(p,.3,[],()=>true),'walk');
  });
}
